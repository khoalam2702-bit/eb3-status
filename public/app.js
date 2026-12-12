'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
const D = s => (s ? new Date(s + (s.length === 10 ? 'T00:00:00Z' : '')) : null);
const iso = d => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * DAY);
const fmt = s => { const d = typeof s === 'string' ? D(s) : s; return d ? `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}` : '—'; };
const fmtM = d => d ? `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}` : '—';
const today = () => D(iso(new Date()));
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('eb3.' + k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem('eb3.' + k, JSON.stringify(v)) };
const CEAC = 'https://ceac.state.gov/ceacstattracker/status.aspx?App=IV';

let DATA = {};
async function load() {
  const names = ['steps', 'history', 'visa-bulletin', 'pages', 'employers'];
  const res = await Promise.all(names.map(n => fetch(`data/${n}.json?_=${Math.floor(Date.now() / 36e5)}`).then(r => r.json()).catch(() => null)));
  names.forEach((n, i) => DATA[n] = res[i]);
  DATA.steps = (DATA.steps?.steps) || [];
}

/* ---------- Dự báo Final Action Date ---------- */
function slopes() {
  const p = (DATA.history?.points || []).map(x => ({ t: D(x.m + '-01').getTime(), f: D(x.fad).getTime() })).sort((a, b) => a.t - b.t);
  const out = [];
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { const dt = (p[j].t - p[i].t) / DAY; if (dt >= 300) out.push((p[j].f - p[i].f) / (p[j].t - p[i].t)); }
  out.sort((a, b) => a - b);
  const q = x => out.length ? out[Math.min(out.length - 1, Math.floor(x * out.length))] : null;
  return { n: p.length, p25: q(.25), med: q(.5), p75: q(.75) };
}
function currentFAD() {
  const pts = (DATA.history?.points || []).slice().sort((a, b) => a.m.localeCompare(b.m));
  const last = pts[pts.length - 1];
  const vb = DATA['visa-bulletin'];
  return { fad: D(vb?.ow?.fad && vb.ow.fad.length === 10 ? vb.ow.fad : last?.fad), bulletin: vb?.bulletin || last?.m, seed: !!(vb?.seed || last?.seed) };
}
// Trả về ngày dự kiến Priority Date "current" (khoảng lạc quan - trung vị - bi quan)
function forecastPD(pdStr) {
  const pd = D(pdStr), cur = currentFAD(), s = slopes();
  if (!pd || !cur.fad) return null;
  const gap = (pd - cur.fad) / DAY;
  if (gap <= 0) return { current: true, gap, cur, s };
  const base = D(cur.bulletin + '-01') || today();
  const eta = r => (r && r > 0.02) ? addDays(base, Math.min(gap / r, 365 * 15)) : null;
  return { current: false, gap, cur, s, opt: eta(s.p75), med: eta(s.med), pes: eta(Math.max(s.p25 ?? 0, (s.med || 0) * .5)) };
}

/* ---------- Hồ sơ ---------- */
const cases = () => store.get('cases', []);
const saveCases = c => store.set('cases', c);
function stepState(c) {
  const S = DATA.steps; const done = S.map(s => c.steps?.[s.id]);
  let cur = done.findIndex(d => !d); if (cur < 0) cur = S.length;
  return { done, cur, pct: Math.round(100 * cur / S.length) };
}
function roadmap(c) {
  const S = DATA.steps, st = stepState(c), out = [];
  let anchor = null;
  for (let i = st.cur - 1; i >= 0; i--) { const d = st.done[i]; if (d && d !== true && /^\d{4}/.test(d)) { anchor = D(d); break; } }
  if (!anchor) anchor = today();
  let lo = anchor, md = anchor, hi = anchor;
  for (let i = st.cur; i < S.length; i++) {
    const s = S[i];
    const t0 = today(), mx = (a, b) => new Date(Math.max(a, b));
    lo = mx(addDays(lo, s.p25), addDays(t0, 7)); md = mx(addDays(md, s.med), addDays(t0, 14)); hi = mx(addDays(hi, s.p75), addDays(t0, 30));
    let note = '';
    if (s.special === 'forecast' && c.pd) {
      const f = forecastPD(c.pd);
      if (f) {
        if (f.current) { note = 'PD đã đến hạn theo Visa Bulletin'; }
        else { if (f.opt) lo = new Date(Math.max(lo, f.opt)); if (f.med) md = new Date(Math.max(md, f.med)); if (f.pes) hi = new Date(Math.max(hi, f.pes)); note = 'theo xu hướng Final Action Date 5 năm'; }
      }
    }
    out.push({ s, i, lo: new Date(Math.min(lo, md)), md, hi: new Date(Math.max(hi, md)), note });
  }
  return out;
}
function caseCard(c, idx) {
  const S = DATA.steps, st = stepState(c), rm = roadmap(c), next = rm[0], f = c.pd ? forecastPD(c.pd) : null;
  const cur = S[st.cur];
  const chips = S.map((s, i) => {
    const cls = i < st.cur ? 'done' : i === st.cur ? 'cur' : '';
    const d = c.steps?.[s.id];
    return `<div class="step ${cls}" title="${esc(s.who)}"><b>${i < st.cur ? '✓' : i + 1}</b><div><span class="ph">${s.phase}</span><div>${esc(s.name)}</div><small>${d && d !== true ? fmt(d) : ''}</small></div></div>`;
  }).join('');
  const fc = f ? (f.current ? `<span class="badge b-green">PD ${fmt(c.pd)} đã đến hạn (FAD ${fmt(f.cur.fad)})</span>`
    : `<span class="badge b-amber">PD ${fmt(c.pd)} cách FAD ${Math.round(f.gap)} ngày</span> <span class="hint">Dự kiến đến hạn: ${f.med ? fmtM(f.opt) + ' – <b>' + fmtM(f.med) + '</b> – ' + fmtM(f.pes) : 'chưa đủ xu hướng'}</span>`) : '<span class="hint">Nhập Priority Date để dự báo đến hạn.</span>';
  const road = rm.slice(0, 6).map(r => `<tr class="${r.i === st.cur ? 'row-amber' : ''}"><td>${r.i + 1}</td><td>${esc(r.s.name)}${r.note ? `<div class="hint">${esc(r.note)}</div>` : ''}</td><td class="num">${fmtM(r.lo)}</td><td class="num"><b>${fmt(r.md)}</b></td><td class="num">${fmtM(r.hi)}</td></tr>`).join('');
  return `<div class="card" data-i="${idx}">
  <div class="card-t"><span>${esc(c.caseNo)}</span><span class="badge b-blue">Bước ${Math.min(st.cur + 1, S.length)}/${S.length}</span>
   ${st.cur >= S.length ? '<span class="badge b-green">Hoàn tất</span>' : `<span class="badge b-violet">${cur.phase}</span>`}
   <span class="hint" style="margin-left:auto">Invoice: ${esc(c.invoice.replace(/.(?=.{3})/g, '•'))}${c.label ? ' · ' + esc(c.label) : ''}</span></div>
  <div class="progress"><i style="width:${st.pct}%"></i></div>
  <p style="margin:8px 0 2px"><b>Đang ở:</b> ${cur ? esc(cur.name) : 'Đã hoàn tất mọi bước'}${next ? ` &nbsp;→ <b>Dự kiến xong: ${fmt(next.md)}</b> <span class="hint">(${fmtM(next.lo)} – ${fmtM(next.hi)})</span>` : ''}</p>
  <p style="margin:2px 0 6px">${fc}</p>
  <div class="steps">${chips}</div>
  ${rm.length ? `<details><summary class="hint" style="cursor:pointer">Dự báo các bước tiếp theo</summary><div class="tbl-wrap" style="margin-top:6px"><table class="tbl"><thead><tr><th>#</th><th>Bước</th><th class="num">Sớm</th><th class="num">Trung vị</th><th class="num">Muộn</th></tr></thead><tbody>${road}</tbody></table></div></details>` : ''}
  <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn btn-primary btn-xs" data-act="ceac">Mở CEAC (đã copy Case)</button><button class="btn btn-xs" data-act="edit">Cập nhật tiến trình</button><button class="btn btn-xs btn-danger" data-act="del">Xóa</button></div></div>`;
}
function viewCases() {
  const list = cases();
  const S = DATA.steps;
  $('#main').innerHTML = `
  <div class="card"><div class="card-t">Thêm hồ sơ theo dõi</div>
   <form id="addF" class="form">
    <div><label class="lbl">Case number</label><input class="inp" name="caseNo" placeholder="HCM2024123456" required maxlength="16" style="text-transform:uppercase"></div>
    <div><label class="lbl">Invoice ID</label><input class="inp" name="invoice" placeholder="Invoice ID (NVC)" required inputmode="numeric" maxlength="14"></div>
    <div><label class="lbl">Priority Date (ngày nộp PERM)</label><input class="inp" type="date" name="pd"></div>
    <div><label class="lbl">Đã hoàn thành đến bước</label><select class="inp" name="upto">${S.map((s, i) => `<option value="${i}" ${i === 7 ? 'selected' : ''}>${i + 1}. ${esc(s.name.slice(0, 48))}</option>`).join('')}<option value="-1">Chưa bước nào</option></select></div>
    <div><label class="lbl">Ghi chú / tên người nộp</label><input class="inp" name="label" maxlength="40"></div>
    <div><button class="btn btn-primary" style="width:100%">Thêm & theo dõi</button></div>
   </form>
   <p class="note" style="margin:8px 0 0">🔒 Dữ liệu hồ sơ chỉ lưu trong trình duyệt của bạn (localStorage), không gửi lên máy chủ. CEAC của Bộ Ngoại giao có captcha nên website không tự đọc được trạng thái CEAC thay bạn; hãy bấm “Mở CEAC” để kiểm tra rồi cập nhật bước tại đây.</p></div>
  <div id="list">${list.length ? list.map(caseCard).join('') : '<div class="card empty">Chưa có hồ sơ nào. Nhập Case number và Invoice ID ở trên.</div>'}</div>
  <div style="display:flex;gap:8px"><button class="btn btn-xs" id="exp">Xuất JSON (sao lưu)</button><label class="btn btn-xs">Nhập JSON<input type="file" id="imp" accept=".json" hidden></label></div>`;
  $('#addF').onsubmit = e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    f.caseNo = f.caseNo.trim().toUpperCase().replace(/\s+/g, ''); f.invoice = f.invoice.replace(/\D/g, '');
    if (!/^[A-Z]{3}\d{10}$/.test(f.caseNo)) return toast('Case number cần dạng 3 chữ + 10 số, vd HCM2024123456');
    if (f.invoice.length < 6) return toast('Invoice ID chưa hợp lệ');
    const c = cases(); if (c.some(x => x.caseNo === f.caseNo)) return toast('Case này đã có trong danh sách');
    const steps = {}; DATA.steps.forEach((s, i) => { if (i <= +f.upto) steps[s.id] = true; });
    if (f.pd) steps.perm_filed = steps.perm_filed ? f.pd : steps.perm_filed;
    c.push({ caseNo: f.caseNo, invoice: f.invoice, pd: f.pd || '', label: f.label, steps, added: iso(new Date()) });
    saveCases(c); viewCases(); toast('Đã thêm hồ sơ');
  };
  $('#list').onclick = e => {
    const b = e.target.closest('[data-act]'); if (!b) return; const i = +b.closest('.card').dataset.i, c = cases()[i];
    if (b.dataset.act === 'del' && confirm('Xóa hồ sơ ' + c.caseNo + '?')) { const a = cases(); a.splice(i, 1); saveCases(a); viewCases(); }
    if (b.dataset.act === 'ceac') { navigator.clipboard?.writeText(c.caseNo).catch(() => { }); toast('Đã copy ' + c.caseNo + ' – dán vào CEAC, rồi nhập Invoice ID'); window.open(CEAC, '_blank', 'noopener'); }
    if (b.dataset.act === 'edit') editCase(i);
  };
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(cases(), null, 1)], { type: 'application/json' })); a.download = 'eb3-cases.json'; a.click(); };
  $('#imp').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(j)) throw 0; saveCases(j); viewCases(); } catch { toast('File không hợp lệ'); } };
}
function editCase(i) {
  const c = cases()[i];
  const rows = DATA.steps.map((s, k) => { const v = c.steps?.[s.id]; return `<tr><td>${k + 1}</td><td>${esc(s.name)}</td><td><input type="checkbox" data-k="${s.id}" ${v ? 'checked' : ''}></td><td><input class="inp" type="date" data-d="${s.id}" value="${v && v !== true ? v : ''}" style="padding:3px 6px"></td></tr>`; }).join('');
  openModal(`<div class="modal-h">Cập nhật ${esc(c.caseNo)}<button class="btn btn-xs" id="mx">✕</button></div><div class="modal-b">
   <div class="form" style="margin-bottom:10px"><div><label class="lbl">Priority Date</label><input class="inp" type="date" id="mpd" value="${c.pd || ''}"></div><div><label class="lbl">Ghi chú</label><input class="inp" id="mlb" value="${esc(c.label || '')}"></div></div>
   <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Bước</th><th>Xong</th><th>Ngày</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="hint">Tick “Xong” cho bước đã hoàn thành; nhập ngày (nếu biết) để dự báo chính xác hơn.</p></div>
   <div class="modal-f"><button class="btn" id="mc">Hủy</button><button class="btn btn-primary" id="ms">Lưu</button></div>`);
  $('#mx').onclick = $('#mc').onclick = closeModal;
  $('#ms').onclick = () => {
    const a = cases(), steps = {};
    DATA.steps.forEach(s => { const ck = $(`[data-k="${s.id}"]`).checked, d = $(`[data-d="${s.id}"]`).value; if (d || ck) steps[s.id] = d || true; });
    a[i].steps = steps; a[i].pd = $('#mpd').value; a[i].label = $('#mlb').value; saveCases(a); closeModal(); viewCases();
  };
}

/* ---------- Biểu đồ SVG ---------- */
function lineChart(points) {
  if (points.length < 2) return '<div class="empty">Chưa đủ dữ liệu</div>';
  const W = 900, H = 260, P = { l: 56, r: 34, t: 12, b: 28 };
  const xs = points.map(p => D(p.m + '-01').getTime()), ys = points.map(p => D(p.fad).getTime());
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = v => P.l + (v - x0) / ((x1 - x0) || 1) * (W - P.l - P.r), Y = v => H - P.b - (v - y0) / ((y1 - y0) || 1) * (H - P.t - P.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join('');
  let grid = '';
  for (let k = 0; k <= 4; k++) { const v = y0 + (y1 - y0) * k / 4; grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end" fill="var(--tx3)" font-size="11">${fmtM(new Date(v))}</text>`; }
  for (let k = 0; k <= 5; k++) { const v = x0 + (x1 - x0) * k / 5; grid += `<text x="${X(v)}" y="${H - 8}" text-anchor="middle" fill="var(--tx3)" font-size="11">${fmtM(new Date(v))}</text>`; }
  const dots = points.map((p, i) => `<circle cx="${X(xs[i])}" cy="${Y(ys[i])}" r="3.5" fill="${p.seed ? 'var(--amber)' : 'var(--acc)'}"><title>${p.m}: FAD ${fmt(p.fad)}${p.seed ? ' (ước tính)' : ''}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Final Action Date theo tháng">${grid}<path d="${path}" fill="none" stroke="var(--acc)" stroke-width="2"/>${dots}</svg>`;
}

/* ---------- Các màn hình ---------- */
const seedWarn = () => (DATA.history?.points || []).some(p => p.seed) ? '<div class="warn">⚠ Một số điểm dữ liệu là <b>số ước tính khởi tạo</b> (chấm vàng). Chúng sẽ tự được thay bằng số liệu thật từ Visa Bulletin khi tác vụ cập nhật hằng ngày chạy (GitHub Actions → “Daily data update”). Không dùng số này để ra quyết định.</div>' : '';
function viewHome() {
  const cur = currentFAD(), s = slopes(), vb = DATA['visa-bulletin'], cs = cases();
  const soon = cs.map(c => ({ c, r: roadmap(c)[0] })).filter(x => x.r).sort((a, b) => a.r.md - b.r.md)[0];
  const pg = DATA.pages?.sources || {}, dol = pg.dol_times;
  $('#main').innerHTML = `${seedWarn()}
  <div class="grid g4" style="margin-bottom:14px">
   <div class="kpi" style="--g:var(--blue)"><div class="l">EB3-OW Final Action</div><div class="v">${fmt(cur.fad)}</div><div class="s">Bulletin ${cur.bulletin || '—'}${cur.seed ? ' · ước tính' : ''}</div></div>
   <div class="kpi" style="--g:var(--green)"><div class="l">Tốc độ tiến 5 năm</div><div class="v">${s.med ? (s.med * 30.4).toFixed(1) : '—'} ngày/tháng</div><div class="s">FAD tiến mỗi tháng lịch (trung vị)</div></div>
   <div class="kpi" style="--g:var(--amber)"><div class="l">Hồ sơ đang theo dõi</div><div class="v">${cs.length}</div><div class="s">${soon ? `Gần nhất: ${esc(soon.c.caseNo)} → ${fmt(soon.r.md)}` : 'Chưa có hồ sơ'}</div></div>
   <div class="kpi" style="--g:var(--violet)"><div class="l">Cập nhật dữ liệu</div><div class="v" style="font-size:16px">${vb?.generated ? fmt(vb.generated.slice(0, 10)) : 'Chưa chạy'}</div><div class="s">Bot chạy 05:00 (VN) mỗi ngày</div></div>
  </div>
  <div class="grid g2">
   <div class="card"><div class="card-t">Final Action Date – EB3 Other Workers (5 năm)</div>${lineChart(DATA.history?.points || [])}<p class="hint">Chấm vàng = ước tính khởi tạo; chấm xanh = số liệu thật từ Visa Bulletin.</p></div>
   <div class="card"><div class="card-t">Thông báo mới từ nguồn chính thức</div>${srcList(['nvc_timeframes', 'hcmc', 'hcmc_home', 'dol_times'], 4)}</div>
  </div>`;
}
function srcList(keys, n) {
  const pg = DATA.pages?.sources || {};
  const out = keys.map(k => pg[k]).filter(Boolean).map(s => `<div style="margin-bottom:10px"><b><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></b> ${s.ok ? '<span class="badge b-green">cập nhật ' + fmt((s.fetched || '').slice(0, 10)) + '</span>' : '<span class="badge b-amber">chưa lấy được</span>'}
    ${(s.lines || []).slice(0, n).map(l => `<div class="hint">• ${esc(l)}</div>`).join('')}
    ${(s.links || []).slice(0, n).map(l => `<div>↗ <a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.t)}</a></div>`).join('')}</div>`).join('');
  return out || '<div class="empty">Chưa có dữ liệu – chạy workflow “Daily data update” lần đầu.</div>';
}
function tableFrom(rows) {
  if (!rows?.length) return '<div class="empty">Bảng chính thức sẽ hiện sau lần cập nhật đầu tiên.</div>';
  return `<div class="tbl-wrap"><table class="tbl"><tbody>${rows.map((r, i) => `<tr class="${/other workers/i.test(r[0] || '') ? 'row-amber' : ''}">${r.map(c => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function viewVB() {
  const vb = DATA['visa-bulletin'], pts = (DATA.history?.points || []).slice().reverse();
  $('#main').innerHTML = `${seedWarn()}
  <div class="grid g3" style="margin-bottom:14px">
   <div class="kpi"><div class="l">Final Action (OW)</div><div class="v">${fmt(vb?.ow?.fad)}</div><div class="s">Bulletin ${vb?.bulletin || '—'}</div></div>
   <div class="kpi"><div class="l">Dates for Filing (OW)</div><div class="v">${fmt(vb?.ow?.dff)}</div><div class="s">${vb?.seed ? 'chờ cập nhật' : 'USCIS chọn bảng nào mỗi tháng – xem trang USCIS'}</div></div>
   <div class="kpi"><div class="l">Nguồn</div><div class="v" style="font-size:15px"><a href="${esc(vb?.url)}" target="_blank" rel="noopener">travel.state.gov</a></div><div class="s">Việt Nam thuộc “All Chargeability Areas”</div></div></div>
  <div class="card"><div class="card-t">Lịch sử Final Action Date</div>${lineChart((DATA.history?.points || []))}</div>
  <div class="grid g2"><div class="card"><div class="card-t">Bảng Final Action Dates (EB)</div>${tableFrom(vb?.fad_table)}</div>
  <div class="card"><div class="card-t">Bảng Dates for Filing (EB)</div>${tableFrom(vb?.dff_table)}</div></div>
  <div class="card"><div class="card-t">Dữ liệu từng tháng</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tháng Bulletin</th><th class="num">Final Action Date</th><th>Nguồn</th></tr></thead><tbody>${pts.map(p => `<tr><td>${p.m}</td><td class="num">${p.current ? 'C (Current)' : fmt(p.fad)}</td><td>${p.seed ? '<span class="badge b-amber">ước tính</span>' : '<span class="badge b-green">chính thức</span>'}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function viewInterview() {
  const cs = cases().map(c => ({ c, f: c.pd ? forecastPD(c.pd) : null, r: roadmap(c).find(x => x.s.id === 'interview') }));
  $('#main').innerHTML = `
  <div class="card"><div class="card-t">Lịch phỏng vấn – Tổng Lãnh sự quán Hoa Kỳ tại TP.HCM</div>
   <p class="hint">Lãnh sự quán xếp lịch theo thứ tự Priority Date/Case đã “Documentarily Qualified” và khi còn visa theo Visa Bulletin. Lịch cụ thể của từng hồ sơ được gửi qua email của NVC/CEAC; không có bảng công khai theo từng Case. Dưới đây là thông báo mới nhất bot lấy được từ nguồn chính thức.</p>${srcList(['hcmc', 'hcmc_home', 'iv_process'], 6)}</div>
  <div class="card"><div class="card-t">Ước tính phỏng vấn cho hồ sơ của bạn</div>${cs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Case</th><th>PD</th><th>PD đến hạn</th><th class="num">Phỏng vấn dự kiến (sớm – trung vị – muộn)</th></tr></thead><tbody>${cs.map(x => `<tr><td>${esc(x.c.caseNo)}</td><td>${fmt(x.c.pd)}</td><td>${x.f ? (x.f.current ? '<span class="badge b-green">Đã đến hạn</span>' : fmtM(x.f.med)) : '—'}</td><td class="num">${x.r ? `${fmtM(x.r.lo)} – <b>${fmtM(x.r.md)}</b> – ${fmtM(x.r.hi)}` : 'đã xong'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Thêm hồ sơ ở mục “Hồ sơ của tôi”.</div>'}</div>`;
}
function viewNVC() {
  $('#main').innerHTML = `
  <div class="card"><div class="card-t">Lịch duyệt hồ sơ NVC (National Visa Center)</div>
   <p class="hint">NVC công bố thời gian xử lý hiện hành (tạo case, review tài liệu, xếp lịch). Bot lấy các dòng liên quan từ trang chính thức mỗi ngày.</p>${srcList(['nvc_timeframes'], 12)}</div>
  <div class="card"><div class="card-t">Các mốc NVC cần biết</div><ul class="l">
   <li><b>Case creation:</b> sau khi I-140 được chấp thuận và USCIS chuyển hồ sơ sang NVC (thường vài tuần – vài tháng) → nhận Case number + Invoice ID qua email/thư.</li>
   <li><b>Phí:</b> đóng phí xử lý hồ sơ (Immigrant Visa Application Processing Fee) trên CEAC bằng Invoice ID; đóng đủ mới được xét tiếp.</li>
   <li><b>DS-260 + giấy tờ dân sự:</b> khai DS-260, tải lên CEAC hộ chiếu, giấy khai sinh, lý lịch tư pháp, giấy tờ hôn nhân (nếu có). NVC review thường mất vài tuần – vài tháng cho mỗi lượt.</li>
   <li><b>Documentarily Qualified (DQ):</b> NVC xác nhận đủ hồ sơ; hồ sơ chờ Priority Date đến hạn rồi mới được xếp lịch phỏng vấn.</li>
   <li><b>Thời hạn:</b> không phản hồi/không thao tác trong 1 năm sau khi có visa khả dụng có thể bị chấm dứt (INA 203(g)) – luôn giữ email NVC hoạt động.</li></ul></div>`;
}
function viewDOL() {
  const e = DATA.employers;
  const max = Math.max(1, ...(e?.top || []).map(x => x.certified));
  const yrs = Object.entries(e?.by_year || {}).sort();
  $('#main').innerHTML = `
  <div class="warn">ℹ Bộ Ngoại giao <b>không công bố số visa cấp theo từng hãng</b>. Dashboard dùng số liệu công khai của Bộ Lao động Mỹ: số vị trí <b>PERM được chứng nhận</b> theo chủ lao động, lọc gần đúng nhóm “unskilled” (học vấn ≤ high school, kinh nghiệm ≤ 24 tháng). Đây là chỉ báo quy mô tuyển dụng EB3-OW, chưa phải số visa đã cấp.</div>
  ${e?.status === 'ok' ? `<div class="grid g3" style="margin-bottom:14px"><div class="kpi"><div class="l">PERM certified (unskilled)</div><div class="v">${e.total_rows.toLocaleString('vi-VN')}</div><div class="s">FY gần nhất: ${e.fy}</div></div><div class="kpi"><div class="l">Số hãng</div><div class="v">${e.employers.toLocaleString('vi-VN')}</div></div><div class="kpi"><div class="l">Cập nhật</div><div class="v" style="font-size:16px">${fmt(e.generated.slice(0, 10))}</div></div></div>
  <div class="grid g2"><div class="card"><div class="card-t">Top 20 hãng/xưởng theo số PERM được chứng nhận</div>${e.top.slice(0, 20).map(x => `<div class="bar"><span class="n" title="${esc(x.name)}">${esc(x.name)}</span><i style="width:${Math.max(2, x.certified / max * 55)}%"></i><em>${x.certified}${x.vietnam ? ' · VN ' + x.vietnam : ''}</em></div>`).join('')}</div>
  <div class="card"><div class="card-t">Theo năm quyết định</div>${yrs.map(([y, n]) => `<div class="bar"><span class="n">${y}</span><i style="width:${Math.max(2, n / Math.max(...yrs.map(z => z[1])) * 70)}%"></i><em>${n}</em></div>`).join('')}</div></div>
  <div class="card"><div class="card-t">Bảng chi tiết (Top 50)</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Hãng</th><th class="num">PERM certified</th><th class="num">Quốc tịch VN</th></tr></thead><tbody>${e.top.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}</td><td class="num">${x.certified}</td><td class="num">${x.vietnam}</td></tr>`).join('')}</tbody></table></div></div>`
  : '<div class="card empty">Chưa có dữ liệu hãng. Vào GitHub → Actions → “Daily data update” → Run workflow để nạp lần đầu (bot tải file PERM Disclosure của DOL và tổng hợp).</div>'}
  <div class="card"><div class="card-t">Nguồn tham khảo</div><ul class="l"><li><a target="_blank" rel="noopener" href="https://www.dol.gov/agencies/eta/foreign-labor/performance">DOL OFLC – PERM Disclosure Data</a></li><li><a target="_blank" rel="noopener" href="https://travel.state.gov/content/travel/en/legal/visa-law0/visa-statistics/immigrant-visa-statistics/monthly-immigrant-visa-issuances.html">DOS – Số visa định cư cấp hằng tháng theo Post/Category</a></li></ul>${srcList(['dol_times', 'uscis_times'], 6)}</div>`;
}
function viewGuide() {
  $('#main').innerHTML = `
  <div class="card"><div class="card-t">EB3 Other Workers (Unskilled) là gì?</div><ul class="l">
   <li>Visa định cư theo diện việc làm hạng 3, nhóm “Other Workers”: công việc cần dưới 2 năm đào tạo/kinh nghiệm (nhà máy, đóng gói, xây dựng, chăm sóc, khách sạn…). Hạn ngạch hằng năm nhỏ (khoảng 10.000 visa cho nhóm này sau khi trừ phần dành cho Nacara) nên thường có <b>hàng chờ nhiều năm</b>.</li>
   <li><b>Chủ lao động Mỹ bảo lãnh</b> (không tự nộp được). Người lao động không phải trả phí PERM/luật sư theo quy định của DOL – cảnh giác môi giới thu tiền “bảo đảm visa”.</li></ul></div>
  <div class="card"><div class="card-t">Lộ trình ${DATA.steps.length} bước & ai làm</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>Giai đoạn</th><th>Bước</th><th>Thực hiện</th><th class="num">Thường mất (ngày)</th></tr></thead><tbody>${DATA.steps.map((s, i) => `<tr><td>${i + 1}</td><td>${s.phase}</td><td>${esc(s.name)}</td><td>${esc(s.who)}</td><td class="num">${s.p25}–${s.p75}</td></tr>`).join('')}</tbody></table></div><p class="hint">Thời lượng là ước lượng tham khảo (sửa được trong <code>public/data/steps.json</code>), không phải số chính thức.</p></div>
  <div class="grid g2">
  <div class="card"><div class="card-t">Người nộp đơn cần theo dõi</div><ul class="l">
   <li><b>Priority Date</b> (ngày nộp PERM) so với <b>Final Action Date</b> hằng tháng – đây là mốc quyết định khi nào được phỏng vấn.</li>
   <li><b>Retrogression:</b> FAD có thể lùi lại; hồ sơ có thể phải chờ thêm.</li>
   <li><b>Email & CEAC:</b> NVC liên lạc qua email – kiểm tra spam, luôn cập nhật địa chỉ, giữ Case number & Invoice ID.</li>
   <li><b>Hiệu lực I-140 & việc làm:</b> hãng bảo lãnh còn hoạt động? Đổi/rút/phá sản ảnh hưởng hồ sơ – hỏi luật sư về quyền giữ Priority Date.</li>
   <li><b>Vợ/chồng và con dưới 21 tuổi chưa kết hôn</b> đi cùng (derivative); theo dõi tuổi con (CSPA).</li>
   <li><b>Giấy tờ</b>: hộ chiếu còn hạn ≥ 6 tháng, lý lịch tư pháp, giấy khai sinh/hôn thú, bản dịch; lịch sử cư trú/việc làm khai nhất quán với DS-260.</li>
   <li><b>Sức khỏe & tiêm chủng:</b> khám tại bác sĩ được chỉ định; kết quả có thời hạn.</li>
   <li><b>Phỏng vấn:</b> mang bản gốc, chứng minh công việc, thư mời làm việc; trả lời nhất quán; “221(g)” là yêu cầu bổ sung giấy tờ.</li>
   <li><b>Sau khi có visa:</b> đóng USCIS Immigrant Fee trước khi nhập cảnh; nhập cảnh Mỹ trong hạn ghi trên visa (thường 6 tháng).</li></ul></div>
  <div class="card"><div class="card-t">Rủi ro & lưu ý</div><ul class="l">
   <li><b>Lừa đảo:</b> website/zalo giả mạo NVC, yêu cầu chuyển tiền. NVC không yêu cầu đóng phí ngoài CEAC.</li>
   <li><b>Chi phí chính thức</b> (kiểm tra lại biểu phí hiện hành): phí xử lý NVC, phí USCIS Immigrant Fee, khám sức khỏe, dịch/công chứng giấy tờ.</li>
   <li><b>Gián đoạn:</b> thay đổi chính sách, tạm dừng visa theo quốc gia, hồ sơ bị “administrative processing”.</li>
   <li><b>Thông tin trên website là tham khảo</b> – luôn đối chiếu travel.state.gov, uscis.gov, dol.gov và luật sư di trú.</li></ul></div></div>
  <div class="card"><div class="card-t">Liên kết chính thức</div><ul class="l">
   <li><a target="_blank" rel="noopener" href="https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin.html">Visa Bulletin</a></li>
   <li><a target="_blank" rel="noopener" href="${CEAC}">CEAC – kiểm tra trạng thái Immigrant Visa</a></li>
   <li><a target="_blank" rel="noopener" href="https://travel.state.gov/content/travel/en/us-visas/immigrate/nvc-timeframes.html">NVC timeframes</a></li>
   <li><a target="_blank" rel="noopener" href="https://egov.uscis.gov/processing-times/">USCIS processing times</a> · <a target="_blank" rel="noopener" href="https://flag.dol.gov/processingtimes">DOL processing times</a></li>
   <li><a target="_blank" rel="noopener" href="https://vn.usembassy.gov/">Đại sứ quán/TLSQ Hoa Kỳ tại Việt Nam</a></li></ul></div>`;
}

/* ---------- Khung ---------- */
const VIEWS = { home: ['◧', 'Tổng quan', viewHome], cases: ['☑', 'Hồ sơ của tôi', viewCases], vb: ['📅', 'Visa Bulletin', viewVB], iv: ['🎙', 'Lịch phỏng vấn HCMC', viewInterview], nvc: ['🗂', 'Lịch duyệt NVC', viewNVC], dol: ['📊', 'Dashboard hãng', viewDOL], guide: ['ℹ', 'Hướng dẫn EB3', viewGuide] };
function route() {
  const k = (location.hash.slice(1) in VIEWS) ? location.hash.slice(1) : 'home';
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.k === k));
  $('#title').textContent = VIEWS[k][1]; VIEWS[k][2](); $('#sidebar').classList.remove('open'); window.scrollTo(0, 0);
}
function openModal(h) { $('#modal').innerHTML = h; $('#ov').classList.add('on'); }
function closeModal() { $('#ov').classList.remove('on'); }
function toast(m) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 3500); }
(async function init() {
  $('#nav').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<button class="nav-item" data-k="${k}"><span>${v[0]}</span>${v[1]}</button>`).join('');
  $('#nav').onclick = e => { const b = e.target.closest('.nav-item'); if (b) location.hash = b.dataset.k; };
  $('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
  $('#themeBtn').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('eb3.theme', t); };
  $('#ov').onclick = e => { if (e.target.id === 'ov') closeModal(); };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { });
  let dip; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); dip = e; $('#installBtn').style.display = ''; });
  $('#installBtn').onclick = async () => { if (dip) { dip.prompt(); await dip.userChoice; dip = null; $('#installBtn').style.display = 'none'; } };
  const ios = /iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone;
  if (ios && !store.get('iosHint', false)) { store.set('iosHint', true); toast('iPhone: bấm nút Chia sẻ → “Thêm vào Màn hình chính” để cài app'); }
  await load();
  const g = DATA.pages?.generated || DATA['visa-bulletin']?.generated;
  $('#fresh').textContent = g ? 'Dữ liệu: ' + fmt(g.slice(0, 10)) : 'Dữ liệu khởi tạo';
  window.addEventListener('hashchange', route); route();
})();
