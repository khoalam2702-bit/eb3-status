// Cập nhật dữ liệu hằng ngày từ nguồn chính thức (chạy bằng GitHub Actions).
// Nguyên tắc: nguồn nào lỗi thì GIỮ dữ liệu cũ, không ghi đè bằng rỗng.
import fs from 'node:fs';
import path from 'node:path';

const DATA = path.resolve('public/data');
const UA = 'Mozilla/5.0 (compatible; eb3-status-bot/1.0; +https://github.com/khoalam2702-bit/eb3-status)';
const log = (...a) => console.log('[update]', ...a);
const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch { return d; } };
const wr = (f, o) => fs.writeFileSync(path.join(DATA, f), JSON.stringify(o, null, 1) + '\n');

async function get(url, binary = false) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9' }, redirect: 'follow', signal: AbortSignal.timeout(60000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  return binary ? Buffer.from(await r.arrayBuffer()) : r.text();
}
const decode = s => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/&#8211;|&ndash;/g, '–').replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const text = h => decode(h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<\/(p|div|li|tr|h\d|br)>|<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').replace(/\n\s*/g, '\n').trim();

const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const MONTHS = ['january','february','march','april','may','june','july','august','september','october','november','december'];
function parseVBDate(s) {
  s = s.trim().toUpperCase();
  if (s === 'C') return 'C';
  if (s === 'U') return 'U';
  const m = s.match(/^(\d{2})([A-Z]{3})(\d{2,4})$/);
  if (!m) return null;
  const mi = MON.indexOf(m[2]); if (mi < 0) return null;
  const y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
  return `${y}-${String(mi + 1).padStart(2, '0')}-${m[1]}`;
}

// ---------- 1. Visa Bulletin ----------
function parseBulletin(html) {
  const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/gi)].map(t => t[0]);
  const parsed = tables.map(t => [...t.matchAll(/<tr[\s\S]*?<\/tr>/gi)].map(r => [...r[0].matchAll(/<t[dh][\s\S]*?<\/t[dh]>/gi)].map(c => text(c[0]).replace(/\n/g, ' ').trim())));
  const emp = parsed.filter(t => t.some(r => /other workers/i.test(r[0] || '')));
  const pick = t => {
    if (!t) return null;
    const head = t.find(r => /chargeability|all/i.test(r.join(' '))) || t[0];
    const ow = t.find(r => /other workers/i.test(r[0] || ''));
    const eb3 = t.find(r => /^3(rd)?$|^3rd/i.test((r[0] || '').trim()));
    const idx = head.findIndex(h => /all chargeability/i.test(h));
    const col = idx >= 0 ? idx : 1;
    return { rows: t, ow: ow ? parseVBDate(ow[col] || '') : null, eb3: eb3 ? parseVBDate(eb3[col] || '') : null };
  };
  return { fad: pick(emp[0]), dff: pick(emp[1]) };
}

async function fetchBulletin(y, mi) {
  const name = `visa-bulletin-for-${MONTHS[mi]}-${y}.html`;
  const fy = mi >= 9 ? y + 1 : y;
  for (const folder of [fy, y]) {
    const url = `https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin/${folder}/${name}`;
    try { return { url, html: await get(url) }; } catch { /* thử thư mục khác */ }
  }
  return null;
}

async function updateBulletin() {
  const hist = rd('history.json', { points: [] });
  const have = new Set(hist.points.filter(p => !p.seed).map(p => p.m));
  const now = new Date();
  let latest = null, added = 0;
  for (let k = 0; k < 62; k++) {            // ~5 năm + hiện tại
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 2 - k, 1)); // gồm cả tháng kế (thường ra trước)
    const y = d.getUTCFullYear(), mi = d.getUTCMonth(), m = `${y}-${String(mi + 1).padStart(2, '0')}`;
    if (have.has(m) && latest) continue;
    const b = await fetchBulletin(y, mi);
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
const SOURCES = {
  nvc_timeframes: { label: 'NVC – thời gian xử lý hiện tại', url: 'https://travel.state.gov/content/travel/en/us-visas/immigrate/nvc-timeframes.html',
    line: /(days|weeks|months|documentar|interview|case creation|review|scheduled)/i, link: /(timeframe|interview|schedul|document|backlog|wait)/i },
  iv_process: { label: 'Quy trình thị thực định cư (DOS)', url: 'https://travel.state.gov/content/travel/en/us-visas/immigrate/the-immigrant-visa-process.html',
    line: /(interview|schedul|appointment|medical)/i, link: /(interview|schedul|medical|backlog|wait)/i },
  hcmc: { label: 'TLSQ Hoa Kỳ tại TP.HCM – thị thực định cư', url: 'https://vn.usembassy.gov/visas/',
    line: /(immigrant|định cư|interview|phỏng vấn|lịch|schedule)/i, link: /(immigrant|dinh-cu|interview|phong-van|iv-|schedule|lich)/i },
  hcmc_home: { label: 'TLSQ Hoa Kỳ tại TP.HCM – thông báo', url: 'https://vn.usembassy.gov/',
    line: /(immigrant|định cư|phỏng vấn|interview)/i, link: /(immigrant|dinh-cu|interview|phong-van|iv-)/i },
  dol_times: { label: 'DOL OFLC – thời gian xử lý PERM/PWD', url: 'https://flag.dol.gov/processingtimes',
    line: /(analyst|priority date|prevailing|PERM|months|weeks|days|reconsider|audit)/i, link: /(processing|perm|pwd)/i },
  dol_case: { label: 'DOL FLAG – tra cứu tình trạng hồ sơ (PWD/PERM)', url: 'https://flag.dol.gov/case-status-search',
    line: /(case|status|PERM|PWD|search)/i, link: /(case-status|perm|pwd)/i },
  uscis_times: { label: 'USCIS – thời gian xử lý I-140', url: 'https://egov.uscis.gov/processing-times/',
    line: /(I-140|months|weeks|days|premium)/i, link: /(I-140|processing)/i },
  uscis_i140: { label: 'USCIS – I-140 (trang chính thức)', url: 'https://www.uscis.gov/i-140',
    line: /(fee|premium|processing|months|days)/i, link: /(i-140|premium|fee)/i }
};

async function snap(key, s, old) {
  try {
    const html = await get(s.url);
    const title = decode((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1]).trim();
    const lines = [...new Set(text(html).split('\n').map(x => x.trim()).filter(x => x.length > 25 && x.length < 400 && s.line.test(x)))].slice(0, 14);
    const links = [], seen = new Set();
    for (const m of html.matchAll(/<a\s[^>]*href="([^"#]+)"[^>]*>([\s\S]*?)<\/a>/gi)) {
      const t = text(m[2]).replace(/\n/g, ' ').trim();
      if (t.length < 6 || !(s.link.test(t) || s.link.test(m[1]))) continue;
      let href; try { href = new URL(decode(m[1]), s.url).href; } catch { continue; }
      if (seen.has(href)) continue; seen.add(href); links.push({ t: t.slice(0, 140), href });
      if (links.length >= 14) break;
    }
    log(key, 'ok', lines.length, 'dòng', links.length, 'link');
    return { label: s.label, url: s.url, ok: true, fetched: new Date().toISOString(), title, lines, links };
  } catch (e) {
    log(key, 'lỗi:', e.message);
    return { ...(old || { label: s.label, url: s.url, lines: [], links: [] }), ok: false, error: e.message, stale: true };
  }
}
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
  const by = new Map(), byYear = {}, byState = {}, byJob = {};
  let total = 0, fyMax = 0;
  const inc = (o, k) => { if (k) o[k] = (o[k] || 0) + 1; };
  for (const u of chosen) {
    log('tải', u);
    let rows;
    try { const wb = XLSX.read(await get(u, true), { type: 'buffer', dense: true }); rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '' }); }
    catch (e) { log('bỏ qua file', u, e.message); continue; }
    if (!rows.length) continue;
    const keys = Object.keys(rows[0]);
    const find = (...res) => keys.find(k => res.some(r => r.test(k)));
    const cName = find(/^EMPLOYER_NAME$/i, /EMP.*BUSINESS.*NAME/i, /EMPLOYER.*NAME/i);
    const cStat = find(/^CASE_STATUS$/i);
    const cEdu = find(/JOB_INFO_EDUCATION$/i, /EDUCATION_LEVEL/i);
    const cExp = find(/EXPERIENCE_NUM_MONTHS/i, /EXP.*MONTHS/i);
    const cCtry = find(/COUNTRY_OF_CITIZENSHIP/i, /CITIZENSHIP/i);
    const cDec = find(/DECISION_DATE/i);
    const cState = find(/JOB_INFO_WORK_STATE/i, /WORKSITE.*STATE/i, /WORK.*STATE/i);
    const cSoc = find(/PW_SOC_TITLE/i, /SOC_TITLE/i, /JOB_INFO_JOB_TITLE/i);
    if (!cName || !cStat || !cCtry) { log('không nhận ra cột', keys.slice(0, 8)); continue; }
    fyMax = Math.max(fyMax, fyOf(u));
    for (const r of rows) {
      if (!/^certified/i.test(String(r[cStat]))) continue;
      if (!/viet\s?nam/i.test(String(r[cCtry]))) continue;          // chỉ người lao động quốc tịch Việt Nam
      const edu = String(cEdu ? r[cEdu] : '').toLowerCase();
      const exp = cExp ? Number(r[cExp]) || 0 : 0;
      if (!((!edu || /none|high school|^other$/.test(edu)) && exp <= 24)) continue;   // gần đúng EB3-OW
      const name = String(r[cName]).trim().toUpperCase().replace(/[.,]+$/, '').replace(/\s+/g, ' ');
      if (!name) continue;
      const e = by.get(name) || { name, certified: 0 }; e.certified++; by.set(name, e); total++;
      inc(byYear, String(cDec ? r[cDec] : '').match(/(20\d{2})/)?.[1] || String(fyOf(u)));
      inc(byState, String(cState ? r[cState] : '').trim().toUpperCase());
      inc(byJob, String(cSoc ? r[cSoc] : '').trim());
    }
  }
  const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([name, n]) => ({ name, n }));
  wr('employers.json', { generated: new Date().toISOString(), status: total ? 'ok' : 'empty', fy: fyMax, files: chosen,
    vn: { total, employers: by.size, top: [...by.values()].sort((a, b) => b.certified - a.certified).slice(0, 50), by_year: byYear, by_state: top(byState), by_job: top(byJob) } });
  log('Báo cáo VN:', by.size, 'hãng,', total, 'PERM certified (unskilled, quốc tịch VN)');
}

const steps = [['visa-bulletin', updateBulletin], ['pages', updatePages], ['employers', updateEmployers]];
for (const [n, f] of steps) { try { await f(); } catch (e) { log(n, 'THẤT BẠI:', e.message); } }
