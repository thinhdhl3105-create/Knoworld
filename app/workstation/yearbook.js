// v116: Phòng Lưu Bút — feedback sinh viên qua các kỳ, các trường → Teaching Wrapped (story 9–11 slide).
// JS thuần như council.js: mountYearbook(host, opts) dựng giao diện trong host, trả về { refresh, destroy }.
// Lưu: bảng ws_feedback (mỗi phản hồi một dòng) — chỉ admin (RLS cc_is_admin()). Chưa có bảng thì lưu tạm trên trình duyệt.
import * as store from '@/lib/workstation/luubut';

/* ================= từ điển chủ đề (gắn nhãn tự động) ================= */
const THEMES = [
  { k: 'tantam', name: 'Nhiệt tình, tận tâm', c: '#ffb547', kw: ['nhiệt tình', 'tận tâm', 'tâm huyết', 'nhiệt huyết', 'quan tâm', 'hỗ trợ', 'trả lời tin nhắn', 'góp ý bài', 'có tâm', 'giải đáp', 'cống hiến', 'tận tình', 'chu đáo'] },
  { k: 'dehieu', name: 'Giảng dễ hiểu', c: '#7ee8ff', kw: ['dễ hiểu', 'rõ ràng', 'dễ tiếp thu', 'giảng hay', 'dạy hay', 'truyền đạt', 'lôi cuốn', 'thu hút', 'kiến thức', 'bổ ích'] },
  { k: 'vui', name: 'Lớp vui, có năng lượng', c: '#ff9ec7', kw: ['vui', 'dui', 'zui', 'năng lượng', 'thoải mái', 'hài hước', 'không khí', 'không áp lực', 'thân thiện', 'dễ thương', 'gần gũi', 'trẻ trung', 'rap', 'tỉnh ngủ', 'hứng khởi'] },
  { k: 'thucte', name: 'Thực tế, case study', c: '#4fe0a0', kw: ['thực tế', 'case', 'ví dụ', 'doanh nghiệp', 'thương hiệu', 'áp dụng', 'brand'] },
  { k: 'hoatdong', name: 'Game & hoạt động', c: '#b69cff', kw: ['game', 'trò chơi', 'hoạt động', 'knoworld', 'xưởng vẽ', 'tiên đoán', 'metrogram', 'tương tác', 'thuyết trình'] },
  { k: 'congbang', name: 'Chấm điểm công bằng', c: '#ffd27a', kw: ['công bằng', 'chấm điểm', 'tiêu chí'] },
  { k: 'tailieu', name: 'Slide & tài liệu', c: '#9ad0ff', kw: ['slide', 'tài liệu', 'giáo trình'] },
];
const IMP = [
  { k: 'tocdo', name: 'Tốc độ giảng', kw: ['nhanh', 'tốc độ', 'chậm lại', 'chậm', 'nhẹ tay'], tip: 'Chậm lại ở phần lý thuyết, chốt ý sau mỗi phần.' },
  { k: 'khoiluong', name: 'Khối lượng bài & deadline', kw: ['deadline', 'nhiều bài', 'dồn', 'khối lượng'], tip: 'Rải deadline đều hơn, tránh dồn cuối kỳ.' },
  { k: 'thoigian', name: 'Thời gian làm nhóm', kw: ['thời gian', 'làm bài nhóm', 'làm nhóm'], tip: 'Dành 15–20 phút cuối buổi cho nhóm làm việc.' },
  { k: 'phanhoi', name: 'Nhận xét bài chi tiết hơn', kw: ['feedback', 'nhận xét', 'phản hồi'], tip: 'Gửi nhận xét theo tiêu chí sau mỗi bài lớn.' },
  { k: 'slide', name: 'Slide bớt chữ', kw: ['nhiều chữ', 'chữ trên slide'], tip: 'Rút slide lý thuyết còn ý chính + hình.' },
  { k: 'lophoc', name: 'Không gian lớp', kw: ['phòng học', 'máy chiếu', 'lớp đông'], tip: 'Chia khu vực nhóm, đổi phòng nếu được.' },
  { k: 'quanlop', name: 'Quản lớp, nghiêm hơn', kw: ['nghiêm', 'dữ hơn', 'khó lên', 'quản lớp', 'uy quyền', 'rắn hơn', 'ồn', 'quá trớn', 'tôn trọng'], tip: 'Đặt nội quy lớp từ buổi đầu, giữ vui nhưng có ranh giới.' },
  { k: 'diem', name: 'Cách chấm điểm', kw: ['cho điểm', 'chấm điểm', 'điểm thuyết trình', 'công bằng', 'chấm chặt', 'điểm số'], tip: 'Công bố rubric rõ, cân lại tỉ trọng thuyết trình – nội dung.' },
  { k: 'baitap', name: 'Thêm bài tập, tài liệu', kw: ['bài tập', 'gửi slide', 'tài liệu', 'điểm cộng'], tip: 'Gửi slide sau buổi học, thêm bài tập ngắn lấy điểm cộng.' },
];
const IMP_OTHER = { k: 'khac', name: 'Góp ý khác', tip: 'Đọc kỹ từng góp ý trong Kho lưu bút.' };
const OK_RE = /tuyệt|ổn|ok|dễ thương|hoàn hảo|iu|yêu|quý|cảm ơn|chúc|10 ?điểm|100|giữ phong|như vậy là|đủ rồi|đủ goy|hong cần|khum cần|không cần|hỏng có|hong có|không có|ko có|dạ không|không ạ|đẹp trai|mến/;
const NONE_RE = /^(không|ko|k|hong|hông|hum|hok|hem|không có|ko có|không có gì|không ạ|chưa có|ok|none|-|\.)[\s.!~]*$|không có gì|giữ phong độ|không cần thay đổi|hong có|hông có/;
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFC');
const slang = (x) => norm(x).replace(/(\p{L})\1+/gu, '$1'); // "chậmm thuii" → "chậm thui"
const hasW = (s, w) => new RegExp('(^|[^\\p{L}])' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '($|[^\\p{L}])', 'u').test(s);
function tagText(like, imp) {
  const L = slang(like), I = slang(imp);
  const themes = THEMES.filter((t) => t.kw.some((w) => hasW(L, w))).map((t) => t.k);
  const hasImp = I.trim().length > 2 && !NONE_RE.test(I.trim());
  const imps = hasImp ? IMP.filter((t) => t.kw.some((w) => hasW(I, w))).map((t) => t.k) : [];
  if (hasImp && !imps.length && !OK_RE.test(I)) imps.push('khac');
  return { themes, imps };
}
const CLOUD_WORDS = [...new Set(THEMES.flatMap((t) => t.kw).concat(['tuyệt vời', 'siêu vui', 'truyền cảm hứng', 'đáng yêu', 'có tâm']))].filter((w) => w.length > 2 && w.split(' ').length <= 2);
function hash(s) { let h = 0, h2 = 7; for (let i = 0; i < s.length; i++) { h = (Math.imul(31, h) + s.charCodeAt(i)) | 0; h2 = (Math.imul(17, h2) ^ s.charCodeAt(i)) | 0; } return (h >>> 0).toString(36) + (h2 >>> 0).toString(36); }
function mkEntry(e) {
  const t = tagText(e.like, e.imp);
  const r = Object.values(e.ratings || {}).filter((x) => x > 0);
  const id = e.id || hash([e.school, e.year, e.term, e.cls, e.date, e.like, e.imp, JSON.stringify(e.ratings || {})].join('|'));
  return { ...e, id, avg: r.length ? r.reduce((a, b) => a + b, 0) / r.length : null, themes: t.themes, imps: t.imps, pinned: !!e.pinned };
}

/* ================= nhận cột Google Form ================= */
const ROLES = [['skip', 'Bỏ qua'], ['time', 'Thời gian gửi'], ['class', 'Lớp (tự chia theo cột này)'], ['rating', 'Điểm đánh giá 1–5'], ['like', 'Cảm nhận / lời khen'], ['imp', 'Góp ý cải thiện'], ['text', 'Câu trả lời mở khác'], ['pii', 'Thông tin cá nhân — KHÔNG lưu']];
const LIKERT = { 'rất không đồng ý': 1, 'hoàn toàn không đồng ý': 1, 'không đồng ý': 2, 'bình thường': 3, 'trung lập': 3, 'phân vân': 3, 'đồng ý': 4, 'rất đồng ý': 5, 'hoàn toàn đồng ý': 5, 'rất hài lòng': 5, 'hài lòng': 4, 'không hài lòng': 2, 'rất không hài lòng': 1 };
const LIKERT_KEYS = Object.entries(LIKERT).sort((a, b) => b[0].length - a[0].length);
function toScore(v) { if (v == null || v === '') return null; if (typeof v === 'number') return v >= 1 && v <= 5 ? v : null; const s = norm(v).trim(); const m = s.match(/^([1-5])(\b|\s|-|\.)/); if (m) return +m[1]; for (const [k, n] of LIKERT_KEYS) if (s.startsWith(k)) return n; return null; }
function detect(h, vals) {
  const H = norm(h); const ne = vals.filter((v) => v !== '' && v != null);
  if (/dấu thời gian|timestamp|thời gian gửi/.test(H)) return 'time';
  if (/e-?mail|họ (và )?tên|mssv|mã số sinh viên|số điện thoại|sđt|phone|tên của bạn/.test(H)) return 'pii';
  if (ne.length && ne.filter((v) => toScore(v) != null).length / ne.length >= 0.7) return 'rating';
  if (/^(lớp|mã lớp|nhóm lớp|class)|lớp (của bạn|học phần)|bạn học lớp/.test(H) && ne.every((v) => String(v).length < 24)) return 'class';
  if (/góp ý|đóng góp|chia sẻ gì cho|cải thiện|chưa hài lòng|đề xuất|mong muốn|thay đổi|chưa tốt|improve/.test(H)) return 'imp';
  if (/thích|ấn tượng|nhớ|điểm mạnh|cảm nhận|cảm thấy|thế nào về|nhận xét về|review|like|best/.test(H)) return 'like';
  const avgLen = ne.reduce((a, v) => a + String(v).length, 0) / (ne.length || 1);
  return avgLen > 12 ? 'text' : 'skip';
}
function rowsToEntries(cols, body, meta) {
  const role = (r) => cols.filter((c) => c.role === r);
  const tc = role('time')[0], cc = role('class')[0];
  const out = [];
  for (const r of body) {
    const ratings = {}; for (const c of role('rating')) { const v = toScore(r[c.i]); if (v != null) ratings[c.h] = v; }
    const like = role('like').concat(role('text')).map((c) => String(r[c.i] ?? '').trim()).filter(Boolean).join(' ');
    const imp = role('imp').map((c) => String(r[c.i] ?? '').trim()).filter(Boolean).join(' ');
    if (!like && !imp && !Object.keys(ratings).length) continue;
    const tv = tc ? r[tc.i] : ''; const date = tv instanceof Date ? tv.toISOString().slice(0, 10) : String(tv || '').slice(0, 10);
    const cls = cc ? String(r[cc.i] || '').trim() || 'Không rõ lớp' : meta.cls;
    out.push(mkEntry({ school: meta.school, year: meta.year, term: meta.term, course: meta.course, cls, date, ratings, like, imp, src: meta.src }));
  }
  return out;
}

/* ================= tiện ích ================= */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const termKey = (e) => `${e.year}|${e.term}`;
const termLabel = (k) => { const [y, t] = k.split('|'); return `${t} ${y}`; };
const termOrder = (k) => { const [y, t] = k.split('|'); return (parseInt(y) || 0) * 10 + (parseInt(String(t).replace(/\D/g, '')) || 0); };
const stars = (v) => '★★★★★'.slice(0, Math.round(v)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(v));
const f1 = (v) => (v == null || isNaN(v) ? '—' : v.toFixed(2).replace('.', ','));
const pct = (v) => Math.round(v * 100) + '%';
const GRADS = ['linear-gradient(150deg,#ff9ec7,#ffb547)', 'linear-gradient(150deg,#7ee8ff,#b69cff)', 'linear-gradient(150deg,#4fe0a0,#7ee8ff)', 'linear-gradient(150deg,#ffd27a,#ff9ec7)', 'linear-gradient(150deg,#b69cff,#ff9ec7)'];
const LS = 'ws_luubut_v1';

export function mountYearbook(host, opts = {}) {
  const toast = opts.toast || (() => {});
  const setSave = (t, err) => opts.setSave && opts.setSave(t, err);
  let DATA = [], LIVE = false, MISSING = false, dead = false, IMPORT = null, tab = 'wrapped';
  const $ = (id) => host.querySelector('#' + id);
  const $$ = (sel) => [...host.querySelectorAll(sel)];

  host.innerHTML = `
  <div class="hd-banner lb-banner" id="lb_banner" hidden></div>
  <nav class="lb-tabs" id="lb_tabs" aria-label="Phòng Lưu Bút">
    <button type="button" class="step on" data-t="wrapped"><i>✦</i>Wrapped</button>
    <button type="button" class="step" data-t="import"><i>⇪</i>Nhập feedback</button>
    <button type="button" class="step" data-t="store"><i>▤</i>Kho lưu bút <span class="cnt" id="lb_cnt"></span></button>
  </nav>
  <div id="lb_wrapped" class="lb-pane">
    <div class="lb-hero">
      <div>
        <h1>Teaching <em>Wrapped</em><br>— sinh viên đã nói gì về thầy?</h1>
        <p>Chọn trường và giai đoạn, bấm xem là ra một story tự tổng hợp từ feedback Google Form. Cuối story có thẻ tổng kết để tải về.</p>
        <div class="lb-pick">
          <label class="lab">Trường<select class="in" id="lb_wSchool"></select></label>
          <label class="lab">Giai đoạn<select class="in" id="lb_wPeriod"></select></label>
        </div>
        <div class="acts"><button class="btn pri" type="button" id="lb_play">▶ Xem Wrapped</button><span class="hint" id="lb_wInfo"></span></div>
      </div>
      <div class="lb-mini" aria-hidden="true"><div class="bars"><i class="f"></i><i class="f"></i><i></i><i></i><i></i><i></i></div><div><small>Từ được nhắc nhiều nhất</small><b id="lb_miniWord">—</b></div><small id="lb_miniSub">Teaching Wrapped</small></div>
    </div>
    <div class="box"><h3>Wrapped có sẵn <small>Mỗi trường × mỗi kỳ, gộp theo năm học, và toàn bộ hành trình</small></h3><div class="lb-wl" id="lb_wList"></div></div>
  </div>
  <div id="lb_import" class="lb-pane" hidden>
    <div class="ph"><div><h2>Nhập feedback từ Google Form</h2><p>Thả file Excel xuất từ Google Form (một lớp), hoặc file tổng hợp nhiều lớp có tab <b>Mục lục</b>. Hệ thống tự nhận cột điểm 1–5, cột cảm nhận, cột góp ý, bỏ email/họ tên, gắn chủ đề cho từng câu. Nhập lại cùng file thì câu trùng tự bỏ qua.</p></div>
      <div class="acts"><button class="btn" type="button" id="lb_dlSample">⬇ File mẫu Mục lục</button></div></div>
    <div class="box"><label class="lb-drop" id="lb_drop"><b>Kéo file .xlsx / .csv vào đây</b><span class="hint">hoặc bấm để chọn file</span><input type="file" id="lb_file" accept=".xlsx,.xls,.csv" hidden></label></div>
    <div class="box" id="lb_mapBox" hidden>
      <h3>Kiểm tra cột và gán lớp <small id="lb_mapInfo"></small></h3>
      <div class="form lb-form">
        <label class="lab">Trường<input class="in" id="lb_iSchool" list="lb_schoolList" placeholder="HSU"><datalist id="lb_schoolList"></datalist></label>
        <label class="lab">Năm học<input class="in" id="lb_iYear" placeholder="2026–2027"></label>
        <label class="lab">Học kỳ<select class="in" id="lb_iTerm"><option>HK1</option><option>HK2</option><option>HK3</option></select></label>
        <label class="lab">Môn<input class="in" id="lb_iCourse" list="lb_courseList" placeholder="Chưa rõ môn"><datalist id="lb_courseList"></datalist></label>
        <label class="lab">Lớp <span id="lb_classHint" class="hint"></span><input class="in" id="lb_iClass" placeholder="vd. Ca 1"></label>
      </div>
      <table class="lb-map"><thead><tr><th>Cột trong file</th><th>Hệ thống hiểu là</th><th class="ex">Ví dụ</th></tr></thead><tbody id="lb_mapBody"></tbody></table>
      <div class="acts" style="margin-top:14px;justify-content:space-between"><span class="hint" id="lb_mapSummary"></span><div class="acts"><button class="btn ghost" type="button" id="lb_mapCancel">Huỷ</button><button class="btn pri" type="button" id="lb_mapGo">Nhập vào Phòng Lưu Bút</button></div></div>
    </div>
  </div>
  <div id="lb_store" class="lb-pane" hidden>
    <div class="ph"><div><h2>Kho lưu bút</h2><p>Mọi feedback theo Trường → Năm học → Kỳ → Lớp. Ghim câu hay để treo ẩn danh lên Bảng tri ân ở Knoworld City.</p></div>
      <div class="acts"><button class="btn sm ghost" type="button" id="lb_delTerm">Xoá kỳ đang lọc</button></div></div>
    <div class="box"><div class="lb-filters">
      <select class="in" id="lb_fSchool"></select><select class="in" id="lb_fTerm"></select><select class="in" id="lb_fCourse"></select>
      <select class="in" id="lb_fKind"><option value="all">Tất cả</option><option value="like">Không góp ý</option><option value="imp">Có góp ý</option><option value="pin">Đã ghim</option></select>
      <input class="in" id="lb_fQ" placeholder="Tìm chữ…">
    </div></div>
    <div class="lb-kpis" id="lb_kpis"></div>
    <div class="lb-grid"><div class="box"><h3>Cây lưu trữ</h3><div class="lb-tree" id="lb_tree"></div></div><div class="box"><h3>Phản hồi <small id="lb_fCount"></small></h3><div class="lb-cards" id="lb_cards"></div><div id="lb_more"></div></div></div>
  </div>
  <div class="lb-story" id="lb_story" hidden><div class="frame" id="lb_frame"><div class="prog" id="lb_prog"></div><div class="shead" id="lb_shead"></div><button class="sx" type="button" id="lb_sx" aria-label="Đóng">×</button><button class="tapL" type="button" id="lb_tapL" aria-label="Slide trước"></button><button class="tapR" type="button" id="lb_tapR" aria-label="Slide sau"></button><div id="lb_slides"></div></div></div>`;

  /* ---------- lưu ---------- */
  async function load() {
    if (store.lbReady()) {
      try { DATA = (await store.loadAll()).map(mkEntry); LIVE = true; MISSING = false; }
      catch (e) { LIVE = false; MISSING = !!e.missing; if (!e.missing) toast(e.message); }
    }
    if (!LIVE) { try { DATA = (JSON.parse(localStorage.getItem(LS)) || []).map(mkEntry); } catch (e) { DATA = []; } }
    const b = $('lb_banner');
    b.hidden = LIVE; b.innerHTML = MISSING ? 'Chưa có bảng lưu trên Supabase — đang lưu tạm trên trình duyệt này. Chạy <code>supabase/migration_v116_luu_but.sql</code> rồi nhập lại file.' : 'Đang lưu tạm trên trình duyệt này.';
  }
  function saveLocal() { try { localStorage.setItem(LS, JSON.stringify(DATA.map(({ themes, imps, avg, ...r }) => r))); } catch (e) { /* ignore */ } }
  async function persist(list) {
    if (!LIVE) { saveLocal(); setSave(MISSING ? 'Lưu tạm trên máy này' : 'Đã lưu'); return; }
    setSave('Đang lưu…');
    try { await store.saveMany(list); if (!dead) setSave('Đã lưu'); } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
  }

  /* ---------- tabs ---------- */
  function go(t) { tab = t; $$('#lb_tabs .step').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); ['wrapped', 'import', 'store'].forEach((k) => { $('lb_' + k).hidden = k !== t; }); render(); if (opts.scroller) opts.scroller.scrollTop = 0; }
  $('lb_tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) go(b.dataset.t); });
  function render() { $('lb_cnt').textContent = DATA.length || ''; if (tab === 'wrapped') renderHome(); if (tab === 'store') renderStore(); }

  /* ---------- phân tích ---------- */
  const schools = () => [...new Set(DATA.map((e) => e.school))].sort();
  const terms = (list = DATA) => [...new Set(list.map(termKey))].sort((a, b) => termOrder(a) - termOrder(b));
  const years = (list = DATA) => [...new Set(list.map((e) => e.year))].sort();
  const subset = (school, period) => DATA.filter((e) => (school === 'all' || e.school === school) && (period === 'all' || (period.startsWith('Y:') ? e.year === period.slice(2) : termKey(e) === period)));
  const periodLabel = (p) => (p === 'all' ? 'Toàn bộ hành trình' : p.startsWith('Y:') ? `Năm học ${p.slice(2)}` : termLabel(p));
  function analyse(list) {
    const n = list.length;
    const classes = new Set(list.map((e) => e.school + '|' + e.cls + '|' + termKey(e)));
    const courses = new Set(list.map((e) => e.course).filter((c) => c && c !== 'Chưa rõ môn'));
    const sch = [...new Set(list.map((e) => e.school))];
    const rated = list.filter((e) => e.avg != null);
    const avg = rated.length ? rated.reduce((a, e) => a + e.avg, 0) / rated.length : null;
    const qAvg = {}; for (const e of list) for (const [q, v] of Object.entries(e.ratings || {})) (qAvg[q] ||= []).push(v);
    const qs = Object.entries(qAvg).map(([q, a]) => ({ q, v: a.reduce((x, y) => x + y, 0) / a.length })).sort((a, b) => b.v - a.v).slice(0, 6);
    const tc = {}; for (const e of list) for (const t of e.themes) tc[t] = (tc[t] || 0) + 1;
    const themes = THEMES.map((t) => ({ ...t, n: tc[t.k] || 0, share: n ? (tc[t.k] || 0) / n : 0 })).sort((a, b) => b.n - a.n);
    const ic = {}; let impN = 0; for (const e of list) { if (e.imps.length) impN++; for (const t of e.imps) ic[t] = (ic[t] || 0) + 1; }
    const imps = IMP.concat([IMP_OTHER]).map((t) => ({ ...t, n: ic[t.k] || 0 })).filter((t) => t.n).sort((a, b) => (a.k === 'khac') - (b.k === 'khac') || b.n - a.n);
    const words = {}; for (const e of list) { const s = slang(e.like); for (const w of CLOUD_WORDS) if (hasW(s, w)) words[w] = (words[w] || 0) + 1; }
    const cloud = Object.entries(words).sort((a, b) => b[1] - a[1]).slice(0, 18);
    const byCls = {}; for (const e of list) { const k = `${e.school}§${e.course}§${e.cls}§${termKey(e)}`; (byCls[k] ||= []).push(e); }
    const score = (a) => a.reduce((x, e) => x + (e.avg != null ? e.avg : 0) + e.themes.length * 0.6 - (e.imps.length ? 0.4 : 0), 0) / a.length;
    const classRank = Object.entries(byCls).filter(([, a]) => a.length >= 5).map(([k, a]) => { const [school, course, cls, tk] = k.split('§'); const r = a.filter((e) => e.avg != null); return { school, course, cls, term: termLabel(tk), n: a.length, v: r.length ? r.reduce((x, e) => x + e.avg, 0) / r.length : null, s: score(a), list: a }; }).sort((a, b) => b.s - a.s);
    const sq = (e) => (e.avg || 4) * 10 + e.themes.length * 6 + Math.min(e.like.length, 160) / 10 - (e.like.length > 320 ? 20 : 0);
    const quotes = list.filter((e) => e.like && e.like.length > 30).sort((a, b) => sq(b) - sq(a));
    return { n, classes: classes.size, courses: courses.size, schools: sch, avg, qs, themes, imps, impN, cloud, classRank, quotes };
  }

  /* ---------- Wrapped home ---------- */
  function periodOptions(school) {
    const list = school === 'all' ? DATA : DATA.filter((e) => e.school === school);
    return [...terms(list).reverse().map((k) => [k, termLabel(k)]), ...years(list).reverse().map((y) => ['Y:' + y, `Cả năm học ${y}`]), ['all', 'Toàn bộ hành trình']];
  }
  function fillPeriod() {
    const sel = $('lb_wPeriod'), cur = sel.value, o = periodOptions($('lb_wSchool').value);
    sel.innerHTML = o.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join('');
    if (o.some((x) => x[0] === cur)) sel.value = cur;
    updInfo();
  }
  function updInfo() {
    const a = analyse(subset($('lb_wSchool').value, $('lb_wPeriod').value));
    $('lb_wInfo').textContent = DATA.length ? `${a.n} phản hồi · ${a.classes} lớp` : '';
    $('lb_miniWord').textContent = a.cloud[0]?.[0] || '—';
    $('lb_miniSub').textContent = `${$('lb_wSchool').value === 'all' ? 'Mọi trường' : $('lb_wSchool').value} · ${periodLabel($('lb_wPeriod').value || 'all')}`;
  }
  function renderHome() {
    const cur = $('lb_wSchool').value;
    $('lb_wSchool').innerHTML = '<option value="all">Tất cả trường</option>' + schools().map((s) => `<option>${esc(s)}</option>`).join('');
    if (cur && [...$('lb_wSchool').options].some((o) => o.value === cur)) $('lb_wSchool').value = cur;
    fillPeriod();
    $('lb_play').disabled = !DATA.length;
    if (!DATA.length) { $('lb_wList').innerHTML = '<p class="hint">Chưa có feedback nào. Sang <b>Nhập feedback</b> để thả file Excel xuất từ Google Form hoặc file tổng hợp từ Drive.</p>'; return; }
    const cards = [];
    for (const k of terms().reverse()) {
      const inT = DATA.filter((e) => termKey(e) === k); const sc = [...new Set(inT.map((e) => e.school))].sort();
      for (const s of sc) cards.push({ s, p: k, top: termLabel(k), title: s, sub: `${inT.filter((e) => e.school === s).length} phản hồi` });
      if (sc.length > 1) cards.push({ s: 'all', p: k, top: termLabel(k), title: sc.join(' + '), sub: `${inT.length} phản hồi · so sánh trường` });
    }
    for (const y of years().reverse()) cards.push({ s: 'all', p: 'Y:' + y, top: 'Cả năm học', title: y, sub: `${DATA.filter((e) => e.year === y).length} phản hồi` });
    cards.unshift({ s: 'all', p: 'all', top: 'Toàn bộ', title: 'Hành trình giảng dạy', sub: `${DATA.length} phản hồi · ${terms().length} kỳ · ${schools().length} trường` });
    $('lb_wList').innerHTML = cards.map((c, i) => `<button type="button" class="lb-wcard" style="--g:${GRADS[i % GRADS.length]}" data-s="${esc(c.s)}" data-p="${esc(c.p)}"><small>${esc(c.top)}</small><b>${esc(c.title)}</b><span>${esc(c.sub)} ▶</span></button>`).join('');
  }
  $('lb_wSchool').addEventListener('change', fillPeriod);
  $('lb_wPeriod').addEventListener('change', updInfo);
  $('lb_play').addEventListener('click', () => openStory($('lb_wSchool').value, $('lb_wPeriod').value));
  $('lb_wList').addEventListener('click', (e) => { const b = e.target.closest('.lb-wcard'); if (b) openStory(b.dataset.s, b.dataset.p); });

  /* ---------- story ---------- */
  const S = { i: 0, slides: [], paused: false, raf: 0, dur: 6500, elapsed: 0, last: 0 };
  function buildSlides(school, period) {
    const list = subset(school, period), A = analyse(list);
    const who = school === 'all' ? (A.schools.length > 3 ? `${A.schools.length} trường` : A.schools.join(' + ')) : school;
    const pl = periodLabel(period), isTerm = period.includes('|');
    const sl = [];
    if (!A.n) return [{ bg: GRADS[0], html: '<p class="h">Chưa có feedback cho lựa chọn này.</p>' }];
    sl.push({ bg: 'radial-gradient(120% 90% at 20% 10%,#ff9ec7 0%,#7a3cff 55%,#1b1030 100%)', html: `<div class="grow"></div><div class="k rise d1">${esc(who)} · ${esc(pl)}</div><div class="big rise d2">Teaching<br>Wrapped</div><p class="sub rise d3">${period === 'all' ? 'Cả hành trình đứng lớp' : isTerm ? 'Một kỳ đứng lớp' : 'Một năm đứng lớp'}, nhìn lại qua lời của sinh viên.</p><div class="grow"></div><p class="sub rise d4" style="font-size:13px">Chạm để tiếp ›</p>` });
    const lead = period === 'all' ? 'Từ trước tới giờ' : isTerm ? 'Học kỳ này' : 'Cả năm học này';
    sl.push({ bg: 'linear-gradient(160deg,#ffb547,#ff7a59)', tx: '#2a0e00', html: `<div class="k rise d1">Con số</div><p class="h rise d2">${lead}, <span data-count="${A.n}">0</span> sinh viên đã gửi lời nhắn cho thầy.</p><div class="statrow rise d3"><div class="stat"><b data-count="${A.classes}">0</b><span>lớp</span></div><div class="stat"><b>${A.schools.length}</b><span>trường · ${esc(A.schools.join(', '))}</span></div><div class="stat"><b>${terms(list).length}</b><span>học kỳ</span></div><div class="stat"><b data-count="${A.n - A.impN}">0</b><span>bạn không cần góp ý gì thêm</span></div></div>` });
    if (A.avg != null) sl.push({ bg: 'linear-gradient(170deg,#12204a,#2b5bd7)', html: `<div class="k rise d1">Mức hài lòng trung bình</div><div class="big rise d2" data-dec="${A.avg.toFixed(2)}">0</div><div class="rise d2" style="font-size:26px;color:#ffd27a;letter-spacing:3px">${stars(A.avg)}</div><p class="sub rise d3">trên thang 5, từ ${A.qs.length} câu đánh giá.</p><div class="bars2 rise d4">${A.qs.map((q) => `<div class="bar2"><div class="t"><span>${esc(q.q)}</span><span>${f1(q.v)}</span></div><div class="tr"><b data-w="${(q.v / 5) * 100}"></b></div></div>`).join('')}</div>` });
    const mx = A.cloud[0]?.[1] || 1;
    if (A.cloud.length) sl.push({ bg: 'linear-gradient(160deg,#0f2b25,#13685a)', html: `<div class="k rise d1">Từ khoá của ${period === 'all' ? 'hành trình' : isTerm ? 'kỳ' : 'năm'}</div><p class="h rise d2">Sinh viên nhắc "<span style="color:#7dffcf">${esc(A.cloud[0][0])}</span>" ${A.cloud[0][1]} lần.</p><div class="cloud rise d3">${A.cloud.map(([w, c], i) => `<span style="font-size:${14 + (c / mx) * 30}px;opacity:${0.55 + (c / mx) * 0.45};color:${['#fff', '#7dffcf', '#ffd27a', '#ff9ec7', '#9ad0ff'][i % 5]}">${esc(w)}</span>`).join('')}</div>` });
    const top3 = A.themes.filter((t) => t.n).slice(0, 3);
    if (top3.length) sl.push({ bg: 'linear-gradient(160deg,#ff9ec7,#b69cff)', tx: '#1b1030', html: `<div class="k rise d1">Thầy trong mắt sinh viên</div><p class="h rise d2">Ba chất riêng làm nên "thương hiệu" của thầy</p><div class="idn">${top3.map((t, i) => `<div class="rise d${i + 3}"><i>${i + 1}</i><span><b>${esc(t.name)}</b><small>${t.n} lượt nhắc · ${pct(t.share)} phản hồi</small></span></div>`).join('')}</div>` });
    const fan = A.classRank[0];
    if (fan && A.classRank.length > 1) { const q = fan.list.filter((e) => e.like.length > 25 && e.like.length < 260).sort((a, b) => b.themes.length - a.themes.length)[0]; sl.push({ bg: 'linear-gradient(165deg,#ffd27a,#ff8a3d)', tx: '#2a1200', html: `<div class="k rise d1">Lớp "fan cứng" nhất</div><div class="big rise d2" style="font-size:clamp(40px,9vh,80px)">${esc(fan.cls)}</div><p class="sub rise d3" style="font-weight:700">${esc(fan.school)}${fan.course && fan.course !== 'Chưa rõ môn' ? ' · ' + esc(fan.course) : ''}${isTerm ? '' : ' · ' + esc(fan.term)} — ${fan.n} phản hồi</p><div class="grow"></div>${q ? `<div class="quote rise d4">“${esc(q.like)}”<small>— một bạn lớp ${esc(fan.cls)}</small></div>` : ''}<div class="grow"></div>` }); }
    const mem = A.themes.filter((t) => t.n).slice(0, 5), mm = mem[0]?.n || 1;
    if (mem.length) sl.push({ bg: 'linear-gradient(170deg,#1a1240,#4a2a9a)', html: `<div class="k rise d1">Điều sinh viên nhớ nhất</div><p class="h rise d2">Khi kể về lớp học, sinh viên hay nhắc tới…</p><div class="bars2 rise d3">${mem.map((t) => `<div class="bar2"><div class="t"><span>${esc(t.name)}</span><span>${t.n}</span></div><div class="tr"><b data-w="${(t.n / mm) * 100}" style="background:${t.c}"></b></div></div>`).join('')}</div>` });
    sl.push(compareSlide(school, period, A));
    if (A.schools.length > 1) { const cols = A.schools.slice(0, 6).map((s) => { const a = analyse(list.filter((e) => e.school === s)); return `<div><h4>${esc(s)}</h4><div class="vsn">${a.n} phản hồi</div><ol>${a.themes.filter((t) => t.n).slice(0, 2).map((t) => `<li>${esc(t.name)}</li>`).join('')}</ol></div>`; }).join(''); sl.push({ bg: 'linear-gradient(160deg,#0c3b52,#1aa5a5)', html: `<div class="k rise d1">So giữa các trường</div><p class="h rise d2">Mỗi trường nhớ thầy theo một kiểu</p><div class="vs rise d3">${cols}</div>` }); }
    const ti = A.imps[0];
    sl.push({ bg: 'linear-gradient(170deg,#2a2f3a,#4b5468)', html: `<div class="k rise d1">Một điều để tốt hơn</div>${ti ? `<p class="h rise d2">${esc(ti.name)}</p><p class="sub rise d3">${ti.n} bạn nhắc tới. ${pct(A.impN / A.n)} phản hồi có góp ý — phần còn lại "thầy giữ phong độ nhé".</p><div class="delta rise d4">${A.imps.slice(0, 4).map((t) => `<div><span>${esc(t.name)}</span><b>${t.n}</b></div>`).join('')}</div><p class="sub rise d5">💡 Gợi ý: ${esc(ti.tip)}</p>` : '<p class="h rise d2">Không có góp ý nào. Hiếm đó!</p>'}` });
    const q = A.quotes[0];
    if (q) sl.push({ bg: 'linear-gradient(160deg,#ffb5d0,#ffe0b2)', tx: '#2a1a10', html: `<div class="k rise d1">Câu feedback của ${isTerm ? 'kỳ' : 'giai đoạn'}</div><div class="grow"></div><div class="quote rise d2" style="font-size:${q.like.length > 220 ? 17 : 22}px">“${esc(q.like)}”<small>— sinh viên ${esc(q.school)}, ${esc(termLabel(termKey(q)))}</small></div><div class="grow"></div>` });
    const short = q ? (q.like.length > 110 ? q.like.slice(0, 107) + '…' : q.like) : '';
    sl.push({ bg: 'radial-gradient(130% 100% at 80% 0%,#ff9ec7 0%,#7a3cff 60%,#1b1030 100%)', sum: true, html: `<div class="k rise d1">Tổng kết</div><div class="sumcard rise d2" data-sum><div class="t"><span>Teaching Wrapped</span><span>${esc(who)}</span></div><h3>${esc(pl)}</h3><div class="g"><div><b>${A.n}</b><span>phản hồi</span></div><div><b>${A.classes}</b><span>lớp · ${A.schools.length} trường</span></div><div><b>${pct((A.n - A.impN) / A.n)}</b><span>không cần góp ý</span></div><div><b>${esc(fan?.cls || '—')}</b><span>lớp fan cứng</span></div></div><div class="w">${top3.map((t) => `<em>${esc(t.name)}</em>`).join('')}</div>${short ? `<q>“${esc(short)}”</q>` : ''}<div class="t" style="opacity:.55"><span>Đỗ Huỳnh Lâm Thịnh</span><span>knoworld · workstation</span></div></div>` });
    return sl;
  }
  function compareSlide(school, period, A) {
    const base = school === 'all' ? DATA : DATA.filter((e) => e.school === school);
    const bg = 'linear-gradient(170deg,#0d3a2a,#24a06b)';
    if (!period.includes('|')) {
      const ts = terms(period === 'all' ? base : base.filter((e) => e.year === period.slice(2)));
      const pts = ts.map((k) => ({ k, n: base.filter((e) => termKey(e) === k).length })); const mx = Math.max(...pts.map((p) => p.n), 1);
      return { bg, html: `<div class="k rise d1">Hành trình qua các kỳ</div><p class="h rise d2">${pts.length} học kỳ, ${A.n} lời nhắn.</p><div class="tl rise d3">${pts.slice(-10).map((p) => `<div><em>${p.n}</em><b data-h="${Math.max(6, (p.n / mx) * 100)}"></b><span>${termLabel(p.k).split(' ').map(esc).join('<br>')}</span></div>`).join('')}</div>` };
    }
    const ts = terms(base), idx = ts.indexOf(period), prev = idx > 0 ? ts[idx - 1] : null;
    if (!prev) return { bg, html: `<div class="k rise d1">So với kỳ trước</div><div class="grow"></div><p class="h rise d2">Kỳ đầu tiên ${school === 'all' ? '' : 'ở ' + esc(school) + ' '}trong Phòng Lưu Bút.</p><p class="sub rise d3">Từ kỳ sau, slide này sẽ cho thấy thầy thay đổi ra sao.</p><div class="grow"></div>` };
    const P = analyse(base.filter((e) => termKey(e) === prev));
    const sh = (X, k) => X.themes.find((x) => x.k === k)?.share || 0, ish = (X, k) => (X.imps.find((x) => x.k === k)?.n || 0) / (X.n || 1);
    const rows = [];
    if (A.avg != null && P.avg != null) rows.push(['Hài lòng chung', A.avg - P.avg, 'pt']);
    rows.push(['Không cần góp ý', (A.n - A.impN) / A.n - (P.n - P.impN) / P.n, '%']);
    THEMES.forEach((t) => rows.push([t.name, sh(A, t.k) - sh(P, t.k), '%']));
    IMP.forEach((t) => rows.push(['Góp ý: ' + t.name, ish(A, t.k) - ish(P, t.k), '%', true]));
    const pick = [rows[0]].concat(rows.slice(1).filter((r) => Math.abs(r[1]) >= 0.04).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 4));
    const fmt = (r) => { const v = Math.abs(r[1]); const good = r[3] ? r[1] < 0 : r[1] > 0; return `<b class="${good ? 'up' : 'down'}">${r[1] >= 0 ? '▲ +' : '▼ −'}${r[2] === 'pt' ? v.toFixed(2).replace('.', ',') : Math.round(v * 100) + '%'}</b>`; };
    const better = rows[0][1] >= 0;
    return { bg, html: `<div class="k rise d1">So với ${esc(termLabel(prev))}</div><p class="h rise d2">${better ? 'Kỳ này tốt hơn kỳ trước.' : 'Kỳ này hơi chững lại một chút.'}</p><p class="sub rise d2">${P.n} → ${A.n} phản hồi</p><div class="delta rise d3">${pick.map((r) => `<div><span>${esc(r[0])}</span>${fmt(r)}</div>`).join('')}</div>` };
  }
  function openStory(school, period) {
    S.slides = buildSlides(school, period); S.i = 0;
    $('lb_slides').innerHTML = S.slides.map((s, i) => `<section class="slide" style="--bg:${s.bg};--tx:${s.tx || '#fff'}" data-i="${i}">${s.html}${s.sum ? '<div class="sbtns"><button class="w" type="button" data-dl>⬇ Tải thẻ tổng kết</button><button type="button" data-replay>↺ Xem lại</button></div>' : ''}</section>`).join('');
    $('lb_prog').innerHTML = S.slides.map(() => '<i><b></b></i>').join('');
    $('lb_shead').textContent = `${school === 'all' ? 'Mọi trường' : school} · ${periodLabel(period)}`;
    $('lb_story').hidden = false; S.meta = { school, period };
    show(0); cancelAnimationFrame(S.raf); S.last = 0; S.raf = requestAnimationFrame(tick);
  }
  function show(i) {
    S.i = Math.max(0, Math.min(S.slides.length - 1, i)); S.elapsed = 0;
    const sl = $$('#lb_slides .slide');
    sl.forEach((el, j) => el.classList.toggle('on', j === S.i));
    $$('#lb_prog b').forEach((b, j) => { b.style.width = j < S.i ? '100%' : '0%'; });
    sl.forEach((s, j) => { if (j !== S.i) { s.querySelectorAll('[data-w]').forEach((b) => { b.style.width = '0'; }); s.querySelectorAll('[data-h]').forEach((b) => { b.style.height = '0'; }); } });
    const el = sl[S.i]; if (!el) return;
    el.querySelectorAll('[data-count]').forEach((n) => countUp(n, +n.dataset.count, 0));
    el.querySelectorAll('[data-dec]').forEach((n) => countUp(n, +n.dataset.dec, 2));
    requestAnimationFrame(() => { el.querySelectorAll('[data-w]').forEach((b) => { b.style.width = b.dataset.w + '%'; }); el.querySelectorAll('[data-h]').forEach((b) => { b.style.height = b.dataset.h + '%'; }); });
  }
  function countUp(n, to, dec) { const t0 = performance.now(); const step = (t) => { const p = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - p, 3); n.textContent = dec ? (to * e).toFixed(dec).replace('.', ',') : Math.round(to * e); if (p < 1 && !dead) requestAnimationFrame(step); }; requestAnimationFrame(step); }
  function tick(t) {
    if (dead || $('lb_story').hidden) return;
    if (!S.paused && S.last) S.elapsed += t - S.last; S.last = t;
    const p = Math.min(1, S.elapsed / S.dur), bar = $$('#lb_prog b')[S.i]; if (bar) bar.style.width = p * 100 + '%';
    if (p >= 1 && S.i < S.slides.length - 1) show(S.i + 1);
    S.raf = requestAnimationFrame(tick);
  }
  function closeStory() { $('lb_story').hidden = true; cancelAnimationFrame(S.raf); }
  $('lb_sx').addEventListener('click', closeStory);
  $('lb_tapL').addEventListener('click', () => show(S.i - 1));
  $('lb_tapR').addEventListener('click', () => show(S.i + 1));
  const fr = $('lb_frame');
  fr.addEventListener('pointerdown', () => { S.paused = true; });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => fr.addEventListener(ev, () => { S.paused = false; }));
  $('lb_slides').addEventListener('click', (e) => { if (e.target.closest('[data-dl]')) downloadCard(); if (e.target.closest('[data-replay]')) show(0); });
  const onKey = (e) => { if ($('lb_story').hidden) return; if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); show(S.i + 1); } if (e.key === 'ArrowLeft') show(S.i - 1); if (e.key === 'Escape') closeStory(); };
  document.addEventListener('keydown', onKey);
  async function downloadCard() {
    const el = host.querySelector('[data-sum]'); if (!el) return;
    try {
      if (opts.loadLib) await opts.loadLib('h2c');
      if (!window.html2canvas) throw new Error('Không tải được thư viện xuất ảnh.');
      const c = await window.html2canvas(el, { scale: 3, backgroundColor: null });
      const a = document.createElement('a'); a.download = `Teaching-Wrapped-${S.meta.school}-${periodLabel(S.meta.period).replace(/[^\p{L}\p{N}]+/gu, '-')}.png`; a.href = c.toDataURL('image/png'); a.click();
      toast('Đã tải thẻ tổng kết (PNG).');
    } catch (err) { toast(err.message); }
  }

  /* ---------- nhập ---------- */
  const xlsx = () => import('xlsx');
  const drop = $('lb_drop');
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) readFile(e.dataTransfer.files[0]); });
  $('lb_file').addEventListener('change', (e) => { if (e.target.files[0]) readFile(e.target.files[0]); e.target.value = ''; });
  const sheetRows = (X, ws) => X.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
  function parseSheet(rows) {
    const head = (rows[0] || []).map((h) => String(h).trim());
    const body = rows.slice(1).filter((r) => r.some((c) => c !== '' && c != null));
    return { head, body, cols: head.map((h, i) => { const vals = body.map((r) => r[i]); return { h, i, role: detect(h, vals), ex: vals.find((v) => v !== '' && v != null) }; }) };
  }
  async function readFile(f) {
    try {
      const X = await xlsx();
      const wb = X.read(await f.arrayBuffer(), { type: 'array', cellDates: true });
      if (wb.SheetNames.includes('Mục lục')) { await importWorkbook(X, wb, f.name); return; }
      const p = parseSheet(sheetRows(X, wb.Sheets[wb.SheetNames[0]]));
      IMPORT = { name: f.name, ...p }; showMap();
    } catch (err) { toast('Không đọc được file: ' + err.message); }
  }
  async function importWorkbook(X, wb, fname) {
    const idx = X.utils.sheet_to_json(wb.Sheets['Mục lục'], { defval: '' });
    const have = new Set(DATA.map((e) => e.id)); const add = []; let dup = 0, tabs = 0;
    for (const m of idx) {
      const ws = wb.Sheets[String(m['Tab']).trim()]; if (!ws || !m['Trường']) continue; tabs++;
      const p = parseSheet(sheetRows(X, ws));
      const course = m['Môn'] && !/^chưa rõ/i.test(m['Môn']) ? String(m['Môn']).trim() : 'Chưa rõ môn';
      const list = rowsToEntries(p.cols, p.body, { school: String(m['Trường']).trim(), year: String(m['Năm học']).trim(), term: String(m['Học kỳ']).trim(), course, cls: String(m['Đợt / Lớp'] || m['Tab']).trim(), src: fname + ' · ' + m['Tab'] });
      for (const e of list) { if (have.has(e.id)) { dup++; continue; } have.add(e.id); add.push(e); }
    }
    DATA.push(...add); await persist(add);
    toast(`Đã nhập ${add.length} phản hồi từ ${tabs} lớp${dup ? ` · bỏ ${dup} câu đã có` : ''}.`);
    go('wrapped');
  }
  function showMap() {
    $('lb_schoolList').innerHTML = schools().map((s) => `<option>${esc(s)}</option>`).join('');
    $('lb_courseList').innerHTML = [...new Set(DATA.map((e) => e.course))].map((s) => `<option>${esc(s)}</option>`).join('');
    const n = IMPORT.name, sch = schools().find((s) => norm(n).includes(norm(s)));
    const y = (n.match(/20\d\d\s*[–-]\s*20\d\d/) || [])[0], t = (n.match(/hk\s*([123])/i) || [])[1];
    if (sch) $('lb_iSchool').value = sch;
    if (y) $('lb_iYear').value = y.replace(/\s*[-–]\s*/, '–');
    if (t) $('lb_iTerm').value = 'HK' + t;
    $('lb_mapBody').innerHTML = IMPORT.cols.map((c) => `<tr><td class="h">${esc(c.h || '(không tên)')}</td><td><select class="in" data-i="${c.i}">${ROLES.map(([v, l]) => `<option value="${v}"${v === c.role ? ' selected' : ''}>${l}</option>`).join('')}</select></td><td class="ex">${c.role === 'pii' ? '<i>ẩn</i>' : esc(c.ex instanceof Date ? c.ex.toLocaleString('vi-VN') : c.ex)}</td></tr>`).join('');
    $('lb_mapBox').hidden = false; mapSummary();
  }
  function mapSummary() {
    const c = (r) => IMPORT.cols.filter((x) => x.role === r).length, cc = IMPORT.cols.find((x) => x.role === 'class');
    $('lb_iClass').disabled = !!cc; $('lb_classHint').textContent = cc ? '— lấy từ cột trong file' : '';
    if (cc) $('lb_iClass').value = [...new Set(IMPORT.body.map((r) => String(r[cc.i]).trim()).filter(Boolean))].join(', ');
    $('lb_mapInfo').textContent = `${IMPORT.name} · ${IMPORT.body.length} phản hồi`;
    $('lb_mapSummary').innerHTML = `${c('rating')} cột điểm · ${c('like')} cột cảm nhận · ${c('imp')} cột góp ý · ${c('text')} cột mở khác · <span style="color:var(--ok)">${c('pii')} cột cá nhân sẽ bị bỏ</span>`;
  }
  $('lb_mapBody').addEventListener('change', (e) => { const s = e.target.closest('select[data-i]'); if (!s) return; IMPORT.cols[+s.dataset.i].role = s.value; mapSummary(); });
  $('lb_mapCancel').addEventListener('click', () => { $('lb_mapBox').hidden = true; IMPORT = null; });
  $('lb_mapGo').addEventListener('click', async () => {
    const school = $('lb_iSchool').value.trim(), year = $('lb_iYear').value.trim(), term = $('lb_iTerm').value, course = $('lb_iCourse').value.trim() || 'Chưa rõ môn', cls = $('lb_iClass').value.trim();
    if (!school || !year) { toast('Điền Trường và Năm học trước đã.'); return; }
    if (!IMPORT.cols.some((x) => x.role === 'class') && !cls) { toast('Điền tên lớp.'); return; }
    const have = new Set(DATA.map((e) => e.id)); const add = []; let dup = 0;
    for (const e of rowsToEntries(IMPORT.cols, IMPORT.body, { school, year: year.replace(/\s*[-–]\s*/, '–'), term, course, cls, src: IMPORT.name })) { if (have.has(e.id)) { dup++; continue; } have.add(e.id); add.push(e); }
    DATA.push(...add); await persist(add);
    $('lb_mapBox').hidden = true; IMPORT = null;
    toast(`Đã nhập ${add.length} phản hồi${dup ? ` · bỏ ${dup} câu đã có` : ''}.`);
    go('store');
  });
  $('lb_dlSample').addEventListener('click', async () => {
    const X = await xlsx(); const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Tab', 'Trường', 'Năm học', 'Học kỳ', 'Đợt / Lớp', 'Môn'], ['F01', 'HSU', '2026–2027', 'HK1', 'Ca 1', 'IMC']]), 'Mục lục');
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Dấu thời gian', 'Bạn cảm nhận thế nào về học kì vừa rồi tại lớp', 'Bạn có đóng góp hay chia sẻ gì cho giảng viên không ?'], ['14/12/2026 10:00:00', '(dán câu trả lời Google Form vào đây)', '']]), 'F01');
    X.writeFile(wb, 'Mau tong hop feedback.xlsx');
  });

  /* ---------- kho ---------- */
  let shown = 60;
  function fillSel(sel, o, all) { const cur = sel.value; sel.innerHTML = `<option value="all">${all}</option>` + o.map(([v, l]) => `<option value="${esc(v)}">${esc(l)}</option>`).join(''); if ([...sel.options].some((x) => x.value === cur)) sel.value = cur; }
  function filtered() {
    fillSel($('lb_fSchool'), schools().map((s) => [s, s]), 'Mọi trường');
    const s1 = $('lb_fSchool').value === 'all' ? DATA : DATA.filter((e) => e.school === $('lb_fSchool').value);
    fillSel($('lb_fTerm'), terms(s1).reverse().map((k) => [k, termLabel(k)]), 'Mọi kỳ');
    const s2 = $('lb_fTerm').value === 'all' ? s1 : s1.filter((e) => termKey(e) === $('lb_fTerm').value);
    fillSel($('lb_fCourse'), [...new Set(s2.map((e) => e.course))].map((c) => [c, c]), 'Mọi môn');
    let L = $('lb_fCourse').value === 'all' ? s2 : s2.filter((e) => e.course === $('lb_fCourse').value);
    const kind = $('lb_fKind').value, q = norm($('lb_fQ').value.trim());
    if (kind === 'like') L = L.filter((e) => !e.imps.length); if (kind === 'imp') L = L.filter((e) => e.imps.length); if (kind === 'pin') L = L.filter((e) => e.pinned);
    if (q) L = L.filter((e) => norm(e.like + ' ' + e.imp + ' ' + e.cls).includes(q));
    return { s1, L };
  }
  function renderStore() {
    const { s1, L } = filtered(); const A = analyse(L);
    $('lb_kpis').innerHTML = `<div class="kpi"><b>${A.n}</b><span>phản hồi</span></div><div class="kpi"><b>${A.classes}</b><span>lớp · ${A.schools.length} trường</span></div><div class="kpi"><b>${A.n ? pct((A.n - A.impN) / A.n) : '—'}</b><span>không cần góp ý</span></div><div class="kpi"><b>${DATA.filter((e) => e.pinned).length}</b><span>câu treo ở Knoworld City</span></div>`;
    const tree = {}; for (const e of s1) { const t = ((tree[e.school] ||= {})[termKey(e)] ||= {}); const k = `${e.course} · ${e.cls}`; t[k] = (t[k] || 0) + 1; }
    $('lb_tree').innerHTML = Object.entries(tree).sort().map(([s, tm]) => `<details${Object.keys(tree).length < 3 ? ' open' : ''}><summary>${esc(s)} <span>${Object.values(tm).reduce((a, o) => a + Object.values(o).reduce((x, y) => x + y, 0), 0)}</span></summary><div class="rows">${Object.entries(tm).sort((a, b) => termOrder(b[0]) - termOrder(a[0])).map(([k, cl]) => `<div class="tt">${esc(termLabel(k))}</div>${Object.entries(cl).map(([c, n]) => `<div class="r"><span>${esc(c)}</span><span>${n}</span></div>`).join('')}`).join('')}</div></details>`).join('') || '<p class="hint">Chưa có dữ liệu.</p>';
    $('lb_fCount').textContent = `${L.length} câu`;
    const tc = Object.fromEntries(THEMES.map((t) => [t.k, t]));
    $('lb_cards').innerHTML = L.slice(0, shown).map((e) => `<div class="fb"><div class="meta"><span>${esc(e.school)} · ${esc(e.term)} ${esc(e.year)} · ${esc(e.cls)}</span><span class="stars">${e.avg != null ? stars(e.avg) : esc(e.date)}</span></div>${e.like ? `<q>“${esc(e.like)}”</q>` : '<span class="hint">(không có lời nhắn)</span>'}${e.imp && e.imps.length ? `<div class="imp">↳ Góp ý: ${esc(e.imp)}</div>` : e.imp ? `<div class="hint" style="font-size:12px">↳ ${esc(e.imp)}</div>` : ''}<div class="tags">${e.themes.map((k) => `<span class="tag" style="--c:${tc[k].c}">${esc(tc[k].name)}</span>`).join('')}${e.imps.map((k) => `<span class="tag" style="--c:#ffcf5a">${esc((IMP.find((x) => x.k === k) || IMP_OTHER).name)}</span>`).join('')}</div>${e.like ? `<div><button type="button" class="pin${e.pinned ? ' on' : ''}" data-pin="${e.id}">${e.pinned ? '✓ Đang treo ở Knoworld City' : '📌 Treo lên Knoworld City'}</button></div>` : ''}</div>`).join('') || '<p class="hint">Không có phản hồi nào khớp bộ lọc.</p>';
    $('lb_more').innerHTML = L.length > shown ? `<div style="text-align:center;margin-top:12px"><button class="btn sm" type="button" data-more>Xem thêm ${Math.min(60, L.length - shown)} câu</button></div>` : '';
  }
  ['lb_fSchool', 'lb_fTerm', 'lb_fCourse', 'lb_fKind'].forEach((id) => $(id).addEventListener('change', () => { shown = 60; renderStore(); }));
  $('lb_fQ').addEventListener('input', () => { shown = 60; renderStore(); });
  $('lb_more').addEventListener('click', (e) => { if (e.target.closest('[data-more]')) { shown += 60; renderStore(); } });
  $('lb_cards').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pin]'); if (!b) return;
    const it = DATA.find((x) => x.id === b.dataset.pin); if (!it) return;
    it.pinned = !it.pinned; renderStore();
    if (LIVE) { try { await store.setPinned(it.id, it.pinned); } catch (err) { it.pinned = !it.pinned; renderStore(); toast(err.message); return; } } else saveLocal();
    toast(it.pinned ? 'Đã treo lên Bảng tri ân ở Knoworld City (ẩn danh).' : 'Đã gỡ khỏi Bảng tri ân.');
  });
  let armT = null;
  $('lb_delTerm').addEventListener('click', async (e) => {
    const b = e.currentTarget, sch = $('lb_fSchool').value, tk = $('lb_fTerm').value;
    const label = sch === 'all' && tk === 'all' ? 'TOÀN BỘ kho' : `${sch === 'all' ? 'mọi trường' : sch} · ${tk === 'all' ? 'mọi kỳ' : termLabel(tk)}`;
    if (!armT) { b.textContent = `Bấm lần nữa để xoá ${label}`; armT = setTimeout(() => { armT = null; b.textContent = 'Xoá kỳ đang lọc'; }, 3500); return; }
    clearTimeout(armT); armT = null; b.textContent = 'Xoá kỳ đang lọc';
    const f = {}; if (sch !== 'all') f.school = sch; if (tk !== 'all') { const [y, t] = tk.split('|'); f.year = y; f.term = t; }
    const gone = DATA.filter((x) => (!f.school || x.school === f.school) && (!f.year || x.year === f.year) && (!f.term || x.term === f.term));
    DATA = DATA.filter((x) => !gone.includes(x));
    if (LIVE) { try { await store.deleteWhere(f); } catch (err) { toast(err.message); } } else saveLocal();
    toast(`Đã xoá ${gone.length} phản hồi.`); renderStore();
  });

  /* ---------- khởi động ---------- */
  (async () => { await load(); if (!dead) render(); })();
  return {
    refresh() { render(); },
    count() { return DATA.length; },
    destroy() { dead = true; cancelAnimationFrame(S.raf); document.removeEventListener('keydown', onKey); host.innerHTML = ''; },
  };
}
