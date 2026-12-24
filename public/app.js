'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 864e5;
let LANG = (() => { try { const l = localStorage.getItem('eb3.lang'); if (l) return l; } catch { } return /^vi/i.test(navigator.language || '') ? 'vi' : 'en'; })();
const _ = (vi, en) => LANG === 'vi' ? vi : en;
const D = s => { if (!s) return null; const m = /^(\d{4})-\d{2}(-\d{2})?/.exec(s); if (!m || +m[1] < 1990 || +m[1] > 2100) return null; const d = new Date(s + (s.length === 10 ? 'T00:00:00Z' : '')); return isNaN(d) ? null : d; };
const nf = n => Number(n).toLocaleString(LANG === 'vi' ? 'vi-VN' : 'en-US');
const dateOk = s => !s || (D(s) && D(s) <= new Date(Date.now() + 864e5));
const DB = s => { if (!s) return null; const m = /^(\d{4})-\d{2}-\d{2}$/.exec(s); if (!m || +m[1] < 1900 || +m[1] > 2100) return null; const d = new Date(s + 'T00:00:00Z'); return isNaN(d) ? null : d; };
const MIN_D = '2000-01-01', maxD = () => new Date().toISOString().slice(0, 10);
const iso = d => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(d.getTime() + n * DAY);
const fmt = s => { const d = typeof s === 'string' ? D(s) : s; if (!d || isNaN(d)) return '—'; return LANG === 'vi' ? `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}` : d.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }); };
const fmtM = d => { if (!d || isNaN(d)) return '—'; return LANG === 'vi' ? `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}` : d.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short' }); };
const sName = s => LANG === 'vi' ? s.name : (s.name_en || s.name);
const sWho = s => LANG === 'vi' ? s.who : (s.who_en || s.who);
const PH = new Proxy({}, { get: (_t, k) => k === 'US' ? _('Mỹ', 'USA') : k });
function glossCard(key) {
  const g = GLOSS[key]?.[LANG]; if (!g) return '';
  return `<div class="card"><div class="card-t"><span style="color:var(--acc)">ⓘ</span> ${esc(g.title)}</div><p class="note" style="margin:0 0 8px">${esc(g.intro)}</p>
  <div class="gloss">${g.items.map(i => `<div><b>${esc(i.term)}</b><div class="hint">${esc(i.def)}</div></div>`).join('')}</div>
  <p class="note" style="margin:10px 0 0">${esc(g.src)} ${g.links.map(l => `<a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(l.label)} ↗</a>`).join(' · ')}</p></div>`;
}
const today = () => D(iso(new Date()));
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('eb3.' + k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem('eb3.' + k, JSON.stringify(v)) };
const CEAC = 'https://ceac.state.gov/ceacstattracker/status.aspx?App=IV';

let DATA = {};
async function load() {
  const names = ['steps', 'history', 'visa-bulletin', 'pages', 'employers'];
  const res = await Promise.all(names.map(n => fetch(`data/${n}.json?_=${Math.floor(Date.now() / 36e5)}`).then(r => r.json()).catch(() => null)));
  names.forEach((n, i) => DATA[n] = res[i]);
  DATA.steps = (DATA.steps?.steps) || [];
  applyManualVB();
}
// Nhập tay từ Visa Bulletin chính thức (khi bot không lấy được vì travel.state.gov chặn truy cập tự động)
const vbManual = () => { try { return JSON.parse(localStorage.getItem('eb3.vbManual')); } catch { return null; } };
function applyManualVB() {
  const m = vbManual(), vb = DATA['visa-bulletin']; if (!m || !vb) return;
  if (vb.seed || !vb.bulletin || m.bulletin >= vb.bulletin) {
    DATA['visa-bulletin'] = { ...vb, seed: false, manual: true, bulletin: m.bulletin, ow: { fad: m.fad, dff: m.dff }, fad_table: [], dff_table: [] };
    const h = DATA.history || (DATA.history = { points: [] }); h.points = (h.points || []).filter(p => p.m !== m.bulletin);
    if (D(m.fad)) h.points.push({ m: m.bulletin, fad: m.fad });
    h.points.sort((a, b) => a.m.localeCompare(b.m));
  }
}
const parseVbIn = v => { v = (v || '').trim().toUpperCase(); if (!v) return ''; if (v === 'C' || v === 'U') return v; let m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(v); if (m) v = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return D(v) && v.length === 10 ? v : null; };
const MONTHS_EN = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
function vbLinkCard() {
  const now = new Date(), base = 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin';
  const mk = k => { const d = new Date(now.getFullYear(), now.getMonth() + k, 1), y = d.getFullYear(), mi = d.getMonth(), fy = mi >= 9 ? y + 1 : y;
    return { label: (LANG === 'vi' ? `Tháng ${mi + 1}/${y}` : `${MONTHS_EN[mi][0].toUpperCase() + MONTHS_EN[mi].slice(1)} ${y}`), url: `${base}/${fy}/visa-bulletin-for-${MONTHS_EN[mi]}-${y}.html` }; };
  const L = (u, t) => `<a class="btn btn-xs" href="${u}" target="_blank" rel="noopener">${t} ↗</a>`;
  return `<div class="card"><div class="card-t">🔗 ${_('Tra cứu trực tiếp trên trang chính thức', 'Look it up on the official site')}</div>
   <p class="hint">${_('Link được tạo tự động theo tháng hiện tại. Nếu tháng sau chưa có bản tin, trang sẽ báo không tìm thấy – hãy dùng trang tổng hợp.', 'Links follow the current month automatically. If next month’s bulletin is not out yet the page will show “not found” – use the index page.')}</p>
   <div class="emp-links">${L(mk(0).url, '📅 Visa Bulletin ' + mk(0).label)}${L(mk(1).url, '📅 Visa Bulletin ' + mk(1).label)}${L(base + '.html', '📚 ' + _('Tất cả Visa Bulletin', 'All Visa Bulletins'))}${L('https://www.uscis.gov/green-card/green-card-processes-and-procedures/visa-availability-priority-dates', '🏛 ' + _('USCIS: dùng Bảng A hay B', 'USCIS: Chart A or B'))}${L('https://ceac.state.gov/CEACStatTracker/Status.aspx?App=IV', '🔎 CEAC ' + _('(tra Case number)', '(Case number lookup)'))}${L('https://travel.state.gov/content/travel/en/us-visas/immigrate/nvc-timeframes.html', '⏱ NVC timeframes')}${L('https://vn.usembassy.gov/visas/', '🇻🇳 ' + _('TLSQ Mỹ tại Việt Nam', 'U.S. Mission Vietnam'))}</div>
   <p class="hint" style="margin-top:6px">${_('Cách đọc: hàng “Other Workers” (EB3), cột “All Chargeability Areas”. Bảng A = Final Action Dates, Bảng B = Dates for Filing.', 'How to read: row “Other Workers” (EB3), column “All Chargeability Areas”. Chart A = Final Action Dates, Chart B = Dates for Filing.')}</p></div>`;
}
// Dán toàn bộ nội dung trang Visa Bulletin (Ctrl+A, Ctrl+C) → tự tách tháng, Bảng A, Bảng B cho hàng Other Workers / All Chargeability
function parseVbPaste(txt) {
  const t = (txt || '').replace(/\u00a0/g, ' '), MN = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const mm = /Visa\s+Bulletin\s+For\s+([A-Za-z]+)\s+(\d{4})/i.exec(t); let bulletin = '';
  if (mm) { const i = MONTHS_EN.indexOf(mm[1].toLowerCase()); if (i >= 0) bulletin = `${mm[2]}-${String(i + 1).padStart(2, '0')}`; }
  const val = rx => { for (const m of t.matchAll(rx)) { const seg = t.slice(m.index, m.index + 2500), o = /Other\s+Workers[^\dA-Za-z]{0,20}(\d{2}[A-Z]{3}\d{2,4}|C|U)\b/i.exec(seg); if (o) return o[1].toUpperCase(); } return ''; };
  const conv = v => { const m = /^(\d{2})([A-Z]{3})(\d{2,4})$/.exec(v); if (!m) return v; const mo = MN.indexOf(m[2]); if (mo < 0) return ''; const y = m[3].length === 2 ? 2000 + +m[3] : +m[3]; return `${y}-${String(mo + 1).padStart(2, '0')}-${m[1]}`; };
  return { bulletin, fad: conv(val(/FINAL\s+ACTION\s+DATES\s+FOR\s+EMPLOYMENT/gi)), dff: conv(val(/DATES\s+FOR\s+FILING\s+(OF\s+)?EMPLOYMENT/gi)) };
}
function vbManualForm(vb) {
  const m = vbManual() || {};
  return `<div class="card"><div class="card-t">✍ ${_('Nhập tay từ Visa Bulletin chính thức', 'Enter from the official Visa Bulletin')}</div>
   <p class="hint">${_('Trang travel.state.gov chặn truy cập tự động (lỗi 403) nên bot chưa tự lấy được. Anh/chị mở Visa Bulletin tháng này trên travel.state.gov, tìm hàng “Other Workers” (EB3), cột “All Chargeability Areas” rồi nhập hai ngày vào đây (Bảng A = Final Action Dates, Bảng B = Dates for Filing). Dữ liệu lưu trong trình duyệt và được dùng cho toàn bộ dự báo.', 'travel.state.gov blocks automated access (HTTP 403), so the bot cannot fetch it. Open this month’s Visa Bulletin on travel.state.gov, find the “Other Workers” (EB3) row, “All Chargeability Areas” column, and enter both dates here (Chart A = Final Action Dates, Chart B = Dates for Filing). Saved in your browser and used for all forecasts.')}</p>
   <details style="margin-bottom:8px"><summary style="cursor:pointer;color:var(--acc);font-weight:700" class="hint">${_('⚡ Cách nhanh: dán cả trang (Ctrl+A, Ctrl+C trên travel.state.gov rồi Ctrl+V vào đây)', '⚡ Quick way: paste the whole page (Ctrl+A, Ctrl+C on travel.state.gov, then Ctrl+V here)')}</summary><textarea class="inp" id="vbp" rows="4" style="width:100%;margin-top:6px" placeholder="${_('Dán nội dung trang Visa Bulletin tại đây…', 'Paste the Visa Bulletin page text here…')}"></textarea><div class="hint" id="vbpr"></div></details>
   <div class="form"><div><label class="lbl">${_('Tháng Bulletin', 'Bulletin month')}</label><input class="inp" type="month" id="vbm" value="${esc(m.bulletin || vb?.bulletin || '')}"></div>
   <div><label class="lbl">${_('Bảng A – Final Action Date', 'Chart A – Final Action Date')}</label><input class="inp" id="vbf" placeholder="dd/mm/yyyy | C | U" value="${m.fad ? (D(m.fad) ? esc(fmt(m.fad)) : esc(m.fad)) : ''}"></div>
   <div><label class="lbl">${_('Bảng B – Dates for Filing', 'Chart B – Dates for Filing')}</label><input class="inp" id="vbd" placeholder="dd/mm/yyyy | C | U" value="${m.dff ? (D(m.dff) ? esc(fmt(m.dff)) : esc(m.dff)) : ''}"></div>
   <div><button class="btn btn-primary" id="vbs" style="width:100%">${_('Lưu', 'Save')}</button> ${m.bulletin ? `<button class="btn btn-xs" id="vbx">${_('Xóa', 'Clear')}</button>` : ''}</div></div></div>`;
}
function bindVbManual() {
  const sv = $('#vbs'); if (!sv) return;
  sv.onclick = () => {
    const b = $('#vbm').value, f = parseVbIn($('#vbf').value), d = parseVbIn($('#vbd').value);
    if (!b) return toast(_('Chọn tháng Bulletin', 'Pick the bulletin month'));
    if (f === null || d === null || (!f && !d)) return toast(_('Nhập ngày dạng dd/mm/yyyy (hoặc C / U)', 'Enter dates as dd/mm/yyyy (or C / U)'));
    localStorage.setItem('eb3.vbManual', JSON.stringify({ bulletin: b, fad: f, dff: d })); location.reload();
  };
  $('#vbp').oninput = e => { const r = parseVbPaste(e.target.value), ok = r.fad || r.dff;
    $('#vbpr').innerHTML = ok ? `✔ ${_('Đã nhận', 'Detected')}: ${r.bulletin || '?'} · A: <b>${r.fad ? (D(r.fad) ? fmt(r.fad) : r.fad) : '—'}</b> · B: <b>${r.dff ? (D(r.dff) ? fmt(r.dff) : r.dff) : '—'}</b> — ${_('bấm Lưu', 'press Save')}` : _('Chưa nhận ra hàng “Other Workers” – hãy dán đủ trang.', 'Could not find the “Other Workers” row – paste the full page.');
    if (r.bulletin) $('#vbm').value = r.bulletin; if (r.fad) $('#vbf').value = D(r.fad) ? fmt(r.fad) : r.fad; if (r.dff) $('#vbd').value = D(r.dff) ? fmt(r.dff) : r.dff; };
  const x = $('#vbx'); if (x) x.onclick = () => { localStorage.removeItem('eb3.vbManual'); location.reload(); };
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


/* ---------- Icon từng bước + tiến trình ---------- */
const ICON = {
  pwd: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
  recruit: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  perm_filed: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M16 13H8M16 17H8M10 9H8"/>',
  perm_cert: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  i140_filed: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4z"/>',
  i140_appr: '<circle cx="12" cy="12" r="10"/><path d="m8 12 3 3 5-6"/>',
  nvc_case: '<path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>',
  nvc_fee_ds260: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20M6 15h4"/>',
  nvc_dq: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="m9 14 2 2 4-4"/>',
  pd_current: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/><path d="m9 16 2 2 4-4"/>',
  medical: '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7z"/><path d="M3.22 12H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
  interview: '<rect x="9" y="2" width="6" height="11" rx="3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v3"/>',
  issued: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M14 10h4M14 14h4"/>',
  entry: '<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>'
};
const svgIcon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id] || '<circle cx="12" cy="12" r="3"/>'}</svg>`;
const PHC = { DOL: 'var(--violet)', USCIS: '#818cf8', NVC: 'var(--blue)', HCMC: 'var(--green)', US: 'var(--amber)' };
function stepper(c, st) {
  const S = DATA.steps, phases = [...new Set(S.map(x => x.phase))];
  const eta = {}; try { roadmap(c).forEach(r => { eta[r.s.id] = r; }); } catch (e) {}
  return `<div class="rail">${phases.map(ph => {
    const items = S.map((x, i) => ({ x, i })).filter(o => o.x.phase === ph), done = items.filter(o => o.i < st.cur).length;
    return `<div class="ph-col" style="--pc:${PHC[ph]}"><div class="ph-h"><b>${PH[ph]}</b><span>${done}/${items.length}</span></div><div class="ph-bar"><i style="width:${done / items.length * 100}%"></i></div>
    ${items.map(({ x, i }) => { const cls = i < st.cur ? 'done' : i === st.cur ? 'cur' : '', d = c.steps?.[x.id];
      return `<div class="stp ${cls}" title="${esc(sWho(x))}"><div class="ico">${svgIcon(x.id)}${i < st.cur ? '<em>✓</em>' : ''}</div><div class="tx"><small>${_('Bước', 'Step')} ${i + 1}</small><div>${esc(sName(x))}</div>${d && d !== true ? `<time>${_('Thực tế', 'Actual')}: ${fmt(d)}</time>` : (d === true ? `<time class="nodate">${_('Đã xong (chưa có ngày)', 'Done (no date)')}</time>` : (i >= st.cur && eta[x.id] ? `<time class="eta" title="${_('Ngày dự báo (trung vị)', 'Forecast date (median)')}">${_('Dự báo', 'Forecast')}: ${fmt(eta[x.id].md)}</time>` : ''))}${i === st.cur ? `<span class="here">${_('Bạn đang ở đây', 'You are here')}</span>` : ''}</div></div>`; }).join('')}</div>`;
  }).join('')}</div>`;
}

/* ---------- Hồ sơ ---------- */
const cases = () => store.get('cases', []);
// Priority Date (EB3) = ngày nộp PERM. Ưu tiên PD người dùng nhập (nếu hợp lệ), không có thì lấy ngày bước 3
const pdOf = c => D(c.pd) ? c.pd : (D(c.steps?.perm_filed) ? c.steps.perm_filed : '');
const pdSrc = c => D(c.pd) ? (c.steps?.perm_filed && c.steps.perm_filed !== c.pd && D(c.steps.perm_filed) ? 'diff' : 'own') : (D(c.steps?.perm_filed) ? 'perm' : '');
const saveCases = c => { store.set('cases', c); if (typeof renderFresh === 'function') renderFresh(); };
const cTitle = c => c.label || c.caseNo || '—';
function stepState(c) {
  const S = DATA.steps; const done = S.map(s => c.steps?.[s.id]);
  let last = -1; done.forEach((d, i) => { if (d) last = i; });   // bước hiện tại = ngay sau bước xa nhất đã xong (bước trước đó coi như đã qua)
  const cur = last + 1;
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
    if (s.special === 'forecast' && pdOf(c)) {
      const f = forecastPD(pdOf(c));
      if (f) {
        if (f.current) { note = _('PD đã đến hạn theo Visa Bulletin', 'PD is current per the Visa Bulletin'); }
        else { if (f.opt) lo = mx(lo, f.opt); if (f.med) md = mx(md, f.med); if (f.pes) hi = mx(hi, f.pes); note = _('theo xu hướng ngày chốt cấp visa (FAD) 5 năm', 'based on the 5-year Final Action Date trend'); }
      }
    }
    out.push({ s, i, lo: new Date(Math.min(lo, md)), md, hi: new Date(Math.max(hi, md)), note });
  }
  return out;
}
const pr = x => x == null ? '—' : (x * 30.4).toFixed(1);
/* Biểu đồ lịch sử 5 năm + đường dự báo tới Priority Date */
function projChart(points, pdStr, f) {
  if (points.length < 2) return '';
  const W = 900, H = 270, P = { l: 64, r: 24, t: 34, b: 28 };
  const pd = D(pdStr).getTime();
  const hx = points.map(p => D(p.m + '-01').getTime()), hy = points.map(p => D(p.fad).getTime());
  const base = hx[hx.length - 1];
  const etas = f && !f.current ? [f.opt, f.med, f.pes].filter(Boolean).map(Number) : [];
  const x0 = Math.min(...hx), x1 = Math.max(...hx, ...etas), y0 = Math.min(...hy), y1 = Math.max(...hy, pd);
  const X = v => P.l + (v - x0) / ((x1 - x0) || 1) * (W - P.l - P.r), Y = v => H - P.b - (v - y0) / ((y1 - y0) || 1) * (H - P.t - P.b);
  let g = '';
  for (let k = 0; k <= 4; k++) { const v = y0 + (y1 - y0) * k / 4; g += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end" fill="var(--tx3)" font-size="11">${fmtM(new Date(v))}</text>`; }
  for (let k = 0; k <= 5; k++) { const v = x0 + (x1 - x0) * k / 5; g += `<text x="${X(v)}" y="${H - 8}" text-anchor="middle" fill="var(--tx3)" font-size="11">${fmtM(new Date(v))}</text>`; }
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(hx[i]).toFixed(1)},${Y(hy[i]).toFixed(1)}`).join('');
  const lastY = hy[hy.length - 1];
  const proj = [[f?.opt, 'var(--green)'], [f?.med, 'var(--acc)'], [f?.pes, 'var(--amber)']].filter(x => x[0] && !f.current).map(([e, col]) => `<line x1="${X(base)}" y1="${Y(lastY)}" x2="${X(+e)}" y2="${Y(pd)}" stroke="${col}" stroke-width="2" stroke-dasharray="6 5"/><circle cx="${X(+e)}" cy="${Y(pd)}" r="4" fill="${col}"/>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(_('Lịch sử ngày chốt cấp visa (FAD) và dự báo', 'Final Action Date history and projection'))}">${g}
  <line x1="${P.l}" x2="${W - P.r}" y1="${Y(pd)}" y2="${Y(pd)}" stroke="var(--red)" stroke-dasharray="2 4"/><rect x="${P.l + 8}" y="${Y(pd) - 22}" width="150" height="18" rx="4" fill="var(--panel)" stroke="var(--red)" stroke-width=".8"/><text x="${P.l + 16}" y="${Y(pd) - 9}" fill="var(--red)" font-size="11" font-weight="700">Priority Date ${fmt(pdStr)}</text>
  <path d="${path}" fill="none" stroke="var(--acc)" stroke-width="2"/>${points.map((p, i) => `<circle cx="${X(hx[i])}" cy="${Y(hy[i])}" r="3" fill="${p.seed ? 'var(--amber)' : 'var(--acc)'}"/>`).join('')}${proj}</svg>`;
}
function interviewBlock(c, st, idx) {
  const S = DATA.steps, iStep = S.findIndex(s => s.id === 'interview');
  if (st.done[iStep]) return `<div class="fc"><div class="card-t">🎙 ${_('Phỏng vấn', 'Interview')}</div><span class="badge b-green">${_('Đã hoàn thành bước phỏng vấn', 'Interview step completed')}</span></div>`;
  if (!pdOf(c)) return `<div class="fc"><div class="card-t">🎙 ${_('Dự báo ngày phỏng vấn', 'Interview date forecast')}</div><p class="hint" style="margin:0">${c.pd ? _('Priority Date đang lưu không hợp lệ (năm phải từ 1990 đến nay). ', 'The saved Priority Date is invalid (year must be 1990 or later). ') : ''}${_('Nhập Priority Date (ghi trên thông báo chấp thuận I-140) để dự báo dựa trên lịch sử Visa Bulletin 5 năm.', 'Enter the Priority Date (shown on the I-140 approval notice) to get a forecast based on 5 years of Visa Bulletin history.')} <button class="btn btn-xs" data-act="edit">${_('Nhập ngay', 'Add now')}</button></p></div>`;
  const PDV = pdOf(c), f = forecastPD(PDV), r = roadmap(c).find(x => x.s.id === 'interview'), sl = slopes(), pts = DATA.history?.points || [];
  const sched = S[iStep];
  return `<div class="fc"><div class="card-t">🎙 ${_('Dự báo ngày phỏng vấn tại TP.HCM', 'Interview date forecast – Ho Chi Minh City')}</div>
   <div style="display:flex;flex-wrap:wrap;gap:18px;align-items:center">
    <div><div class="lbl">${_('Trung vị', 'Median')}</div><div style="font-size:24px;font-weight:700;color:var(--tx1)">${fmtM(r?.md)}</div></div>
    <div><div class="lbl">${_('Khoảng dự kiến', 'Expected range')}</div><div style="font-size:16px;font-weight:700;color:var(--tx1)">${fmtM(r?.lo)} – ${fmtM(r?.hi)}</div></div>
    <div>${f.current ? `<span class="badge b-green">${_('PD đã đến hạn', 'PD is current')}</span>` : `<span class="badge b-amber" title="${esc(_('Số ngày mà ngày chốt cấp visa (FAD) còn phải tiến thêm để chạm tới Priority Date của bạn', 'How many days the Final Action Date still has to advance to reach your Priority Date'))}">${_('Còn cách ngày chốt cấp visa (FAD)', 'Still')} ${nf(Math.round(f.gap))} ${_('ngày', 'days from the Final Action Date')}</span>`}</div></div>
   <details class="fad-help"><summary>${_('FAD là gì? Cách đọc dự báo này', 'What is the FAD? How to read this forecast')}</summary>
    <p><b>FAD = Final Action Date</b> (${_('“Ngày chốt cấp visa”, Bảng A trong Visa Bulletin', '“the visa cut-off date”, Chart A in the Visa Bulletin')}). ${_('Mỗi tháng Bộ Ngoại giao Mỹ công bố một ngày; hồ sơ có <b>Priority Date sớm hơn hoặc bằng</b> ngày đó mới đến lượt được phỏng vấn và cấp visa.', 'Each month the U.S. State Dept. publishes one date; only cases whose <b>Priority Date is on or before</b> it get their turn for an interview and visa.')}</p>
    <p>${_('<b>Ví dụ với hồ sơ này:</b> ngày chốt cấp visa (FAD) hiện là', '<b>Example for this case:</b> the Final Action Date is now')} <b>${fmt(f.cur.fad)}</b>${_(', Priority Date của bạn là', ' and your Priority Date is')} <b>${fmt(PDV)}</b>. ${f.current ? _('Priority Date của bạn sớm hơn nên đã đến lượt.', 'Your Priority Date is earlier, so your turn has come.') : _('Ngày chốt còn phải tiến thêm', 'The cut-off still has to move forward by')} ${f.current ? '' : '<b>' + nf(Math.round(f.gap)) + '</b> ' + _('ngày nữa mới chạm tới ngày của bạn. Mỗi tháng nó thường tiến khoảng', 'more days to reach yours. It usually advances about') + ' ' + pr(sl.med) + ' ' + _('ngày, nên cần khoảng', 'days a month, so roughly') + ' ' + (sl.med > 0 ? nf(Math.round(f.gap / (sl.med * 30.4))) : '—') + ' ' + _('tháng.', 'months.')}</p>
    <p class="hint">${_('Đường chấm đỏ trên biểu đồ là Priority Date của bạn; đường xanh là lịch sử ngày chốt cấp visa (FAD); 3 đường nét đứt là dự báo lạc quan / trung vị / bi quan khi chạm tới đường đỏ.', 'The red dotted line on the chart is your Priority Date; the blue line is the Final Action Date history; the 3 dashed lines project optimistic / median / pessimistic when it reaches the red line.')}</p></details>
   ${projChart(pts, PDV, f)}
   <ul class="l hint"><li>${_('Ngày chốt cấp visa (FAD) hiện tại', 'Current Final Action Date')}: <b>${fmt(f.cur.fad)}</b> (Bulletin ${f.cur.bulletin || '—'}${f.cur.seed ? _(' · ước tính', ' · estimate') : ''}); Priority Date: <b>${fmt(PDV)}</b></li>
   <li>${_('Tốc độ tiến của FAD trong', 'FAD pace over')} ${pts.length} ${_('điểm Visa Bulletin', 'Visa Bulletin data points')} (${pts.length ? pts[0].m + ' → ' + pts[pts.length - 1].m : '—'}): ${_('trung vị', 'median')} <b>${pr(sl.med)}</b> ${_('ngày/tháng', 'days/month')} (${pr(sl.p25)}–${pr(sl.p75)})</li>
   <li>${f.current ? _('PD đã đến hạn nên thời điểm phỏng vấn phụ thuộc vào tiến độ NVC (DQ) và lịch của Lãnh sự quán.', 'The PD is current, so timing depends on NVC progress (DQ) and the consulate’s calendar.') : `${_('Dự kiến PD đến hạn', 'Expected PD current')}: ${fmtM(f.opt)} / <b>${fmtM(f.med)}</b> / ${fmtM(f.pes)} (${_('lạc quan / trung vị / bi quan', 'optimistic / median / pessimistic')})`}</li>
   <li>${_('Cộng thêm thời gian NVC xếp lịch, khám sức khỏe và Lãnh sự quán gửi thông báo', 'Plus time for NVC scheduling, the medical exam and the consulate’s notice')} (${nf(sched.p25)}–${nf(sched.p75)} ${_('ngày', 'days')}).</li></ul>
   <p class="note" style="margin:6px 0 0">${_('Đây là ước tính thống kê, không phải cam kết. Visa Bulletin có thể lùi (retrogression), đứng yên hoặc tiến nhanh; lịch thật do NVC/Lãnh sự quán thông báo.', 'This is a statistical estimate, not a promise. The Visa Bulletin can retrogress, stall or jump; the real date is set by NVC / the consulate.')}</p></div>`;
}
const normUrl = u => { u = (u || '').trim(); if (!u) return ''; if (!/^https?:\/\//i.test(u)) u = 'https://' + u; try { const x = new URL(u); return /\./.test(x.hostname) ? x.href : ''; } catch { return ''; } };
let EMPIDX;   // chỉ mục PERM theo hãng, tải khi cần
const nrm = n => String(n || '').toUpperCase().replace(/[.,'"&]/g, ' ').replace(/\b(INC|LLC|L L C|CORP|CORPORATION|CO|COMPANY|LTD|LP|LLP|THE)\b/g, ' ').replace(/\s+/g, ' ').trim();
async function empStats(name) {
  if (EMPIDX === undefined) { try { const r = await fetch('/data/employer-index.json'); EMPIDX = r.ok ? await r.json() : null; } catch { EMPIDX = null; } }
  if (!EMPIDX?.list) return null;
  const k = nrm(name); if (!k) return null;
  const hit = EMPIDX.list.filter(e => nrm(e.n) === k);
  let near = hit.length ? [] : EMPIDX.list.filter(e => nrm(e.n).includes(k) || (nrm(e.n).length > 8 && k.includes(nrm(e.n)))).slice(0, 3), approx = false;
  if (!hit.length && near.length === 1) { hit.push(near[0]); near = []; approx = true; }
  const sum = (list, f) => list.reduce((a, e) => a + Object.entries(e[f]).reduce((x, [, v]) => x + v, 0), 0);
  const byFy = f => [...new Set(EMPIDX.fys || [])].sort().map(y => [y, hit.reduce((a, e) => a + (e[f][y] || 0), 0)]);
  const aFy = [...new Set(hit.flatMap(e => Object.keys(e.a || {})))].sort().map(y => [y, hit.reduce((a, e) => a + ((e.a || {})[y] || 0), 0)]);
  return { aFy, approx, matched: hit.map(e => e.n).join('; '), fys: EMPIDX.fys, hit: hit.length, near: near.map(e => e.n), t: sum(hit, 't'), v: sum(hit, 'v'), tFy: byFy('t'), vFy: byFy('v'), gen: EMPIDX.generated };
}
function empBlock(c) {
  const host = c.employerUrl ? new URL(c.employerUrl).hostname : '';
  if (!c.employer && !c.employerUrl) return `<div class="emp"><div class="hint">🏭 ${_('Chưa nhập hãng bảo trợ.', 'No sponsoring employer yet.')} <button class="btn btn-xs" data-act="edit">+ ${_('Thêm hãng & website', 'Add employer & website')}</button></div></div>`;
  const nm = encodeURIComponent(c.employer || host), L = (u, t) => `<a class="btn btn-xs" href="${u}" target="_blank" rel="noopener">${t}</a>`;
  return `<div class="emp" data-url="${esc(c.employerUrl || '')}" data-name="${esc(c.employer || '')}"><div class="card-t" style="margin-bottom:4px">🏭 ${_('Tình hình hãng bảo trợ', 'Sponsoring employer status')}: <b>${esc(c.employer || host)}</b> <button class="btn btn-xs" data-act="edit" style="margin-left:auto">✎ ${_('Sửa', 'Edit')}</button></div>
   <div class="emp-verdict"></div>
   <div class="emp-stats hint" data-name="${esc(c.employer || '')}">${c.employer ? _('Đang tra số liệu PERM của hãng…', 'Looking up PERM figures…') : ''}</div>
   <div class="emp-info hint">${_('Đang đọc website và tin tức…', 'Reading website and news…')}</div>
   <div class="emp-news"></div>
   <div class="hint" style="margin:6px 0 4px">${_('Tra cứu nguồn chính thức (nên đối chiếu khi cần chắc chắn):', 'Official sources (cross-check when you need certainty):')}</div>
   <div class="emp-links">${c.employerUrl ? L(esc(c.employerUrl), '🌐 ' + esc(host)) : ''}${L('https://opencorporates.com/companies?q=' + nm, '🏛 ' + _('Đăng ký kinh doanh (OpenCorporates)', 'Business registry (OpenCorporates)'))}${L('https://www.google.com/search?q=' + encodeURIComponent((c.employer || host) + ' Secretary of State business search'), '📋 ' + _('Secretary of State của bang', 'State Secretary of State'))}${L('https://www.courtlistener.com/?type=r&q=' + nm, '⚖ ' + _('Tra phá sản (CourtListener)', 'Bankruptcy search (CourtListener)'))}${L('https://news.google.com/search?q=' + encodeURIComponent('"' + (c.employer || host) + '"'), '📰 ' + _('Tin mới về hãng', 'Latest news'))}</div></div>`;
}
async function hydrateStats() {
  for (const el of document.querySelectorAll('.emp-stats[data-name]')) {
    const nm = el.dataset.name; if (!nm) continue;
    const s = await empStats(nm);
    if (!s) { el.innerHTML = _('Chưa có chỉ mục PERM theo hãng (chạy workflow “Daily data update” với perm=1 để tạo).', 'PERM index not built yet (run the “Daily data update” workflow with perm=1).'); continue; }
    const row = a => a.map(([y, n]) => `FY${y}: <b>${n}</b>`).join(' · ');
    el.innerHTML = (s.hit && !s.t && !s.v && s.aFy.length) ? `${_('Hãng có PERM được chứng nhận gần đây (mọi loại hồ sơ):', 'Employer has recent certified PERM (all case types):')} ${row(s.aFy)}` : s.hit ? `${s.approx ? `<div class="note">${_('Khớp gần đúng với', 'Approximate match:')} <b>${esc(s.matched)}</b> — ${_('kiểm tra đúng hãng', 'please confirm it is the same employer')}</div>` : ''}<div>📊 <b>${_('PERM được DOL chứng nhận (xấp xỉ EB3-OW)', 'DOL-certified PERM (≈EB3-OW)')}</b>: ${_('tổng', 'total')} <b>${nf(s.t)}</b> · ${_('người lao động Việt Nam', 'Vietnamese workers')} <b>${nf(s.v)}</b></div><div>${_('Theo năm tài khóa', 'By fiscal year')} — ${_('tất cả', 'all')}: ${row(s.tFy)}<br>${_('Việt Nam', 'Vietnam')}: ${row(s.vFy)}</div>
      ${s.aFy.length ? `<div>🟢 ${_('Còn hoạt động nộp PERM gần đây (mọi loại hồ sơ, không lọc quốc tịch)', 'Recent PERM activity (all case types, any nationality)')}: ${row(s.aFy)}</div>` : ''}
      <div class="note" style="margin-top:4px">${_('Lưu ý: Bộ Ngoại giao Mỹ không công bố số <b>visa đã cấp</b> theo từng hãng. PERM được chứng nhận là số liệu công khai gần nhất (mới là bước đầu, chưa chắc đã cấp visa).', 'Note: the US State Department does not publish <b>visas issued</b> per employer. DOL-certified PERM is the closest public figure (it is an early step, not a visa issued).')}</div>`
      : `${_('Không thấy hãng này trong dữ liệu PERM 5 năm (lọc EB3 không đòi hỏi kỹ năng). ', 'Employer not found in the 5-year PERM data (EB3 unskilled-type filter). ')}${s.near.length ? _('Gần giống: ', 'Similar: ') + s.near.map(esc).join('; ') + '. ' : ''}${_('Thử nhập tên hãng đúng như trên thông báo PERM.', 'Try the name exactly as on the PERM notice.')}`;
  }
}
async function hydrateEmployers() {
  hydrateStats(); hydrateLaw();
  for (const el of document.querySelectorAll('.emp[data-name]')) {
    const url = el.dataset.url, name = el.dataset.name || ''; if (!url && !name) continue;
    const box = el.querySelector('.emp-info'), vd = el.querySelector('.emp-verdict'), nw = el.querySelector('.emp-news');
    const key = 'eb3.emp2.' + name + '|' + url; let v = null; try { v = JSON.parse(localStorage.getItem(key)); } catch { }
    if (!v || Date.now() - new Date(v.checked) > 6 * 36e5) { try { const r = await fetch('/api/employer?url=' + encodeURIComponent(url) + '&name=' + encodeURIComponent(name)); const j = await r.json(); if (j.ok || !v) { j.firstBad = v?.firstBad || null; v = j; } if (v.news?.some(n => n.bad) && !v.firstBad) v.firstBad = v.checked; localStorage.setItem(key, JSON.stringify(v)); } catch { } }
    if (!v) { box.textContent = _('Chưa lấy được thông tin (mất mạng?).', 'Could not load info (offline?).'); continue; }
    const s = v.site, bad = (v.news || []).filter(n => n.bad), risk = (v.news || []).filter(n => n.risk);
    const alive = s ? (s.ok ? 'up' : 'down') : 'na';
    let cls = 'b-gray', txt = _('Chưa đủ dữ liệu để kết luận', 'Not enough data to conclude');
    if (bad.length) { cls = 'b-red'; txt = _('⚠ Có tin phá sản / đóng cửa / giải thể – cần kiểm tra ngay', '⚠ Bankruptcy / closure / dissolution news – check now'); }
    else if (alive === 'down') { cls = 'b-amber'; txt = _('Website không truy cập được – nên kiểm tra thêm', 'Website unreachable – verify further'); }
    else if (risk.length) { cls = 'b-amber'; txt = _('Có tin tiêu cực (sa thải/kiện tụng/vi phạm…) – theo dõi', 'Negative news (layoffs/lawsuits/violations…) – monitor'); }
    else if (alive === 'up' || v.news) { cls = 'b-green'; txt = _('Chưa thấy dấu hiệu ngừng hoạt động (website hoạt động, không có tin xấu trong 12 tháng)', 'No sign of closure found (website up, no bad news in 12 months)'); }
    vd.innerHTML = `<span class="badge ${cls}">${txt}</span> <span class="hint">${_('Kiểm tra lúc', 'Checked')} ${dt(new Date(v.checked))}${v.firstBad ? ' · ' + _('thấy cảnh báo từ', 'warning first seen') + ' ' + dt(new Date(v.firstBad)) : ''}</span>`;
    box.innerHTML = s ? (s.ok ? `<b>${esc(s.title || '')}</b>${s.description && s.description !== s.title ? `<div>${esc(s.description)}</div>` : ''}${s.modified && !isNaN(new Date(s.modified)) ? `<div>${_('Website cập nhật: ', 'Site updated: ')}${esc(fmt(new Date(s.modified).toISOString().slice(0, 10)))}</div>` : ''}` : _('Không đọc được website (có thể bị chặn truy cập tự động hoặc đã ngừng). Mở trực tiếp bằng nút bên dưới.', 'Could not read the website (automated access may be blocked, or it is down). Open it with the button below.')) : '';
    nw.innerHTML = (v.news || []).length ? `<div class="hint" style="margin-top:4px"><b>${_('Tin gần đây (12 tháng, Google News)', 'Recent news (12 months, Google News)')}</b></div><ul class="l">${v.news.slice(0, 5).map(n => `<li class="${n.bad ? 'nb' : n.risk ? 'nr' : ''}"><a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a> <span class="hint">${esc(n.source || '')}${n.date && !isNaN(new Date(n.date)) ? ' · ' + esc(fmt(new Date(n.date).toISOString().slice(0, 10))) : ''}</span></li>`).join('')}</ul>` : (v.news ? `<div class="hint">${_('Không có tin báo chí nào về hãng trong 12 tháng (hãng nhỏ thường như vậy).', 'No press coverage in the last 12 months (common for small firms).')}</div>` : '');
  }
  detectNotes(); renderNotify();
}
let LAWIDX;
async function lawStats(name) {
  if (LAWIDX === undefined) { try { const r = await fetch('/data/atty-index.json'); LAWIDX = r.ok ? await r.json() : null; } catch { LAWIDX = null; } }
  if (!LAWIDX?.list) return null;
  const k = nrm(String(name).replace(/\(.*?\)/g, ' ')); if (!k) return null;
  let hit = LAWIDX.list.filter(e => nrm(e.n) === k), approx = false;
  if (!hit.length) { const near = LAWIDX.list.filter(e => nrm(e.n).includes(k) || (nrm(e.n).length > 8 && k.includes(nrm(e.n)))); if (near.length === 1) { hit = near; approx = true; } }
  const fys = [...new Set(LAWIDX.fys || [])].sort(), by = f => fys.map(y => [y, hit.reduce((a, e) => a + ((e[f] || {})[y] || 0), 0)]).filter(x => x[1] > 0);
  return { hit: hit.length, approx, name: hit.map(e => e.n).join('; '), t: by('t'), v: by('v') };
}
function lawBlock(c) {
  if (!c.attorney) return '';
  const raw = c.attorney, nm = raw.replace(/\(.*?\)/g, '').trim(), st = (/\b([A-Z]{2})\)?\s*$/.exec(raw.replace(/\)\s*$/, '')) || [])[1] || '';
  const q = encodeURIComponent(nm), L = (u, t) => `<a class="btn btn-xs" href="${u}" target="_blank" rel="noopener">${t}</a>`;
  return `<div class="emp law" data-law="${esc(nm)}"><div class="card-t" style="margin-bottom:4px">⚖ ${_('Tình hình hãng luật / đại diện', 'Law firm / representative status')}: <b>${esc(raw)}</b></div>
   <div class="law-stats hint">${_('Đang tra số PERM hãng luật đã nộp…', 'Looking up PERM filings by this firm…')}</div>
   <div class="hint" style="margin:6px 0 4px">${_('Tra cứu nguồn chính thức:', 'Official sources:')}</div>
   <div class="emp-links">${L('https://www.google.com/search?q=' + encodeURIComponent(nm + (st ? ' ' + st : '') + ' State Bar attorney search good standing discipline'), '📋 ' + _('State Bar – còn hành nghề / kỷ luật', 'State Bar – standing / discipline'))}${L('https://www.google.com/search?q=' + encodeURIComponent(nm + ' AILA immigration attorney'), '🤝 AILA / ' + _('chuyên di trú', 'immigration specialist'))}${L('https://news.google.com/search?q=' + encodeURIComponent('"' + nm + '"'), '📰 ' + _('Tin tức', 'News'))}${L('https://www.courtlistener.com/?type=r&q=' + q, '⚖ ' + _('Hồ sơ tòa án', 'Court records'))}${L('https://www.bbb.org/search?find_text=' + q, '⭐ BBB')}${L('https://www.avvo.com/search?q=' + q, 'Avvo')}</div></div>`;
}
async function hydrateLaw() {
  for (const el of document.querySelectorAll('.law[data-law]')) {
    const box = el.querySelector('.law-stats'), s = await lawStats(el.dataset.law), row = a => a.map(([y, n]) => `FY${y}: <b>${n}</b>`).join(' · ');
    if (!s) { box.innerHTML = _('Chưa có chỉ mục PERM theo hãng luật (bot sẽ tạo ở lần chạy tới khi DOL có dữ liệu).', 'PERM-by-firm index not built yet (the bot builds it on its next run).'); continue; }
    box.innerHTML = s.hit ? `${s.approx ? `<div class="note">${_('Khớp gần đúng với', 'Approximate match:')} <b>${esc(s.name)}</b></div>` : ''}<div>📊 ${_('PERM được DOL chứng nhận do hãng luật này nộp (xấp xỉ EB3-OW)', 'DOL-certified PERM filed by this firm (≈EB3-OW)')}: ${row(s.t)}</div>${s.v.length ? `<div>${_('Trong đó người lao động Việt Nam', 'Of which Vietnamese workers')}: ${row(s.v)}</div>` : ''}<div class="note">${_('Số hồ sơ nhiều và đều đặn qua các năm cho thấy hãng luật còn hoạt động trong lĩnh vực này; không phải đánh giá chất lượng.', 'Many filings steady over the years suggest an active practice; it is not a quality rating.')}</div>` : `${_('Không thấy hãng luật này trong dữ liệu PERM 5 năm (có thể ghi tên khác hoặc không nộp diện EB3 phổ thông).', 'Firm not found in the 5-year PERM data (it may be filed under another name or not in EB3 unskilled).')}`;
  }
}
function caseCard(c, idx) {
  const S = DATA.steps, st = stepState(c), rm = roadmap(c), next = rm[0], f = pdOf(c) ? forecastPD(pdOf(c)) : null;
  const cur = S[st.cur];
  const road = rm.slice(0, 6).map(r => `<tr class="${r.i === st.cur ? 'row-amber' : ''}"><td>${r.i + 1}</td><td>${esc(sName(r.s))}${r.note ? `<div class="hint">${esc(r.note)}</div>` : ''}</td><td class="num">${fmtM(r.lo)}</td><td class="num"><b>${fmt(r.md)}</b></td><td class="num">${fmtM(r.hi)}</td></tr>`).join('');
  return `<div class="card" data-i="${idx}">
  <div class="card-t"><span class="num-b" title="${_('Số thứ tự hồ sơ', 'Case number in list')}">${idx + 1}</span><span>${esc(cTitle(c))}</span><span class="badge b-blue">${_('Bước', 'Step')} ${Math.min(st.cur + 1, S.length)}/${S.length}</span>
   ${st.cur >= S.length ? `<span class="badge b-green">${_('Hoàn tất', 'Done')}</span>` : `<span class="badge b-violet">${PH[cur.phase]}</span>`}
   ${c.pd && !pdOf(c) ? `<span class="badge b-red">${_('Priority Date không hợp lệ – hãy cập nhật lại', 'Invalid Priority Date – please update it')}</span>` : ''}${pdOf(c) ? `<span class="badge b-blue" title="${_('Priority Date – ngày xác lập thứ tự xếp hàng (= ngày nộp PERM)', 'Priority Date – your place in line (= PERM filing date)')}">PD ${fmt(pdOf(c))}${pdSrc(c) === 'perm' ? _(' (từ bước 3)', ' (from step 3)') : ''}</span>` : ''}${pdSrc(c) === 'diff' ? `<span class="badge b-amber" title="${_('PD khác ngày nộp PERM ở bước 3 – kiểm tra lại', 'PD differs from the PERM date in step 3 – please double-check')}">⚠ ${_('PD ≠ ngày PERM', 'PD ≠ PERM date')} ${fmt(c.steps.perm_filed)}</span>` : ''}${c.caseNo ? `<span class="badge b-gray">${esc(c.caseNo)}</span>` : `<span class="badge b-gray">${_('Chưa có Case number', 'No Case number yet')}</span> <button class="btn btn-xs" data-act="addcase">+ ${_('Bổ sung Case number (có từ bước 7)', 'Add Case number (available from step 7)')}</button>`}
   ${c.attorney ? `<span class="hint" style="margin-left:auto">${esc(c.attorney)}</span>` : ''}</div>
  <div class="progress"><i style="width:${st.pct}%"></i></div>
  ${(() => { let li = -1; st.done.forEach((d, i) => { if (d && d !== true && D(d)) li = i; }); const last = li >= 0 ? S[li] : null;
    return `<div class="pbar-sum"><span class="g">✔ ${last ? `${_('Đã xong (thực tế)', 'Done (actual)')}: ${esc(sName(last))} — <b>${fmt(st.done[li])}</b>` : _('Chưa có ngày thực tế', 'No actual date yet')}</span>${next && cur ? `<span class="r">➜ ${_('Bước kế tiếp', 'Next step')}: ${esc(sName(cur))} — <b>${_('Dự báo', 'Forecast')} ${fmt(next.md)}</b> <small>(${fmtM(next.lo)} – ${fmtM(next.hi)})</small></span>` : ''}</div>`; })()}
  <p style="margin:8px 0 2px"><b>${_('Đang ở', 'Currently at')}:</b> ${cur ? esc(sName(cur)) : _('Đã hoàn tất mọi bước', 'All steps completed')}${next ? ` &nbsp;→ <b>${_('Dự kiến xong', 'Expected by')}: ${fmt(next.md)}</b> <span class="hint">(${fmtM(next.lo)} – ${fmtM(next.hi)})</span>` : ''}</p>
  <div class="lgd" style="font-size:12px;color:var(--tx3);margin:6px 0"><b style="color:var(--green)">● ${_('Ngày thực tế đã xảy ra', 'Actual date')}</b> &nbsp; <b style="color:var(--red)">● ${_('Ngày dự báo (trung vị)', 'Forecast date (median)')}</b></div>
  ${empBlock(c)}
  ${lawBlock(c)}
  ${typeof prepSummary === 'function' ? prepSummary(c, idx) : ''}
  ${stepper(c, st)}
  ${interviewBlock(c, st, idx)}
  ${rm.length ? `<details><summary class="hint" style="cursor:pointer">${_('Dự báo các bước tiếp theo', 'Forecast for upcoming steps')}</summary><div class="tbl-wrap" style="margin-top:6px"><table class="tbl"><thead><tr><th>#</th><th>${_('Bước', 'Step')}</th><th class="num">${_('Sớm', 'Early')}</th><th class="num">${_('Trung vị', 'Median')}</th><th class="num">${_('Muộn', 'Late')}</th></tr></thead><tbody>${road}</tbody></table></div></details>` : ''}
  <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">${c.caseNo ? `<button class="btn btn-primary btn-xs" data-act="ceac">${_('Mở CEAC (đã copy Case)', 'Open CEAC (case copied)')}</button>` : ''}<button class="btn btn-xs" data-act="edit">${_('Cập nhật tiến trình', 'Update progress')}</button><button class="btn btn-xs btn-danger" data-act="del">${_('Xóa', 'Delete')}</button></div></div>`;
}
/* ---------- Thông báo tin mới về hồ sơ ---------- */
const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => localStorage.setItem(k, JSON.stringify(v)) };
const notes = () => LS.get('eb3.notes', []);
function addNote(id, lvl, vi, en) { const a = notes(); if (a.some(n => n.id === id)) return; a.unshift({ id, lvl, vi, en, ts: new Date().toISOString(), seen: false }); LS.set('eb3.notes', a.slice(0, 30)); }
function detectNotes() {
  try {
    const vb = DATA['visa-bulletin'];
    if (vb && !vb.seed && vb.ow) {
      const snap = `${vb.bulletin}|${vb.ow.fad}|${vb.ow.dff}`, prev = localStorage.getItem('eb3.vbsnap');
      if (prev && prev !== snap) addNote('vb:' + snap, 'blue', `Visa Bulletin ${vb.bulletin} có thay đổi: Bảng A ${D(vb.ow.fad) ? fmt(vb.ow.fad) : vb.ow.fad}, Bảng B ${D(vb.ow.dff) ? fmt(vb.ow.dff) : (vb.ow.dff || '—')}.`, `Visa Bulletin ${vb.bulletin} changed: Chart A ${D(vb.ow.fad) ? fmt(vb.ow.fad) : vb.ow.fad}, Chart B ${D(vb.ow.dff) ? fmt(vb.ow.dff) : (vb.ow.dff || '—')}.`);
      localStorage.setItem('eb3.vbsnap', snap);
    }
    const cur = LS.get('eb3.curMap', {});
    for (const c of cases()) {
      const key = c.caseNo || c.label, pd = pdOf(c); if (!key) continue;
      if (pd) { const f = forecastPD(pd); if (f) { if (f.current && cur[key] === false) addNote(`cur:${key}`, 'red', `🎉 ${cTitle(c)}: Priority Date đã đến hạn theo Visa Bulletin – chuẩn bị phỏng vấn!`, `🎉 ${cTitle(c)}: Priority Date is now current per the Visa Bulletin – prepare for the interview!`); cur[key] = !!f.current; } }
      const v = LS.get(`eb3.emp2.${c.employer || ''}|${c.employerUrl || ''}`, null);
      if (v) {
        const seenN = LS.get('eb3.newsSeen', {}), seen = seenN[key] || [], nm = c.employer || c.employerUrl;
        for (const n of (v.news || [])) if (!seen.includes(n.link) && (n.bad || n.risk)) addNote('news:' + n.link, n.bad ? 'red' : 'amber', `${nm}: ${n.bad ? '⚠ ' : ''}${n.title}`, `${nm}: ${n.bad ? '⚠ ' : ''}${n.title}`);
        seenN[key] = [...new Set([...seen, ...(v.news || []).map(n => n.link)])].slice(-60); LS.set('eb3.newsSeen', seenN);
        if (v.site) { const st = LS.get('eb3.siteState', {}), now = v.site.ok ? 'up' : 'down'; if (st[key] === 'up' && now === 'down') addNote(`down:${key}:${iso(today())}`, 'amber', `${nm}: website của hãng không truy cập được – kiểm tra xem hãng còn hoạt động không.`, `${nm}: the employer website is unreachable – check whether the company is still operating.`); st[key] = now; LS.set('eb3.siteState', st); }
      }
    }
    for (const [ci, c] of cases().entries()) {
      const key = c.caseNo || c.label, tag = `#${ci + 1} ${cTitle(c)}`, iv = roadmap(c).find(x => x.s.id === 'interview');
      for (const m of (c.family || [])) { const b = DB(m.dob); if (m.rel !== 'child' || !b) continue; const t21 = addYears(b, 21), left = Math.round((t21 - today()) / DAY);
        if (left > 0 && ((iv && iv.md > t21) || left <= 548)) addNote(`cspa:${key}:${m.name}:${iso(t21)}`, 'red', `👪 ${tag}: con ${m.name} đủ 21 tuổi ngày ${fmt(iso(t21))} (còn ~${Math.round(left / 30.4)} tháng)${iv && iv.md > t21 ? ' – SỚM HƠN dự báo phỏng vấn' : ''}. Hỏi luật sư về CSPA.`, `👪 ${tag}: child ${m.name} turns 21 on ${fmt(iso(t21))} (~${Math.round(left / 30.4)} months)${iv && iv.md > t21 ? ' – BEFORE the forecast interview' : ''}. Ask your attorney about CSPA.`); }
      if (typeof DEADLINES !== 'undefined') for (const d of DEADLINES) { const dd = D(c[d[0]]); if (!dd) continue; const left = Math.round((dd - today()) / DAY); if (left <= 30) addNote(`dl:${key}:${d[0]}:${c[d[0]]}`, left < 0 ? 'red' : 'amber', `⏳ ${tag}: ${d[1]} – ${left < 0 ? 'đã quá hạn ' + (-left) + ' ngày' : 'còn ' + left + ' ngày'} (${fmt(c[d[0]])}).`, `⏳ ${tag}: ${d[2]} – ${left < 0 ? -left + ' days overdue' : left + ' days left'} (${fmt(c[d[0]])}).`); }
    }
    LS.set('eb3.curMap', cur);
  } catch (e) { /* thông báo không được làm hỏng trang */ }
}
function renderNotify() {
  const el = $('#notify'); if (!el) return;
  const a = notes(), un = a.filter(n => !n.seen), icon = { red: '🔴', amber: '🟠', blue: '🔵' };
  el.className = 'notify' + (un.length ? ' blink' : '');
  el.innerHTML = `<div class="notify-h"><span class="bell">🔔</span><b>${_('Tin mới về hồ sơ', 'Case updates')}</b>${un.length ? `<span class="badge b-red">${un.length} ${_('mới', 'new')}</span>` : `<span class="hint">${_('Chưa có tin mới', 'Nothing new')}</span>`}${un.length ? `<button class="btn btn-xs" id="ntSeen" style="margin-left:auto">${_('Đã xem tất cả', 'Mark all as read')}</button>` : (a.length ? `<button class="btn btn-xs" id="ntClr" style="margin-left:auto">${_('Xóa lịch sử', 'Clear history')}</button>` : '')}</div>
   ${a.slice(0, un.length ? 8 : 3).map(n => `<div class="notify-i ${n.seen ? 'old' : ''}">${icon[n.lvl] || '🔵'} ${esc(LANG === 'vi' ? n.vi : n.en)} <span class="hint">${esc(dt(new Date(n.ts)))}</span></div>`).join('')}
   <div class="hint" style="margin-top:4px">${_('Tự kiểm tra mỗi lần mở trang: Visa Bulletin thay đổi, PD đến hạn, tin tiêu cực / website của hãng ngừng hoạt động.', 'Checked on every visit: Visa Bulletin changes, PD becoming current, negative news / employer website down.')}</div>`;
  const b = $('#ntSeen'); if (b) b.onclick = () => { LS.set('eb3.notes', notes().map(n => ({ ...n, seen: true }))); renderNotify(); };
  const c = $('#ntClr'); if (c) c.onclick = () => { LS.set('eb3.notes', []); renderNotify(); };
}
function viewCases() {
  const list = cases(), S = DATA.steps;
  detectNotes();
  $('#main').innerHTML = `
  <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px"><button class="btn btn-xs" id="exp">⬇ ${_('Xuất hồ sơ', 'Export cases')}</button><label class="btn btn-xs">⬆ ${_('Nhập hồ sơ', 'Import cases')}<input type="file" id="imp" accept=".json" hidden></label><span class="hint">${_('Sao lưu / chuyển sang máy khác (file .json)', 'Backup / move to another device (.json file)')}</span></div>
  <div id="notify"></div>
  <div class="card"><div class="card-t">${_('Thêm hồ sơ theo dõi', 'Add a case to track')}</div>
   <form id="addF" class="form">
    <div><label class="lbl">${_('Tên đương đơn', 'Applicant name')} *</label><input class="inp" name="label" placeholder="${_('vd: Trần Viết Khoa', 'e.g. Tran Viet Khoa')}" maxlength="60" required></div>
    <div><label class="lbl">Priority Date</label><input class="inp" type="date" name="pd" min="${MIN_D}" max="${maxD()}"></div>
    <div><label class="lbl">${_('Case number', 'Case number')} *</label><input class="inp" name="caseNo" placeholder="HCM2024123456" maxlength="16" style="text-transform:uppercase" required></div>
    <div><label class="lbl">${_('Đã hoàn thành đến bước', 'Completed up to step')}</label><select class="inp" name="upto">${S.map((s, i) => `<option value="${i}" ${i === 3 ? 'selected' : ''}>${i + 1}. ${esc(sName(s).slice(0, 46))}</option>`).join('')}<option value="-1">${_('Chưa bước nào', 'None yet')}</option></select></div>
    <div style="grid-column:1/-1;margin-top:2px"><span class="hint"><b>${_('Bộ hồ sơ: đương đơn + luật sư + hãng bảo trợ – nhập và lưu chung một lần', 'One case file: applicant + attorney + sponsoring employer – entered and saved together')}</b></span></div>
    <div><label class="lbl">${_('Luật sư / đơn vị hỗ trợ', 'Attorney / agency')}</label><input class="inp" name="attorney" maxlength="60"></div>
    <div><label class="lbl">${_('Hãng bảo trợ việc làm', 'Sponsoring employer')}</label><input class="inp" name="employer" maxlength="80"></div>
    <div><label class="lbl">${_('Website của hãng', 'Employer website')}</label><input class="inp" name="employerUrl" maxlength="200" placeholder="https://..."></div>
    <div><button class="btn btn-primary" style="width:100%">${_('Thêm & theo dõi', 'Add & track')}</button></div>
   </form>
   
   <div class="info"><b>${_('Mỗi hồ sơ gồm: đương đơn + Case number + luật sư + hãng bảo trợ', 'Each case file = applicant + Case number + attorney + sponsoring employer')}</b> ${_('– nhập và lưu chung. Tên đương đơn và Case number là bắt buộc (Case number dạng 3 chữ + 10 số, vd HCM2024123456; có từ bước 7 – NVC cấp). Luật sư, hãng và website có thể bổ sung sau bằng nút “Sửa”.', '– entered and saved together. Applicant name and Case number are required (3 letters + 10 digits, e.g. HCM2024123456; issued by NVC at step 7). Attorney, employer and website can be added later via “Edit”.')}</div>
   <p class="note" style="margin:8px 0 0">🔒 ${_('Dữ liệu chỉ lưu trong trình duyệt của bạn, không gửi lên máy chủ. CEAC có captcha nên website không tự đọc được trạng thái; bấm “Mở CEAC” rồi cập nhật bước tại đây. Muốn chuyển máy: Xuất hồ sơ / Nhập hồ sơ.', 'Data stays in your browser and is never sent to a server. CEAC uses a captcha, so this site cannot read the status for you; click “Open CEAC”, then update the steps here. To move devices: Export cases / Import cases.')}</p></div>
  <div id="list">${list.length ? list.map(caseCard).join('') : `<div class="card empty">${_('Chưa có hồ sơ nào. Thêm hồ sơ ở trên.', 'No cases yet. Add one above.')}</div>`}</div>
  ${glossCard('cases')}`;
  $('#addF').onsubmit = e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    f.caseNo = (f.caseNo || '').trim().toUpperCase().replace(/\s+/g, ''); f.label = (f.label || '').trim();
    if (!f.label) return toast(_('Hãy nhập Tên đương đơn', 'Please enter the applicant name'));
    if (!f.caseNo) return toast(_('Case number là bắt buộc', 'Case number is required'));
    if (!/^[A-Z]{3}\d{10}$/.test(f.caseNo)) return toast(_('Case number cần dạng 3 chữ + 10 số, vd HCM2024123456', 'Case number must be 3 letters + 10 digits, e.g. HCM2024123456'));
    if (!dateOk(f.pd) || (f.pd && !D(f.pd))) return toast(_('Priority Date không hợp lệ (năm phải từ 2000 đến hôm nay)', 'Invalid Priority Date (year must be 2000 up to today)'));
    const c = cases(); if (f.caseNo && c.some(x => x.caseNo === f.caseNo)) return toast(_('Case này đã có trong danh sách', 'This case is already in your list'));
    const steps = {}; DATA.steps.forEach((s, i) => { if (i <= +f.upto) steps[s.id] = true; });
    if (f.pd && steps.perm_filed) steps.perm_filed = f.pd;
    c.push({ label: f.label, caseNo: f.caseNo, pd: f.pd || '', attorney: f.attorney || '', employer: f.employer || '', employerUrl: normUrl(f.employerUrl), steps, added: iso(new Date()) });
    saveCases(c); viewCases(); toast(_('Đã thêm hồ sơ', 'Case added'));
  };
  renderNotify(); hydrateEmployers();
  $('#list').onclick = e => {
    const b = e.target.closest('[data-act],[data-prep]'); if (!b) return; const i = +b.closest('[data-i]').dataset.i, c = cases()[i];
    if (b.dataset.act === 'del' && confirm(_('Xóa hồ sơ ', 'Delete case ') + cTitle(c) + '?')) { const a = cases(); a.splice(i, 1); saveCases(a); viewCases(); }
    if (b.dataset.act === 'ceac') { navigator.clipboard?.writeText(c.caseNo).catch(() => { }); toast(_('Đã copy ', 'Copied ') + c.caseNo); window.open(CEAC, '_blank', 'noopener'); }
    if (b.dataset.act === 'edit') editCase(i);
    if (b.dataset.prep || b.dataset.act === 'prep') { LS.set('eb3.prepCase', i); LS.set('eb3.prepTab', b.dataset.prep || 'docs'); location.hash = 'prep'; }
    if (b.dataset.act === 'addcase') {
      const v = (prompt(_('Nhập Case number (vd HCM2024123456):', 'Enter the Case number (e.g. HCM2024123456):')) || '').trim().toUpperCase().replace(/\s+/g, '');
      if (!v) return; if (!/^[A-Z]{3}\d{10}$/.test(v)) return toast(_('Case number chưa đúng dạng', 'Invalid Case number format'));
      const a = cases(); a[i].caseNo = v; saveCases(a); viewCases();
    }
  };
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(cases(), null, 1)], { type: 'application/json' })); a.download = 'eb3-cases.json'; a.click(); };
  $('#imp').onchange = async e => { try { const j = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(j)) throw 0; saveCases(j); viewCases(); } catch { toast(_('File không hợp lệ', 'Invalid file')); } };
}
function editCase(i) {
  const c = cases()[i];
  const rows = DATA.steps.map((s, k) => { const v = c.steps?.[s.id]; return `<tr><td>${k + 1}</td><td>${esc(sName(s))}</td><td><input type="checkbox" data-k="${s.id}" ${v ? 'checked' : ''}></td><td><input class="inp" type="date" data-d="${s.id}" min="${MIN_D}" max="${maxD()}" value="${v && v !== true && D(v) ? v : ''}" style="padding:3px 6px"></td></tr>`; }).join('');
  openModal(`<div class="modal-h">${_('Cập nhật', 'Update')} ${esc(cTitle(c))}<button class="btn btn-xs" id="mx">✕</button></div><div class="modal-b">
   <div class="form" style="margin-bottom:10px"><div><label class="lbl">${_('Tên đương đơn', 'Applicant name')} *</label><input class="inp" id="mlb" value="${esc(c.label || '')}"></div><div><label class="lbl">Priority Date <span style="text-transform:none;font-weight:400">${_('(để trống = lấy từ ngày nộp PERM, bước 3)', '(blank = PERM filing date, step 3)')}</span></label><input class="inp" type="date" id="mpd" min="${MIN_D}" max="${maxD()}" value="${pdOf(c)}"></div><div><label class="lbl">Case number *</label><input class="inp" id="mcn" value="${esc(c.caseNo || '')}" style="text-transform:uppercase"></div><div><label class="lbl">${_('Luật sư / đơn vị', 'Attorney / agency')}</label><input class="inp" id="mat" value="${esc(c.attorney || '')}"></div><div><label class="lbl">${_('Hãng bảo trợ việc làm', 'Sponsoring employer')}</label><input class="inp" id="mem" value="${esc(c.employer || '')}" maxlength="80"></div><div><label class="lbl">${_('Website của hãng', 'Employer website')}</label><input class="inp" id="meu" value="${esc(c.employerUrl || '')}" placeholder="https://..." maxlength="200"></div></div>
   <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>${_('Bước', 'Step')}</th><th>${_('Xong', 'Done')}</th><th>${_('Ngày', 'Date')}</th></tr></thead><tbody>${rows}</tbody></table></div>
   <p class="hint">${_('Tick “Xong” cho bước đã hoàn thành; nhập ngày (nếu biết) để dự báo chính xác hơn.', 'Tick “Done” for completed steps; add the date (if known) for a more accurate forecast.')}</p></div>
   <div class="modal-f"><button class="btn" id="mc">${_('Hủy', 'Cancel')}</button><button class="btn btn-primary" id="ms">${_('Lưu', 'Save')}</button></div>`);
  $('#mx').onclick = $('#mc').onclick = closeModal;
  $('#ms').onclick = () => {
    const cn = $('#mcn').value.trim().toUpperCase().replace(/\s+/g, '');
    if (!$('#mlb').value.trim()) return toast(_('Hãy nhập Tên đương đơn', 'Please enter the applicant name'));
    if (!cn) return toast(_('Case number là bắt buộc', 'Case number is required'));
    if (!/^[A-Z]{3}\d{10}$/.test(cn)) return toast(_('Case number chưa đúng dạng (3 chữ + 10 số, vd HCM2024123456)', 'Invalid Case number format (3 letters + 10 digits, e.g. HCM2024123456)'));
    const bad = [$('#mpd').value, ...DATA.steps.map(s => $(`[data-d="${s.id}"]`).value)].find(v => v && !dateOk(v));
    if (bad !== undefined) return toast(_('Có ngày không hợp lệ (năm phải từ 2000 đến hôm nay)', 'A date is invalid (year must be 2000 up to today)'));
    const a = cases(), steps = {};
    DATA.steps.forEach(s => { const ck = $(`[data-k="${s.id}"]`).checked, d = $(`[data-d="${s.id}"]`).value; if (d || ck) steps[s.id] = d || true; });
    Object.assign(a[i], { steps, pd: ($('#mpd').value === steps.perm_filed ? '' : $('#mpd').value), label: $('#mlb').value, caseNo: cn, attorney: $('#mat').value, employer: $('#mem').value.trim(), employerUrl: normUrl($('#meu').value) }); saveCases(a); closeModal(); viewCases();
  };
}

/* ---------- Biểu đồ lịch sử ---------- */
function lineChart(points) {
  if (points.length < 2) return `<div class="empty">${_('Chưa đủ dữ liệu', 'Not enough data')}</div>`;
  const W = 900, H = 260, P = { l: 56, r: 34, t: 12, b: 28 };
  const xs = points.map(p => D(p.m + '-01').getTime()), ys = points.map(p => D(p.fad).getTime());
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const X = v => P.l + (v - x0) / ((x1 - x0) || 1) * (W - P.l - P.r), Y = v => H - P.b - (v - y0) / ((y1 - y0) || 1) * (H - P.t - P.b);
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${X(xs[i]).toFixed(1)},${Y(ys[i]).toFixed(1)}`).join('');
  let grid = '';
  for (let k = 0; k <= 4; k++) { const v = y0 + (y1 - y0) * k / 4; grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${P.l - 6}" y="${Y(v) + 4}" text-anchor="end" fill="var(--tx3)" font-size="11">${fmtM(new Date(v))}</text>`; }
  for (let k = 0; k <= 5; k++) { const v = x0 + (x1 - x0) * k / 5; grid += `<text x="${X(v)}" y="${H - 8}" text-anchor="middle" fill="var(--tx3)" font-size="11">${fmtM(new Date(v))}</text>`; }
  const dots = points.map((p, i) => `<circle cx="${X(xs[i])}" cy="${Y(ys[i])}" r="3.5" fill="${p.seed ? 'var(--amber)' : 'var(--acc)'}"><title>${p.m}: FAD ${fmt(p.fad)}${p.seed ? _(' (ước tính)', ' (estimate)') : ''}</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Final Action Date">${grid}<path d="${path}" fill="none" stroke="var(--acc)" stroke-width="2"/>${dots}</svg>`;
}

/* ---------- Các màn hình ---------- */
const seedWarn = () => (DATA.history?.points || []).some(p => p.seed) ? `<div class="warn">⚠ ${_('Một số điểm dữ liệu là <b>số ước tính tạm</b> (chấm vàng), dùng để lấp chỗ trống khi chưa lấy được Visa Bulletin thật. Website tự thay bằng số thật từ travel.state.gov (tự làm mới theo lịch và nạp bổ sung lịch sử hằng ngày). Không dùng số này để ra quyết định.', 'Some data points are <b>temporary estimates</b> (yellow dots) that fill the gaps until real Visa Bulletin data is fetched. The site replaces them automatically with real figures from travel.state.gov (refreshed on a schedule, with a daily job back-filling history). Do not rely on them for decisions.')}</div>` : '';
const LINKTR = [[/^processing times?$/i, 'Thời gian xử lý (Processing Times)'], [/^case status search$/i, 'Tra cứu tình trạng hồ sơ (Case Status Search)'], [/visa bulletin/i, 'Bản tin thị thực (Visa Bulletin)'], [/nvc timeframes?/i, 'Thời gian xử lý của NVC (NVC timeframes)'], [/immigrant visa/i, 'Thị thực định cư (Immigrant Visa)'], [/interview/i, 'Phỏng vấn (Interview)'], [/medical/i, 'Khám sức khỏe (Medical)'], [/^i-140/i, 'Mẫu I-140 – Đơn bảo lãnh lao động']];
const trLink = t => { if (LANG !== 'vi') return t; const m = LINKTR.find(([r]) => r.test(t || '')); return m ? m[1] : t; };
function srcList(keys, n) {
  const pg = DATA.pages?.sources || {};
  const out = keys.map(k => pg[k]).filter(Boolean).map(s => `<div style="margin-bottom:10px"><b><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a></b> ${s.ok ? `<span class="badge b-green">${_('cập nhật', 'updated')} ${fmt((s.fetched || '').slice(0, 10))}</span>` : `<span class="badge b-amber">${_('chưa lấy được', 'not fetched yet')}</span>`}
    ${(s.lines || []).length ? (LANG === 'vi' ? `<details><summary class="hint" style="cursor:pointer">${_('Trích nguyên văn từ trang chính thức (tiếng Anh)', 'Excerpt from the official page')} (${Math.min(n, s.lines.length)})</summary>${s.lines.slice(0, n).map(l => `<div class="hint">• ${esc(l)}</div>`).join('')}</details>` : s.lines.slice(0, n).map(l => `<div class="hint">• ${esc(l)}</div>`).join('')) : ''}
    ${(s.links || []).slice(0, n).map(l => `<div>↗ <a href="${esc(l.href)}" target="_blank" rel="noopener">${esc(trLink(l.t))}</a></div>`).join('')}</div>`).join('');
  const U = { hcmc: ['https://vn.usembassy.gov/visas/', 'TLSQ Hoa Kỳ tại Việt Nam – Thị thực'], hcmc_home: ['https://vn.usembassy.gov/', 'TLSQ Hoa Kỳ tại Việt Nam – Thông báo'], iv_process: ['https://travel.state.gov/content/travel/en/us-visas/immigrate/the-immigrant-visa-process.html', 'Quy trình thị thực định cư (travel.state.gov)'], nvc_timeframes: ['https://travel.state.gov/content/travel/en/us-visas/immigrate/nvc-timeframes.html', 'NVC timeframes (travel.state.gov)'] };
  return out || `<div class="empty" style="text-align:left"><p>${_('Các trang của Bộ Ngoại giao Mỹ / Đại sứ quán (travel.state.gov, vn.usembassy.gov) chặn truy cập tự động (lỗi 403) nên website chưa tự lấy được nội dung. Đây không phải lỗi dữ liệu của bạn. Mở trực tiếp các trang chính thức bên dưới:', 'The U.S. State Department / Embassy sites (travel.state.gov, vn.usembassy.gov) block automated access (HTTP 403), so this site cannot fetch their content yet. Open the official pages directly:')}</p>${keys.filter(k => U[k]).map(k => `<div>↗ <a href="${U[k][0]}" target="_blank" rel="noopener">${esc(U[k][1])}</a></div>`).join('')}</div>`;
}

/* Khối Bảng A / Bảng B trên trang Tổng quan */
function chartAB() {
  const vb = DATA['visa-bulletin'], cur = currentFAD();
  const A = cur.fad, B = vb?.ow?.dff && vb.ow.dff.length === 10 ? D(vb.ow.dff) : null;
  const seed = cur.seed;
  const cs = cases().filter(c => pdOf(c));
  const verdict = c => {
    const pd = D(pdOf(c));
    if (A && pd <= A) return ['b-green', _('Đã đến hạn Bảng A: có thể được cấp visa', 'Current on Chart A: a visa can be issued')];
    if (B && pd <= B) return ['b-amber', _('Qua Bảng B: chuẩn bị hồ sơ sớm, chưa được cấp visa', 'Past Chart B: prepare early, visa not yet available')];
    return ['b-gray', _('Chưa tới lượt: tiếp tục chờ', 'Not yet: keep waiting')];
  };
  const col = (cls, tag, title, date, one, lines) => `<div class="abox ${cls}"><div class="abox-h"><span class="abox-tag">${tag}</span><b>${title}</b></div>
    <div class="abox-d">${date}</div><p class="abox-one">${one}</p><ul class="l">${lines.map(l => `<li>${l}</li>`).join('')}</ul></div>`;
  return `<div class="card"><div class="card-t">📅 ${_('Ngày visa trong Visa Bulletin – Bảng A và Bảng B', 'Visa Bulletin dates – Chart A and Chart B')} <span class="badge b-gray">EB3 Other Workers · ${_('Việt Nam', 'Vietnam')}</span>${seed ? ` <span class="badge b-amber">${_('số ước tính', 'estimate')}</span>` : ''}</div>
  <p class="note" style="margin:0 0 10px">${_('Mỗi tháng Bộ Ngoại giao Mỹ công bố “Visa Bulletin” gồm hai bảng ngày. Bạn chỉ cần so <b>Priority Date</b> (ngày hồ sơ của bạn bắt đầu xếp hàng, ghi trên thông báo I-140) với hai ngày này. Dưới đây là hàng EB3 Other Workers, cột “All Chargeability Areas” – cột Việt Nam đang dùng.', 'Each month the U.S. State Department publishes the “Visa Bulletin” with two charts of dates. You only compare your <b>Priority Date</b> (the date your case started waiting in line, shown on the I-140 notice) with these two dates. Below is the EB3 Other Workers row, “All Chargeability Areas” column – the one Vietnam uses.')}</p>
  <div class="grid g2">
   ${col('abox-a', 'A', _('Bảng A – Ngày chốt cấp visa (Final Action Dates)', 'Chart A – Final Action Dates (visa can be issued)'), A ? fmt(A) : '—',
     _('“Ngày chốt cấp visa”: hồ sơ có Priority Date <b>sớm hơn hoặc bằng</b> ngày này thì đến lượt được cấp visa.', '“The visa cut-off”: a case whose Priority Date is <b>on or before</b> this date has its turn to be issued a visa.'),
     [_('Giống như xếp hàng mua vé: ngày này là số thứ tự đang được gọi lên quầy. Số của bạn nhỏ hơn hoặc bằng thì được gọi.', 'Like a ticket queue: this date is the number now being called. If your number is equal or lower, you are called.'),
      _('Đây mới là ngày quyết định phỏng vấn và cấp visa.', 'This is the date that decides the interview and the visa.'),
      _('Ngày này thường nhích dần theo tháng, nhưng có thể đứng yên hoặc lùi lại (retrogression).', 'It usually creeps forward month by month, but it can stall or move backward (retrogression).')])}
   ${col('abox-b', 'B', _('Bảng B – Ngày chốt nộp hồ sơ (Dates for Filing)', 'Chart B – Dates for Filing (prepare paperwork)'), B ? fmt(B) : _('chờ cập nhật', 'pending update'),
     _('“Ngày được chuẩn bị”: hồ sơ có Priority Date sớm hơn hoặc bằng ngày này có thể bắt đầu chuẩn bị/nộp giấy tờ sớm.', '“The prepare-early date”: a case with a Priority Date on or before this date may start preparing/filing paperwork early.'),
     [_('Giống như được vào phòng chờ trước: bạn chuẩn bị sẵn giấy tờ, nhưng chưa được gọi lên quầy.', 'Like being allowed into the waiting room early: you get paperwork ready, but you are not called to the counter yet.'),
      _('Ngày ở Bảng B luôn <b>muộn hơn</b> Bảng A, nên bạn thấy mình “đủ điều kiện” ở B sớm hơn nhiều.', 'The Chart B date is always <b>later</b> than Chart A, so you reach “eligible” on B much earlier.'),
      _('Đến Bảng B <b>không có nghĩa</b> được phỏng vấn hay cấp visa. Chỉ Bảng A mới quyết định điều đó.', 'Reaching Chart B does <b>not</b> mean an interview or a visa. Only Chart A decides that.')])}
  </div>
  <div class="info"><b>${_('Cách hiểu nhanh', 'Quick way to read it')}</b> ${_('Lấy Priority Date của bạn: ≤ ngày Bảng A → đến lượt cấp visa; ≤ ngày Bảng B nhưng > Bảng A → chuẩn bị giấy tờ, chờ thêm; > ngày Bảng B → chưa tới lượt. Ký hiệu “C” (Current) nghĩa là không còn hàng chờ, “U” (Unavailable) là tạm hết visa.', 'Take your Priority Date: ≤ the Chart A date → your turn for a visa; ≤ the Chart B date but later than Chart A → prepare paperwork and keep waiting; later than the Chart B date → not yet. “C” (Current) means no waiting line, “U” (Unavailable) means visas are temporarily out.')}</div>
  ${cs.length ? `<div class="tbl-wrap" style="margin-top:12px"><table class="tbl"><thead><tr><th>${_('Hồ sơ của bạn', 'Your case')}</th><th>Priority Date</th><th class="num">${_('Cách Bảng A', 'Gap to Chart A')}</th><th>${_('Kết quả', 'Result')}</th></tr></thead><tbody>${cs.map(c => { const v = verdict(c), g = A ? Math.round((D(c.pd) - A) / DAY) : null; return `<tr><td>${esc(cTitle(c))}</td><td>${fmt(pdOf(c))}</td><td class="num">${g == null ? '—' : (g <= 0 ? _('đã qua ', 'passed by ') + nf(Math.abs(g)) + _(' ngày', ' days') : nf(g) + _(' ngày', ' days'))}</td><td><span class="badge ${v[0]}">${v[1]}</span></td></tr>`; }).join('')}</tbody></table></div>`
   : `<p class="hint" style="margin:10px 0 0">${_('Thêm hồ sơ (Nhãn + Priority Date) ở mục “Hồ sơ của tôi” để thấy hồ sơ của bạn đang ở đâu so với hai bảng.', 'Add a case (label + Priority Date) under “My cases” to see where it stands against the two charts.')}</p>`}
  <p class="note" style="margin:8px 0 0">${_('Nguồn:', 'Source:')} <a href="https://travel.state.gov/content/travel/en/legal/visa-law0/visa-bulletin.html" target="_blank" rel="noopener">Visa Bulletin – travel.state.gov ↗</a> · ${_('Bảng B còn phụ thuộc thông báo hằng tháng của USCIS/NVC về việc dùng bảng nào; luôn đối chiếu trang gốc.', 'Chart B use also depends on monthly USCIS/NVC notices about which chart applies; always verify on the source page.')}</p></div>`;
}
function viewHome() {
  const cur = currentFAD(), s = slopes(), cs = cases(), vb = DATA['visa-bulletin'];
  const soon = cs.map(c => ({ c, r: roadmap(c).find(x => x.s.id === 'interview') })).filter(x => x.r).sort((a, b) => a.r.md - b.r.md)[0];
  $('#main').innerHTML = `${seedWarn()}
  <div class="grid g4" style="margin-bottom:14px">
   <div class="kpi" style="--g:var(--blue)"><div class="l">EB3-OW Final Action</div><div class="v">${fmt(cur.fad)}</div><div class="s">Bulletin ${cur.bulletin || '—'}${cur.seed ? _(' · ước tính', ' · estimate') : ''}</div></div>
   <div class="kpi" style="--g:var(--green)"><div class="l">${_('Tốc độ tiến 5 năm', '5-year pace')}</div><div class="v">${pr(s.med)} ${_('ngày/tháng', 'days/mo')}</div><div class="s">${_('Trung vị mỗi tháng lịch', 'Median per calendar month')}</div></div>
   <div class="kpi" style="--g:var(--amber)"><div class="l">${_('Hồ sơ theo dõi', 'Tracked cases')}</div><div class="v">${cs.length}</div><div class="s">${soon ? `${_('Phỏng vấn gần nhất', 'Earliest interview')}: ${esc(cTitle(soon.c))} → ${fmtM(soon.r.md)}` : _('Chưa có hồ sơ', 'No cases yet')}</div></div>
   <div class="kpi" style="--g:var(--violet)"><div class="l">${_('Cập nhật dữ liệu', 'Data updated')}</div><div class="v" style="font-size:16px">${vb?.generated ? fmt(vb.generated.slice(0, 10)) : _('Chưa chạy', 'Not run yet')}</div><div class="s">${_('Tự làm mới theo lịch', 'Auto-refresh by schedule')}</div></div>
  </div>
  ${chartAB()}
  <div class="grid g2">
   <div class="card"><div class="card-t">${_('Ngày chốt cấp visa (FAD) – EB3 Other Workers (5 năm)', 'Final Action Date – EB3 Other Workers (5 years)')}</div>${lineChart(DATA.history?.points || [])}<p class="hint">${_('Chấm vàng = ước tính tạm; chấm xanh = số liệu thật từ Visa Bulletin. Việt Nam thuộc “All Chargeability Areas”.', 'Yellow = temporary estimate; blue = real Visa Bulletin data. Vietnam falls under “All Chargeability Areas”.')}</p></div>
   <div class="card"><div class="card-t">${_('Thông báo mới từ nguồn chính thức', 'Latest from official sources')}</div>${srcList(['nvc_timeframes', 'hcmc', 'hcmc_home', 'dol_times'], 4)}</div>
  </div>
  ${glossCard('main')}`;
}
const vb0 = () => DATA['visa-bulletin'];
function tableFrom(rows, one) {
  if (!rows?.length && one !== undefined) return `<div class="abox-v" style="padding:6px 0"><div class="hint">EB3 Other Workers · All Chargeability Areas${vb0()?.bulletin ? ' · Bulletin ' + vb0().bulletin : ''}</div><div style="font-size:26px;font-weight:800;margin:4px 0">${one === 'C' ? _('C – Hiện hành', 'C – Current') : one === 'U' ? _('U – Tạm hết visa', 'U – Unavailable') : (one ? fmt(one) : '—')}</div>${one ? '' : `<div class="hint">${_('Chưa có số liệu – nhập tay ở khung phía trên.', 'No data yet – enter it manually in the box above.')}</div>`}</div>`;
  if (!rows?.length) return `<div class="empty">${_('Bảng chính thức sẽ hiện sau lần cập nhật đầu tiên.', 'The official table will appear after the first update.')}</div>`;
  return `<div class="tbl-wrap"><table class="tbl"><tbody>${rows.map((r, i) => `<tr class="${/other workers/i.test(r[0] || '') ? 'row-amber' : ''}">${r.map(c => i === 0 ? `<th>${esc(c)}</th>` : `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function viewVB() {
  const vb = DATA['visa-bulletin'], pts = (DATA.history?.points || []).slice().reverse();
  $('#main').innerHTML = `${seedWarn()}
  <div class="grid g3" style="margin-bottom:14px">
   <div class="kpi"><div class="l">${_('Ngày chốt cấp visa – FAD (OW)', 'Final Action Date (OW)')}</div><div class="v">${fmt(vb?.ow?.fad)}</div><div class="s">Bulletin ${vb?.bulletin || '—'}</div></div>
   <div class="kpi"><div class="l">${_('Ngày chốt nộp hồ sơ – DFF (OW)', 'Dates for Filing (OW)')}</div><div class="v">${fmt(vb?.ow?.dff)}</div><div class="s">${vb?.seed ? _('chờ cập nhật', 'pending update') : _('USCIS chọn bảng nào mỗi tháng – xem trang USCIS', 'USCIS announces monthly which chart to use')}</div></div>
   <div class="kpi"><div class="l">${_('Nguồn', 'Source')}</div><div class="v" style="font-size:15px"><a href="${esc(vb?.url)}" target="_blank" rel="noopener">travel.state.gov</a></div><div class="s">${_('Việt Nam thuộc “All Chargeability Areas”', 'Vietnam falls under “All Chargeability Areas”')}</div></div></div>
  ${vbLinkCard()}
  <div class="card"><div class="card-t">🏛 ${_('USCIS: tháng này dùng Bảng A hay Bảng B?', 'USCIS: Chart A or Chart B this month?')}</div>${srcList(['uscis_charts'], 4)}</div>
  ${vb?.seed || vb?.manual ? vbManualForm(vb) : ''}
  ${glossCard('vb')}
  <div class="card"><div class="card-t">${_('Lịch sử ngày chốt cấp visa (FAD)', 'Final Action Date history')}</div>${lineChart(DATA.history?.points || [])}</div>
  <div class="grid g2"><div class="card"><div class="card-t">${_('Bảng A – Ngày chốt cấp visa (EB)', 'Final Action Dates chart (EB)')}</div>${tableFrom(vb?.fad_table, vb?.ow?.fad || '')}</div>
  <div class="card"><div class="card-t">${_('Bảng B – Ngày chốt nộp hồ sơ (EB)', 'Dates for Filing chart (EB)')}</div>${tableFrom(vb?.dff_table, vb?.ow?.dff || '')}</div></div>
  <div class="card"><div class="card-t">${_('Dữ liệu từng tháng', 'Month by month')}</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${_('Tháng Bulletin', 'Bulletin month')}</th><th class="num">Final Action Date</th><th>${_('Nguồn', 'Source')}</th></tr></thead><tbody>${pts.map(p => `<tr><td>${p.m}</td><td class="num">${p.current ? 'C (Current)' : fmt(p.fad)}</td><td>${p.seed ? `<span class="badge b-amber">${_('ước tính', 'estimate')}</span>` : `<span class="badge b-green">${_('chính thức', 'official')}</span>`}</td></tr>`).join('')}</tbody></table></div></div>`;
  bindVbManual();
}
function viewInterview() {
  const cs = cases().map(c => ({ c, f: pdOf(c) ? forecastPD(pdOf(c)) : null, r: roadmap(c).find(x => x.s.id === 'interview') }));
  $('#main').innerHTML = `
  ${glossCard('iv')}
  <div class="card"><div class="card-t">${_('Thông báo mới nhất – TLSQ Hoa Kỳ tại TP.HCM', 'Latest notices – U.S. Consulate General HCMC')}</div>
   <p class="hint">${_('Không có bảng công khai lịch phỏng vấn theo từng Case; lịch được gửi riêng cho bạn/luật sư. Dưới đây là thông báo mới nhất bot lấy được từ nguồn chính thức.', 'There is no public per-case interview calendar; notices are sent to you/your attorney. Below are the latest official notices the bot found.')}</p>${srcList(['hcmc', 'hcmc_home', 'iv_process'], 6)}</div>
  <div class="card"><div class="card-t">${_('Ước tính phỏng vấn cho hồ sơ của bạn', 'Interview estimate for your cases')}</div>${cs.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>${_('Hồ sơ', 'Case')}</th><th>PD</th><th>${_('PD đến hạn', 'PD current')}</th><th class="num">${_('Phỏng vấn dự kiến (sớm – trung vị – muộn)', 'Expected interview (early – median – late)')}</th></tr></thead><tbody>${cs.map(x => `<tr><td>${esc(cTitle(x.c))}</td><td>${fmt(pdOf(x.c))}</td><td>${x.f ? (x.f.current ? `<span class="badge b-green">${_('Đã đến hạn', 'Current')}</span>` : fmtM(x.f.med)) : '—'}</td><td class="num">${x.r ? `${fmtM(x.r.lo)} – <b>${fmtM(x.r.md)}</b> – ${fmtM(x.r.hi)}` : _('đã xong', 'done')}</td></tr>`).join('')}</tbody></table></div><p class="note">${_('Chi tiết và biểu đồ dự báo nằm ở trang “Hồ sơ của tôi”.', 'Details and the forecast chart are on the “My cases” page.')}</p>` : `<div class="empty">${_('Thêm hồ sơ ở mục “Hồ sơ của tôi”.', 'Add a case under “My cases”.')}</div>`}</div>`;
}
function viewNVC() {
  $('#main').innerHTML = `${glossCard('nvc')}
  <div class="card"><div class="card-t">${_('Thời gian xử lý NVC (trích từ trang chính thức)', 'NVC processing times (extracted from the official page)')}</div>${srcList(['nvc_timeframes'], 12)}</div>`;
}
function viewVN() {
  const e = DATA.employers, v = e?.vn;
  const max = a => Math.max(1, ...a);
  const bars = (rows, col, w) => rows.map(r => `<div class="bar"><span class="n" title="${esc(r.name)}">${esc(r.name || '—')}</span><i style="width:${Math.max(2, r.n / max(rows.map(x => x.n)) * w)}%;background:${col}"></i><em>${r.n}</em></div>`).join('');
  const yrs = Object.entries(v?.by_year || {}).sort().map(([name, n]) => ({ name, n }));
  const dos = 'https://travel.state.gov/content/travel/en/legal/visa-law0/visa-statistics/immigrant-visa-statistics/monthly-immigrant-visa-issuances.html';
  $('#main').innerHTML = `
  <div class="warn">ℹ ${_('Báo cáo tập trung <b>người lao động quốc tịch Việt Nam</b>, diện EB3 Other Workers (lọc gần đúng: học vấn ≤ phổ thông (high school), kinh nghiệm ≤ 24 tháng). “PERM certified” là số vị trí Bộ Lao động duyệt, <b>không phải số visa đã cấp</b>. Bộ Ngoại giao không công bố số visa theo từng hãng.', 'This report focuses on <b>workers of Vietnamese nationality</b> in EB3 Other Workers (approximate filter: education ≤ high school, experience ≤ 24 months). “Certified PERM” counts positions approved by the Labor Dept., <b>not visas issued</b>. The State Dept. does not publish visas by employer.')}</div>
  ${v && v.total ? `<div class="grid g3" style="margin-bottom:14px">
   <div class="kpi"><div class="l">${_('PERM certified (VN)', 'Certified PERM (VN)')}</div><div class="v">${v.total.toLocaleString(LANG === 'vi' ? 'vi-VN' : 'en-US')}</div><div class="s">FY ≤ ${e.fy}</div></div>
   <div class="kpi"><div class="l">${_('Số hãng tuyển lao động VN', 'Employers hiring from VN')}</div><div class="v">${v.employers.toLocaleString(LANG === 'vi' ? 'vi-VN' : 'en-US')}</div></div>
   <div class="kpi"><div class="l">${_('Cập nhật', 'Updated')}</div><div class="v" style="font-size:16px">${fmt(e.generated.slice(0, 10))}</div></div></div>
  <div class="grid g2"><div class="card"><div class="card-t">${_('Top hãng/xưởng tuyển lao động Việt Nam', 'Top employers hiring Vietnamese workers')}</div>${bars(v.top.slice(0, 15).map(x => ({ name: x.name, n: x.certified })), 'var(--pri)', 55)}</div>
  <div class="card"><div class="card-t">${_('Theo năm quyết định của DOL', 'By DOL decision year')}</div>${bars(yrs, 'var(--green)', 70)}</div></div>
  <div class="grid g2"><div class="card"><div class="card-t">${_('Theo tiểu bang nơi làm việc', 'By worksite state')}</div>${bars(v.by_state, 'var(--violet)', 60)}</div>
  <div class="card"><div class="card-t">${_('Theo nhóm nghề (SOC)', 'By occupation (SOC)')}</div>${bars(v.by_job, 'var(--amber)', 40)}</div></div>`
  : `<div class="card empty">${_('Chưa có dữ liệu báo cáo Việt Nam. Vào GitHub → Actions → “Daily data update” → Run workflow để nạp lần đầu (bot tải file PERM Disclosure của DOL).', 'No Vietnam report data yet. Go to GitHub → Actions → “Daily data update” → Run workflow to load it (the bot downloads the DOL PERM Disclosure files).')}</div>`}
  <div class="card"><div class="card-t">${_('Visa đã cấp cho Việt Nam', 'Visas issued for Vietnam')}</div>
   <ul class="l"><li>${_('Số visa EB3 cấp tại TLSQ TP.HCM theo tháng và số theo quốc tịch Việt Nam do Bộ Ngoại giao công bố dạng PDF/bảng. Mục này chưa được đọc tự động; xem trực tiếp:', 'Monthly EB3 visas issued at the HCMC consulate, and totals by Vietnamese nationality, are published by the State Dept. as PDF/tables. This section is not automated yet; see:')} <a href="${dos}" target="_blank" rel="noopener">${_('Số visa định cư cấp hằng tháng (Monthly Immigrant Visa Issuances)', 'Monthly Immigrant Visa Issuances')} ↗</a></li>
   <li><a href="https://flag.dol.gov/case-status-search" target="_blank" rel="noopener">${_('DOL – tra cứu tình trạng hồ sơ PWD/PERM', 'DOL – PWD/PERM case status search')} ↗</a></li></ul>${srcList(['dol_times', 'dol_case'], 5)}</div>
  ${glossCard('report')}`;
}
function viewGuide() {
  $('#main').innerHTML = `
  <div class="card"><div class="card-t">${_('EB3 Other Workers (lao động phổ thông) là gì?', 'What is EB3 Other Workers (Unskilled)?')}</div><ul class="l">
   <li>${_('Visa định cư theo diện việc làm hạng 3, nhóm “Other Workers”: công việc cần dưới 2 năm đào tạo/kinh nghiệm (nhà máy, đóng gói, xây dựng, chăm sóc, khách sạn…). Hạn ngạch nhỏ nên thường có <b>hàng chờ nhiều năm</b>.', 'Employment-based third-preference immigrant visa, “Other Workers”: jobs needing less than 2 years of training/experience (factories, packing, construction, caregiving, hotels…). The small quota usually means a <b>multi-year wait</b>.')}</li>
   <li>${_('<b>Chủ lao động Mỹ bảo lãnh</b>. Người lao động không phải trả phí PERM/luật sư theo quy định của DOL – cảnh giác môi giới thu tiền “bảo đảm visa”.', 'A <b>U.S. employer sponsors</b> you. Under DOL rules workers do not pay PERM/attorney costs – beware of agents charging a “guaranteed visa”.')}</li></ul></div>
  <div class="card"><div class="card-t">${_('Lộ trình', 'Roadmap')} ${DATA.steps.length} ${_('bước', 'steps')}</div><div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>${_('Giai đoạn', 'Phase')}</th><th>${_('Bước', 'Step')}</th><th>${_('Thực hiện', 'Who')}</th><th class="num">${_('Thường mất (ngày)', 'Typical (days)')}</th></tr></thead><tbody>${DATA.steps.map((s, i) => `<tr><td>${i + 1}</td><td>${PH[s.phase]}</td><td>${esc(sName(s))}</td><td>${esc(sWho(s))}</td><td class="num">${s.p25}–${s.p75}</td></tr>`).join('')}</tbody></table></div><p class="hint">${_('Thời lượng là ước lượng tham khảo (sửa trong public/data/steps.json), không phải số chính thức.', 'Durations are rough estimates (editable in public/data/steps.json), not official figures.')}</p></div>
  <div class="grid g2">
  <div class="card"><div class="card-t">${_('Người nộp đơn cần theo dõi', 'What applicants should watch')}</div><ul class="l">
   <li>${_('<b>Priority Date (ngày ưu tiên)</b> so với <b>ngày chốt cấp visa (FAD)</b> hằng tháng – mốc quyết định khi nào được phỏng vấn.', '<b>Priority Date</b> vs the monthly <b>Final Action Date</b> – this decides when you can be interviewed.')}</li>
   <li>${_('<b>Retrogression:</b> FAD có thể lùi; hồ sơ phải chờ thêm.', '<b>Retrogression:</b> the FAD can move backward; you wait longer.')}</li>
   <li>${_('<b>Email & CEAC:</b> NVC liên lạc qua email – kiểm tra spam, luôn cập nhật địa chỉ; luật sư thường nhận thông báo thay bạn.', '<b>Email & CEAC:</b> NVC writes by email – check spam and keep your address current; attorneys often receive notices for you.')}</li>
   <li>${_('<b>Hãng bảo lãnh:</b> còn hoạt động? Đổi/rút/phá sản ảnh hưởng hồ sơ – hỏi luật sư.', '<b>The sponsoring employer:</b> still operating? A change, withdrawal or bankruptcy affects the case – ask your attorney.')}</li>
   <li>${_('<b>Vợ/chồng và con dưới 21 tuổi chưa kết hôn</b> đi cùng; theo dõi tuổi con (CSPA).', '<b>Spouse and unmarried children under 21</b> can accompany you; watch the children’s ages (CSPA).')}</li>
   <li>${_('<b>Giấy tờ:</b> hộ chiếu còn hạn, lý lịch tư pháp, giấy khai sinh/hôn thú, bản dịch; khai nhất quán với DS-260.', '<b>Documents:</b> valid passport, police certificates, birth/marriage certificates, translations; keep answers consistent with the DS-260.')}</li>
   <li>${_('<b>Sau khi có visa:</b> đóng USCIS Immigrant Fee, nhập cảnh Mỹ trong hạn ghi trên visa.', '<b>After the visa:</b> pay the USCIS Immigrant Fee and enter the U.S. before the visa’s expiry.')}</li></ul></div>
  <div class="card"><div class="card-t">${_('Rủi ro & lưu ý', 'Risks & cautions')}</div><ul class="l">
   <li>${_('<b>Lừa đảo:</b> trang/zalo giả mạo NVC, yêu cầu chuyển tiền.', '<b>Scams:</b> fake NVC sites/chats asking for transfers.')}</li>
   <li>${_('<b>Thời hạn:</b> không phản hồi NVC khoảng 1 năm sau khi có visa khả dụng có thể bị chấm dứt hồ sơ.', '<b>Deadlines:</b> not responding to NVC for about a year after a visa becomes available can lead to termination.')}</li>
   <li>${_('<b>Thay đổi chính sách</b>, tạm dừng visa theo quốc gia, “administrative processing”.', '<b>Policy changes</b>, country-specific visa pauses, “administrative processing”.')}</li>
   <li>${_('Thông tin trên website là tham khảo – luôn đối chiếu nguồn chính thức và luật sư di trú.', 'Information here is for reference only – always verify with official sources and an immigration attorney.')}</li></ul></div></div>
  ${officialSources()}`;
}


/* 17 nguồn chính thức (do người dùng cung cấp), nhóm theo giai đoạn. auto: 1 = web tự cập nhật, 0 = chỉ liên kết/nhập tay */
function officialSources() {
  const U = 'https://', T = U + 'travel.state.gov/content/travel/en/', GR = [
    [['1. Chương trình & lao động (DOL)', '1. Program & labor certification (DOL)'], [
      [U + 'www.uscis.gov/working-united-states/permanent-workers/employment-based-immigration-third-preference-eb-3', ['Chương trình EB-3 (USCIS)', 'EB-3 program (USCIS)'], 0],
      [U + 'flag.dol.gov/processingtimes', ['Thời gian xử lý PWD/PERM (DOL)', 'PWD/PERM processing times (DOL)'], 1],
      [U + 'www.dol.gov/agencies/eta/foreign-labor/performance', ['Kết quả PERM theo quý (DOL)', 'PERM quarterly results (DOL)'], 1],
      [U + 'flag.dol.gov/case-status-search', ['Tra cứu tình trạng hồ sơ PWD/PERM', 'PWD/PERM case status search'], 0],
      [U + 'www.plc.doleta.gov/eta_start.cfm?actiontype=home', ['ETA Foreign Labor Certification', 'ETA Foreign Labor Certification'], 0],
      [U + 'www.dol.gov/sites/dolgov/files/ETA/oflc/pdfs/9089form.pdf', ['Mẫu ETA-9089 (PDF)', 'Form ETA-9089 (PDF)'], 0]]],
    [['2. USCIS & NVC', '2. USCIS & NVC'], [
      [U + 'www.uscis.gov/sites/default/files/document/forms/i-140.pdf', ['Mẫu I-140 (PDF)', 'Form I-140 (PDF)'], 0],
      [U + 'egov.uscis.gov/processing-times/', ['Thời gian xử lý hồ sơ USCIS', 'USCIS case processing times'], 1],
      [U + 'egov.uscis.gov/casestatus/landing.do', ['Tra cứu tình trạng hồ sơ USCIS', 'USCIS case status'], 0],
      [U + 'www.uscis.gov/forms/our-fees', ['Lệ phí chính phủ (USCIS)', 'Government fees (USCIS)'], 0]]],
    [['3. Visa Bulletin, DS-260 & lãnh sự quán', '3. Visa Bulletin, DS-260 & consulate'], [
      [T + 'legal/visa-law0/visa-bulletin.html', ['Visa Bulletin hằng tháng', 'Monthly Visa Bulletin'], 1],
      [T + 'legal/visa-law0/visa-statistics/immigrant-visa-statistics/monthly-immigrant-visa-issuances.html', ['Số visa cấp hằng tháng', 'Monthly immigrant visa issuances'], 0],
      [U + 'ceac.state.gov/IV/Login.aspx', ['Khai DS-260 online (CEAC)', 'DS-260 online (CEAC)'], 0],
      [U + 'vn.usembassy.gov/vi/visas-vi/', ['Lãnh sự quán Hoa Kỳ tại Việt Nam – visa', 'U.S. Mission Vietnam – visas'], 1],
      [U + 'vn.usembassy.gov/visas/immigrant-visas/medical-examination-and-vaccination/', ['Khám sức khỏe & tiêm chủng tại Việt Nam', 'Medical exam & vaccination in Vietnam'], 0]]],
    [['4. Sau khi nhập cảnh', '4. After arrival'], [
      [U + 'www.uscis.gov/sites/default/files/document/forms/i-485.pdf', ['Mẫu I-485 (PDF)', 'Form I-485 (PDF)'], 0],
      [U + 'www.uscis.gov/i-485', ['I-485 và hướng dẫn điền đơn', 'I-485 and filing instructions'], 0],
      [U + 'www.uscis.gov/citizenship/learners/study-test/study-materials-civics-test/becoming-us-citizen-overview-naturalization-process', ['Quy trình nhập quốc tịch Hoa Kỳ', 'Becoming a U.S. citizen – overview'], 0]]]];
  const a = (u, t, auto) => `<li><a target="_blank" rel="noopener" href="${u}">${esc(_(t[0], t[1]))}</a>${auto ? ` <span class="badge b-green" title="${esc(_('Website/bot có tự đọc nguồn này (có thể bị chặn tạm thời)', 'The site/bot tries to read this source automatically (may be blocked at times)'))}">${_('tự cập nhật', 'auto')}</span>` : ''}</li>`;
  return `<div class="card"><div class="card-t">🔗 ${_('Nguồn chính thức (18 liên kết)', 'Official sources (18 links)')}</div>
   <p class="hint">${_('Nhãn “tự cập nhật” = website/bot có cố gắng tự đọc nguồn này. Một số trang (travel.state.gov, egov.uscis.gov, vn.usembassy.gov) chặn truy cập tự động nên đôi khi phải nhập tay/mở link.', 'The “auto” label = the site/bot tries to read the source on its own. Some pages (travel.state.gov, egov.uscis.gov, vn.usembassy.gov) block automated access, so you may need to enter data by hand or open the link.')}</p>
   <div class="grid g2">${GR.map(([t, l]) => `<div><b style="color:var(--tx1)">${esc(_(t[0], t[1]))}</b><ul class="l">${l.map(x => a(x[0], x[1], x[2])).join('')}</ul></div>`).join('')}</div></div>`;
}

/* ---------- Làm mới trực tiếp theo lịch từng nhóm ---------- */
const LIVE = {};   // g -> { at: Date, ttl: giây, ok: bool }
const LIVE_INFO = {
  bulletin: ['Visa Bulletin (Bảng A/B)', 'Visa Bulletin (Chart A/B)', 'mỗi 15 phút trong ngày 5–20 hằng tháng (lúc bản mới thường ra), còn lại mỗi 2 giờ', 'every 15 min on days 5–20 of each month (when the new bulletin usually appears), otherwise every 2 hours'],
  notices: ['Thông báo TLSQ TP.HCM & quy trình visa', 'HCMC consulate notices & visa process', 'mỗi 1 giờ', 'every hour'],
  nvc: ['NVC – thời gian xử lý', 'NVC – processing times', 'mỗi 6 giờ', 'every 6 hours'],
  dol: ['DOL / USCIS – thời gian xử lý, tra cứu hồ sơ', 'DOL / USCIS – processing times & case status', 'mỗi ngày', 'daily'],
  perm: ['Báo cáo PERM Việt Nam & lịch sử Visa Bulletin 5 năm', 'Vietnam PERM report & 5-year Visa Bulletin history', 'GitHub Actions: lịch sử mỗi ngày 05:00 (VN), PERM mỗi thứ Hai (DOL công bố theo quý)', 'GitHub Actions: history daily at 05:00 (VN), PERM every Monday (DOL publishes quarterly)']
};
const tzName = d => { const o = -d.getTimezoneOffset(), a = Math.abs(o); return 'GMT' + (o >= 0 ? '+' : '-') + Math.floor(a / 60) + (a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''); };
const dt = d => { if (!d) return '—'; if (LANG === 'vi') { const p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())} (${tzName(d)})`; } return d.toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + ' (' + tzName(d) + ')'; };
async function liveGroup(g) {
  const st = LIVE[g] = LIVE[g] || { at: null, ttl: 300, ok: false, next: 0 };
  try {
    const r = await fetch('/api/live?g=' + g, { cache: 'no-store' }); if (!r.ok) throw 0;
    const j = await r.json(); const before = JSON.stringify([DATA['visa-bulletin'], DATA.pages, DATA.history]);
    if (j.visaBulletin) {
      const v = j.visaBulletin;
      DATA['visa-bulletin'] = { seed: false, generated: j.generated, bulletin: v.bulletin, url: v.url, ow: v.ow, eb3: v.eb3, fad_table: v.fad_table, dff_table: v.dff_table };
      const pts = DATA.history.points, i = pts.findIndex(p => p.m === v.bulletin), pt = { m: v.bulletin, fad: v.ow.fad, current: v.ow.current || undefined };
      if (i >= 0) pts[i] = pt; else pts.push(pt);
      pts.sort((a, b) => a.m.localeCompare(b.m));
    }
    DATA.pages = DATA.pages || { sources: {} };
    Object.entries(j.pages || {}).forEach(([k, s]) => { DATA.pages.sources[k] = s; });
    const got = g === 'bulletin' ? !!j.visaBulletin : Object.keys(j.pages || {}).length > 0;
    Object.assign(st, { at: new Date(j.generated), ttl: j.ttl, ok: got, next: Date.now() + (got ? j.ttl : 300) * 1000 });
    renderFresh();
    const changed = before !== JSON.stringify([DATA['visa-bulletin'], DATA.pages, DATA.history]);
    const busy = document.querySelector('#ov.on') || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName || '');
    if (changed && !busy) { const y = window.scrollY; route(); window.scrollTo(0, y); }
  } catch { st.next = Date.now() + 300 * 1000; renderFresh(); }
}
function liveTick() { Object.keys(LIVE_INFO).filter(g => g !== 'perm').forEach(g => { if (!LIVE[g] || Date.now() >= LIVE[g].next) liveGroup(g); }); }
function liveSchedule() {
  const rows = Object.entries(LIVE_INFO).map(([g, v]) => { const st = LIVE[g]; const isLive = g !== 'perm';
    return `<tr><td>${esc(_(v[0], v[1]))}</td><td>${esc(_(v[2], v[3]))}</td><td>${isLive ? (st?.ok ? dt(st.at) : `<span class="badge b-amber">${_('chưa lấy được', 'not fetched')}</span>`) : (DATA.employers?.generated ? dt(new Date(DATA.employers.generated)) : '—')}</td><td>${isLive && st?.next ? dt(new Date(st.next)) : '—'}</td></tr>`; }).join('');
  openModal(`<div class="modal-h">${_('Lịch quét dữ liệu', 'Data refresh schedule')}<button class="btn btn-xs" id="mx">✕</button></div><div class="modal-b"><div class="tbl-wrap"><table class="tbl"><thead><tr><th>${_('Dữ liệu', 'Data')}</th><th>${_('Chu kỳ', 'Frequency')}</th><th>${_('Lần cập nhật gần nhất', 'Last update')}</th><th>${_('Lần quét kế tiếp', 'Next check')}</th></tr></thead><tbody>${rows}</tbody></table></div><p class="hint">${_('Trang tự quét theo lịch này khi đang mở; nhiều người dùng chung một lần quét (cache) nên không gọi dồn vào các trang chính phủ.', 'The page checks on this schedule while open; users share one cached fetch, so government sites are not hit repeatedly.')}</p></div>`);
  $('#mx').onclick = closeModal;
}
function renderFresh() {
  const el = $('#fresh'); if (!el) return; el.style.display = '';
  const ok = Object.values(LIVE).filter(s => s.ok && s.at); const last = ok.length ? new Date(Math.max(...ok.map(s => +s.at))) : null;
  el.style.cursor = 'pointer'; el.setAttribute('role', 'button'); el.tabIndex = 0;
  if (last) { el.textContent = _('● Trực tiếp · ', '● Live · ') + dt(last); el.className = 'badge b-green'; el.title = _('Bấm để xem lịch quét từng loại dữ liệu', 'Click to see the refresh schedule per data type'); }
  else if (cases().some(c => c.caseNo)) { el.style.display = 'none'; }
  else { const g = DATA.pages?.generated || DATA['visa-bulletin']?.generated; el.textContent = g ? _('Dữ liệu: ', 'Data: ') + fmt(g.slice(0, 10)) : _('Chưa có dữ liệu thật', 'No live data yet'); el.className = 'badge b-gray'; el.title = _('Bấm để xem lịch quét', 'Click to see the refresh schedule'); }
}

/* ---------- Khung ---------- */
const VIEWS = { home: ['◧', ['Tổng quan', 'Overview'], viewHome], cases: ['☑', ['Hồ sơ của tôi', 'My cases'], viewCases], vb: ['📅', ['Visa Bulletin', 'Visa Bulletin'], viewVB], iv: ['🎙', ['Lịch phỏng vấn HCMC', 'HCMC interviews'], viewInterview], nvc: ['🗂', ['Lịch duyệt NVC', 'NVC review'], viewNVC], vn: ['📊', ['Báo cáo Việt Nam', 'Vietnam report'], viewVN], prep: ['📋', ['Chuẩn bị & phí', 'Prepare & fees'], viewPrep], quiz: ['📝', ['Luyện phỏng vấn', 'Interview quiz'], viewQuiz], guide: ['ℹ', ['Hướng dẫn EB3', 'EB3 guide'], viewGuide] };
const vName = k => VIEWS[k][1][LANG === 'vi' ? 0 : 1];
function renderNav() {
  $('#nav').innerHTML = Object.entries(VIEWS).map(([k, v]) => `<a class="nav-item" data-k="${k}" href="#${k}" target="_blank" rel="noopener"><span>${v[0]}</span>${vName(k)}</a>`).join('');
  $('.side-foot').textContent = _('Dữ liệu cập nhật tự động hằng ngày từ nguồn chính thức. Chỉ mang tính tham khảo, không phải tư vấn pháp lý.', 'Data refreshes daily from official sources. For information only, not legal advice.');
  $('#vi').classList.toggle('on', LANG === 'vi'); $('#en').classList.toggle('on', LANG === 'en');
  document.documentElement.lang = LANG;
  renderFresh();
}
/* ---------- Thu gọn / mở rộng các ô lớn ---------- */
const CZ = { get: () => { try { return JSON.parse(localStorage.getItem('eb3.cz') || '{}'); } catch { return {}; } }, set: o => localStorage.setItem('eb3.cz', JSON.stringify(o)) };
function decorateCards() {
  const main = $('#main'); if (!main) return;
  main.querySelectorAll('.card, .emp').forEach((el, idx) => {
    const t = el.querySelector(':scope > .card-t'); if (!t || t.querySelector('.cz')) return;
    const key = location.hash + '|' + ((t.childNodes[0] && t.childNodes[0].textContent) || '').replace(/\s+/g, ' ').trim().slice(0, 40) + '|' + idx;
    const b = document.createElement('button'); b.type = 'button'; b.className = 'cz'; b.setAttribute('aria-label', _('Thu gọn / mở ra', 'Collapse / expand'));
    const apply = c => { el.classList.toggle('collapsed', c); b.textContent = c ? '▸' : '▾'; b.title = c ? _('Mở ra', 'Expand') : _('Thu nhỏ', 'Collapse'); };
    apply(!!CZ.get()[key]);
    const toggle = () => { const c = !el.classList.contains('collapsed'); apply(c); const o = CZ.get(); if (c) o[key] = 1; else delete o[key]; CZ.set(o); };
    b.onclick = e => { e.stopPropagation(); toggle(); };
    t.classList.add('czt'); t.onclick = e => { if (!e.target.closest('a,button,input,select,textarea')) toggle(); };
    t.appendChild(b);
  });
}
new MutationObserver(decorateCards).observe(document.documentElement, { childList: true, subtree: true });
function route() {
  const k = (location.hash.slice(1) in VIEWS) ? location.hash.slice(1) : 'home';
  renderNav();
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.k === k));
  $('#title').textContent = vName(k); document.title = 'EB3 Status – ' + vName(k); VIEWS[k][2](); $('#sidebar').classList.remove('open'); window.scrollTo(0, 0);
}
function openModal(h) { $('#modal').innerHTML = h; $('#ov').classList.add('on'); }
function closeModal() { $('#ov').classList.remove('on'); }
function toast(m) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = m; document.body.append(t); setTimeout(() => t.remove(), 3500); }
function setLang(l) { LANG = l; try { localStorage.setItem('eb3.lang', l); } catch { } route(); }
(async function init() {
  $('#menuBtn').onclick = () => $('#sidebar').classList.toggle('open');
  $('#themeBtn').onclick = () => { const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; localStorage.setItem('eb3.theme', t); };
  $('#vi').onclick = () => setLang('vi'); $('#en').onclick = () => setLang('en');
  $('#ov').onclick = e => { if (e.target.id === 'ov') closeModal(); };
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => { });
  let dip; window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); dip = e; $('#installBtn').style.display = ''; });
  $('#installBtn').onclick = async () => { if (dip) { dip.prompt(); await dip.userChoice; dip = null; $('#installBtn').style.display = 'none'; } };
  if (/iphone|ipad/i.test(navigator.userAgent) && !navigator.standalone && !store.get('iosHint', false)) { store.set('iosHint', true); toast(_('iPhone: bấm nút Chia sẻ → “Thêm vào Màn hình chính” để cài app', 'iPhone: tap Share → “Add to Home Screen” to install the app')); }
  await load();
  window.addEventListener('hashchange', route); route();
  liveTick(); setInterval(liveTick, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) liveTick(); });
  $('#fresh').onclick = liveSchedule; $('#fresh').onkeydown = e => { if (e.key === 'Enter') liveSchedule(); };
})();
