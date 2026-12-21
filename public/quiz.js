/* Luyện phỏng vấn EB3 – trắc nghiệm + báo cáo đậu/rớt.
   Nội dung theo tài liệu ôn tập do người dùng cung cấp (hãng South Georgia Pecan Company). Đây là câu hỏi luyện tập tham khảo,
   KHÔNG phải bộ câu hỏi chính thức của Lãnh sự quán và không bảo đảm kết quả visa. Ngưỡng đậu là ngưỡng tự đặt để ôn tập. */
const QZ_PASS = 80;
const QZ_G = { co: ['Công ty & ngành', 'Company & industry', '#2563eb'], job: ['Công việc tại nhà máy', 'The job', '#d97706'], me: ['Thông tin cá nhân & trung thực', 'Personal facts & honesty', '#059669'], tips: ['Lưu ý trước phỏng vấn', 'Pre-interview tips', '#7c3aed'] };
// Các lựa chọn sai dùng chung cho câu hỏi "trả lời đúng sự thật" (xoay vòng cho đỡ lặp)
const QZ_WRONG_HONEST = [
  'Dùng câu trả lời mẫu của người khác, dù khác với sự thật của mình',
  'Trả lời đại cho nhanh, không cần khớp với hồ sơ',
  'Nói điều nghe có lợi dù không đúng thực tế',
  'Từ chối trả lời vì sợ trả lời sai',
  'Học thuộc một đoạn văn mẫu rồi đọc lại',
  'Hỏi bạn bè xem nên nói gì rồi nói theo'
];
let _qzw = 0;
const HON = right => { const w = []; for (let i = 0; i < 3; i++) w.push(QZ_WRONG_HONEST[(_qzw++) % QZ_WRONG_HONEST.length]); return [right, ...w]; };
const WHY_HON = 'Câu hỏi về chính bạn thì không có đáp án mẫu chung: hãy trả lời đúng sự thật, khớp với hồ sơ đã nộp (DS-260, ETA-9089, I-140). Khai sai sự thật có thể gây hậu quả nghiêm trọng về nhập cảnh – hỏi luật sư nếu băn khoăn.';
// [id, nhóm, câuGốc(1..25 hoặc 0), nghiêmTrọng, câuHỏi, [đápÁnĐúng, sai1, sai2, sai3], giảiThích]
const QZ = [
  ['o1', 'co', 1, 0, 'Bạn đi Mỹ theo diện gì?', ['Diện định cư lao động EB3 phổ thông (EW3 – Other Workers)', 'Diện đầu tư EB5', 'Diện lao động tay nghề cao EB2 NIW', 'Diện du lịch B2'], 'Tài liệu ghi diện EB3 Other Workers (EW3 – lao động phổ thông). Chỉ trả lời như vậy nếu đúng với hồ sơ của bạn.'],
  ['o2', 'co', 2, 0, 'Công ty nào bảo lãnh bạn?', ['South Georgia Pecan Company', 'Georgia Peach Farms Inc.', 'Valdosta Food Packaging LLC', 'Southern Nut Growers Co.'], 'Tên công ty bảo lãnh trong tài liệu là South Georgia Pecan Company – cần nhớ chính xác.'],
  ['o3', 'co', 3, 0, 'Công ty nằm ở đâu?', ['309 S Lee St, Valdosta, Georgia 31601, Hoa Kỳ', '390 N Lee St, Valdosta, Georgia 31602, Hoa Kỳ', '309 S Lee Ave, Savannah, Georgia 31401, Hoa Kỳ', '903 S Lee St, Atlanta, Georgia 30301, Hoa Kỳ'], 'Theo tài liệu: 309 S Lee St, Valdosta, GA 31601 – nếu đúng với địa điểm làm việc ghi trong hồ sơ của bạn.'],
  ['o4', 'co', 4, 0, 'Công ty chuyên sản xuất gì?', ['Sơ chế, sản xuất và đóng gói các loại hạt, đặc biệt là hạt pecan', 'Trồng lúa và xay xát gạo', 'Chế biến thủy hải sản đông lạnh', 'Lắp ráp linh kiện ô tô'], 'Ngành nghề: sơ chế, sản xuất và đóng gói các loại hạt; sản phẩm tiêu biểu là hạt pecan.'],
  ['o5', 'job', 5, 0, 'Bạn sẽ làm công việc gì khi sang Mỹ?', ['Công nhân sản xuất phổ thông tại nhà máy, theo vị trí được bảo lãnh trong hồ sơ', 'Quản lý nhà máy', 'Kỹ sư công nghệ thực phẩm', 'Tài xế xe tải đường dài'], 'Vị trí là công nhân sản xuất phổ thông – đúng với vị trí được bảo lãnh trong hồ sơ.'],
  ['o6', 'job', 6, 0, 'Công việc cụ thể của bạn là gì?', ['Phân loại, kiểm tra, sơ chế và đóng gói hạt theo nhiệm vụ được phân công và mô tả công việc trong hồ sơ', 'Thiết kế bao bì và quảng cáo sản phẩm', 'Bán hàng trực tuyến cho khách', 'Quản lý chuỗi cung ứng toàn quốc'], 'Mô tả công việc điển hình: phân loại hạt, tách vỏ/sơ chế, loại hạt hư, kiểm tra chất lượng, cân và đóng gói.'],
  ['o7', 'co', 7, 0, 'Hạt pecan là hạt gì?', ['Hạt hồ đào, dùng trong thực phẩm, bánh kẹo và đồ ăn nhẹ', 'Hạt điều', 'Hạt mắc ca', 'Hạt hạnh nhân'], 'Pecan là hạt hồ đào, được dùng nhiều trong thực phẩm, bánh kẹo và đồ ăn nhẹ.'],
  ['o8', 'job', 8, 1, 'Mức lương của bạn là bao nhiêu một giờ?', ['Nêu chính xác mức lương ghi trong hồ sơ bảo lãnh', 'Nói mức cao hơn một chút cho ấn tượng', 'Nói “tôi không quan tâm lương”', 'Nói mức mà bạn bè đã nghe đâu đó'], 'Phải trả lời đúng mức lương ghi trong hồ sơ bảo lãnh. Nói khác với hồ sơ là rủi ro lớn.'],
  ['o9', 'job', 9, 1, 'Bạn sẽ làm việc bao nhiêu giờ mỗi tuần?', ['Theo số giờ làm việc ghi trong hồ sơ tuyển dụng', 'Càng nhiều càng tốt, không giới hạn', 'Chỉ làm bán thời gian vài giờ', 'Tùy hứng, công ty không quy định'], 'Số giờ/tuần phải khớp với hồ sơ tuyển dụng.'],
  ['o10', 'job', 10, 0, 'Bạn sẽ làm ca ngày hay ca đêm?', ['Theo thông tin tuyển dụng hoặc sự phân công mà công ty đã thông báo', 'Chỉ làm ca ngày, không nhận ca khác', 'Tôi sẽ tự chọn ca tùy ý', 'Không cần biết, hỏi sau khi đến Mỹ'], 'Trả lời theo thông tin tuyển dụng / phân công đã được công ty thông báo; công việc có thể làm theo ca.'],
  ['o11', 'me', 11, 1, 'Bạn biết công ty này qua đâu?', HON('Trình bày trung thực quá trình tìm hiểu và đăng ký công việc của mình'), WHY_HON],
  ['o12', 'me', 12, 1, 'Tại sao bạn chọn làm việc cho hãng hạt này?', HON('Nêu lý do thực tế của mình, ví dụ muốn có việc làm ổn định và lo cho gia đình'), WHY_HON],
  ['o13', 'me', 13, 1, 'Bạn đã từng phỏng vấn với công ty bảo lãnh chưa?', HON('Trả lời đúng những gì đã diễn ra trong quá trình tuyển dụng'), WHY_HON],
  ['o14', 'me', 14, 1, 'Bạn có kinh nghiệm làm việc trong nhà máy chưa?', HON('Trả lời trung thực về kinh nghiệm thực tế của bản thân'), WHY_HON],
  ['o15', 'me', 15, 1, 'Hiện tại bạn đang làm nghề gì ở Việt Nam?', HON('Trình bày đúng công việc hiện tại của mình'), WHY_HON],
  ['o16', 'me', 16, 1, 'Bạn có thể đứng làm việc nhiều giờ không?', HON('Trả lời dựa trên khả năng thực tế của bản thân'), 'Công việc thường phải đứng nhiều giờ, lặp lại thao tác. Hãy trả lời đúng khả năng thật của bạn.'],
  ['o17', 'me', 17, 1, 'Bạn có bị dị ứng với các loại hạt không?', HON('Trả lời trung thực về tình trạng sức khỏe của mình'), 'Công việc tiếp xúc với hạt và bụi chế biến. Hãy khai đúng tình trạng sức khỏe và hỏi bác sĩ nếu cần.'],
  ['o18', 'me', 18, 1, 'Bạn dự định làm việc cho công ty bao lâu?', ['Trình bày ý định thật sự làm việc lâu dài cho công ty theo công việc đã được bảo lãnh', 'Chỉ làm vài tháng rồi đổi nghề ngay', 'Làm đến khi lấy được thẻ xanh thì nghỉ', 'Chưa nghĩ tới, tùy tình hình'], 'Diện EB3 dựa trên việc làm được bảo lãnh. Hãy nêu đúng ý định làm việc theo công việc đó.'],
  ['o19', 'me', 19, 0, 'Nếu công việc vất vả, bạn có tiếp tục làm không?', HON('Nêu sự chuẩn bị và khả năng thực tế của mình đối với công việc'), 'Công việc có thể vất vả (đứng lâu, tốc độ dây chuyền, tiếng ồn). Hãy nói về sự chuẩn bị thật của bạn.'],
  ['o20', 'me', 20, 1, 'Khi đến Mỹ, bạn sẽ sống ở đâu?', HON('Trả lời theo địa chỉ hoặc kế hoạch nơi ở thực tế của mình'), WHY_HON],
  ['o21', 'me', 21, 1, 'Bạn có người thân ở Mỹ không?', HON('Trả lời đúng sự thật về người thân của mình'), WHY_HON],
  ['o22', 'me', 22, 1, 'Ai đã giúp bạn làm hồ sơ EB3?', HON('Nêu đúng thông tin về luật sư, đơn vị hoặc người đã hỗ trợ hồ sơ'), WHY_HON],
  ['o23', 'me', 23, 1, 'Bạn đã đóng những khoản phí nào để làm hồ sơ EB3?', HON('Trả lời trung thực về số tiền, mục đích thanh toán và đơn vị nhận tiền'), 'Hãy trả lời đúng các khoản đã đóng. Lưu ý: theo quy định của Bộ Lao động Mỹ, chủ lao động phải chịu chi phí PERM – hỏi luật sư nếu bạn đã phải trả khoản nào như vậy.'],
  ['o24', 'me', 24, 1, 'Bạn đã từng bị từ chối visa Mỹ chưa?', HON('Trả lời đúng lịch sử xin visa của bản thân'), WHY_HON],
  ['o25', 'me', 25, 1, 'Bạn có thực sự muốn làm việc cho công ty bảo lãnh khi đến Mỹ không?', HON('Trình bày trung thực ý định làm việc của mình theo hồ sơ định cư lao động EB3'), WHY_HON],
  // ---- Câu bổ sung từ phần mô tả & lưu ý trong tài liệu
  ['x1', 'co', 0, 0, 'Công ty nằm ở tiểu bang nào?', ['Georgia', 'Florida', 'Alabama', 'Texas'], 'Công ty ở Valdosta, tiểu bang Georgia.'],
  ['x2', 'job', 0, 0, 'Nhiệm vụ nào KHÔNG nằm trong mô tả công việc tại nhà máy?', ['Lái xe tải giao hàng liên bang', 'Loại bỏ hạt hư hỏng', 'Cân và đóng gói sản phẩm', 'Vệ sinh khu vực làm việc'], 'Mô tả gồm phân loại, tách vỏ/sơ chế, loại hạt hư, kiểm tra chất lượng, cân, đóng gói, xếp thùng, dây chuyền, vệ sinh. Không có lái xe tải đường dài.'],
  ['x3', 'job', 0, 0, 'Tính chất công việc nào đúng?', ['Đứng nhiều giờ, thao tác lặp lại, làm theo tốc độ dây chuyền', 'Ngồi văn phòng điều hòa cả ngày', 'Làm việc tự do, không ca kíp', 'Chỉ làm việc tại nhà'], 'Công việc: đứng nhiều giờ, thao tác lặp lại, theo tốc độ dây chuyền, theo ca và sự phân công của công ty.'],
  ['x4', 'job', 0, 0, 'Môi trường làm việc có thể tiếp xúc với gì?', ['Tiếng ồn và bụi từ quá trình chế biến hạt', 'Chỉ hóa chất độc hại nguy hiểm', 'Không có tiếng ồn hay bụi nào', 'Chỉ làm việc ngoài trời'], 'Tài liệu nêu tiếng ồn và bụi từ chế biến hạt; có trang phục bảo hộ theo quy định.'],
  ['x5', 'job', 0, 0, 'Người lao động phải tuân thủ quy định nào?', ['An toàn lao động và vệ sinh thực phẩm', 'Chỉ quy định về giờ ăn trưa', 'Không có quy định nào', 'Chỉ quy định của khách hàng bên ngoài'], 'Cần tuân thủ quy định an toàn lao động, vệ sinh thực phẩm và dùng trang phục bảo hộ.'],
  ['x6', 'tips', 0, 0, 'Trước phỏng vấn nên đọc kỹ những hồ sơ nào?', ['DS-260, ETA-9089 và thông tin bảo lãnh I-140', 'Chỉ đọc quảng cáo của công ty', 'Chỉ đọc bài đăng trên mạng xã hội', 'Không cần đọc, nhớ đại khái là đủ'], 'Hãy đọc kỹ DS-260, ETA-9089 và I-140 để câu trả lời khớp với hồ sơ.'],
  ['x7', 'tips', 0, 0, 'Cách trả lời nào được khuyến khích khi phỏng vấn?', ['Bình tĩnh, tự tin, trả lời ngắn gọn và trung thực', 'Học thuộc lòng máy móc rồi đọc lại', 'Nói thật dài cho thuyết phục', 'Trả lời giống hệt người đi trước'], 'Nên bình tĩnh, ngắn gọn, trung thực; không học thuộc máy móc hay khai sai sự thật.'],
  ['x8', 'tips', 0, 1, 'Câu trả lời mẫu trong tài liệu khác với sự thật của bạn thì nên làm gì?', ['Trả lời theo sự thật và theo hồ sơ của chính mình', 'Vẫn đọc theo mẫu cho “chuẩn”', 'Nói theo mẫu nhưng đổi vài chữ', 'Im lặng không trả lời'], 'Mẫu chỉ để tham khảo. Luôn trả lời đúng sự thật và khớp với hồ sơ của bạn.'],
  ['x9', 'tips', 0, 0, 'Bộ câu hỏi luyện tập này là gì?', ['Câu hỏi tham khảo để luyện tập, không phải bộ chính thức và không bảo đảm kết quả', 'Bộ câu hỏi chính thức của Lãnh sự quán', 'Đề thi bắt buộc phải đạt điểm mới được cấp visa', 'Bộ câu hỏi bảo đảm đậu visa'], 'Đây là câu hỏi luyện tập tham khảo, không phải bộ chính thức và không bảo đảm đậu visa.']
];
const QZ_BY = Object.fromEntries(QZ.map(q => [q[0], q]));
const qzShuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
let QS = null;   // phiên làm bài hiện tại
function qzStart(ids, mode) {
  QS = { ids, mode, i: 0, ans: {}, t0: Date.now(), opts: {}, done: false };
  ids.forEach(id => { QS.opts[id] = qzShuffle(QZ_BY[id][5].map((t, k) => ({ t, ok: k === 0 }))); });
  viewQuiz();
}
function qzHistGet() { const l = cases(), ci = Math.min(+LS.get('eb3.prepCase', 0) || 0, l.length - 1); return l.length ? (l[ci].quizHist || []) : LS.get('eb3.quizHist', []); }
function qzHistAdd(r) { const l = cases(); if (l.length) { const ci = Math.min(+LS.get('eb3.prepCase', 0) || 0, l.length - 1); l[ci].quizHist = [...(l[ci].quizHist || []), r].slice(-30); saveCases(l); } else LS.set('eb3.quizHist', [...LS.get('eb3.quizHist', []), r].slice(-30)); }
function qzResult() {
  const by = {}; let right = 0, critWrong = []; const wrong = [];
  QS.ids.forEach(id => { const q = QZ_BY[id], g = q[1], ok = QS.ans[id] != null && QS.opts[id][QS.ans[id]].ok; by[g] = by[g] || { n: 0, ok: 0 }; by[g].n++; if (ok) { by[g].ok++; right++; } else { wrong.push(id); if (q[3]) critWrong.push(id); } });
  const pct = Math.round(100 * right / QS.ids.length), pass = pct >= QZ_PASS && !critWrong.length;
  return { right, n: QS.ids.length, pct, pass, by, wrong, critWrong, secs: Math.round((Date.now() - QS.t0) / 1000) };
}
function viewQuiz() {
  const L = (cases()[Math.min(+LS.get('eb3.prepCase', 0) || 0, Math.max(cases().length - 1, 0))] || {});
  if (!QS) return qzHome(L);
  if (QS.done) return qzReport();
  const id = QS.ids[QS.i], q = QZ_BY[id], opts = QS.opts[id], picked = QS.ans[id], learn = QS.mode === 'learn', shown = learn && picked != null, g = QZ_G[q[1]];
  const last = QS.i === QS.ids.length - 1;
  $('#main').innerHTML = `<div class="card"><div class="card-t"><span class="num-b">${QS.i + 1}</span> ${_('Câu', 'Question')} ${QS.i + 1}/${QS.ids.length} <span class="badge b-gray" style="--c:${g[2]}">${esc(_(g[0], g[1]))}</span>${q[3] ? `<span class="badge b-amber">${_('câu trung thực', 'honesty question')}</span>` : ''}<button class="btn btn-xs" id="qx" style="margin-left:auto">${_('Thoát', 'Quit')}</button></div>
   <div class="progress"><i style="width:${Math.round(100 * (QS.i + (picked != null ? 1 : 0)) / QS.ids.length)}%"></i></div>
   <p style="font-size:17px;color:var(--tx1);font-weight:700;margin:12px 0">${esc(q[4])}</p>
   <div id="qo">${opts.map((o, k) => `<button class="qopt ${picked === k ? 'sel' : ''} ${shown ? (o.ok ? 'ok' : (picked === k ? 'bad' : '')) : ''}" data-k="${k}" ${shown ? 'disabled' : ''}><span class="num-b">${String.fromCharCode(65 + k)}</span><span>${esc(o.t)}</span></button>`).join('')}</div>
   ${shown ? `<div class="info" style="margin-top:10px">${opts[picked].ok ? '✅ <b>' + _('Đúng', 'Correct') + '</b>' : '❌ <b>' + _('Chưa đúng', 'Incorrect') + '</b>'} — ${esc(q[6])}</div>` : ''}
   <div style="display:flex;gap:8px;margin-top:12px"><button class="btn" id="qp" ${QS.i === 0 ? 'disabled' : ''}>← ${_('Trước', 'Back')}</button><button class="btn btn-primary" id="qn" ${picked == null ? 'disabled' : ''}>${last ? _('Nộp bài & xem báo cáo', 'Submit & see the report') : _('Tiếp', 'Next') + ' →'}</button></div>
   ${LANG === 'en' ? `<p class="hint">${_('', 'The practice material is in Vietnamese (source document).')}</p>` : ''}</div>`;
  document.querySelectorAll('.qopt').forEach(b => b.onclick = () => { QS.ans[id] = +b.dataset.k; viewQuiz(); });
  $('#qp').onclick = () => { QS.i--; viewQuiz(); };
  $('#qn').onclick = () => { if (last) { QS.done = true; QS.res = qzResult(); qzHistAdd({ ts: new Date().toISOString(), mode: QS.mode, pct: QS.res.pct, right: QS.res.right, n: QS.res.n, pass: QS.res.pass }); } else QS.i++; viewQuiz(); };
  $('#qx').onclick = () => { if (confirm(_('Thoát bài làm? Kết quả chưa được lưu.', 'Quit? Your result will not be saved.'))) { QS = null; viewQuiz(); } };
}
function qzHome(c) {
  const hist = qzHistGet().slice().reverse(), orig = QZ.filter(q => q[2]).map(q => q[0]), all = QZ.map(q => q[0]);
  const emp = c.employer || '';
  $('#main').innerHTML = `<div class="card"><div class="card-t">📝 ${_('Luyện phỏng vấn EB3 – hãng South Georgia Pecan', 'EB3 interview practice – South Georgia Pecan')}</div>
   <p class="hint">${_(`Trả lời trắc nghiệm rồi xem báo cáo <b>Đậu / Rớt</b>. Ngưỡng đậu tự đặt: <b>≥ ${QZ_PASS}%</b> và <b>không sai câu trung thực</b>. Đây là câu hỏi luyện tập tham khảo, không phải bộ câu hỏi chính thức của Lãnh sự quán và không bảo đảm kết quả visa.`, `Answer multiple-choice questions, then see a <b>Pass / Fail</b> report. Self-set pass mark: <b>≥ ${QZ_PASS}%</b> and <b>no honesty question wrong</b>. These are practice questions, not the Consulate’s official set, and do not guarantee any visa result.`)}</p>
   ${emp && !/pecan/i.test(emp) ? `<div class="warn">⚠ ${_('Hồ sơ đang chọn có hãng bảo trợ là', 'The selected case sponsor is')} <b>${esc(emp)}</b> — ${_('bộ câu hỏi này soạn riêng cho South Georgia Pecan Company.', 'this question set is written for South Georgia Pecan Company.')}</div>` : ''}
   <div class="sumgrid" style="margin:10px 0">
    <div><small>${_('Thi thử', 'Exam mode')}</small><b>${orig.length}</b> ${_('câu gốc', 'core questions')}<div class="hint">${_('Xem kết quả ở cuối', 'See the result at the end')}</div><button class="btn btn-primary btn-xs" data-qs="orig|exam">${_('Bắt đầu', 'Start')}</button></div>
    <div><small>${_('Luyện tập', 'Practice')}</small><b>${orig.length}</b> ${_('câu gốc', 'core questions')}<div class="hint">${_('Có giải thích ngay sau mỗi câu', 'Explanation right after each question')}</div><button class="btn btn-xs" data-qs="orig|learn">${_('Bắt đầu', 'Start')}</button></div>
    <div><small>${_('Đầy đủ', 'Full set')}</small><b>${all.length}</b> ${_('câu', 'questions')}<div class="hint">${_('Gồm cả mô tả công việc & lưu ý', 'Includes job description & tips')}</div><button class="btn btn-xs" data-qs="all|exam">${_('Thi thử đầy đủ', 'Full exam')}</button></div>
   </div></div>
   <div class="card"><div class="card-t">🕘 ${_('Lịch sử làm bài', 'Attempt history')} <span class="hint">${c.label ? '· ' + esc(c.label) : ''}</span></div>${hist.length ? `<div class="tbl-wrap"><table class="tbl"><thead><tr><th>#</th><th>${_('Thời điểm', 'When')}</th><th>${_('Chế độ', 'Mode')}</th><th class="num">${_('Điểm', 'Score')}</th><th>${_('Kết quả', 'Result')}</th></tr></thead><tbody>${hist.slice(0, 10).map((h, i) => `<tr><td>${hist.length - i}</td><td>${esc(dt(new Date(h.ts)))}</td><td>${h.mode === 'learn' ? _('Luyện tập', 'Practice') : _('Thi thử', 'Exam')}</td><td class="num">${h.right}/${h.n} (${h.pct}%)</td><td>${h.pass ? `<span class="badge b-green">${_('ĐẬU', 'PASS')}</span>` : `<span class="badge b-red">${_('RỚT', 'FAIL')}</span>`}</td></tr>`).join('')}</tbody></table></div><p class="hint">💾 ${_('Lịch sử lưu trong hồ sơ nên được xuất/nhập cùng file JSON.', 'History is stored in the case and exported/imported with the JSON file.')}</p>` : `<div class="empty">${_('Chưa làm bài nào.', 'No attempts yet.')}</div>`}</div>`;
  document.querySelectorAll('[data-qs]').forEach(b => b.onclick = () => { const [set, mode] = b.dataset.qs.split('|'); qzStart(qzShuffle(set === 'orig' ? orig : all), mode); });
}
function qzReport() {
  const r = QS.res, items = r.wrong.map(id => QZ_BY[id]);
  const mm = Math.floor(r.secs / 60), ss = r.secs % 60;
  const reason = r.pass ? _('Đạt ngưỡng và không sai câu trung thực nào.', 'Met the pass mark with no honesty question wrong.') : (r.critWrong.length ? _(`Sai ${r.critWrong.length} câu trung thực – dù điểm có cao vẫn tính là rớt. Hãy ôn lại các câu bên dưới.`, `${r.critWrong.length} honesty question(s) wrong – counted as a fail even with a high score. Review the items below.`) : _(`Chưa đạt ngưỡng ${QZ_PASS}%.`, `Below the ${QZ_PASS}% pass mark.`));
  $('#main').innerHTML = `<div class="card" style="text-align:center"><div class="card-t" style="justify-content:center">📊 ${_('Báo cáo kết quả', 'Result report')}</div>
    <div style="font-size:44px;font-weight:900;color:${r.pass ? 'var(--green)' : 'var(--red)'}">${r.pass ? '✅ ' + _('ĐẬU', 'PASS') : '❌ ' + _('RỚT', 'FAIL')}</div>
    <div style="font-size:22px;color:var(--tx1);font-weight:800">${r.right}/${r.n} · ${r.pct}%</div><div class="hint">${esc(reason)}</div>
    <div class="hint">${_('Thời gian', 'Time')}: ${mm}:${String(ss).padStart(2, '0')} · ${QS.mode === 'learn' ? _('Luyện tập', 'Practice') : _('Thi thử', 'Exam')}</div></div>
   <div class="card"><div class="card-t">${_('Kết quả theo nhóm', 'By group')}</div>${Object.entries(r.by).map(([g, v]) => { const p = Math.round(100 * v.ok / v.n), G = QZ_G[g]; return `<div style="margin:8px 0"><div style="display:flex;justify-content:space-between"><b style="color:var(--tx1)">${esc(_(G[0], G[1]))}</b><span>${v.ok}/${v.n} · ${p}%</span></div><div class="progress"><i style="width:${p}%;background:${p >= QZ_PASS ? 'var(--green)' : 'var(--red)'}"></i></div></div>`; }).join('')}</div>
   <div class="card"><div class="card-t">${_('Đáp án toàn bộ', 'All answers')} (${QS.ids.length}) <span class="hint">✅ ${r.right} · ❌ ${r.wrong.length}</span></div>${QS.ids.map((id, i) => { const q = QZ_BY[id], a = QS.ans[id], ok = a != null && QS.opts[id][a].ok; return `<div class="mem" style="margin-bottom:8px;border-color:${ok ? 'var(--green)' : 'var(--red)'}"><h4><span class="num-b">${i + 1}</span> ${ok ? '✅' : '❌'} ${esc(q[4])}${q[3] ? ` <span class="badge b-amber">${_('câu trung thực', 'honesty')}</span>` : ''}</h4>${ok ? '' : `<div class="hint">${_('Bạn chọn', 'Your answer')}: <b style="color:var(--red)">${a != null ? esc(QS.opts[id][a].t) : _('(bỏ trống)', '(blank)')}</b></div>`}<div class="hint">${_('Đáp án đúng', 'Correct answer')}: <b style="color:var(--green)">${esc(q[5][0])}</b></div><div class="hint">${esc(q[6])}</div></div>`; }).join('')}</div>
   <div style="display:flex;gap:8px;flex-wrap:wrap">${r.wrong.length ? `<button class="btn btn-primary" id="qrw">${_('Làm lại các câu sai', 'Retry wrong ones')} (${r.wrong.length})</button>` : ''}<button class="btn" id="qre">${_('Làm bộ mới', 'New attempt')}</button></div>
   <p class="note">${_('Đây là bộ luyện tập tham khảo, không phải câu hỏi chính thức của Lãnh sự quán và không bảo đảm kết quả visa. Kết quả “đậu/rớt” chỉ để bạn tự đánh giá mức độ chuẩn bị.', 'This is a practice set, not the Consulate’s official questions, and does not guarantee a visa result. “Pass/fail” only helps you gauge your preparation.')}</p>`;
  const rw = $('#qrw'); if (rw) rw.onclick = () => qzStart(qzShuffle(r.wrong), 'learn');
  $('#qre').onclick = () => { QS = null; viewQuiz(); };
}
