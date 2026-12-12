// Cập nhật dữ liệu hằng ngày từ nguồn chính thức (chạy bằng GitHub Actions).
// Nguyên tắc: nguồn nào lỗi thì GIỮ dữ liệu cũ, không ghi đè bằng rỗng.
import fs from 'node:fs';
import { readBigXlsx } from '../lib/bigxlsx.mjs';
import path from 'node:path';
import { log, get, decode, text, parseVBDate, parseBulletin, fetchBulletin, MONTHS, MON, SOURCES, snap } from '../lib/sources.mjs';

const DATA = path.resolve('public/data');
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch { return d; } };
const wr = (f, o) => fs.writeFileSync(path.join(DATA, f), JSON.stringify(o, null, 1) + '\n');

async function updateBulletin() {
  const hist = rd('history.json', { points: [] });
  const have = new Set(hist.points.filter(p => !p.seed).map(p => p.m));
  const now = new Date();
  let latest = null, added = 0;
  for (let k = 0; k < 62; k++) {            // ~5 năm + hiện tại
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2 - k, 1)); // gồm cả tháng kế (thường ra trước)
    const y = d.getUTCFullYear(), mi = d.getUTCMonth(), m = `${y}-${String(mi + 1).padStart(2, '0')}`;
    if (have.has(m) && latest) continue;
    let b; try { b = await fetchBulletin(y, mi); } catch (e) { log('Visa Bulletin: nguồn chặn truy cập tự động (' + e.message.split(' ').slice(0, 2).join(' ') + ') → dừng, thử lại ở lần chạy sau'); break; }
    if (!b) continue;
    const p = parseBulletin(b.html);
    if (!p.fad?.ow || p.fad.ow === 'U') { log('không đọc được OW', m); continue; }
    if (!have.has(m)) {
      hist.points.push({ m, fad: p.fad.ow === 'C' ? m + '-01' : p.fad.ow, current: p.fad.ow === 'C' || undefined });
      have.add(m); added++;
    }
    if (!latest) latest = { bulletin: m, url: b.url, b: p };
    await new Promise(r => setTimeout(r, 400));
  }
  if (have.size >= 12) hist.points = hist.points.filter(p => !p.seed);
  hist.points.sort((a, b) => a.m.localeCompare(b.m));
  const cutoff = new Date(Date.UTC(now.getUTCFullYear() - 5, now.getUTCMonth(), 1)).toISOString().slice(0, 7);
  hist.points = hist.points.filter(p => p.m >= cutoff);
  if (added || latest) wr('history.json', hist);
  if (latest) {
    wr('visa-bulletin.json', { seed: false, generated: now.toISOString(), bulletin: latest.bulletin, url: latest.url,
      ow: { fad: latest.b.fad?.ow ?? null, dff: latest.b.dff?.ow ?? null },
      eb3: { fad: latest.b.fad?.eb3 ?? null, dff: latest.b.dff?.eb3 ?? null },
      fad_table: latest.b.fad?.rows ?? [], dff_table: latest.b.dff?.rows ?? [] });
    log('Visa Bulletin', latest.bulletin, 'OW FAD =', latest.b.fad?.ow, '| điểm lịch sử thêm:', added);
  } else log('Visa Bulletin: không lấy được, giữ dữ liệu cũ');
}

// ---------- 2. Trang nguồn (NVC, ĐSQ HCMC, DOL, USCIS) ----------
async function updatePages() {
  const old = rd('pages.json', { sources: {} });
  const out = { generated: new Date().toISOString(), sources: {} };
  for (const [k, s] of Object.entries(SOURCES)) out.sources[k] = await snap(k, s, old.sources?.[k]);
  wr('pages.json', out);
}

// ---------- 3. DOL PERM disclosure -> báo cáo riêng cho người lao động Việt Nam ----------
async function updateEmployers() {
  let XLSX;
  try { XLSX = (await import('xlsx')).default; } catch { log('thiếu gói xlsx, bỏ qua'); return; }
  const idx = 'https://www.dol.gov/agencies/eta/foreign-labor/performance';
  const html = await get(idx);
  const links = [...new Set([...html.matchAll(/href="([^"]*PERM[^"]*Disclosure[^"]*\.xlsx)"/gi)].map(m => new URL(decode(m[1]), idx).href))];
  const fyOf = u => +(u.match(/FY(\d{4})/i)?.[1] || 0);
  links.sort((a, b) => fyOf(b) - fyOf(a));
  const chosen = links.slice(0, 5);   // ~5 năm gần nhất
  if (!chosen.length) throw new Error('không thấy file PERM Disclosure');
  const prev = rd('employers.json', {});
  if (process.env.PERM !== '1' && prev.status === 'ok' && JSON.stringify(prev.files) === JSON.stringify(chosen) && fs.existsSync(path.join(DATA, 'employer-index.json')) && fs.existsSync(path.join(DATA, 'atty-index.json'))) { log('PERM: DOL chưa có file mới → giữ dữ liệu cũ, không tải lại'); return; }
  const lawIdx = new Map();   // chỉ mục theo hãng luật/đại diện nộp PERM
  const lawAdd = (nm, fyk, isVn, vnKnown) => { nm = String(nm || '').trim().toUpperCase().replace(/[.,]+$/, '').replace(/\s+/g, ' '); if (!nm || nm.length < 4) return; const e = lawIdx.get(nm) || { n: nm, t: {}, v: {} }; e.t[fyk] = (e.t[fyk] || 0) + 1; if (vnKnown && isVn) e.v[fyk] = (e.v[fyk] || 0) + 1; lawIdx.set(nm, e); };
  const idxEmp = new Map();   // chỉ mục theo hãng (mọi quốc tịch + riêng Việt Nam) để tra theo tên hãng
  const by = new Map(), byYear = {}, byState = {}, byJob = {};
  let total = 0, fyMax = 0;
  const inc = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
  for (const u of chosen) {
    log('tải', u);
    let rows;
    try { const buf = await get(u, true); const wb = XLSX.read(buf, { type: 'buffer', dense: true }); rows = []; for (const sn of wb.SheetNames) { const rr = XLSX.utils.sheet_to_json(wb.Sheets[sn], { defval: '' }); if (rr.length > rows.length) rows = rr; } for (const sn of wb.SheetNames) { const ws = wb.Sheets[sn]; log('  sheet', sn, 'ref', ws?.['!ref'], 'dense rows', ws?.['!data']?.length, 'row0', JSON.stringify((ws?.['!data']?.[0] || []).slice(0, 6).map(c => c?.v))); } if (!rows.length) { log('  SheetJS đọc 0 dòng → đọc theo luồng (unzip)'); rows = await readBigXlsx(buf, /STATUS|EMPLOYER|EMP_BUSINESS|CITIZEN|BIRTH|EDUCATION|EXPERIENCE|ATTY|ATTORNEY|AGENT|FIRM|DECISION_DATE|WORK.*STATE|SOC_TITLE|JOB_TITLE/i); }
    log('  file', fyOf(u), 'bytes', buf.length, 'sheets', wb.SheetNames.join(','), 'rows', rows.length); }
    catch (e) { log('bỏ qua file', u, e.message); continue; }
    if (!rows.length) { log('  file rỗng', u); continue; }
    const keys = Object.keys(rows[0]);
    const find = (...res) => keys.find(k => res.some(r => r.test(k)));
    const cName = find(/^EMPLOYER_NAME$/i, /EMP.*BUSINESS.*NAME/i, /EMPLOYER.*NAME/i, /^EMPLOYER$/i, /BUSINESS_NAME/i);
    const cStat = find(/^CASE_STATUS$/i);
    const cEdu = find(/JOB_INFO_EDUCATION$/i, /EDUCATION_LEVEL/i, /MIN.*EDUCATION/i, /EDUCATION/i);
    const cExp = find(/EXPERIENCE_NUM_MONTHS/i, /EXP.*MONTHS/i);
    const cLaw = find(/^ATTY_AG_LAW_FIRM_NAME$/i, /^AGENT_ATTORNEY_FIRM_NAME$/i);   // tên hãng luật (mẫu mới / mẫu cũ)
    log('  cột luật sư/đại diện:', cLaw || '(không thấy)', '| ứng viên:', keys.filter(k => /ATTY|ATTORNEY|AGENT|FIRM/i.test(k)).join(', '));
    const cCtry = find(/COUNTRY_OF_CITIZENSHIP/i, /CITIZENSHIP/i, /BIRTH.*COUNTRY/i, /COUNTRY.*BIRTH/i, /WORKER.*COUNTRY/i);
    const cDec = find(/DECISION_DATE/i);
    const cState = find(/JOB_INFO_WORK_STATE/i, /WORKSITE.*STATE/i, /WORK.*STATE/i);
    const cSoc = find(/PW_SOC_TITLE/i, /SOC_TITLE/i, /JOB_INFO_JOB_TITLE/i);
    if (cName && cStat && !cCtry) {   // mẫu mới (FY2025+): không có cột quốc tịch/học vấn → chỉ đếm hoạt động của hãng (mọi loại hồ sơ)
      let n = 0; const fyk = String(fyOf(u));
      for (const r of rows) { if (!/^certified/i.test(String(r[cStat]))) continue; if (cLaw) lawAdd(r[cLaw], fyk, false, false); const nm = String(r[cName]).trim().toUpperCase().replace(/[.,]+$/, '').replace(/\s+/g, ' '); if (!nm) continue; const ie = idxEmp.get(nm) || { n: nm, t: {}, v: {} }; (ie.a = ie.a || {})[fyk] = (ie.a[fyk] || 0) + 1; idxEmp.set(nm, ie); n++; }
      log('  mẫu mới (không có quốc tịch):', n, 'PERM certified, chỉ dùng cho chỉ mục hoạt động của hãng'); continue;
    }
    if (!cName || !cStat || !cCtry) { log('không nhận ra cột (name/status/country =', cName, cStat, cCtry, ') — cột:', keys.join(' | ')); continue; }
    log('  cột dùng:', cName, cStat, cCtry, cEdu || '(không có cột học vấn → không lọc)', cExp || '(không có cột kinh nghiệm)');
    fyMax = Math.max(fyMax, fyOf(u));
    for (const r of rows) {
      if (!/^certified/i.test(String(r[cStat]))) continue;
      const edu = String(cEdu ? r[cEdu] : '').toLowerCase();
      const exp = cExp ? Number(r[cExp]) || 0 : 0;
      if (!((!edu || /none|high school|^other$/.test(edu)) && exp <= 24)) continue;   // gần đúng EB3-OW
      const name = String(r[cName]).trim().toUpperCase().replace(/[.,]+$/, '').replace(/\s+/g, ' ');
      if (!name) continue;
      const isVn = /viet\s?nam/i.test(String(r[cCtry]));
      if (cLaw) lawAdd(r[cLaw], String(fyOf(u)), isVn, true);
      const fyk = String(fyOf(u)), ie = idxEmp.get(name) || { n: name, t: {}, v: {} };
      ie.t[fyk] = (ie.t[fyk] || 0) + 1; if (isVn) ie.v[fyk] = (ie.v[fyk] || 0) + 1; idxEmp.set(name, ie);
      if (!isVn) continue;          // báo cáo VN: chỉ người lao động quốc tịch Việt Nam
      const e = by.get(name) || { name, certified: 0 }; e.certified++; by.set(name, e); total++;
      inc(byYear, String(cDec ? r[cDec] : '').match(/(20\d{2})/)?.[1] || String(fyOf(u)));
      inc(byState, String(cState ? r[cState] : '').trim().toUpperCase());
      inc(byJob, String(cSoc ? r[cSoc] : '').trim());
    }
  }
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, n]) => ({ name, n }));
  wr('employers.json', { generated: new Date().toISOString(), status: total ? 'ok' : 'empty', fy: fyMax, files: chosen,
    vn: { total, employers: by.size, top: [...by.values()].sort((a, b) => b.certified - a.certified).slice(0, 50), by_year: byYear, by_state: top(byState), by_job: top(byJob) } });
  fs.writeFileSync(path.join(DATA, 'employer-index.json'), JSON.stringify({ generated: new Date().toISOString(), note: 'PERM certified (xấp xỉ EB3-OW) theo hãng và năm tài khóa; t = mọi quốc tịch, v = Việt Nam', fys: chosen.map(fyOf), list: [...idxEmp.values()] }));
  fs.writeFileSync(path.join(DATA, 'atty-index.json'), JSON.stringify({ generated: new Date().toISOString(), note: 'PERM certified theo hãng luật/đại diện; t = tổng, v = Việt Nam (nếu có cột quốc tịch)', fys: chosen.map(fyOf), list: [...lawIdx.values()] }));
  log('Báo cáo VN:', by.size, 'hãng,', total, 'PERM certified (unskilled, quốc tịch VN)');
}

// PERM Disclosure rất nặng và DOL công bố theo quý → chỉ chạy thứ Hai (hoặc khi PERM=1 / chưa có dữ liệu)
const permDue = true;   // luôn kiểm tra danh sách file DOL (nhẹ); chỉ tải nặng khi DOL có file mới (DOL công bố theo quý)
const steps = [['visa-bulletin', updateBulletin], ['pages', updatePages], ...(permDue ? [['employers', updateEmployers]] : [])];
for (const [n, f] of steps) { try { await f(); } catch (e) { log(n, 'THẤT BẠI:', e.message); } }
