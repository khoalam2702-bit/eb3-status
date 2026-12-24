/* Chuẩn bị hồ sơ: giấy tờ theo bước · người đi kèm & CSPA · hạn quan trọng · chuẩn bị phỏng vấn.
   Nội dung là gợi ý chung – luôn đối chiếu thông báo của NVC / Lãnh sự quán và luật sư. Không nêu số tiền/thời hạn khi chưa có nguồn chính thức. */
const PREP_SRC = {
  iv: 'https://travel.state.gov/content/travel/en/us-visas/immigrate/the-immigrant-visa-process.html',
  nvc: 'https://travel.state.gov/content/travel/en/us-visas/immigrate/nvc-timeframes.html',
  vn: 'https://vn.usembassy.gov/visas/',
  fees: 'https://travel.state.gov/content/travel/en/us-visas/visa-information-resources/fees/fees-for-visa-services.html',
  uscisFee: 'https://www.uscis.gov/forms/filing-fees',
  cspa: 'https://www.uscis.gov/policy-manual/volume-7-part-a-chapter-7',
  ceac: 'https://ceac.state.gov/CEACStatTracker/Status.aspx?App=IV'
};
// Mỗi mục: [id, vi, en]
const PREP_DOCS = [
  { id: 'nvc', c: '#2563eb', vi: 'NVC – DS-260 & giấy tờ dân sự', en: 'NVC – DS-260 & civil documents', items: [
    ['pp', 'Hộ chiếu còn hạn (bản scan rõ nét)', 'Valid passport (clear scan)'],
    ['bc', 'Giấy khai sinh', 'Birth certificate'],
    ['mc', 'Giấy đăng ký kết hôn / quyết định ly hôn (nếu có)', 'Marriage certificate / divorce decree (if any)'],
    ['pc', 'Lý lịch tư pháp (theo hướng dẫn của NVC)', 'Police certificate (as instructed by NVC)'],
    ['ph', 'Ảnh theo quy cách visa Mỹ', 'Photo meeting U.S. visa specifications'],
    ['ds', 'Hoàn tất DS-260 và gửi giấy tờ lên CEAC', 'Complete DS-260 and upload documents in CEAC'],
    ['rp', 'Trả lời mọi yêu cầu bổ sung của NVC / luật sư', 'Reply to every NVC / attorney request']] },
  { id: 'pre', c: '#059669', vi: 'Trước phỏng vấn tại TP.HCM', en: 'Before the HCMC interview', items: [
    ['md', 'Đặt lịch khám sức khỏe tại cơ sở được chỉ định', 'Book the medical exam at a designated clinic'],
    ['or', 'Chuẩn bị bản gốc giấy tờ dân sự (+ bản dịch nếu cần)', 'Prepare original civil documents (+ translations if needed)'],
    ['pv', 'Hộ chiếu còn hạn', 'Passport still valid'],
    ['jl', 'Thư/giấy tờ việc làm từ hãng bảo trợ (nếu có)', 'Employment letter / papers from the sponsoring employer (if any)'],
    ['i1', 'Bản sao I-140 và thư thông báo của NVC', 'Copy of I-140 and NVC notices']] }
];
const PREP_IV = [
  ['al', 'Thư mời phỏng vấn (appointment letter)', 'Interview appointment letter'],
  ['pp', 'Hộ chiếu (+ hộ chiếu cũ)', 'Passport (+ old passports)'],
  ['mr', 'Kết quả khám sức khỏe (phong bì dán kín)', 'Medical exam result (sealed envelope)'],
  ['cd', 'Giấy tờ dân sự bản gốc + bản dịch (nếu cần)', 'Original civil documents + translations (if needed)'],
  ['ph', 'Ảnh theo quy cách', 'Photos as specified'],
  ['jb', 'Giấy tờ việc làm từ hãng bảo trợ (nếu có)', 'Employment papers from the sponsoring employer (if any)']
];
const PREP_FAQ = [
  ['221(g) là gì? Có phải bị từ chối?', 'Không hẳn: thường là yêu cầu bổ sung giấy tờ hoặc xử lý hành chính thêm. Làm đúng hướng dẫn trong thư và nộp lại đúng cách.', 'What is 221(g)? Is it a refusal?', 'Not necessarily: usually a request for more documents or administrative processing. Follow the letter and resubmit as instructed.'],
  ['“Administrative Processing” kéo dài bao lâu?', 'Không có mốc cố định công khai. Theo dõi email và trạng thái CEAC; hỏi luật sư.', 'How long does Administrative Processing take?', 'There is no published fixed timeline. Watch your email and CEAC status; ask your attorney.'],
  ['Nếu hãng bảo lãnh ngừng hoạt động?', 'Hỏi luật sư ngay – có thể ảnh hưởng I-140 và hồ sơ. Xem khối “Tình hình hãng bảo trợ” ở Hồ sơ của tôi.', 'What if the sponsoring employer stops operating?', 'Ask your attorney right away – it can affect the I-140 and your case. See the “Sponsoring employer status” block in My cases.']
];
const caseKey = c => c.caseNo || c.label || 'case';
// Trạng thái checklist nằm TRONG hồ sơ (c.prep) để xuất/nhập JSON cùng hồ sơ; tự chuyển dữ liệu cũ từ localStorage
const pSt = c => c.prep || LS.get('eb3.prep.' + caseKey(c), {});
let PREP_I = 0, PREP_T = 'docs';
function prepNum(i) { return `<span class="num-b">${i}</span>`; }
function prepChecklist(c, groups) {
  const st = pSt(c); let n = 0;
  return groups.map(g => `<div class="ph" style="--c:${g.c}">${esc(_(g.vi, g.en))}</div>${g.items.map(([id, vi, en]) => { n++; const k = (g.id || 'iv') + ':' + id; return `<label class="prow ${st[k] ? 'done' : ''}">${prepNum(n)}<input type="checkbox" data-pk="${k}" ${st[k] ? 'checked' : ''}><span class="t">${esc(_(vi, en))}</span></label>`; }).join('')}`).join('');
}
function prepProgress(c) {
  const st = pSt(c), all = PREP_DOCS.flatMap(g => g.items.map(i => g.id + ':' + i[0])), n = all.filter(k => st[k]).length;
  return `<div style="display:flex;gap:10px;align-items:center"><div class="progress" style="flex:1"><i style="width:${Math.round(100 * n / all.length)}%"></i></div><b>${n}/${all.length}</b></div>`;
}
// ---- Người đi kèm
const addYears = (d, n) => new Date(Date.UTC(d.getUTCFullYear() + n, d.getUTCMonth(), d.getUTCDate()));
function ageText(dob) { const t = today(); let y = t.getUTCFullYear() - dob.getUTCFullYear(), m = t.getUTCMonth() - dob.getUTCMonth(); if (t.getUTCDate() < dob.getUTCDate()) m--; if (m < 0) { y--; m += 12; } return _(`${y} tuổi ${m} tháng`, `${y}y ${m}m`); }
function famCard(c, m, idx) {
  const dob = DB(m.dob), rel = m.rel === 'spouse' ? _('Vợ/chồng', 'Spouse') : _('Con', 'Child');
  let body = `<div class="hint">${dob ? _('Sinh', 'Born') + ' ' + fmt(dob) + ' · ' + ageText(dob) : _('Chưa nhập ngày sinh', 'No date of birth')}</div>`, tone = '';
  if (m.rel === 'child' && dob) {
    const t21 = addYears(dob, 21), left = Math.round((t21 - today()) / DAY), iv = roadmap(c).find(x => x.s.id === 'interview');
    const after = iv && iv.md > t21, months = Math.round(left / 30.4);
    const pct = Math.max(2, Math.min(100, 100 - left / (21 * 365) * 100));
    tone = left <= 0 ? 'var(--red)' : after || months <= 18 ? 'var(--amber)' : '';
    body += `<div class="age"><i style="width:${pct}%"></i><s></s></div><div class="hint">${left > 0 ? _(`Còn ~<b>${months} tháng</b> đến sinh nhật thứ 21 (${fmt(iso(t21))}).`, `~<b>${months} months</b> to the 21st birthday (${fmt(iso(t21))}).`) : _('<b>Đã đủ 21 tuổi.</b>', '<b>Already 21.</b>')} ${iv ? _('Dự báo phỏng vấn:', 'Forecast interview:') + ' <b>' + fmtM(iv.md) + '</b> → ' + (after ? `<b style="color:var(--red)">${_('SAU', 'AFTER')}</b>` : _('trước', 'before')) + ' ' + _('sinh nhật 21.', 'the 21st birthday.') : ''}</div>
      <p class="hint" style="margin:6px 0 0">${_('Quy định CSPA có thể tính “tuổi” khác tuổi thật. Web chỉ cảnh báo sớm – <b>hãy hỏi luật sư để xác nhận</b>.', 'CSPA may compute “age” differently from the real age. This is only an early warning – <b>ask your attorney to confirm</b>.')}</p>`;
  } else if (m.rel === 'spouse') body += `<div style="margin-top:6px"><span class="badge b-green">${_('Không có hạn tuổi', 'No age limit')}</span></div>`;
  return `<div class="mem" style="${tone ? 'border-color:' + tone : ''}"><h4>${prepNum(idx + 1)} ${esc(m.name || '—')} <span class="badge b-gray">${rel}</span>${tone ? ` <span class="badge b-amber">⚠ ${_('cần lưu ý', 'attention')}</span>` : ''}</h4>${body}<div style="margin-top:6px"><button class="btn btn-xs" data-fe="${idx}">${_('Sửa', 'Edit')}</button> <button class="btn btn-xs btn-danger" data-fd="${idx}">${_('Xóa', 'Delete')}</button></div></div>`;
}
function famModal(ci, mi) {
  const a = cases(), c = a[ci], edit = mi >= 0, first = edit ? c.family[mi] : { name: '', rel: 'child', dob: '' };
  const row = (m, k) => `<div class="fam-row" data-r="${k}" style="display:grid;grid-template-columns:2fr 1.4fr 1.4fr auto;gap:8px;align-items:end;margin-bottom:8px">
    <div><label class="lbl">${_('Họ tên', 'Name')} *</label><input class="inp fn" value="${esc(m.name)}"></div>
    <div><label class="lbl">${_('Quan hệ', 'Relationship')}</label><select class="inp fr"><option value="spouse" ${m.rel === 'spouse' ? 'selected' : ''}>${_('Vợ/chồng', 'Spouse')}</option><option value="child" ${m.rel === 'child' ? 'selected' : ''}>${_('Con (chưa kết hôn)', 'Child (unmarried)')}</option></select></div>
    <div><label class="lbl">${_('Ngày sinh', 'Date of birth')} *</label><input class="inp fb" type="date" min="1930-01-01" max="${maxD()}" value="${DB(m.dob) ? m.dob : ''}"></div>
    ${edit ? '<span></span>' : `<button class="btn btn-xs fdel" type="button" title="${_('Xóa dòng', 'Remove row')}">🗑</button>`}</div>`;
  openModal(`<div class="modal-h">${_('Người đi kèm', 'Derivative family members')}<button class="btn btn-xs" id="mx">✕</button></div><div class="modal-b"><div id="frows">${row(first, 0)}</div>
    ${edit ? '' : `<button class="btn btn-xs" type="button" id="fmore">＋ ${_('Thêm dòng', 'Add row')}</button> <span class="hint">${_('Nhập nhiều người một lần rồi bấm Lưu.', 'Enter several people, then press Save once.')}</span>`}</div>
    <div class="modal-f"><button class="btn" id="mc">${_('Hủy', 'Cancel')}</button><button class="btn btn-primary" id="ms">${_('Lưu', 'Save')}</button></div>`);
  $('#mx').onclick = $('#mc').onclick = closeModal;
  let n = 1; const box = $('#frows');
  if (!edit) {
    $('#fmore').onclick = () => { box.insertAdjacentHTML('beforeend', row({ name: '', rel: 'child', dob: '' }, n++)); box.lastElementChild.querySelector('.fn').focus(); };
    box.onclick = e => { if (e.target.closest('.fdel') && box.children.length > 1) e.target.closest('.fam-row').remove(); };
  }
  $('#ms').onclick = () => {
    const out = [];
    for (const r of box.querySelectorAll('.fam-row')) {
      const nm = r.querySelector('.fn').value.trim(), b = r.querySelector('.fb').value, rel = r.querySelector('.fr').value;
      if (!edit && !nm && !b) continue;   // bỏ qua dòng trống
      if (!nm) return toast(_('Nhập họ tên', 'Enter a name'));
      if (!DB(b) || DB(b) > today()) return toast(_('Ngày sinh không hợp lệ', 'Invalid date of birth') + ': ' + nm);
      out.push({ name: nm, rel, dob: b });
    }
    if (!out.length) return toast(_('Chưa nhập người nào', 'No one entered'));
    c.family = c.family || []; if (edit) c.family[mi] = out[0]; else c.family.push(...out);
    saveCases(a); closeModal(); viewPrep();
  };
}
// ---- Hạn quan trọng (người dùng nhập ngày ghi trên giấy tờ chính thức)
const DEADLINES = [
  ['dlNvc', 'Hạn NVC yêu cầu phản hồi (ghi trong thư/email NVC)', 'NVC response deadline (as stated in the NVC letter/email)', '#dc2626'],
  ['dlMed', 'Hạn hiệu lực khám sức khỏe (ghi trên kết quả khám)', 'Medical exam expiry (as printed on the result)', '#d97706'],
  ['dlEntry', 'Hạn nhập cảnh Mỹ (ghi trên visa)', 'Last date to enter the U.S. (as printed on the visa)', '#2563eb']
];
function dlRow(c, d, i) {
  const v = c[d[0]], dd = D(v), left = dd ? Math.round((dd - today()) / DAY) : null;
  const cls = left == null ? 'b-gray' : left < 0 ? 'b-red' : left <= 30 ? 'b-red' : left <= 90 ? 'b-amber' : 'b-green';
  const txt = left == null ? _('chưa nhập', 'not set') : left < 0 ? _(`đã quá ${-left} ngày`, `${-left} days overdue`) : _(`còn ${nf(left)} ngày`, `${nf(left)} days left`);
  return `<div class="it" style="--c:${d[3]}"><b>${prepNum(i + 1)} ${esc(_(d[1], d[2]))}</b> <span class="badge ${cls}">${txt}</span><div class="hint">${dd ? fmt(v) : ''} <button class="btn btn-xs" data-dl="${d[0]}">${dd ? _('Đổi ngày', 'Change date') : _('Nhập ngày', 'Set date')}</button></div></div>`;
}
function dlModal(ci, key) {
  const a = cases(), c = a[ci], d = DEADLINES.find(x => x[0] === key);
  openModal(`<div class="modal-h">${esc(_(d[1], d[2]))}<button class="btn btn-xs" id="mx">✕</button></div><div class="modal-b"><div class="form"><div><label class="lbl">${_('Ngày', 'Date')}</label><input class="inp" type="date" id="dv" min="2000-01-01" max="2100-12-31" value="${D(c[key]) ? c[key] : ''}"></div></div><p class="hint">${_('Nhập đúng ngày ghi trên giấy tờ chính thức. Để trống để xóa.', 'Enter the exact date printed on the official document. Leave blank to clear.')}</p></div><div class="modal-f"><button class="btn" id="mc">${_('Hủy', 'Cancel')}</button><button class="btn btn-primary" id="ms">${_('Lưu', 'Save')}</button></div>`);
  $('#mx').onclick = $('#mc').onclick = closeModal;
  $('#ms').onclick = () => { const v = $('#dv').value; if (v && !D(v)) return toast(_('Ngày không hợp lệ', 'Invalid date')); c[key] = v; saveCases(a); closeModal(); viewPrep(); };
}
// ---- Phí & thanh toán: người dùng nhập đơn giá theo trang phí chính thức; web cộng tổng, theo dõi đã đóng / còn phải đóng
const FEE_TPL = [
  ['nvc', 'nvc_fee_ds260', 'Phí xử lý hồ sơ visa định cư tại NVC', 'NVC immigrant visa application processing fee', 'USD', true],
  ['doc', 'nvc_dq', 'Giấy tờ dân sự: lý lịch tư pháp, dịch thuật, ảnh', 'Civil documents: police certificate, translations, photos', 'VND', false],
  ['med', 'medical', 'Khám sức khỏe (cơ sở được chỉ định)', 'Medical exam (designated clinic)', 'VND', true],
  ['imm', 'issued', 'USCIS Immigrant Fee (sau khi có visa)', 'USCIS Immigrant Fee (after visa issuance)', 'USD', true]
];
const PAYERS = [['app', 'Đương đơn', 'Applicant'], ['emp', 'Hãng bảo trợ', 'Employer'], ['law', 'Luật sư', 'Attorney'], ['oth', 'Khác', 'Other']];
const stepNo = id => { const i = DATA.steps.findIndex(x => x.id === id); return i < 0 ? 99 : i + 1; };
const money = (v, cur) => cur === 'USD' ? '$' + nf(Math.round(v * 100) / 100) : nf(Math.round(v)) + ' ₫';
function feesOf(c) { return c.fees || FEE_TPL.map(([id, st, vi, en, cur, pp]) => ({ id, step: st, name: vi, nameEn: en, cur, pp, unit: null, qty: null, payer: 'app', paid: false, paidDate: '' })); }
const feeQty = (c, f) => f.qty != null && f.qty !== '' ? +f.qty : (f.pp ? 1 + (c.family || []).length : 1);
function feeModal(ci, k) {
  const a = cases(), c = a[ci], fl = feesOf(c).map(x => ({ ...x })), f = k >= 0 ? fl[k] : { id: 'x' + Date.now(), step: 'issued', name: '', nameEn: '', cur: 'USD', pp: false, unit: null, qty: 1, payer: 'app', paid: false, paidDate: '', custom: true };
  openModal(`<div class="modal-h">${_('Khoản phí', 'Fee item')}<button class="btn btn-xs" id="mx">✕</button></div><div class="modal-b"><div class="form">
    <div style="grid-column:1/-1"><label class="lbl">${_('Tên khoản phí', 'Fee name')}</label><input class="inp" id="fnm" value="${esc(_(f.name, f.nameEn || f.name))}" ${f.custom ? '' : 'disabled'}></div>
    <div><label class="lbl">${_('Thuộc bước', 'Step')}</label><select class="inp" id="fst">${DATA.steps.map((x, i) => `<option value="${x.id}" ${x.id === f.step ? 'selected' : ''}>${i + 1}. ${esc(sName(x).slice(0, 40))}</option>`).join('')}</select></div>
    <div><label class="lbl">${_('Đơn giá', 'Unit price')}</label><input class="inp" type="number" min="0" step="any" id="fun" value="${f.unit ?? ''}" placeholder="${_('theo trang phí chính thức', 'per the official fee page')}"></div>
    <div><label class="lbl">${_('Tiền tệ', 'Currency')}</label><select class="inp" id="fcu"><option ${f.cur === 'USD' ? 'selected' : ''}>USD</option><option ${f.cur === 'VND' ? 'selected' : ''}>VND</option></select></div>
    <div><label class="lbl">${_('Số lượng (trống = tự tính theo số người)', 'Quantity (blank = auto by headcount)')}</label><input class="inp" type="number" min="0" id="fqt" value="${f.qty ?? ''}"></div>
    <div><label class="lbl">${_('Người đóng', 'Paid by')}</label><select class="inp" id="fpy">${PAYERS.map(p => `<option value="${p[0]}" ${p[0] === f.payer ? 'selected' : ''}>${_(p[1], p[2])}</option>`).join('')}</select></div>
    <div><label class="lbl">${_('Đã đóng?', 'Paid?')}</label><select class="inp" id="fpd"><option value="0" ${f.paid ? '' : 'selected'}>${_('Chưa', 'Not yet')}</option><option value="1" ${f.paid ? 'selected' : ''}>${_('Đã đóng', 'Paid')}</option></select></div>
    <div><label class="lbl">${_('Ngày đóng', 'Date paid')}</label><input class="inp" type="date" id="fdt" min="2000-01-01" max="${maxD()}" value="${D(f.paidDate) ? f.paidDate : ''}"></div></div>
    <p class="hint">${_('Đơn giá lấy từ trang phí chính thức (link ở tab Phí). Web không tự điền số tiền để tránh sai.', 'Take the unit price from the official fee page (links in the Fees tab). The site does not fill amounts itself to avoid errors.')}</p></div>
    <div class="modal-f">${k >= 0 && f.custom ? `<button class="btn btn-danger" id="fdel">${_('Xóa', 'Delete')}</button>` : ''}<button class="btn" id="mc">${_('Hủy', 'Cancel')}</button><button class="btn btn-primary" id="ms">${_('Lưu', 'Save')}</button></div>`);
  $('#mx').onclick = $('#mc').onclick = closeModal;
  const save = list => { c.fees = list; saveCases(a); closeModal(); viewPrep(); };
  const del = $('#fdel'); if (del) del.onclick = () => save(fl.filter((_x, i) => i !== k));
  $('#ms').onclick = () => {
    const un = $('#fun').value, dt2 = $('#fdt').value;
    if (f.custom && !$('#fnm').value.trim()) return toast(_('Nhập tên khoản phí', 'Enter a fee name'));
    if (un !== '' && +un < 0) return toast(_('Đơn giá không hợp lệ', 'Invalid price'));
    if (dt2 && !D(dt2)) return toast(_('Ngày không hợp lệ', 'Invalid date'));
    const x = { ...f, step: $('#fst').value, unit: un === '' ? null : +un, cur: $('#fcu').value, qty: $('#fqt').value === '' ? null : +$('#fqt').value, payer: $('#fpy').value, paid: $('#fpd').value === '1', paidDate: dt2 };
    if (f.custom) { x.name = $('#fnm').value.trim(); x.nameEn = x.name; }
    if (k >= 0) fl[k] = x; else fl.push(x); save(fl);
  };
}
function feeView(c) {
  const fl = feesOf(c), L = (u, t) => `<a class="btn btn-xs" href="${u}" target="_blank" rel="noopener">${t} ↗</a>`;
  const rows = fl.map((f, k) => ({ f, k, st: stepNo(f.step), q: feeQty(c, f) })).sort((a, b) => a.st - b.st);
  const tot = {}; let missing = 0;
  rows.forEach(r => { const line = r.f.unit == null ? null : r.f.unit * r.q; if (line == null) { missing++; return; } const t = tot[r.f.cur] = tot[r.f.cur] || { all: 0, paid: 0 }; t.all += line; if (r.f.paid) t.paid += line; });
  const cur = Object.keys(tot);
  const sum = cur.length ? cur.map(cu => `<div class="sumbox"><div><small>${_('Tổng phải đóng', 'Total due')} (${cu})</small><b>${money(tot[cu].all, cu)}</b></div><div><small>${_('Đã đóng', 'Paid')}</small><b style="color:var(--green)">${money(tot[cu].paid, cu)}</b></div><div><small>${_('Còn phải đóng', 'Remaining')}</small><b style="color:var(--amber)">${money(tot[cu].all - tot[cu].paid, cu)}</b></div><div><small>${_('Tiến độ', 'Progress')}</small><b>${tot[cu].all ? Math.round(100 * tot[cu].paid / tot[cu].all) : 0}%</b></div></div>`).join('') : `<div class="hint">${_('Chưa có đơn giá nào – bấm “Sửa” ở từng khoản để nhập.', 'No unit prices yet – press “Edit” on each item to enter one.')}</div>`;
  const byStep = {}; rows.forEach(r => { if (r.f.unit == null) return; const key = r.st + '|' + r.f.cur; byStep[key] = (byStep[key] || 0) + r.f.unit * r.q; });
  const pn = Object.fromEntries(PAYERS.map(p => [p[0], _(p[1], p[2])]));
  return `<div class="card"><div class="card-t">💵 ${_('Phí & tiến trình đóng phí đến khi nhận visa', 'Fees & payment progress until the visa')} <button class="btn btn-primary btn-xs" id="fadd2" style="margin-left:8px">+ ${_('Thêm khoản phí', 'Add fee')}</button></div>${sum}
   ${missing ? `<p class="hint">⚠ ${_(`${missing} khoản chưa có đơn giá nên chưa được cộng vào tổng.`, `${missing} item(s) have no unit price and are not yet included in the total.`)}</p>` : ''}
   <p class="hint">${_('Số lượng mặc định = đương đơn + số người đi kèm đã nhập (', 'Default quantity = applicant + family members entered (')}${1 + (c.family || []).length}${_(' người) cho các khoản tính theo đầu người.', ' people) for per-person items.')}</p>
   <div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>${_('Bước', 'Step')}</th><th>${_('Khoản phí', 'Fee')}</th><th class="num">${_('SL', 'Qty')}</th><th class="num">${_('Đơn giá', 'Unit')}</th><th class="num">${_('Thành tiền', 'Amount')}</th><th>${_('Người đóng', 'Paid by')}</th><th>${_('Trạng thái', 'Status')}</th><th></th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${prepNum(i + 1)}</td><td>${r.st === 99 ? '—' : r.st}</td><td>${esc(_(r.f.name, r.f.nameEn || r.f.name))}</td><td class="num">${r.q}</td><td class="num">${r.f.unit == null ? '—' : money(r.f.unit, r.f.cur)}</td><td class="num"><b>${r.f.unit == null ? '—' : money(r.f.unit * r.q, r.f.cur)}</b></td><td>${pn[r.f.payer] || ''}</td><td>${r.f.paid ? `<span class="badge b-green">✓ ${_('Đã đóng', 'Paid')}${D(r.f.paidDate) ? ' ' + fmt(r.f.paidDate) : ''}</span>` : `<span class="badge b-amber">${_('Chưa đóng', 'Unpaid')}</span>`}</td><td><button class="btn btn-xs" data-fee="${r.k}">${_('Sửa', 'Edit')}</button></td></tr>`).join('')}</tbody></table></div>
   ${Object.keys(byStep).length ? `<p class="hint" style="margin-top:8px"><b>${_('Tổng theo bước', 'Subtotal by step')}:</b> ${Object.entries(byStep).sort((a, b) => parseInt(a[0]) - parseInt(b[0])).map(([k, v]) => { const [st, cu] = k.split('|'); return `${_('Bước', 'Step')} ${st}: <b>${money(v, cu)}</b>`; }).join(' · ')}</p>` : ''}
   <div class="note" style="margin-top:8px"><b style="color:var(--amber)">${_('Lưu ý', 'Note')}:</b> ${_('chủ lao động phải chịu chi phí PERM; người lao động không được trả thay. Hãy chỉ ghi các khoản của giai đoạn visa định cư mà bạn thực sự phải đóng, và hỏi luật sư nếu có khoản lạ.', 'The employer must bear PERM costs; the worker may not pay them. Record only the immigrant-visa-stage fees you actually owe, and ask your attorney about unfamiliar charges.')}</div>
   <div class="emp-links" style="margin-top:6px">${L(PREP_SRC.fees, _('Phí dịch vụ visa (Bộ Ngoại giao)', 'Visa service fees (State Dept.)'))}${L(PREP_SRC.uscisFee, _('Phí USCIS / Immigrant Fee', 'USCIS fees / Immigrant Fee'))}${L(PREP_SRC.nvc, 'NVC')}</div></div>`;
}
// ---- Trang chính
function viewPrep() {
  const list = cases();
  if (!list.length) { $('#main').innerHTML = `<div class="card empty">${_('Hãy thêm hồ sơ ở mục “Hồ sơ của tôi” trước.', 'Add a case under “My cases” first.')}</div>`; return; }
  PREP_I = Math.min(+LS.get('eb3.prepCase', 0) || 0, list.length - 1); PREP_T = LS.get('eb3.prepTab', 'docs');
  const c = list[PREP_I], L = (u, t) => `<a class="btn btn-xs" href="${u}" target="_blank" rel="noopener">${t} ↗</a>`;
  const tabs = [['docs', '📋', _('Giấy tờ theo bước', 'Documents by step')], ['fam', '👪', _('Người đi kèm & CSPA', 'Family & CSPA')], ['dl', '⏳', _('Hạn quan trọng', 'Key deadlines')], ['fee', '💵', _('Phí & thanh toán', 'Fees & payments')], ['iv', '🎙', _('Chuẩn bị phỏng vấn', 'Interview prep')]];
  let body = '';
  if (PREP_T === 'docs') body = `<div class="card"><div class="card-t">📋 ${_('Giấy tờ cần chuẩn bị', 'Documents to prepare')}</div>${prepProgress(c)}<p class="hint">${_('Danh sách gợi ý. Tích khi đã xong – web nhớ trên máy này. NVC/lãnh sự quán có thể yêu cầu thêm; luôn đối chiếu thông báo của NVC và luật sư.', 'Suggested list. Tick when done – saved on this device. NVC/the consulate may ask for more; always check NVC notices and your attorney.')}</p>${prepChecklist(c, PREP_DOCS)}<div class="note">${_('Nguồn', 'Sources')}: ${L(PREP_SRC.iv, 'Immigrant Visa Process')} ${L(PREP_SRC.nvc, 'NVC')} ${L(PREP_SRC.vn, _('TLSQ Mỹ tại VN', 'U.S. Mission Vietnam'))}</div></div>`;
  if (PREP_T === 'fam') body = `<div class="card"><div class="card-t">👪 ${_('Người đi kèm (derivative)', 'Derivative family members')} <button class="btn btn-primary btn-xs" id="fadd" style="margin-left:8px">+ ${_('Thêm người', 'Add')}</button></div><p class="hint">${_('Vợ/chồng và con chưa kết hôn dưới 21 tuổi đi kèm theo Priority Date của đương đơn chính. Nhập ngày sinh để web tính tuổi và cảnh báo.', 'A spouse and unmarried children under 21 follow the principal applicant’s Priority Date. Enter dates of birth for age tracking and warnings.')}</p><div class="grid g2">${(c.family || []).length ? c.family.map((m, i) => famCard(c, m, i)).join('') : `<div class="empty">${_('Chưa thêm người nào.', 'Nobody added yet.')}</div>`}</div></div>
    <div class="card"><div class="card-t">ℹ ${_('CSPA là gì?', 'What is CSPA?')}</div><p class="hint" style="margin:0">${_('Con đủ 21 tuổi trước khi được cấp visa thường mất tư cách “con”. CSPA (Child Status Protection Act) có thể giữ lại tư cách đó theo công thức tính tuổi phụ thuộc ngày Priority Date đến hạn và ngày I-140 được chấp thuận.', 'A child who turns 21 before the visa is issued usually loses “child” status. The CSPA may preserve it under an age formula that depends on when the Priority Date becomes current and when the I-140 was approved.')} ${L(PREP_SRC.cspa, _('Nguồn chính thức (USCIS)', 'Official source (USCIS)'))}</p></div>`;
  if (PREP_T === 'dl') body = `<div class="card"><div class="card-t">⏳ ${_('Các hạn quan trọng', 'Key deadlines')}</div><p class="hint">${_('Nhập ngày ghi trên giấy tờ chính thức; web đếm ngược và báo khi gần hạn.', 'Enter the dates printed on the official documents; the site counts down and flags approaching deadlines.')}</p><div class="tl">${DEADLINES.map((d, i) => dlRow(c, d, i)).join('')}</div></div>
    <div class="card"><div class="card-t">💰 ${_('Chi phí', 'Costs')}</div><p class="hint" style="margin:0">${_('Theo dõi phí từng bước, đã đóng / còn phải đóng và tổng tiền ở tab “Phí & thanh toán”.', 'Track per-step fees, paid / remaining and the total in the “Fees & payments” tab.')}</p></div>`;
  if (PREP_T === 'fee') body = feeView(c);
  if (PREP_T === 'iv') { const iv = roadmap(c).find(x => x.s.id === 'interview');
    body = `<div class="card"><div class="card-t">🎙 ${_('Chuẩn bị phỏng vấn tại Tổng Lãnh sự quán Mỹ TP.HCM', 'Preparing for the interview at the U.S. Consulate General HCMC')}</div><p class="hint">${iv ? _('Dự báo phỏng vấn của hồ sơ:', 'Forecast interview:') + ` <b>${fmtM(iv.md)}</b> (${fmtM(iv.lo)} – ${fmtM(iv.hi)}). ` : ''}${_('Danh sách giúp không bỏ sót khi có thông báo lịch.', 'This list helps you avoid missing anything once the schedule arrives.')}</p>${prepChecklist(c, [{ id: 'iv', c: '#059669', vi: 'Mang theo', en: 'Bring', items: PREP_IV }])}
      <div class="ph" style="--c:#2563eb">${_('Quy trình trong ngày', 'On the day')}</div><ol class="l hint"><li>${_('Đến đúng giờ, qua kiểm tra an ninh', 'Arrive on time, pass security')}</li><li>${_('Nộp giấy tờ, lấy vân tay', 'Submit documents, fingerprints')}</li><li>${_('Phỏng vấn với viên chức lãnh sự', 'Interview with a consular officer')}</li><li>${_('Nhận kết quả: cấp visa / yêu cầu bổ sung (221(g))', 'Result: visa issued / more documents requested (221(g))')}</li></ol></div>
    <div class="card"><div class="card-t">❓ ${_('Câu hỏi thường gặp', 'FAQ')}</div>${PREP_FAQ.map((f, i) => `<details style="padding:6px 0;border-top:1px solid var(--line)"><summary><b>${prepNum(i + 1)} ${esc(_(f[0], f[2]))}</b></summary><div class="hint">${esc(_(f[1], f[3]))}</div></details>`).join('')}<div class="note">${_('Nguồn', 'Sources')}: ${L(PREP_SRC.vn, _('TLSQ Mỹ tại VN', 'U.S. Mission Vietnam'))} ${L(PREP_SRC.iv, 'Immigrant Visa Process')}</div></div>`; }
  $('#main').innerHTML = `<div class="card"><div class="card-t">${_('Chọn hồ sơ', 'Choose a case')}</div><select class="inp" id="pc">${list.map((x, i) => `<option value="${i}" ${i === PREP_I ? 'selected' : ''}>#${i + 1} · ${esc(cTitle(x))}</option>`).join('')}</select></div>
   <div class="tabs">${tabs.map(t => `<button class="tab ${t[0] === PREP_T ? 'on' : ''}" data-pt="${t[0]}">${t[1]} ${t[2]}</button>`).join('')}</div>${body}`;
  $('#pc').onchange = e => { LS.set('eb3.prepCase', +e.target.value); viewPrep(); };
  document.querySelectorAll('[data-pt]').forEach(b => b.onclick = () => { LS.set('eb3.prepTab', b.dataset.pt); viewPrep(); });
  $('#main').onchange = e => { const k = e.target.dataset?.pk; if (!k) return; const a = cases(), cc = a[PREP_I]; cc.prep = { ...pSt(cc), [k]: e.target.checked }; saveCases(a); viewPrep(); };
  const f2 = $('#fadd2'); if (f2) f2.onclick = () => feeModal(PREP_I, -1);
  document.querySelectorAll('[data-fee]').forEach(b => b.onclick = () => feeModal(PREP_I, +b.dataset.fee));
  const fa = $('#fadd'); if (fa) fa.onclick = () => famModal(PREP_I, -1);
  document.querySelectorAll('[data-fe]').forEach(b => b.onclick = () => famModal(PREP_I, +b.dataset.fe));
  document.querySelectorAll('[data-fd]').forEach(b => b.onclick = () => { const a = cases(); a[PREP_I].family.splice(+b.dataset.fd, 1); saveCases(a); viewPrep(); });
  document.querySelectorAll('[data-dl]').forEach(b => b.onclick = () => dlModal(PREP_I, b.dataset.dl));
}

// Tóm tắt "Chuẩn bị & chi phí" hiển thị ngay trong thẻ Hồ sơ của tôi (dữ liệu lưu trong chính hồ sơ → xuất/nhập JSON cùng hồ sơ)
function prepSummary(c, idx) {
  const st = pSt(c), all = PREP_DOCS.flatMap(g => g.items.map(i => g.id + ':' + i[0])), n = all.filter(k => st[k]).length;
  const fl = feesOf(c), tot = {}; let missing = 0;
  fl.forEach(f => { if (f.unit == null) { missing++; return; } const t = tot[f.cur] = tot[f.cur] || { all: 0, paid: 0 }, line = f.unit * feeQty(c, f); t.all += line; if (f.paid) t.paid += line; });
  const feeTxt = Object.keys(tot).length ? Object.entries(tot).map(([cu, t]) => `${_('đã đóng', 'paid')} <b>${money(t.paid, cu)}</b> / ${_('tổng', 'total')} <b>${money(t.all, cu)}</b>`).join(' · ') : _('chưa nhập đơn giá', 'no prices yet');
  const dls = DEADLINES.map(d => ({ d, dd: D(c[d[0]]) })).filter(x => x.dd).map(x => ({ ...x, left: Math.round((x.dd - today()) / DAY) })).sort((a, b) => a.left - b.left)[0];
  const kids = (c.family || []).filter(m => m.rel === 'child' && DB(m.dob)).map(m => ({ m, left: Math.round((addYears(DB(m.dob), 21) - today()) / DAY) })).filter(x => x.left > 0).sort((a, b) => a.left - b.left)[0];
  const B = (tab, t) => `<button class="btn btn-xs" data-prep="${tab}">${t} →</button>`;
  return `<div class="emp prepsum"><div class="card-t" style="margin-bottom:4px">📋 ${_('Chuẩn bị & chi phí', 'Preparation & costs')}</div>
   <div class="sumgrid">
    <div><small>${_('Giấy tờ', 'Documents')}</small><b>${n}/${all.length}</b><div class="progress"><i style="width:${Math.round(100 * n / all.length)}%"></i></div>${B('docs', _('Mở', 'Open'))}</div>
    <div><small>${_('Người đi kèm', 'Family')}</small><b>${(c.family || []).length}</b><div class="hint">${kids ? '⚠ ' + _('con 21 tuổi sau ~', 'child turns 21 in ~') + Math.round(kids.left / 30.4) + _(' tháng', ' mo') : '—'}</div>${B('fam', _('Nhập', 'Enter'))}</div>
    <div><small>${_('Hạn gần nhất', 'Next deadline')}</small><b>${dls ? (dls.left < 0 ? _('quá hạn', 'overdue') : dls.left + ' ' + _('ngày', 'd')) : '—'}</b><div class="hint">${dls ? esc(_(dls.d[1], dls.d[2]).split('(')[0]) : _('chưa nhập', 'not set')}</div>${B('dl', _('Nhập', 'Enter'))}</div>
    <div><small>${_('Phí', 'Fees')}</small><div style="font-size:13px">${feeTxt}</div>${missing ? `<div class="hint">${missing} ${_('khoản chưa có giá', 'item(s) unpriced')}</div>` : ''}${B('fee', _('Nhập / xem', 'Enter / view'))}</div>
   </div>
   <div class="hint" style="margin-top:4px">💾 ${_('Dữ liệu này nằm trong hồ sơ nên được xuất/nhập cùng file JSON.', 'This data lives inside the case, so it is exported/imported with the JSON file.')}</div></div>`;
}
