// v88: WorkStation — điều khiển 4 trạm (Ra Đề, In Phiếu, Chấm Thi, Kho Điểm) + lưu Supabase.
// mountWorkStation(host) dựng giao diện trong host và trả về hàm dọn dẹp.
import { SHEET, LETTERS, sheetLayout, sheetSVG, esc, makeVersions, OMR, svgToCanvas, simulateClass, buildExamPages, EXAM_LANGS, EXAM_FONTS, EXAM_SIZES, printOpts, defaultNote } from '@/lib/workstation/engine';
import { SAMPLE_EXAM, SAMPLE_BANK, SAMPLE_ROSTER } from '@/lib/workstation/sample';
import * as store from '@/lib/workstation/store';
import { createWorkCity, WS_DISTRICTS } from '../components/city/createWorkCity';
import { WS_HTML } from './view';
import { mountCouncil } from './council'; // v99
import { mountKhoLop } from './kholop'; // v141
import { mountYearbook } from './yearbook'; // v116
import { mountGiaoVu } from './giaovu'; // v122
import * as hd from '@/lib/workstation/hoidong'; // v126: lớp của Phòng Hội Đồng cho Phòng Chấm Thi
import { bestSheets, compare, copies, clearCopies, moveScores } from '@/lib/workstation/cotdiem';
import { mountGradHall } from './gradhall'; // v127
import { orderRows, readRoster, sttMap } from '@/lib/workstation/stt'; // v133
import * as tb from '@/lib/workstation/trabai'; // v137: phiếu trả bài từng sinh viên

export function mountWorkStation(host) {
host.innerHTML = WS_HTML;
const root = host.firstElementChild;
const $ = (id) => root.querySelector('#' + id);
const qa = (sel) => root.querySelectorAll(sel);
const cleanups = [];
let XLSX = null;
const xlsx = async () => (XLSX || (XLSX = await import('xlsx')));
let LIVE = false;
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }));
let EXAM = Object.assign({ id: null }, SAMPLE_EXAM);
let BANK = SAMPLE_BANK.map((q) => ({ q: q.q, o: q.o.slice() }));
const OPTS = { shuffleQ: true, shuffleO: true, count: 0, pickEach: false, sheet60: false, idMode: 'mssv' };
const BANK_MAX = 500; // v110: ngân hàng được nhiều câu, mỗi đề in tối đa SHEET.maxQ câu
let VERSIONS = makeVersions(BANK, EXAM.versions, EXAM.seed, OPTS);
let ROSTER = new Map(SAMPLE_ROSTER), rosterSample = true, EXAMS = [];
/* v115: STT → mã SV. STT lấy từ cột STT trong file danh sách, không có thì theo thứ tự dòng */
let STT = new Map();
function rebuildStt(entries) { STT = sttMap(entries || [...ROSTER.entries()]); }
const sttOf = (id) => { for (const [k, v] of STT) if (v === id) return k; return null; };
const rosterRows = () => [...ROSTER.entries()].map(([id, nm]) => [id, nm, sttOf(id)]);
rebuildStt();
let RESULTS = [], OTHERS = [], gFilter = 'all', rFilter = 'all', seq = 0, busy = false;
const PANELS = [
  { id: 'bank', name: 'Xưởng Ra Đề', c: '#7ee8ff' }, { id: 'print', name: 'Xưởng In Phiếu', c: '#ffd27a' },
  { id: 'grade', name: 'Phòng Chấm Thi', c: '#5ee0a0' }, { id: 'report', name: 'Kho Điểm', c: '#c6bfff' },
  { id: 'archive', name: 'Kho Chứa Đề', c: '#f2a65a', tag: '▤' }, // v91: kho cất các đề đã xuất, theo ngày + môn học
  { id: 'council', name: 'Phòng Hội Đồng', c: '#ff9ec7', tag: '◆' }, // v99: chấm thuyết trình + hồ sơ điểm lớp
  { id: 'yearbook', name: 'Phòng Lưu Bút', c: '#ffb5d0', tag: '✦' }, // v116: feedback sinh viên → Teaching Wrapped
  { id: 'giaovu', name: 'Phòng Giáo Vụ', c: '#9fe870', tag: '✓' }, // v122: điểm danh + trang sinh viên /diem-danh
  { id: 'gradhall', name: 'Hội Trường Tốt Nghiệp', c: '#e7c27a', tag: '❖' }, // v127: quà tốt nghiệp + trang sinh viên /tot-nghiep
];
let yearbook = null; // v116: Phòng Lưu Bút (dựng khi mở trạm)
let giaovu = null; // v122: Phòng Giáo Vụ (dựng khi mở trạm)
let gradhall = null; // v127: Hội Trường Tốt Nghiệp (dựng khi mở trạm)
let ARC = null; // v91: danh sách file trong Kho Chứa Đề (null = chưa tải)
const fmt = (x, d = 2) => (x == null || isNaN(x) ? '–' : (+x).toFixed(d).replace(/\.?0+$/, '').replace('.', ','));

/* ---------- tiện ích ---------- */
let toastT;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 3200); }
const LIBS = {
  pdf: ['https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'],
  jspdf: ['https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js'],
  h2c: ['https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js'],
  zip: ['https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js'],
  exceljs: ['https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js'], // v137: Excel có tô màu, xuống dòng
};
const loaded = {};
function loadLib(k) {
  if (k === 'xlsx') return xlsx();
  return loaded[k] || (loaded[k] = LIBS[k].reduce((p, u) => p.then(() => new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = u; s.onload = res; s.onerror = () => { delete loaded[k]; rej(new Error('Không tải được thư viện, kiểm tra mạng rồi thử lại.')); }; document.head.appendChild(s);
  })), Promise.resolve()));
}
async function saveFile(filename, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime || 'application/octet-stream' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Đã tải ' + filename);
}
const n = () => (VERSIONS[0] && VERSIONS[0].items.length) || Math.min(BANK.length, SHEET.maxQ); // số câu in trên mỗi đề / phiếu
const nb = () => BANK.length;
const sheetN = () => (OPTS.sheet60 ? SHEET.maxQ : n()); // v111: số câu in trên phiếu trả lời (bằng số câu đề, hoặc phiếu chung 60 câu)
const MAX_VER = 30;
const versionOf = (code) => VERSIONS.find((v) => String(v.code) === String(code));
const exPrint = () => ({ ...EXAM, idMode: OPTS.idMode });
const examMeta = () => ({ course: EXAM.course, title: EXAM.title, className: EXAM.className, date: EXAM.date, idMode: OPTS.idMode });

/* ---------- điều hướng ---------- */
let city;
function openPanel(id) {
  $('ws').hidden = false; $('modal').hidden = true;
  qa('[data-panel]').forEach((p) => { p.hidden = p.dataset.panel !== id; });
  { const ep = $('examSel')?.closest('.exampick'); if (ep) ep.hidden = id === 'council' || id === 'yearbook' || id === 'giaovu' || id === 'gradhall'; } // v99: Phòng Hội Đồng không dùng bài kiểm tra
  renderSteps(id); RENDER[id] && RENDER[id]();
  $('wsBody').scrollTop = 0;
  try { history.replaceState(null, '', '#' + id); } catch (e) { /* ignore */ }
}
function closePanel() { $('ws').hidden = true; try { history.replaceState(null, '', '#city'); } catch (e) { /* ignore */ } }
function renderSteps(active) {
  const flagged = RESULTS.filter((r) => r.status === 'warn').length;
  const cnt = { bank: `${n()} câu`, print: `${VERSIONS.length} mã`, grade: RESULTS.length ? `${RESULTS.length} phiếu${flagged ? ' · ' + flagged + ' cần xem' : ''}` : '', report: '', archive: ARC?.length ? `${ARC.length} file` : '', council: '', yearbook: yearbook?.count?.() ? `${yearbook.count()} câu` : '', giaovu: giaovu?.count?.() ? `${giaovu.count()} phiếu nghỉ` : '', gradhall: gradhall?.count?.() ? `${gradhall.count()} hội trường mở` : '' };
  $('steps').innerHTML = PANELS.map((p, i) => `<button type="button" class="step${p.id === active ? ' on' : ''}" data-go="${p.id}" style="--c:${p.c}"><i>${p.tag || i + 1}</i>${p.name}<span class="cnt">${cnt[p.id]}</span></button>`).join('');
  const on = $('steps').querySelector('.on'); if (on) $('steps').scrollLeft = on.offsetLeft - 8;
}
$('steps').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) openPanel(b.dataset.go); });
$('wsBack').addEventListener('click', closePanel);

/* ---------- thành phố + thẻ khu ---------- */
function selectDistrict(id, fromCity) {
  const d = WS_DISTRICTS.find((x) => x.id === id); if (!d) return;
  if (!fromCity) city?.focus(id);
  qa('.chip').forEach((c) => c.classList.toggle('on', c.dataset.id === id));
  $('intro').hidden = true;
  const card = $('dcard'); card.hidden = false; card.style.setProperty('--c', d.color);
  $('dcName').innerHTML = (d.step != null ? `<i>${d.step + 1}</i>` : '') + esc(d.name);
  let desc = d.desc;
  if (id === 'hub') {
    const g = RESULTS.filter((r) => r.score != null).length, w = RESULTS.filter((r) => r.status === 'warn').length;
    desc += ` Hiện tại: ${EXAM.title} · ${EXAM.className} · ${VERSIONS.length} mã đề · ${n()} câu · đã chấm ${g} phiếu${w ? `, ${w} phiếu chờ duyệt` : ''}.`;
  }
  $('dcDesc').textContent = desc;
  const acts = $('dcActs');
  if (d.empty) acts.innerHTML = '<button class="btn" type="button" disabled>Sắp xây</button>';
  else if (id === 'hub') acts.innerHTML = PANELS.map((p, i) => `<button class="btn sm" type="button" data-open="${p.id}">${p.tag ? '' : `${i + 1}. `}${p.name.replace(/^(Xưởng|Phòng) /, '')}</button>`).join('');
  else acts.innerHTML = `<button class="btn pri" type="button" data-open="${id}">Vào trạm</button>`;
  acts.style.flexWrap = 'wrap';
  requestAnimationFrame(() => { const el = $('dcard'); const mob = innerWidth < 768; city?.setPad?.(mob ? { bottom: el.offsetHeight + 30 } : { right: el.offsetWidth + 24 }); });
}
$('dcActs').addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openPanel(b.dataset.open); });
$('dcardX').addEventListener('click', () => { $('dcard').hidden = true; $('intro').hidden = false; city?.setPad?.({}); city && city.home(); qa('.chip').forEach((c) => c.classList.remove('on')); });
$('brandBtn').addEventListener('click', () => { closePanel(); $('dcard').hidden = true; $('intro').hidden = false; city?.setPad?.({}); city && city.home(); });
$('chips').innerHTML = WS_DISTRICTS.filter((d) => !d.empty).map((d) => `<button class="chip" type="button" data-id="${d.id}" style="--c:${d.color}">${d.step != null ? `<i>${d.step + 1}</i>` : `<i>${d.tag || '★'}</i>`}${esc(d.short)}</button>`).join('');
$('chips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) selectDistrict(b.dataset.id); });
$('startBtn').addEventListener('click', () => openPanel('grade'));

/* ---------- 1. Xưởng Ra Đề ---------- */
const VER_OPTIONS = [2, 4, 6, 8, 10];
function renderBank() {
  $('fCourse').value = EXAM.course; $('fTitle').value = EXAM.title; $('fClass').value = EXAM.className; $('fDate').value = EXAM.date; $('fMin').value = EXAM.minutes;
  $('fVerN').value = EXAM.versions.length; pendingVer = null;
  $('fVer').innerHTML = VER_OPTIONS.map((k) => `<button type="button" data-k="${k}" class="${k === EXAM.versions.length ? 'on' : ''}">${k}</button>`).join('');
  $('fSheet60').checked = OPTS.sheet60; sheetHint(); idHint();
  $('fNote').value = EXAM.note != null ? EXAM.note : defaultNote('vi', OPTS.idMode); $('fNoteEn').value = EXAM.noteEn != null ? EXAM.noteEn : defaultNote('en', OPTS.idMode);
  $('fShQ').checked = OPTS.shuffleQ; $('fShO').checked = OPTS.shuffleO;
  $('fCount').value = n(); $('fCount').max = Math.min(nb(), SHEET.maxQ); $('fPickEach').checked = OPTS.pickEach; countHint();
  $('fLang').innerHTML = EXAM_LANGS.map((l) => `<button type="button" data-lang="${l.k}" class="${l.k === (EXAM.lang || 'vi') ? 'on' : ''}">${l.name}</button>`).join('');
  renderBankList();
  renderVersions();
}
/* v108: đề song ngữ — mỗi câu có q/o[4] (TV) và/hoặc qe/oe[4] (TA), cùng thứ tự: o[0]/oe[0] là đáp án đúng.
   Câu chỉ có TV hoặc chỉ có TA thì in đúng ngôn ngữ đó; câu đủ cả hai in theo chế độ ngôn ngữ đề. */
let enEdit = -1;
const usedQ = () => new Set(VERSIONS.flatMap((v) => v.items.map((it) => it.qi)));
function countHint() {
  const want = Math.max(1, Math.min(nb(), SHEET.maxQ, +$('fCount').value || n())), cur = n(), each = $('fPickEach').checked;
  $('fCountOf').textContent = `/ ${nb()} câu trong ngân hàng${nb() > SHEET.maxQ ? ` · tối đa ${SHEET.maxQ}/đề` : ''}`;
  const changed = want !== cur || (want < nb() && each !== (VERSIONS[0]?.pick === 'each'));
  $('fCountHint').innerHTML = changed ? `<b style="color:var(--lamp)">Bấm “Tạo mã đề” để áp dụng ${want} câu.</b>` : want >= nb() ? 'Đang in toàn bộ ngân hàng.' : each ? `Mỗi mã đề ${cur} câu, bốc riêng — các mã đề có thể khác câu.` : `Mọi mã đề cùng ${cur} câu (bốc ngẫu nhiên), ${nb() - cur} câu còn lại không in.`;
}
const filled = (t) => !!(t && String(t).trim());
const hasVi = (q) => filled(q.q) && Array.isArray(q.o) && q.o.filter(filled).length === 4;
const hasEnQ = (q) => filled(q.qe) && Array.isArray(q.oe) && q.oe.filter(filled).length === 4;
const qText = (q) => (filled(q.q) ? q.q : q.qe || '');
const oText = (q, k) => (filled(q.o && q.o[k]) ? q.o[k] : (q.oe && q.oe[k]) || '');
function bankMix() { let both = 0, vi = 0, en = 0; BANK.forEach((q) => { const a = hasVi(q), b = hasEnQ(q); if (a && b) both++; else if (b) en++; else vi++; }); return { both, vi, en }; }
function langHint() {
  const m = bankMix(), L = EXAM.lang || 'vi';
  $('bankCount').textContent = `${nb()} câu${n() < nb() ? ` · in ${n()} câu/đề` : ''} · ${[m.both && `${m.both} song ngữ`, m.vi && `${m.vi} chỉ TV`, m.en && `${m.en} chỉ TA`].filter(Boolean).join(' · ')}`;
  const mode = L === 'vi' ? 'Câu song ngữ in phần tiếng Việt' : L === 'en' ? 'Câu song ngữ in phần tiếng Anh' : L === 'en-vi' ? 'Câu song ngữ in tiếng Anh, bên dưới tiếng Việt' : 'Câu song ngữ in tiếng Việt, bên dưới tiếng Anh';
  const only = [m.vi && `${m.vi} câu chỉ có TV in tiếng Việt`, m.en && `${m.en} câu chỉ có TA in tiếng Anh`].filter(Boolean).join(', ');
  $('fLangHint').textContent = `${m.both ? mode : 'Chưa có câu song ngữ'}${only ? ' · ' + only : ''}. Xem trước ở Xưởng In Phiếu.`;
}
function renderBankList() {
  const U = usedQ(), part = n() < nb();
  $('qlist').innerHTML = BANK.map((q, i) => {
    const o = Array.isArray(q.o) ? q.o : [], oe = Array.isArray(q.oe) ? q.oe : [];
    const vi = hasVi(q), en = hasEnQ(q);
    const tag = vi && en ? '<i class="lt bi">TV + TA</i>' : en ? '<i class="lt en">TA</i>' : '<i class="lt">TV</i>';
    const sub = (t) => (vi && en && filled(t) ? `<span class="en">${esc(t)}</span>` : '');
    if (i === enEdit) return `<div class="qrow editing" data-qi="${i}"><b>${i + 1}</b><div>
      <div class="bil"><span>Tiếng Việt</span><span>English</span></div>
      <div class="bil"><textarea class="in" rows="2" data-vi="q" placeholder="Câu hỏi (TV)">${esc(q.q || '')}</textarea><textarea class="in" rows="2" data-en="q" placeholder="Question (TA)">${esc(q.qe || '')}</textarea></div>
      ${[0, 1, 2, 3].map((k) => `<div class="bil ${k ? 'no' : 'ok'}"><input class="in" data-vi="${k}" value="${esc(o[k] || '')}" placeholder="${k ? 'Đáp án sai ' + k : '✓ Đáp án đúng'}"><input class="in" data-en="${k}" value="${esc(oe[k] || '')}" placeholder="${k ? 'Wrong answer ' + k : '✓ Correct answer'}"></div>`).join('')}
      <p class="hint" style="font-weight:400;margin:6px 0 0">Để trống hẳn một bên = câu đó chỉ in bằng ngôn ngữ còn lại.</p>
      <div class="enacts"><button type="button" class="btn sm pri" data-endone>Xong</button><button type="button" class="btn sm" data-ennext>Lưu & câu tiếp →</button></div></div></div>`;
    return `<div class="qrow${part && !U.has(i) ? ' unused' : ''}" data-qi="${i}"${part && !U.has(i) ? ' title="Câu này không có trong mã đề nào"' : ''}><b>${i + 1}</b><div><p>${tag}${esc(qText(q))}${sub(q.qe)}</p><div class="ok">${esc(oText(q, 0))}${sub(oe[0])}</div>${[1, 2, 3].map((k) => `<div class="no">${esc(oText(q, k))}${sub(oe[k])}</div>`).join('')}<button type="button" class="enbtn" data-enopen title="Sửa câu này (TV / TA)">✎ TV/TA</button></div></div>`;
  }).join('');
  langHint();
}
$('fLang').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lang]'); if (!b) return;
  EXAM.lang = b.dataset.lang; [...$('fLang').children].forEach((x) => x.classList.toggle('on', x === b)); langHint(); saveExamSoon(0);
});
$('qlist').addEventListener('click', (e) => {
  const row = e.target.closest('[data-qi]'); if (!row) return; const i = +row.dataset.qi;
  const leave = () => { const q = BANK[i]; if (q && !hasVi(q) && !hasEnQ(q)) toast(`Câu ${i + 1} chưa đủ câu hỏi + 4 đáp án ở bên nào — nhớ điền đủ một bên.`); };
  if (e.target.closest('[data-enopen]')) { enEdit = i; renderBankList(); const t = $('qlist').querySelector('.editing textarea'); if (t) t.focus(); return; }
  if (e.target.closest('[data-endone]')) { leave(); enEdit = -1; renderBankList(); return; }
  if (e.target.closest('[data-ennext]')) { leave(); enEdit = i + 1 < BANK.length ? i + 1 : -1; renderBankList(); const r = $('qlist').querySelector('.editing'); if (r) { r.scrollIntoView({ block: 'nearest' }); r.querySelector('textarea').focus(); } }
});
$('qlist').addEventListener('input', (e) => {
  const fe = e.target.dataset.en, fv = e.target.dataset.vi; if (fe == null && fv == null) return; const q = BANK[+e.target.closest('[data-qi]').dataset.qi]; if (!q) return;
  const set = (qk, ok, f) => { if (f === 'q') q[qk] = e.target.value; else { q[ok] = Array.isArray(q[ok]) ? q[ok].slice(0, 4) : []; while (q[ok].length < 4) q[ok].push(''); q[ok][+f] = e.target.value; } };
  if (fe != null) set('qe', 'oe', fe); else set('q', 'o', fv);
  saveExamSoon(); langHint();
});
function renderVersions() {
  $('vcards').innerHTML = VERSIONS.map((v) => `<div class="vcard"><header><b>${v.code}</b><span>${v.items.length} câu</span></header><div class="keystrip">${v.items.map((it, i) => `<span><small>${i + 1}</small>${LETTERS[it.key]}</span>`).join('')}</div></div>`).join('');
}
['fCourse', 'fTitle', 'fClass', 'fDate', 'fMin'].forEach((id) => $(id).addEventListener('change', () => {
  EXAM.course = $('fCourse').value.trim() || EXAM.course; EXAM.title = $('fTitle').value.trim() || EXAM.title; EXAM.className = $('fClass').value.trim() || EXAM.className;
  EXAM.date = $('fDate').value || EXAM.date; EXAM.minutes = Math.max(5, Math.min(180, +$('fMin').value || EXAM.minutes));
  saveExamSoon(); renderExamSel();
}));
let pendingVer = null;
$('fVer').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; pendingVer = +b.dataset.k; $('fVerN').value = pendingVer; [...$('fVer').children].forEach((x) => x.classList.toggle('on', x === b)); });
$('fVerN').addEventListener('input', () => { const k = Math.round(+$('fVerN').value); pendingVer = k >= 1 ? Math.min(MAX_VER, k) : null; [...$('fVer').children].forEach((x) => x.classList.toggle('on', +x.dataset.k === pendingVer)); });
function sheetHint() {
  const el = $('fSheetHint'); if (!el) return;
  el.textContent = OPTS.sheet60 && n() < SHEET.maxQ ? `Phiếu in ${SHEET.maxQ} câu, máy chỉ chấm câu 1–${n()}; ô tô ở câu ${n() + 1}–${SHEET.maxQ} bị bỏ qua.` : `Phiếu in đúng ${n()} câu theo đề.`;
}
function idHint() {
  [...$('fIdMode').children].forEach((b) => b.classList.toggle('on', b.dataset.id === OPTS.idMode));
  $('fIdHint').textContent = OPTS.idMode === 'stt'
    ? `Sinh viên ghi tay MSSV, chỉ tô STT 3 số (001–999). Máy tra STT theo danh sách lớp ở Phòng Chấm Thi (cột STT trong file, hoặc thứ tự dòng) — hợp với MSSV mọi trường, dài ngắn tuỳ ý.`
    : 'Sinh viên tô MSSV 7 chữ số. Nếu MSSV trường bạn không đúng 7 số, chọn "Tô STT theo danh sách lớp".';
}
$('fIdMode').addEventListener('click', (e) => {
  const b = e.target.closest('[data-id]'); if (!b || b.dataset.id === OPTS.idMode) return;
  if (hasReal()) return toast('Bài này đã chấm phiếu theo kiểu hiện tại — tạo bài mới nếu muốn đổi cách nhận diện.');
  const was = OPTS.idMode; OPTS.idMode = b.dataset.id; RESULTS = RESULTS.filter((r) => !r.sim);
  // ghi chú đang là mặc định của kiểu cũ thì đổi theo kiểu mới
  if (EXAM.note == null || EXAM.note === defaultNote('vi', was)) { EXAM.note = null; $('fNote').value = defaultNote('vi', OPTS.idMode); }
  if (EXAM.noteEn == null || EXAM.noteEn === defaultNote('en', was)) { EXAM.noteEn = null; $('fNoteEn').value = defaultNote('en', OPTS.idMode); }
  idHint(); saveExamSoon(0);
  toast(OPTS.idMode === 'stt' ? 'Phiếu trả lời đổi sang tô STT — nhớ in lại phiếu ở Xưởng In Phiếu.' : 'Phiếu trả lời đổi sang tô MSSV 7 số.');
});
$('fNote').addEventListener('input', (e) => { EXAM.note = e.target.value; saveExamSoon(); });
$('fNoteEn').addEventListener('input', (e) => { EXAM.noteEn = e.target.value; saveExamSoon(); });
$('fNoteReset').addEventListener('click', () => { EXAM.note = null; EXAM.noteEn = null; $('fNote').value = defaultNote('vi', OPTS.idMode); $('fNoteEn').value = defaultNote('en', OPTS.idMode); saveExamSoon(0); toast('Đã khôi phục ghi chú mặc định.'); });
$('fSheet60').addEventListener('change', (e) => {
  if (hasReal()) { e.target.checked = OPTS.sheet60; return toast('Bài này đã chấm phiếu theo kiểu phiếu hiện tại — tạo bài mới nếu muốn đổi kiểu phiếu.'); }
  OPTS.sheet60 = e.target.checked; RESULTS = RESULTS.filter((r) => !r.sim); sheetHint(); saveExamSoon(0);
  toast(OPTS.sheet60 ? `Dùng phiếu chung ${SHEET.maxQ} câu — in lại phiếu ở Xưởng In Phiếu nếu đã in phiếu ${n()} câu.` : `Phiếu trả lời in đúng ${n()} câu.`);
});
$('genBtn').addEventListener('click', () => {
  if (hasReal()) return toast('Bài này đã có phiếu chấm. Xoá tất cả phiếu ở Phòng Chấm Thi trước, hoặc tạo bài kiểm tra mới.');
  const k = Math.max(1, Math.min(MAX_VER, pendingVer || Math.round(+$('fVerN').value) || EXAM.versions.length));
  EXAM.versions = Array.from({ length: k }, (_, i) => 101 + i); EXAM.seed = (EXAM.seed + 1) % 100000;
  OPTS.shuffleQ = $('fShQ').checked; OPTS.shuffleO = $('fShO').checked;
  OPTS.count = Math.max(1, Math.min(nb(), SHEET.maxQ, +$('fCount').value || nb())); OPTS.pickEach = $('fPickEach').checked; if (OPTS.count >= nb()) OPTS.count = 0;
  VERSIONS = makeVersions(BANK, EXAM.versions, EXAM.seed, OPTS);
  const had = RESULTS.length; RESULTS = []; renderVersions(); renderBankList(); countHint(); sheetHint(); $('fVerN').value = k; renderSteps('bank'); saveExamSoon(0);
  toast(`Đã tạo ${k} mã đề mới · ${n()} câu/đề${had ? ', kết quả chấm cũ đã được xoá' : ''}.`);
});
$('toPrint').addEventListener('click', () => openPanel('print'));
['fCount', 'fPickEach'].forEach((id) => $(id).addEventListener('input', countHint));
$('fCountAll').addEventListener('click', () => { $('fCount').value = Math.min(nb(), SHEET.maxQ); countHint(); });
$('bankTpl').addEventListener('click', async () => {
  try {
    await loadLib('xlsx');
    const ws = XLSX.utils.aoa_to_sheet([['Câu hỏi', 'Đáp án đúng', 'Đáp án sai 1', 'Đáp án sai 2', 'Đáp án sai 3', 'Question (TA)', 'Correct answer (TA)', 'Wrong answer 1 (TA)', 'Wrong answer 2 (TA)', 'Wrong answer 3 (TA)', 'Vì sao đúng', 'Vì sao các lựa chọn khác sai', 'Xem lại slide'], ...BANK.map((q) => [q.q, ...q.o, q.qe || '', ...[0, 1, 2, 3].map((k) => (Array.isArray(q.oe) && q.oe[k]) || ''), q.gw || '', q.gx || '', q.gs || ''])]);
    ws['!cols'] = [{ wch: 60 }, { wch: 34 }, { wch: 30 }, { wch: 30 }, { wch: 30 }, { wch: 60 }, { wch: 34 }, { wch: 30 }, { wch: 30 }, { wch: 30 }, { wch: 50 }, { wch: 50 }, { wch: 18 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Ngân hàng câu hỏi');
    await saveFile('Mau ngan hang cau hoi.xlsx', XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  } catch (e) { toast(e.message); }
});
$('bankFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  if (hasReal()) return toast('Bài này đã có phiếu chấm. Tạo bài kiểm tra mới rồi nhập câu hỏi.');
  try {
    await loadLib('xlsx');
    const wb = XLSX.read(await f.arrayBuffer()), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    let skipped = 0;
    const qs = rows.map((r) => r.map((c) => String(c ?? '').trim())).filter((r) => r.some(Boolean) && !/^câu hỏi$|^question/i.test(r[0] || r[5] || '')).map((r) => {
      const vi = r.slice(0, 5).every(Boolean), en = r.slice(5, 10).every(Boolean);
      if (!vi && !en) { skipped++; return null; }
      const q = vi ? { q: r[0], o: r.slice(1, 5) } : { q: '', o: ['', '', '', ''] };
      if (en) { q.qe = r[5]; q.oe = r.slice(6, 10); }
      if (r[10]) { q.gw = r[10]; q.gx = r[11] || ''; q.gs = r[12] || ''; } // v137: lời giải kèm ngân hàng (cột K–M)
      return q;
    }).filter(Boolean);
    if (!qs.length) return toast('Không thấy câu hỏi nào. Mỗi dòng cần đủ 5 cột tiếng Việt (A–E) hoặc đủ 5 cột tiếng Anh (F–J), hoặc cả hai.');
    if (OPTS.count >= Math.min(qs.length, BANK_MAX)) OPTS.count = 0; BANK = qs.slice(0, BANK_MAX); VERSIONS = makeVersions(BANK, EXAM.versions, EXAM.seed, OPTS); RESULTS = [];
    enEdit = -1; const m = bankMix();
    if (m.both && (EXAM.lang || 'vi') !== 'en-vi' && EXAM.lang !== 'vi-en') EXAM.lang = 'vi-en'; else if (!m.both && !m.vi && m.en) EXAM.lang = 'en'; else if (!m.both && !m.en) EXAM.lang = 'vi';
    renderBank(); renderSteps('bank'); saveExamSoon(0);
    toast(`Đã nhập ${BANK.length} câu: ${[m.both && m.both + ' song ngữ', m.vi && m.vi + ' chỉ TV', m.en && m.en + ' chỉ TA'].filter(Boolean).join(', ')}${skipped ? ` · bỏ qua ${skipped} dòng thiếu ô` : ''}${qs.length > BANK_MAX ? ` (cắt còn ${BANK_MAX} câu)` : ''}${nb() > SHEET.maxQ && !OPTS.count ? ` · mỗi đề in tối đa ${SHEET.maxQ} câu` : n() < nb() ? ` · mỗi đề in ${n()} câu` : ''}.`);
  } catch (err) { toast('Không đọc được file: ' + err.message); }
});

/* ---------- 2. Xưởng In Phiếu ---------- */
let pv = 'sheet', DUPLEX = false;
$('dlList').addEventListener('change', (e) => { if (e.target.id === 'dlDuplex') DUPLEX = e.target.checked; });
function renderFmt() {
  const P = printOpts(EXAM), seg = (key, list) => `<div class="seg" data-pf="${key}">${list.map(([v, t]) => `<button type="button" data-v="${v}" class="${String(P[key]) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  $('pFmt').innerHTML = `<div class="pfrow"><span>Bố cục đề</span>${seg('cols', [[1, '1 cột'], [2, '2 cột (tiết kiệm giấy)']])}</div>
    <div class="pfrow"><span>Cỡ chữ</span>${seg('fs', EXAM_SIZES.map((x) => [x, String(x).replace('.', ',') + (x === 10 ? ' pt' : '')]))}</div>
    <div class="pfrow"><span>Font chữ</span>${seg('ff', EXAM_FONTS.map((f) => [f.k, f.name]))}</div>
    <div class="pfrow"><span>Lề trang</span>${seg('margin', [['normal', 'Thường'], ['narrow', 'Hẹp']])}</div>`;
}
$('pFmt').addEventListener('click', (e) => {
  const b = e.target.closest('[data-v]'), g = e.target.closest('[data-pf]'); if (!b || !g) return;
  const k = g.dataset.pf, v = b.dataset.v;
  EXAM.print = { ...printOpts(EXAM), [k]: k === 'cols' || k === 'fs' ? +v : v };
  renderFmt(); if (pv === 'sheet' && VERSIONS[0]) pv = String(VERSIONS[0].code);
  [...$('pvSeg').children].forEach((x) => x.classList.toggle('on', x.dataset.pv == pv)); renderPreview(); saveExamSoon();
});
function renderPrint() {
  renderFmt();
  $('dlList').innerHTML = `<button class="btn pri" type="button" data-dl="sheet">Phiếu trả lời (PDF)<span>A4 · ${sheetN()} câu · in theo số SV</span></button>`
    + (VERSIONS.length > 1 ? `<button class="btn pri" type="button" data-dl="all">In tất cả ${VERSIONS.length} mã đề (1 file PDF)<span>${VERSIONS.map((v) => v.code).join(' · ')}</span></button><button class="btn" type="button" data-dl="zip">Tải tất cả dạng file nén (.zip)<span>${VERSIONS.length} đề PDF + phiếu trả lời + đáp án</span></button><label class="toggle dlopt"><input type="checkbox" id="dlDuplex"${DUPLEX ? ' checked' : ''}> In 2 mặt: mỗi mã đề bắt đầu ở trang mới (thêm trang trắng nếu cần)</label>` : '')
    + VERSIONS.map((v) => `<button class="btn" type="button" data-dl="exam" data-code="${v.code}">Đề thi mã ${v.code} (PDF)<span>${v.items.length} câu</span></button>`).join('')
    + `<button class="btn" type="button" data-dl="keys">Đáp án tất cả mã đề (Excel)<span>để lưu hồ sơ</span></button>`;
  $('dlHint').textContent = `Gợi ý chia đề: ${VERSIONS.length} mã đề xen kẽ theo hàng ghế, ví dụ ${VERSIONS.map((v) => v.code).join(' → ')} rồi lặp lại.`;
  $('pvSeg').innerHTML = `<button type="button" data-pv="sheet" class="${pv === 'sheet' ? 'on' : ''}">Phiếu</button>` + VERSIONS.map((v) => `<button type="button" data-pv="${v.code}" class="${pv == v.code ? 'on' : ''}">${v.code}</button>`).join('');
  renderPreview();
}
function renderPreview() {
  const box = $('pvBox');
  if (pv === 'sheet' || !versionOf(pv)) { pv = 'sheet'; box.innerHTML = sheetSVG(sheetN(), examMeta()); $('pvInfo').textContent = `Phiếu trả lời ${sheetN()} câu · 1 trang A4.`; return; }
  box.innerHTML = '<div class="xp-wrap" id="xpWrap"></div>';
  const wrap = $('xpWrap'), pages = buildExamPages(versionOf(pv), BANK, exPrint(), wrap);
  { const P = printOpts(EXAM); $('pvInfo').textContent = `Mã ${pv}: ${pages.length} trang A4 · ${P.cols} cột · cỡ chữ ${String(P.fs).replace('.', ',')} pt${pages.length > 1 ? ' — xem trước trang 1' : ''}. In 2 mặt thì mỗi đề tốn ${Math.ceil(pages.length / 2)} tờ.`; }
  pages.slice(1).forEach((p) => p.remove());
  const fitPv = () => { const p = wrap.querySelector('.xp'); if (p) p.style.transform = `scale(${wrap.clientWidth / p.offsetWidth})`; };
  fitPv(); new ResizeObserver(fitPv).observe(wrap);
}
$('pvSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-pv]'); if (!b) return; pv = b.dataset.pv; [...$('pvSeg').children].forEach((x) => x.classList.toggle('on', x === b)); renderPreview(); });
$('dlList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-dl]'); if (!b || b.disabled) return;
  const old = b.innerHTML; b.disabled = true; b.firstChild.textContent = 'Đang tạo file… ';
  try {
    if (b.dataset.dl === 'zip') { await makeZip((t) => { b.firstChild.textContent = t + ' '; }); b.innerHTML = old; b.disabled = false; return; }
    const f = b.dataset.dl === 'all' ? await makeAllExamsPdf((i, t) => { b.firstChild.textContent = `Đang dựng mã đề ${i}/${t}… `; }) : b.dataset.dl === 'sheet' ? await makeSheetPdf() : b.dataset.dl === 'exam' ? await makeExamPdf(versionOf(b.dataset.code)) : await makeKeys();
    await saveFile(f.name, f.data);
    if ($('arcAuto').checked) await archiveFile(f, true);
  } catch (err) { toast(err.message || 'Không tạo được file.'); }
  b.innerHTML = old; b.disabled = false;
});
// v91: cất trọn bộ (phiếu + mọi mã đề + đáp án) vào Kho Chứa Đề mà không tải về máy
$('arcAll').addEventListener('click', async (e) => {
  const b = e.currentTarget; if (b.disabled) return;
  if (!LIVE) return toast('Cần kết nối Supabase để cất đề vào kho.');
  const old = b.textContent; b.disabled = true;
  const jobs = [() => makeSheetPdf(), ...VERSIONS.map((v) => () => makeExamPdf(v)), () => makeKeys()];
  try {
    for (let i = 0; i < jobs.length; i++) { b.textContent = `Đang cất ${i + 1}/${jobs.length}…`; await archiveFile(await jobs[i](), false); }
    toast(`Đã cất ${jobs.length} file vào Kho Chứa Đề.`);
  } catch (err) { toast(err.message || 'Không cất được vào kho.'); }
  b.textContent = old; b.disabled = false;
});
const MIME = { pdf: 'application/pdf', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
async function archiveFile(f, say) {
  if (!LIVE || !EXAM.id) { if (say) toast('Đã tải. Chưa nối Supabase nên chưa cất vào Kho Chứa Đề.'); return; }
  const row = { id: uuid(), exam_id: EXAM.id, course: EXAM.course || '', title: EXAM.title || '', class_name: EXAM.className || '', exam_date: EXAM.date || null, kind: f.kind, code: f.code || null, file_name: f.name };
  try {
    const path = await store.addArchive(row, new Blob([f.data], { type: MIME[f.ext] }), f.ext, MIME[f.ext]);
    if (ARC) ARC.unshift({ ...row, path, size: f.data.byteLength, created_at: new Date().toISOString() });
    if (say) toast(`Đã tải ${f.name} và cất vào Kho Chứa Đề.`);
  } catch (err) {
    if (!say) throw err;
    toast(err.missing ? 'Đã tải. Kho Chứa Đề chưa có bảng: chạy migration_v91_ws_archive.sql trên Supabase.' : err.message);
  }
}
async function makeSheetPdf() {
  await loadLib('jspdf');
  const c = await svgToCanvas(sheetSVG(sheetN(), examMeta()), 11.81);
  const pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pdf.addImage(c.toDataURL('image/png'), 'PNG', 0, 0, 210, 297);
  return { name: `Phieu tra loi ${n()} cau.pdf`, data: pdf.output('arraybuffer'), ext: 'pdf', kind: 'sheet' };
}
/* v113: nén mọi mã đề (mỗi mã 1 PDF) + phiếu trả lời + đáp án vào một file .zip (WinRAR / 7-Zip / Windows đều mở được) */
async function makeZip(say) {
  await loadLib('zip');
  const z = new JSZip(), base = `${EXAM.course || 'De thi'} - ${EXAM.title || ''}`.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  for (let i = 0; i < VERSIONS.length; i++) { say(`Đang dựng mã đề ${i + 1}/${VERSIONS.length}…`); const f = await makeExamPdf(VERSIONS[i]); z.file(f.name, f.data); }
  say('Đang thêm phiếu trả lời…'); const sh = await makeSheetPdf(); z.file(sh.name, sh.data);
  try { const k = await makeKeys(); z.file(k.name, k.data); } catch (e) { /* bỏ qua nếu không tạo được đáp án */ }
  say('Đang nén…');
  const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
  await saveFile(`${base || 'De thi'} (${VERSIONS.length} ma de).zip`, blob);
}
/* v112: gộp mọi mã đề vào một file PDF để in một lần; DUPLEX: mỗi mã đề bắt đầu trang lẻ khi in 2 mặt */
async function makeAllExamsPdf(onStep) {
  await Promise.all([loadLib('jspdf'), loadLib('h2c')]);
  try { await document.fonts.ready; } catch (e) { /* ignore */ }
  const pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  let total = 0;
  for (let vi = 0; vi < VERSIONS.length; vi++) {
    onStep && onStep(vi + 1, VERSIONS.length);
    const pages = buildExamPages(VERSIONS[vi], BANK, exPrint(), $('examPages'));
    if (DUPLEX && total % 2) { pdf.addPage(); total++; }
    for (let i = 0; i < pages.length; i++) {
      const c = await html2canvas(pages[i], { scale: 2.2, backgroundColor: '#ffffff', logging: false });
      if (total) pdf.addPage();
      pdf.addImage(c.toDataURL('image/jpeg', 0.9), 'JPEG', 0, 0, 210, 297); total++;
    }
    $('examPages').innerHTML = '';
  }
  return { name: `De thi tat ca ${VERSIONS.length} ma de.pdf`, data: pdf.output('arraybuffer'), ext: 'pdf', kind: 'exam', code: 'tất cả' };
}
async function makeExamPdf(v) {
  await Promise.all([loadLib('jspdf'), loadLib('h2c')]);
  try { await document.fonts.ready; } catch (e) { /* ignore */ }
  const pages = buildExamPages(v, BANK, exPrint(), $('examPages'));
  const pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true });
  for (let i = 0; i < pages.length; i++) {
    const c = await html2canvas(pages[i], { scale: 2.4, backgroundColor: '#ffffff', logging: false });
    if (i) pdf.addPage();
    pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 210, 297);
  }
  $('examPages').innerHTML = '';
  return { name: `De thi ma ${v.code}.pdf`, data: pdf.output('arraybuffer'), ext: 'pdf', kind: 'exam', code: String(v.code) };
}
async function makeKeys() {
  await loadLib('xlsx');
  const head = ['Câu', ...VERSIONS.map((v) => 'Mã ' + v.code)];
  const rows = Array.from({ length: n() }, (_, i) => [i + 1, ...VERSIONS.map((v) => LETTERS[v.items[i].key])]);
  const map = [['Mã đề', 'Câu trên đề', 'Câu gốc trong ngân hàng', 'Đáp án']];
  VERSIONS.forEach((v) => v.items.forEach((it, i) => map.push([v.code, i + 1, it.qi + 1, LETTERS[it.key]])));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([head, ...rows]), 'Đáp án');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(map), 'Đối chiếu câu gốc');
  return { name: `Dap an ${EXAM.className}.xlsx`, data: XLSX.write(wb, { type: 'array', bookType: 'xlsx' }), ext: 'xlsx', kind: 'keys' };
}

/* ---------- 3. Phòng Chấm Thi ---------- */
function rosterText() { $('rosterInfo').textContent = ROSTER.size ? `${ROSTER.size} sinh viên${rosterSample ? ' (danh sách mẫu)' : ''}${OPTS.idMode === 'stt' ? ` · STT ${Math.min(...STT.keys())}–${Math.max(...STT.keys())}` : ''}` : 'Chưa có danh sách lớp: cột A MSSV, cột B Họ tên (hoặc A STT, B MSSV, C Họ tên)'; }
$('rosterDl').addEventListener('click', async () => {
  if (!ROSTER.size) return toast('Chưa có danh sách lớp.');
  try {
    await loadLib('xlsx');
    const rows = rosterRows().sort((a, b) => (a[2] || 1e9) - (b[2] || 1e9)).map(([id, nm, k]) => [k, id, nm]);
    const ws = XLSX.utils.aoa_to_sheet([['STT', 'MSSV', 'Họ tên'], ...rows]); ws['!cols'] = [{ wch: 6 }, { wch: 16 }, { wch: 32 }];
    const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Danh sách');
    await saveFile(`Danh sach STT ${EXAM.className || ''}.xlsx`.replace(/\s+\./, '.'), XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  } catch (e) { toast(e.message); }
});
$('rosterFile').addEventListener('change', async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try {
    await loadLib('xlsx');
    const wb = XLSX.read(await f.arrayBuffer()), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, defval: '' });
    // v133: dò cột STT / MSSV / Họ tên theo tiêu đề (kể cả file có dòng tựa phía trên)
    const { rows: list, hasStt } = readRoster(rows), m = new Map(list.map((r) => [r[0], r[1]]));
    if (!m.size) return toast('Không thấy sinh viên nào. Mẫu: cột A MSSV, cột B Họ tên — hoặc cột A STT, cột B MSSV, cột C Họ tên.');
    // file là danh sách của chính lớp đang liên kết: chỉ lấy STT, giữ liên kết lớp và cột điểm
    const c = hdCls(), own = c ? new Map(orderRows(c.students, 'class').map((r) => [keyM(r[0]), r])) : null, hit = own ? list.filter((r) => own.has(keyM(r[0]))) : [];
    if (c && OPTS.idMode === 'stt' && hit.length >= own.size * 0.5) {
      const no = new Map(hit.map((r) => [keyM(r[0]), r[2]]));
      applyRows([...own.values()].map((r) => [r[0], r[1], no.get(keyM(r[0])) || null]), 'file');
      const miss = own.size - hit.length;
      return toast(`Đã lấy STT ${hasStt ? 'từ cột STT' : 'theo thứ tự dòng'} của file cho ${hit.length} SV lớp ${c.name}.${miss ? ` ${miss} bạn không có trong file nên chưa có STT.` : ''}`);
    }
    if (EXAM.hdClass) { if (busy) return toast('Đang chấm dở, chờ xong rồi đổi danh sách.'); await flushSync(); keepState(); const all = pool(); EXAM.hdClass = null; EXAM.hdAsm = null; hdInfo = ''; showClass(all); renderExamSel(); } // v134: phiếu của lớp cũ ở lại lớp cũ
    applyRows(list, 'file'); toast(`Đã nạp ${m.size} sinh viên${hasStt ? ', STT theo cột trong file' : ''}.`);
  } catch (err) { toast('Không đọc được file: ' + err.message); }
});
/* ---------- v126: chọn lớp từ Phòng Hội Đồng ----------
   Danh sách SV lấy từ hồ sơ lớp (ws_gradebooks); phiếu MSSV ngoài lớp vào "Cần xem";
   điểm phiếu máy chấm rõ / đã duyệt tự ghi vào một cột "Nhập điểm" của lớp. Lưu liên kết kèm trong versions (không thêm cột). */
let HD = null, hdInfo = '', syncT = null, syncing = false, syncAgain = false;
const keyM = (v) => String(v == null ? '' : v).replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
const hdManual = (c) => (c?.asm || []).filter((A) => A.type === 'manual');
const hdCls = () => (HD || []).find((c) => c.id === EXAM.hdClass) || null;
async function loadHD() {
  if (!LIVE || !hd.hdReady()) { HD = HD || []; return HD; }
  try { HD = (await hd.loadAll()).classes; } catch (e) { HD = HD || []; if (!e.missing) toast(e.message); }
  return HD;
}
/* keep = true (mở lại bài, mở lại trạm): giữ STT đã lưu kèm bài thi, chỉ cập nhật tên / thêm SV mới — không đánh số lại */
function rosterFromClass(c, keep) {
  const list = orderRows(c.students, 'class');
  if (keep && STT.size) {
    const no = new Map([...STT].map(([k, id]) => [id, k])); let max = Math.max(...STT.keys());
    const now = new Set(list.map((r) => r[0])), gone = new Map();
    ROSTER.forEach((nm, id) => { if (!now.has(id) && nm) gone.set(nm, gone.has(nm) ? null : id); }); // MSSV vừa sửa trong lớp: nhận lại theo họ tên
    list.forEach((r) => { r[2] = no.get(r[0]) || (ROSTER.has(r[0]) ? null : no.get(gone.get(r[1])) || ++max); });
  }
  ROSTER = new Map(list.map((r) => [r[0], r[1]])); rebuildStt(list); rosterSample = false;
}
/* ---------- v133: dò STT ↔ sinh viên ---------- */
let MOVED = new Map(); // MSSV từng bị gán nhầm → các điểm đã ghi nhầm, để gỡ khỏi hồ sơ lớp khi lưu lại
const sttNo = (r) => (OPTS.idMode === 'stt' && !r.sim && r.omr && /^\d+$/.test(r.omr.mssv.value) ? +r.omr.mssv.value : null);
const sttOff = (r) => { const k = sttNo(r); return k != null && !r.manual.id && idFromSheet(r.omr.mssv.value) !== r.mssv; };
function assign(r, id) {
  if (r.mssv === id) return false;
  markMoved(r); r.mssv = id; return true;
}
function markMoved(r) {
  if (!r.sim && r.score != null && r.mssv && !/^STT /.test(r.mssv)) { const k = keyM(r.mssv); if (!MOVED.has(k)) MOVED.set(k, new Set()); MOVED.get(k).add(Math.max(0, Math.min(10, Math.round(+r.score * 100) / 100))); }
}
/* Danh sách / STT đổi: phiếu nào máy tự gán thì gán lại theo STT đã tô; phiếu thầy tự chọn SV thì giữ nguyên */
function relink(prev, force) {
  let n = 0;
  RESULTS.forEach((r) => {
    const k = sttNo(r); if (k == null || r.manual.id) return;
    if (!force && r.mssv !== prev.get(k) && !/^STT /.test(r.mssv)) return;
    if (assign(r, idFromSheet(r.omr.mssv.value))) n++;
  });
  return n;
}
function afterRoster(n) {
  rosterText(); RESULTS.forEach(evaluate); renderGrade(); saveExamSoon(0); RESULTS.forEach((r) => persistResult(r)); return n;
}
function applyRows(list, src) {
  const prev = STT; ROSTER = new Map(list.map((r) => [r[0], r[1]])); rebuildStt(list); rosterSample = false; EXAM.sttSrc = src;
  return afterRoster(relink(prev));
}
const baseStudents = () => { const c = hdCls(); return c ? c.students : [...ROSTER.entries()].map(([mssv, name]) => ({ mssv, name })); };
const ORDERS = [['class', 'Thứ tự lớp ở Phòng Hội Đồng'], ['name', 'Tên A–Z'], ['mssv', 'MSSV tăng dần']];
const sttBox = document.createElement('div');
sttBox.className = 'hdlink sttbox'; sttBox.hidden = true;
sttBox.innerHTML = '<div class="hdlink-row"><label class="exampick"><span>STT đánh theo</span><select class="in" id="sttSel" aria-label="Cách đánh STT"></select></label>'
  + '<label class="btn sm" for="rosterFile">Lấy STT từ file Excel</label><button class="btn sm pri" type="button" id="sttOpen">Đối chiếu tên trên phiếu</button><button class="btn sm" type="button" id="sttFix" hidden></button></div>'
  + '<p class="hint" id="sttInfo"></p><div class="sttlist" id="sttList" hidden></div>';
let sttOpen = false;
function renderStt() {
  sttBox.hidden = OPTS.idMode !== 'stt' || !ROSTER.size; if (sttBox.hidden) return;
  // phiếu thầy đã chọn tay là bằng chứng: kiểu đánh số nào khớp với các phiếu đó
  const proof = RESULTS.filter((r) => r.manual?.id && !guestOf(r) && sttNo(r) != null && ROSTER.has(r.mssv)), base = baseStudents();
  const cand = ORDERS.filter(([k]) => k !== 'class' || hdCls()).map(([k, t]) => { const m = sttMap(orderRows(base, k)); return { k, t, same: m.size === STT.size && [...m].every(([a, b]) => STT.get(a) === b), fit: proof.filter((r) => m.get(sttNo(r)) === r.mssv).length }; });
  const on = cand.find((x) => x.k === EXAM.sttSrc && x.same) || cand.find((x) => x.same);
  $('sttSel').innerHTML = (on ? '' : `<option value="" selected>${EXAM.sttSrc === 'file' ? 'File Excel' : 'STT đã lưu kèm bài thi'}</option>`)
    + cand.map((x) => `<option value="${x.k}"${x === on ? ' selected' : ''}>${x.t}${proof.length ? ` (khớp ${x.fit}/${proof.length} phiếu đã chọn tay)` : ''}</option>`).join('');
  const real = RESULTS.filter((r) => !r.sim && !r.error), off = real.filter(sttOff);
  $('sttFix').hidden = !off.length; $('sttFix').textContent = `Gán lại ${off.length} phiếu theo STT`;
  const best = proof.length ? cand.filter((x) => x !== on && x.fit === proof.length)[0] : null;
  const curFit = proof.filter((r) => STT.get(sttNo(r)) === r.mssv).length;
  $('sttInfo').textContent = (best && curFit < proof.length ? `Các phiếu thầy đã chọn tay khớp hết với kiểu "${best.t}". Chọn kiểu này thì các phiếu còn lại tự về đúng bạn.`
    : 'Danh sách phải đúng STT thầy đã phát cho sinh viên. Đổi cách đánh số thì mọi phiếu được gán lại, trừ phiếu thầy đã chọn tay.') + (off.length ? ` ${off.length} phiếu đang gán khác với STT đã tô.` : '');
  $('sttOpen').textContent = sttOpen ? 'Đóng đối chiếu' : 'Đối chiếu tên trên phiếu'; $('sttOpen').disabled = !real.length;
  $('sttList').hidden = !sttOpen || !real.length; if ($('sttList').hidden) return;
  const all = [...ROSTER.entries()].map(([id, nm]) => [id, nm, sttOf(id)]).sort((a, b) => (a[2] || 1e9) - (b[2] || 1e9));
  $('sttList').innerHTML = real.map((r) => { const k = sttNo(r), bad = !ROSTER.has(r.mssv) || sttOff(r);
    return `<div class="sttrow${bad ? ' bad' : ''}" data-id="${r.id}"><span class="mono">#${r.id}<b>STT ${esc(r.omr.mssv.value)}</b></span>${r.crop ? `<img alt="Họ tên và MSSV viết tay trên phiếu #${r.id}" src="${r.crop}">` : '<i class="hint">Đang tải ảnh…</i>'}
      <select class="in" aria-label="Sinh viên của phiếu #${r.id}">${ROSTER.has(r.mssv) ? '' : `<option value="" selected>${esc(r.mssv || '?')} · chưa khớp</option>`}${all.map(([id, nm, no]) => `<option value="${esc(id)}"${id === r.mssv ? ' selected' : ''}>${no ? no + ' · ' : ''}${esc(nm)} · ${esc(id)}</option>`).join('')}${LIVE ? '<option value="__move">Sinh viên lớp khác…</option>' : ''}</select>
      <span class="hint">${guestOf(r) ? 'Thi ca ' + esc(guestOf(r)) : r.manual.id ? 'Thầy chọn' : bad ? (k != null && STT.has(k) ? 'Khác STT đã tô' : 'Chưa khớp') : 'Theo STT'}</span></div>`; }).join('');
  loadCrops(real);
}
/* cắt dòng "Họ và tên … MSSV" (viết tay) trên ảnh phiếu đã nắn */
function cropOf(src) { const K = OMR.K, w = 182 * K, h = 12 * K, c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 14 * K, 25 * K, w, h, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.8); }
let cropping = false;
async function loadCrops(list) {
  if (cropping) return; cropping = true;
  try {
    for (const r of list) {
      if (r.crop || !RESULTS.includes(r) || !sttOpen) continue;
      try {
        let src = r.omr.canvas;
        if (!src && r.image_path) src = await createImageBitmap(await store.downloadImage(r.image_path));
        r.crop = src ? cropOf(src) : null;
      } catch { r.crop = null; }
      const cell = sttBox.querySelector(`.sttrow[data-id="${r.id}"]`), old = cell && cell.children[1];
      if (old) { if (r.crop) { const im = new Image(); im.src = r.crop; im.alt = `Họ tên và MSSV viết tay trên phiếu #${r.id}`; old.replaceWith(im); } else old.textContent = 'Không có ảnh phiếu'; }
    }
  } finally { cropping = false; }
}
function pickStudent(r, id) {
  const k = sttNo(r); assign(r, id);
  if (k != null && STT.get(k) === id) delete r.manual.id; else r.manual.id = 1;
}
sttBox.addEventListener('change', (e) => {
  if (e.target.id === 'sttSel') { const k = e.target.value; if (!k) return; const n = applyRows(orderRows(baseStudents(), k), k); toast(`Đã đánh lại STT, ${n} phiếu đổi sinh viên.`); return; }
  const row = e.target.closest('.sttrow'); if (!row || !e.target.value) return;
  const r = RESULTS.find((x) => x.id === +row.dataset.id); if (!r) return;
  if (e.target.value === '__move') { renderStt(); openReview(r.id); mvOpen(); return; }
  pickStudent(r, e.target.value); RESULTS.forEach(evaluate); renderGrade(); persistResult(r);
});
sttBox.addEventListener('click', (e) => {
  if (e.target.id === 'sttOpen') { sttOpen = !sttOpen; renderStt(); }
  if (e.target.id === 'sttFix') toast(`Đã gán lại ${afterRoster(relink(STT, true))} phiếu theo STT.`);
});
const hdBox = document.createElement('div');
hdBox.className = 'hdlink';
hdBox.innerHTML = '<div class="hdlink-row"><label class="exampick"><span>Lớp chấm (Phòng Hội Đồng)</span><select class="in" id="hdClassSel" aria-label="Chọn lớp từ Phòng Hội Đồng"></select></label>'
  + '<label class="exampick"><span>Lưu điểm vào cột</span><select class="in" id="hdAsmSel" aria-label="Cột điểm của lớp"></select></label>'
  + '<button class="btn sm ghost" type="button" id="hdReload" title="Tải lại danh sách lớp từ Phòng Hội Đồng">↻</button></div><p class="hint" id="hdInfo"></p><div class="colask" id="colAsk" role="status" hidden></div>';
$('drop').before(hdBox); $('gStats').before(sttBox);
const mList = document.createElement('datalist'); mList.id = 'mList'; $('mMssv').after(mList); $('mMssv').setAttribute('list', 'mList');
function renderHdLink() {
  const cs = $('hdClassSel'), as = $('hdAsmSel'); if (!cs) return;
  const c = hdCls(), list = HD || [];
  cs.innerHTML = `<option value="">${HD ? (list.length ? '— Chưa chọn lớp (dùng file Excel) —' : '— Phòng Hội Đồng chưa có lớp —') : 'Đang tải danh sách lớp…'}</option>`
    + list.map((x) => `<option value="${esc(x.id)}"${x.id === EXAM.hdClass ? ' selected' : ''}>${esc(x.name || 'Lớp')}${x.course ? ' · ' + esc(x.course) : ''} · ${(x.students || []).length} SV</option>`).join('')
    + (EXAM.hdClass && !c && HD ? `<option value="${esc(EXAM.hdClass)}" selected>${esc(EXAM.className || 'Lớp')} (không còn ở Phòng Hội Đồng)</option>` : '');
  cs.disabled = !LIVE || busy;
  const man = hdManual(c);
  as.innerHTML = `<option value="">${c ? (man.length ? '— Không tự lưu —' : '— Lớp chưa có cột nhập điểm —') : '— Chọn lớp trước —'}</option>`
    + man.map((A) => `<option value="${esc(A.id)}"${A.id === EXAM.hdAsm ? ' selected' : ''}>${esc(A.short || '?')} · ${esc(A.name || '')} · ${A.weight ?? ''}%</option>`).join('');
  as.disabled = !c || !man.length || busy;
  const A = man.find((x) => x.id === EXAM.hdAsm);
  hdBox.classList.toggle('on', !!c);
  $('hdInfo').textContent = !LIVE ? 'Cần kết nối Supabase để chọn lớp từ Phòng Hội Đồng.'
    : !c ? (EXAM.hdClass && HD ? 'Lớp đã liên kết không còn ở Phòng Hội Đồng, máy đang dùng danh sách đã lưu kèm bài thi.' : 'Chọn lớp để máy đối chiếu phiếu với danh sách lớp và lưu điểm thẳng vào hồ sơ lớp.')
    : `Đối chiếu ${ROSTER.size} SV của lớp ${c.name}. Phiếu có MSSV ngoài lớp sẽ vào mục "Cần xem".`
      + (A ? ` Điểm của phiếu máy chấm rõ hoặc đã duyệt tự ghi vào cột ${A.short} (phiếu "Cần xem" ghi sau khi thầy duyệt).` : hdManual(c).length ? ' ⚠ Chưa chọn cột nên điểm chỉ nằm ở Kho Điểm, chưa vào hồ sơ lớp.' : ' Lớp chưa có cột kiểu "Nhập điểm", thêm ở Phòng Hội Đồng để lưu điểm vào hồ sơ lớp.')
      + (hdInfo ? ' ' + hdInfo : '');
  renderColAsk(c);
  const fc = $('fClass'); if (fc) { fc.readOnly = !!c; fc.title = c ? 'Lớp lấy từ Phòng Hội Đồng — đổi ở Phòng Chấm Thi' : ''; }
}
/* ---------- v134: mỗi phiếu thuộc hẳn một lớp ----------
   Lớp của phiếu lưu ở manual.cls. RESULTS = phiếu của lớp đang mở, OTHERS = phiếu của các lớp khác trong cùng bài thi.
   Danh sách + STT + cột điểm của từng lớp lưu ở EXAM.byClass (kèm trong versions, không thêm cột). */
const clsOf = (r) => r.manual?.cls || '';
const setCls = (r, cid) => { r.manual = r.manual || {}; if (cid) r.manual.cls = cid; else delete r.manual.cls; };
const pool = () => [...OTHERS, ...RESULTS.filter((r) => !r.sim)];
function hasReal() { return OTHERS.length > 0 || RESULTS.some((r) => !r.sim); }
function showClass(all) {
  const cid = EXAM.hdClass || ''; RESULTS = all.filter((r) => clsOf(r) === cid); OTHERS = all.filter((r) => clsOf(r) !== cid);
  RESULTS.forEach((r, i) => { r.id = i + 1; }); seq = RESULTS.length; cur = null; $('modal').hidden = true;
}
function keepState() { EXAM.byClass = EXAM.byClass || {}; if (!rosterSample) EXAM.byClass[EXAM.hdClass || ''] = { rows: rosterRows(), asm: EXAM.hdAsm || null, src: EXAM.sttSrc || null }; return EXAM.byClass; }
const clsName = (cid) => (cid ? (HD || []).find((c) => c.id === cid)?.name || 'Lớp đã xoá' : 'Chưa gắn lớp');
/* ghi nốt điểm của lớp đang mở trước khi rời lớp */
async function flushSync() {
  if (!LIVE || !EXAM.hdClass || !EXAM.hdAsm || !syncDirty) return;
  for (let i = 0; syncing && i < 80; i++) await new Promise((r) => setTimeout(r, 100));
  clearTimeout(syncT); await syncScores();
}
async function switchClass(cid, adopt) {
  const c = (HD || []).find((x) => x.id === cid) || null, from = EXAM.hdClass || '';
  await flushSync(); keepState();
  const all = pool(), prev = STT, was = hdManual(hdCls()).find((x) => x.id === EXAM.hdAsm);
  // phiếu chấm trước khi chọn lớp thì theo lớp vừa chọn (chỉ khi lớp đó chưa có phiếu nào)
  adopt = adopt && c && !from && !all.some((r) => clsOf(r) === c.id); if (adopt) all.forEach((r) => { if (!clsOf(r)) setCls(r, c.id); });
  const st = EXAM.byClass[c ? c.id : '']; MOVED = new Map(); hdInfo = ''; let auto = null;
  EXAM.hdClass = c ? c.id : null; EXAM.hdAsm = null;
  if (st?.rows?.length) { ROSTER = new Map(st.rows.map((r) => [r[0], r[1]])); rebuildStt(st.rows); EXAM.sttSrc = st.src || null; rosterSample = false; if (c) rosterFromClass(c, true); }
  else if (c) { rosterFromClass(c); EXAM.sttSrc = 'class'; }
  if (c) {
    const man = hdManual(c); EXAM.hdAsm = man.some((x) => x.id === st?.asm) ? st.asm : null;
    // lớp mới: tự chọn cột cùng tên với lớp trước, chỉ khi cột đó còn trống
    if (!st && was) { auto = man.find((x) => (x.short || x.name) === (was.short || was.name) && !Object.values(x.scores || {}).some((v) => v != null)) || null; EXAM.hdAsm = auto?.id || null; }
    EXAM.className = c.name || EXAM.className; if (!EXAM.course && c.course) EXAM.course = c.course;
    if ($('fClass')) $('fClass').value = EXAM.className;
  }
  showClass(all); if (adopt) relink(prev);
  renderExamSel(); afterRoster(); if (!root.querySelector('[data-panel="report"]').hidden) renderReport();
  return { c, auto };
}
/* chuyển phiếu sang lớp khác: gỡ điểm ghi nhầm ở lớp cũ, dò lại sinh viên theo STT của lớp mới */
async function moveSheets(list, cid) {
  const c = (HD || []).find((x) => x.id === cid); if (!c || !list.length) return;
  if (busy) return toast('Đang chấm dở, chờ xong rồi chuyển phiếu.');
  const from = clsOf(list[0]); if (from === cid) return;
  busy = true; lockClass(true);
  try {
    if (from !== (EXAM.hdClass || '') && (!from || (HD || []).some((x) => x.id === from))) await switchClass(from);
    const set = new Set(list), all = pool();
    if (from && EXAM.hdClass === from) list.forEach((r) => markMoved(r));
    const st = keepState()[cid], rows = st?.rows?.length ? st.rows : orderRows(c.students, 'class'), m = sttMap(rows), ids = new Set(rows.map((r) => r[0]));
    RESULTS = RESULTS.filter((r) => !set.has(r)); syncDirty = MOVED.size > 0; await flushSync();
    list.forEach((r) => {
      setCls(r, cid); const k = sttNo(r);
      if (k != null && !(r.manual.id && ids.has(r.mssv))) { delete r.manual.id; r.mssv = m.get(k) || 'STT ' + k; }
      persistResult(r);
    });
    showClass(all); await switchClass(cid);
    toast(`Đã chuyển ${list.length} phiếu sang lớp ${c.name}.${EXAM.hdAsm ? '' : ' Chọn cột để lưu điểm vào hồ sơ lớp.'}`);
  } catch (e) { toast('Chưa chuyển được: ' + e.message); }
  finally { busy = false; lockClass(false); }
}
/* ---------- v135: sinh viên thi ghép ca — chuyển một phiếu về đúng lớp của bạn ấy ----------
   manual.from = lớp đã thi ghép, manual.asm = cột điểm ở lớp mình, manual.id = 1 vì thầy đã chỉ đích danh sinh viên. */
const guestOf = (r) => (r.manual?.from && r.manual.from !== clsOf(r) ? clsName(r.manual.from) : '');
const guestTag = (r) => (guestOf(r) ? ` <span class="hint">· thi ca ${esc(guestOf(r))}</span>` : '');
const plain = (v) => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
const clsLabel = (c) => [c.name || 'Lớp', c.course, c.term].filter(Boolean).join(' · ');
/* lớp cùng môn lên trước */
const otherClasses = () => (HD || []).filter((c) => c.id !== EXAM.hdClass).sort((a, b) => (plain(b.course) === plain(EXAM.course)) - (plain(a.course) === plain(EXAM.course)));
const stuId = (s) => String(s.mssv || '').replace(/\s+/g, '');
function findElsewhere(id) {
  const k = keyM(id); if (!k || /\?|STT/.test(id)) return [];
  return otherClasses().flatMap((c) => (c.students || []).filter((s) => keyM(s.mssv) === k).map((s) => ({ c, s })));
}
function searchElsewhere(q) {
  const t = plain(q); if (t.length < 2) return [];
  return otherClasses().flatMap((c) => (c.students || []).filter((s) => stuId(s) && (plain(s.name).includes(t) || stuId(s).toLowerCase().includes(t.replace(/ /g, '')))).map((s) => ({ c, s })));
}
let mv = { u: null, q: '', open: false, pick: null, asm: '' };
const mvBox = document.createElement('div'); mvBox.className = 'mvbox'; mvBox.hidden = true;
mvBox.innerHTML = '<button class="btn sm" type="button" data-mvopen></button><div data-mvbody hidden><label class="lab">Tìm sinh viên ở lớp khác<input class="in" data-mvq placeholder="Gõ tên hoặc MSSV" autocomplete="off"></label><div class="mvlist" data-mvlist></div><div data-mvgo></div></div>';
$('mMssv').closest('.form').after(mvBox);
/* cột điểm ở lớp đích: cột lớp đó đang dùng trong bài thi này, không có thì cột cùng tên với lớp đang mở */
function mvCols(c) {
  const man = hdManual(c), set = man.find((A) => A.id === EXAM.byClass?.[c.id]?.asm), here = hdManual(hdCls()).find((A) => A.id === EXAM.hdAsm);
  return { man, set, def: set || (here && man.find((A) => (A.short || A.name) === (here.short || here.name))) || null };
}
function mvPick(cid, id) { const c = (HD || []).find((x) => x.id === cid); mv.pick = { cid, id }; mv.asm = c ? mvCols(c).def?.id || '' : ''; }
function renderMv() {
  const r = cur; mvBox.hidden = !LIVE || !r || r.sim || !!r.error || !(HD || []).length; if (mvBox.hidden) return;
  if (mv.u !== r.uuid) {
    const hit = ROSTER.has(r.mssv) ? [] : findElsewhere(r.mssv);
    mv = { u: r.uuid, q: hit.length ? r.mssv : '', open: hit.length > 0, pick: null, asm: '' }; if (hit.length === 1) mvPick(hit[0].c.id, stuId(hit[0].s));
    mvBox.querySelector('[data-mvq]').value = mv.q;
  }
  mvBox.querySelector('[data-mvopen]').textContent = mv.open ? 'Đóng chuyển lớp' : 'Sinh viên lớp khác? Chuyển lớp';
  mvBox.querySelector('[data-mvbody]').hidden = !mv.open; if (mv.open) renderMvList();
}
function renderMvList() {
  const all = searchElsewhere(mv.q), list = all.slice(0, 30), r = cur;
  mvBox.querySelector('[data-mvlist]').innerHTML = list.map(({ c, s }) => `<button type="button" data-cid="${esc(c.id)}" data-sid="${esc(stuId(s))}" class="${mv.pick?.cid === c.id && mv.pick.id === stuId(s) ? 'on' : ''}"><b>${esc(s.name || '?')}</b><span class="mono">${esc(stuId(s))}</span><small>${esc(clsLabel(c))}</small></button>`).join('')
    + (all.length > list.length ? `<p class="hint">Còn ${all.length - list.length} bạn, gõ thêm để lọc.</p>` : '') || (plain(mv.q).length < 2 ? '' : '<p class="hint">Không thấy bạn này ở lớp khác.</p>');
  const go = mvBox.querySelector('[data-mvgo]'), c = mv.pick && (HD || []).find((x) => x.id === mv.pick.cid), s = c && (c.students || []).find((x) => stuId(x) === mv.pick.id);
  if (!s) { go.innerHTML = ''; return; }
  const { man, set } = mvCols(c), A = man.find((x) => x.id === mv.asm), old = A?.scores?.[s.id], q = r.flags.filter((f) => f.q != null).length;
  const wait = !r.reviewed && (q || r.score == null);
  go.innerHTML = `<label class="lab">Lưu điểm vào cột của lớp ${esc(c.name)}<select class="in" data-mvasm${set ? ' disabled' : ''}><option value="">${man.length ? '— Chưa lưu vào cột —' : '— Lớp chưa có cột nhập điểm —'}</option>${man.map((x) => `<option value="${esc(x.id)}"${x.id === mv.asm ? ' selected' : ''}>${esc(x.short || '?')} · ${esc(x.name || '')}</option>`).join('')}</select></label>`
    + `<p class="hint">${wait ? `Phiếu còn ${q ? q + ' câu' : 'mã đề'} cần xem. Duyệt xong rồi chuyển thì điểm ghi ngay; chuyển luôn thì duyệt tiếp ở lớp ${esc(c.name)}.` : A ? (old != null && +old !== +r.score ? `Cột ${esc(A.short || A.name)} của bạn này đang có điểm ${fmt(old)}, sẽ thay bằng ${fmt(r.score)}.` : `Điểm ${fmt(r.score)} ghi vào cột ${esc(A.short || A.name)}.`) : `Điểm ${fmt(r.score)} chỉ nằm ở Kho Điểm, chưa vào hồ sơ lớp.`}</p>`
    + `<button class="btn pri" type="button" data-mvdo>Chuyển ${esc(s.name)} sang ${esc(c.name)}</button>`;
}
function mvOpen() { if (mvBox.hidden) return; mv.open = true; renderMv(); mvBox.querySelector('[data-mvq]').focus(); }
mvBox.addEventListener('input', (e) => { if (e.target.matches('[data-mvq]')) { mv.q = e.target.value; mv.pick = null; renderMvList(); } });
mvBox.addEventListener('change', (e) => { if (e.target.matches('[data-mvasm]')) { mv.asm = e.target.value; renderMvList(); } });
mvBox.addEventListener('click', (e) => {
  if (e.target.closest('[data-mvopen]')) { if (mv.open) { mv.open = false; renderMv(); } else mvOpen(); return; }
  const b = e.target.closest('[data-cid]'); if (b) { mvPick(b.dataset.cid, b.dataset.sid); renderMvList(); return; }
  if (e.target.closest('[data-mvdo]') && cur && mv.pick) moveStudent(cur, mv.pick.cid, mv.pick.id, mv.asm || null);
});
/* tính lại cờ + trạng thái của phiếu theo danh sách của lớp đích (không đổi lớp đang mở) */
function evalIn(r, rows, mates) {
  const keep = [RESULTS, ROSTER, STT]; RESULTS = mates; ROSTER = new Map(rows.map((x) => [x[0], x[1]])); STT = sttMap(rows);
  try { evaluate(r); } finally { [RESULTS, ROSTER, STT] = keep; }
}
async function moveStudent(r, cid, id, aid) {
  const c = (HD || []).find((x) => x.id === cid); if (!c || r.sim || r.error) return;
  if (busy) return toast('Đang chấm dở, chờ xong rồi chuyển.');
  busy = true; lockClass(true); const go = mvBox.querySelector('[data-mvdo]'); if (go) { go.disabled = true; go.textContent = 'Đang chuyển…'; }
  const was = { manual: { ...r.manual }, mssv: r.mssv }, from = clsOf(r), by = keepState(), st = by[cid];
  let done = false;
  try {
    const rows = st?.rows?.length ? st.rows.map((x) => x.slice()) : orderRows(c.students, 'class');
    if (!rows.some((x) => x[0] === id)) { const s = (c.students || []).find((x) => stuId(x) === id); rows.push([id, s?.name || '', null]); }
    const mates = OTHERS.filter((o) => clsOf(o) === cid);
    if (mates.some((o) => keyM(o.mssv) === keyM(id))) throw new Error('bạn này đã có phiếu khác ở lớp ' + c.name + ', mở lớp đó xem lại trước.');
    const before = new Map(MOVED); markMoved(r); const moved = MOVED; MOVED = before; // chỉ gỡ điểm ở lớp cũ khi phiếu đã lưu xong
    r.mssv = id; setCls(r, cid); r.manual.id = 1; if (aid) r.manual.asm = aid; else delete r.manual.asm;
    if (r.manual.from === cid || !from) delete r.manual.from; else if (!r.manual.from) r.manual.from = from;
    evalIn(r, rows, [...mates, r]);
    clearTimeout(persistT.get(r.uuid)); setSave('Đang lưu…'); await store.saveResult(resultRow(r)); done = true;
    by[cid] = { rows, asm: aid || st?.asm || null, src: st?.src || 'class' };
    RESULTS = RESULTS.filter((o) => o !== r); OTHERS.push(r); RESULTS.forEach(evaluate);
    MOVED = moved; if (MOVED.size) syncDirty = true; saveExamSoon(0); await flushSync();
    const ready = r.score != null && (r.status === 'ok' || r.status === 'done'); let col = null, err = '';
    if (aid && ready) { try { col = await scoreTo(cid, aid, id, r.score); } catch (e) { err = e.message; } }
    setSave(err ? 'Lỗi lưu' : 'Đã lưu', !!err);
    toast(err ? `Đã chuyển phiếu sang lớp ${c.name} nhưng chưa ghi được điểm: ${err}` : `Đã chuyển ${nameIn(rows, id)} sang lớp ${c.name}.${col ? ` Điểm ${fmt(r.score)} đã vào cột ${col}.` : ready ? '' : ' Mở lớp đó để duyệt phiếu.'}`);
  } catch (e) {
    if (!done) { r.manual = was.manual; r.mssv = was.mssv; RESULTS.forEach(evaluate); }
    setSave(done ? 'Lỗi lưu' : '', done); toast('Chưa chuyển được: ' + e.message);
  } finally { busy = false; lockClass(false); }
  mv = { u: null, q: '', open: false, pick: null, asm: '' };
  if (!done) { if (cur === r) drawReview(); return; }
  renderGrade(); const rep = !root.querySelector('[data-panel="report"]').hidden; if (rep) { renderReport(); loadKho(); }
  const next = rep ? null : RESULTS.find((o) => o.status === 'warn'); if (next) openReview(next.id); else $('modal').hidden = true;
}
const nameIn = (rows, id) => rows.find((x) => x[0] === id)?.[1] || id;
/* ghi một điểm vào cột của lớp không mở (cùng khoá với syncScores để không ghi đè nhau) */
async function scoreTo(cid, aid, id, score) {
  for (let i = 0; syncing && i < 100; i++) await new Promise((r) => setTimeout(r, 100));
  if (syncing) throw new Error('đang lưu điểm khác, mở lớp đó để máy ghi lại.');
  syncing = true;
  try {
    await closeCouncil();
    const c = await hd.getGradebook(cid), A = (c?.asm || []).find((x) => x.id === aid && x.type === 'manual'), s = (c?.students || []).find((x) => keyM(x.mssv) === keyM(id));
    if (!A) throw new Error('cột điểm không còn trong lớp.'); if (!s) throw new Error('bạn này không còn trong lớp.');
    A.scores = A.scores || {}; A.scores[s.id] = Math.max(0, Math.min(10, Math.round(+score * 100) / 100));
    await hd.saveGradebook(c); HD = (HD || []).map((x) => (x.id === c.id ? c : x));
    return A.short || A.name || '';
  } finally { syncing = false; if (syncAgain) { syncAgain = false; syncSoon(300); } }
}
function lockClass(on) { ['hdClassSel', 'examSel', 'examNew', 'examDel', 'hdReload'].forEach((id) => { const el = $(id); if (el) el.disabled = on || (id !== 'hdReload' && !LIVE); }); }
/* gom phiếu theo đợt tải lên: cùng file PDF, hoặc ảnh tải liền nhau */
function batches() {
  const out = []; let last = null;
  pool().sort((a, b) => (a.at || 0) - (b.at || 0)).forEach((r) => {
    const m = /^(.*) · trang \d+$/.exec(r.label || ''), key = clsOf(r) + '|' + (m ? m[1] : 'Ảnh chụp');
    if (!last || last.key !== key || (r.at || 0) - last.end > 6e5) { last = { key, name: m ? m[1] : 'Ảnh chụp', cls: clsOf(r), at: r.at, list: [] }; out.push(last); }
    last.list.push(r); last.end = r.at || 0;
  });
  return out;
}
let batOpen = false, BAT = [];
const batBox = document.createElement('div'); batBox.className = 'sttlist batlist'; batBox.hidden = true;
const batBtn = document.createElement('button'); batBtn.type = 'button'; batBtn.className = 'btn sm'; batBtn.id = 'batOpen';
hdBox.querySelector('.hdlink-row').append(batBtn); hdBox.append(batBox);
function renderBatches() {
  const all = pool(); batBtn.hidden = !all.length || !LIVE; batBtn.textContent = batOpen ? 'Đóng danh sách đợt chấm' : 'Phiếu nhầm lớp? Chuyển lớp';
  batBox.hidden = !batOpen || batBtn.hidden; if (batBox.hidden) return;
  BAT = batches();
  batBox.innerHTML = BAT.map((b, i) => { const d = b.at ? new Date(b.at) : null, N = b.list.length;
    return `<div class="batrow" data-i="${i}"><div><b>${esc(b.name)}</b><span class="hint">${N} phiếu${d ? ` · ${d.toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}` : ''} · đang ở <b>${esc(clsName(b.cls))}</b></span></div>
      <div class="batcrop">${b.list.filter((r) => r.omr).slice(0, 2).map((r) => (r.crop ? `<img alt="Họ tên viết tay" src="${r.crop}">` : `<i class="hint" data-u="${r.uuid}">Đang tải ảnh…</i>`)).join('')}</div>
      <label class="hint">Phiếu <input class="in mono" data-f value="1" inputmode="numeric" aria-label="Từ phiếu thứ"> – <input class="in mono" data-t value="${N}" inputmode="numeric" aria-label="Đến phiếu thứ"></label>
      <select class="in" aria-label="Chuyển sang lớp"><option value="">Chuyển sang lớp…</option>${(HD || []).filter((c) => c.id !== b.cls).map((c) => `<option value="${esc(c.id)}">${esc(c.name)}${c.course ? ' · ' + esc(c.course) : ''}</option>`).join('')}</select></div>`; }).join('');
  (async () => {
    for (const r of BAT.flatMap((b) => b.list.filter((x) => x.omr).slice(0, 2))) {
      if (r.crop || !batOpen) continue;
      try { const src = r.omr.canvas || (r.image_path ? await createImageBitmap(await store.downloadImage(r.image_path)) : null); r.crop = src ? cropOf(src) : null; } catch { r.crop = null; }
      const el = batBox.querySelector(`[data-u="${r.uuid}"]`); if (el) { if (r.crop) { const im = new Image(); im.src = r.crop; im.alt = 'Họ tên viết tay'; el.replaceWith(im); } else el.textContent = 'Không có ảnh'; }
    }
  })();
}
batBtn.addEventListener('click', () => { batOpen = !batOpen; renderBatches(); });
batBox.addEventListener('change', (e) => {
  if (e.target.tagName !== 'SELECT' || !e.target.value) return;
  const row = e.target.closest('.batrow'), b = BAT[+row.dataset.i], a = Math.max(1, +row.querySelector('[data-f]').value || 1), z = Math.min(b.list.length, +row.querySelector('[data-t]').value || b.list.length);
  moveSheets(b.list.slice(a - 1, z), e.target.value);
});
$('hdClassSel').addEventListener('change', async (e) => {
  const cid = e.target.value; if (busy) { renderHdLink(); return toast('Đang chấm dở, chờ xong rồi đổi lớp.'); }
  busy = true; lockClass(true);
  try {
    const { c, auto } = await switchClass(cid, true);
    if (!c) return toast('Đang xem phiếu chưa gắn lớp. Phiếu của từng lớp vẫn nằm ở lớp đó.');
    toast(`Lớp ${c.name}: ${ROSTER.size} SV, ${RESULTS.length} phiếu đã chấm.${auto ? ` Điểm sẽ lưu vào cột ${auto.short || auto.name}.` : EXAM.hdAsm || !hdManual(c).length ? '' : ' Chọn cột để lưu điểm.'}`);
  } catch (err) { toast(err.message); } finally { busy = false; lockClass(false); }
});
/* ---------- v139: điểm của một bài thi chỉ nằm ở một cột ----------
   Đổi cột không tự chép điểm nữa: bài đã có điểm ở cột cũ thì hỏi thầy chuyển hẳn hay giữ nguyên. */
let colAsk = null; // { exam, cls, was, from, to, n, diff } — đang chờ thầy quyết định
const colNm = (A) => `${A.short || '?'} · ${A.name || ''}`;
function setCol(aid) { EXAM.hdAsm = aid || null; hdInfo = ''; colAsk = null; renderHdLink(); saveExamSoon(0); if (EXAM.hdAsm) syncSoon(0); }
function renderColAsk(c) {
  const box = $('colAsk'); if (!box) return;
  if (colAsk && (colAsk.exam !== EXAM.id || colAsk.cls !== EXAM.hdClass || colAsk.was !== (EXAM.hdAsm || null))) colAsk = null;
  const man = hdManual(c), dis = busy ? ' disabled' : ''; let html = '';
  if (colAsk) {
    const F = man.find((A) => A.id === colAsk.from), T = man.find((A) => A.id === colAsk.to);
    if (T) html = `<p>${F ? `<b>${colAsk.n} điểm</b> của bài "${esc(EXAM.title)}" đang nằm ở cột <b>${esc(colNm(F))}</b>.` : ''}${colAsk.diff ? ` Cột <b>${esc(colNm(T))}</b> đang có ${colAsk.diff} điểm khác, <b>sẽ bị ghi đè</b>.` : ''}</p>
      <div class="acts"><button class="btn sm pri" type="button" data-col="go"${dis}>${F ? `Chuyển hẳn sang ${esc(T.short || T.name)}` : `Ghi đè cột ${esc(T.short || T.name)}`}</button><button class="btn sm" type="button" data-col="no"${dis}>${F ? `Giữ ở ${esc(F.short || F.name)}` : 'Không ghi'}</button></div>
      ${F ? `<p class="hint">Muốn chấm một bài khác cho cột ${esc(T.short || T.name)} thì bấm "+ Bài kiểm tra mới" ở Xưởng Ra Đề, rồi chọn cột đó.</p>` : ''}`;
  } else if (LIVE && c && EXAM.hdAsm && man.some((A) => A.id === EXAM.hdAsm)) {
    const cur = man.find((A) => A.id === EXAM.hdAsm);
    html = copies(c, bestSheets(RESULTS), EXAM.hdAsm).map((x) => `<p>Cột <b>${esc(colNm(x.A))}</b> đang có ${x.same} điểm trùng y hệt bài này (bài đang lưu ở cột ${esc(cur.short || cur.name)}).</p>
      <div class="acts"><button class="btn sm" type="button" data-col="clear" data-aid="${esc(x.A.id)}"${dis}>Gỡ ${x.same} điểm trùng ở ${esc(x.A.short || x.A.name)}</button></div>`).join('');
  }
  if (box.dataset.h !== html) { box.innerHTML = html; box.dataset.h = html; } box.hidden = !html;
}
/* đọc hồ sơ lớp mới nhất → sửa → lưu; cùng khoá với syncScores để không ghi đè nhau */
async function editClass(fn) {
  clearTimeout(syncT);
  for (let i = 0; syncing && i < 100; i++) await new Promise((r) => setTimeout(r, 100));
  if (syncing) throw new Error('đang lưu điểm khác, thử lại sau vài giây.');
  clearTimeout(syncT); syncing = true;
  try {
    await closeCouncil();
    const c = await hd.getGradebook(EXAM.hdClass); if (!c) throw new Error('không thấy lớp này ở Phòng Hội Đồng.');
    const col = (id) => { const A = (c.asm || []).find((x) => x.id === id && x.type === 'manual'); if (!A) throw new Error('cột điểm không còn trong lớp.'); return A; };
    const out = fn(c, col); await hd.saveGradebook(c); HD = (HD || []).map((x) => (x.id === c.id ? c : x));
    return out;
  } finally { syncing = false; syncAgain = false; }
}
async function colBusy(fn) {
  if (busy) return toast('Đang chấm dở, chờ xong rồi làm tiếp.');
  busy = true; lockClass(true); renderHdLink();
  try { await fn(); } catch (e) { toast('Chưa làm được: ' + e.message); } finally { busy = false; lockClass(false); renderHdLink(); }
}
$('hdAsmSel').addEventListener('change', async (e) => {
  const to = e.target.value || null, was = EXAM.hdAsm || null; colAsk = null;
  if (busy) { renderHdLink(); return toast('Đang chấm dở, chờ xong rồi đổi cột.'); }
  if (!to) return setCol(null);
  await colBusy(async () => {
    for (let i = 0; syncing && i < 100; i++) await new Promise((r) => setTimeout(r, 100));
    const best = bestSheets(RESULTS), c = best.size ? await hd.getGradebook(EXAM.hdClass) : null;
    if (c) {
      HD = (HD || []).map((x) => (x.id === c.id ? c : x));
      const T = hdManual(c).find((A) => A.id === to), W = hdManual(c).find((A) => A.id === was); if (!T) throw new Error('cột điểm không còn trong lớp.');
      const F = W && W !== T && compare(c, W, best).same ? W : copies(c, best, to)[0]?.A, diff = compare(c, T, best).diff;
      if (F || diff) { colAsk = { exam: EXAM.id, cls: EXAM.hdClass, was, from: F?.id || null, to, n: F ? compare(c, F, best).same : 0, diff }; return; }
    }
    clearTimeout(syncT); setCol(to);
  });
});
$('colAsk').addEventListener('click', (e) => {
  const b = e.target.closest('[data-col]'); if (!b) return;
  if (b.dataset.col === 'no') { colAsk = null; renderHdLink(); return; }
  if (b.dataset.col === 'clear') return colBusy(async () => {
    const r = await editClass((c, col) => { const A = col(b.dataset.aid); return { k: clearCopies(c, A, bestSheets(RESULTS)), nm: A.short || A.name }; });
    toast(`Đã gỡ ${r.k} điểm trùng ở cột ${r.nm}.`);
  });
  const q = colAsk; if (!q) return;
  if (!q.from) return colBusy(async () => { clearTimeout(syncT); setCol(q.to); });
  colBusy(async () => {
    const r = await editClass((c, col) => { const F = col(q.from), T = col(q.to); return { ...moveScores(c, F, T, bestSheets(RESULTS)), f: F.short || F.name, t: T.short || T.name }; });
    RESULTS.forEach((x) => { if (x.manual?.asm === q.from) { x.manual.asm = q.to; persistResult(x); } }); // phiếu thi ghép ca nhớ cột riêng
    setCol(q.to); toast(`Đã chuyển ${r.put} điểm từ ${r.f} sang ${r.t}. Cột ${r.f} không còn điểm của bài này.`);
  });
});
$('hdReload').addEventListener('click', async () => { await refreshHD(); toast('Đã tải lại danh sách lớp.'); });
async function refreshHD() {
  await loadHD(); const c = hdCls();
  if (c) { const prev = STT; rosterFromClass(c, true); if (relink(prev)) afterRoster(); else { RESULTS.forEach(evaluate); renderGrade(); } } else renderHdLink();
}
let syncDirty = false;
async function closeCouncil() { if (!council) return; const vis = !root.querySelector('[data-panel="council"]').hidden; council.destroy(); council = null; await new Promise((r) => setTimeout(r, 1200)); if (vis) renderCouncil(); }
function syncSoon(d = 1500) { if (!LIVE || !EXAM.hdClass || !EXAM.hdAsm) return; clearTimeout(syncT); syncT = setTimeout(syncScores, d); }
async function syncScores() {
  if (syncing) { syncAgain = true; return; }
  const examId = EXAM.id, cid = EXAM.hdClass, aid = EXAM.hdAsm; if (!cid || !aid) return;
  const moved = MOVED, RS = RESULTS; MOVED = new Map(); syncDirty = false;
  let saved = false; syncing = true; hdInfo = 'Đang lưu điểm vào Phòng Hội Đồng…'; renderHdLink();
  try {
    // Phòng Hội Đồng đang mở giữ bản cũ của lớp: đóng (ghi nốt thay đổi) rồi mới đọc lại, để không ghi đè lẫn nhau
    await closeCouncil();
    const c = await hd.getGradebook(cid); if (!c) throw new Error('không thấy lớp này ở Phòng Hội Đồng.');
    const A = (c.asm || []).find((x) => x.id === aid && x.type === 'manual'); if (!A) throw new Error('cột điểm đã chọn không còn trong lớp.');
    if (EXAM.id !== examId) return;
    A.scores = A.scores || {};
    const best = bestSheets(RS);
    let ok = 0, changed = 0;
    (c.students || []).forEach((s) => { const r = best.get(keyM(s.mssv)); if (!r) return; const v = Math.max(0, Math.min(10, Math.round(+r.score * 100) / 100)); ok++; if (A.scores[s.id] !== v) { A.scores[s.id] = v; changed++; } });
    // v133: gỡ điểm từng ghi nhầm cho bạn khác (chỉ khi ô vẫn đúng con điểm đó và bạn ấy chưa có phiếu nào được tính)
    (c.students || []).forEach((s) => { const k = keyM(s.mssv), old = moved.get(k); if (old && !best.has(k) && A.scores[s.id] != null && old.has(+A.scores[s.id])) { delete A.scores[s.id]; changed++; } });
    if (changed) await hd.saveGradebook(c); saved = true;
    HD = (HD || []).map((x) => (x.id === c.id ? c : x));
    if (EXAM.hdClass !== cid) return;
    const wait = RS.filter((r) => !r.sim && r.status === 'warn').length;
    const t = new Date(); hdInfo = `Đã lưu ${ok}/${(c.students || []).length} điểm vào cột ${A.short} lúc ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}${wait ? `, ${wait} phiếu chờ duyệt` : ''}.`;
    if (changed) setSave('Đã lưu');
  } catch (e) { hdInfo = 'Chưa lưu được điểm vào Phòng Hội Đồng: ' + e.message; setSave('Lỗi lưu', true); }
  finally { if (!saved && EXAM.id === examId && EXAM.hdClass === cid) moved.forEach((v, k) => { MOVED.set(k, new Set([...(MOVED.get(k) || []), ...v])); }); syncing = false; renderHdLink(); if (syncAgain) { syncAgain = false; syncSoon(300); } }
}
function thumbOf(src) { const c = document.createElement('canvas'), w = 120, h = Math.round(w * src.height / src.width); c.width = w; c.height = h; c.getContext('2d').drawImage(src, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.7); }
function setProg(i, total, txt) { $('prog').hidden = !total; $('prog').firstElementChild.style.width = total ? (100 * i / total) + '%' : '0'; $('progTxt').textContent = txt || ''; }

async function gradeSource(src, label, truth) {
  const t0 = performance.now(); const r = await OMR.grade(src, sheetN(), { idCols: OPTS.idMode === 'stt' ? 3 : 7 }); if (r.ok && r.answers.length > n()) r.answers = r.answers.slice(0, n()); const ms = performance.now() - t0;
  const res = { id: ++seq, uuid: uuid(), exam_id: EXAM.id, label, at: Date.now(), thumb: thumbOf(src), ms, manual: EXAM.hdClass && !truth ? { cls: EXAM.hdClass } : {}, reviewed: false, truth, sim: !!truth };
  if (!r.ok) { res.error = r.error; res.preview = src; }
  else { res.omr = r; res.mssv = idFromSheet(r.mssv.value); res.code = r.code.value; }
  RESULTS.push(res); RESULTS.forEach(evaluate);
  if (LIVE && !res.sim) {
    try {
      if (res.omr) { const blob = await new Promise((ok) => res.omr.canvas.toBlob(ok, 'image/jpeg', 0.72)); res.image_path = await store.uploadImage(`${EXAM.id}/${res.uuid}.jpg`, blob); }
      await store.saveResult(resultRow(res)); setSave('Đã lưu'); syncSoon();
    } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
  }
}
async function runSimulation() {
  if (busy) return; busy = true; lockClass(true); $('simBtn').disabled = true;
  try {
    setProg(0, 1, 'Đang in và tô 24 phiếu mô phỏng…');
    const roster = [...ROSTER.entries()].slice(0, 24);
    const keepStt = STT; if (OPTS.idMode === 'stt' && roster.length < 24) rebuildStt(SAMPLE_ROSTER.map((e, i) => [e[0], e[1], i + 1]));
    else if (OPTS.idMode === 'stt') STT = new Map(roster.map((e, i) => [i + 1, e[0]]));
    $('simNote').hidden = false;
    const cls = await simulateClass(VERSIONS, BANK, roster.length >= 24 ? roster : SAMPLE_ROSTER, { ...EXAM, sheetN: sheetN(), idMode: OPTS.idMode }, (i, t) => setProg(i, t * 2, `Đang tạo phiếu mô phỏng ${i}/${t}…`));
    for (let i = 0; i < cls.length; i++) {
      await gradeSource(cls[i].canvas, `Phiếu mô phỏng ${i + 1}`, cls[i].s);
      setProg(cls.length + i + 1, cls.length * 2, `Đang chấm ${i + 1}/${cls.length}…`); renderGrade();
      await new Promise((r) => setTimeout(r, 0));
    }
    STT = keepStt; RESULTS.forEach(evaluate);
    const avg = RESULTS.reduce((a, r) => a + r.ms, 0) / RESULTS.length;
    setProg(0, 0, `Xong ${cls.length} phiếu, trung bình ${Math.round(avg)} ms mỗi phiếu.`);
  } catch (e) { setProg(0, 0, 'Lỗi: ' + e.message); }
  busy = false; lockClass(false); $('simBtn').disabled = false; renderGrade();
}
$('simBtn').addEventListener('click', runSimulation);
async function handleFiles(files) {
  if (busy || !files.length) return; busy = true; lockClass(true);
  try {
    const sources = [];
    for (const f of files) {
      if (f.type === 'application/pdf' || /\.pdf$/i.test(f.name)) {
        setProg(0, 1, 'Đang mở PDF…'); await loadLib('pdf');
        const doc = await pdfjsLib.getDocument({ data: await f.arrayBuffer() }).promise;
        for (let p = 1; p <= doc.numPages; p++) sources.push({ label: `${f.name} · trang ${p}`, get: async () => { const page = await doc.getPage(p), vp0 = page.getViewport({ scale: 1 }), sc = 1700 / Math.max(vp0.width, vp0.height), vp = page.getViewport({ scale: sc }); const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; return c; } });
      } else if (f.type.startsWith('image/')) {
        sources.push({ label: f.name, get: async () => { const url = URL.createObjectURL(f), im = new Image(); im.src = url; await im.decode(); const sc = Math.min(1, 2400 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * sc); c.height = Math.round(im.naturalHeight * sc); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); return c; } });
      }
    }
    if (!sources.length) { setProg(0, 0, 'Không có file PDF hoặc ảnh nào để chấm.'); busy = false; lockClass(false); return; }
    for (let i = 0; i < sources.length; i++) {
      setProg(i, sources.length, `Đang chấm ${i + 1}/${sources.length}: ${sources[i].label}`);
      try { await gradeSource(await sources[i].get(), sources[i].label); } catch (e) { RESULTS.push({ id: ++seq, uuid: uuid(), sim: true, label: sources[i].label, error: 'Không mở được trang này: ' + e.message, status: 'bad', flags: [] }); }
      renderGrade(); await new Promise((r) => setTimeout(r, 0));
    }
    setProg(0, 0, `Xong ${sources.length} phiếu.`);
  } catch (e) { setProg(0, 0, 'Lỗi: ' + e.message); }
  busy = false; lockClass(false); renderGrade();
}
$('scanFile').addEventListener('change', (e) => { const fs = [...e.target.files]; e.target.value = ''; handleFiles(fs); });
const drop = $('drop');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
drop.addEventListener('drop', (e) => handleFiles([...e.dataTransfer.files]));

/* v115: chế độ STT — giá trị tô là STT 3 số, đổi ra MSSV theo danh sách; không khớp thì giữ dạng "STT 12" để báo */
function idFromSheet(v) {
  if (OPTS.idMode !== 'stt') return v;
  if (/\?/.test(v)) return 'STT ' + v;
  const id = STT.get(+v); return id || 'STT ' + (+v);
}
function picksOf(res) {
  return res.omr.answers.map((a, i) => (res.manual[i] !== undefined ? res.manual[i] : (['ok', 'light', 'erased'].includes(a.state) ? a.pick : null)));
}
function evaluate(res) {
  res.flags = [];
  if (res.error) { res.status = 'bad'; res.score = null; return res; }
  const v = versionOf(res.code);
  if (/^STT /.test(res.mssv)) res.flags.push({ text: /\?/.test(res.mssv) ? 'STT tô thiếu hoặc không rõ — gõ MSSV vào ô MSSV' : `${res.mssv} không có trong danh sách lớp — gõ MSSV vào ô MSSV` });
  else if (/\?/.test(res.mssv)) res.flags.push({ text: 'MSSV tô thiếu hoặc không rõ, sửa ở ô MSSV' });
  else if (ROSTER.size && !ROSTER.has(res.mssv)) res.flags.push({ text: `MSSV ${res.mssv} không có trong danh sách lớp${LIVE && findElsewhere(res.mssv).length ? ' — có ở lớp khác, chuyển ở ô bên dưới' : ''}` });
  if (ROSTER.has(res.mssv) && sttOff(res)) { const k = sttNo(res), id = STT.get(k); res.flags.push({ text: `Phiếu tô STT ${k}${id ? ` (${ROSTER.get(id)})` : ', không có trong danh sách'} nhưng đang gán cho ${ROSTER.get(res.mssv)}` }); }
  const dup = RESULTS.find((o) => o !== res && o.mssv === res.mssv && !/\?/.test(res.mssv) && !/^STT /.test(res.mssv));
  if (dup) res.flags.push({ text: `Trùng MSSV với phiếu #${dup.id}` });
  if (!v) res.flags.push({ text: `Mã đề "${res.code}" không có trong bài này, chọn lại mã đề` });
  res.omr.answers.forEach((a, i) => {
    if (res.manual[i] !== undefined) return;
    if (a.state === 'multi') res.flags.push({ q: i, text: `Câu ${i + 1}: tô ${a.marks.length} ô (${a.marks.map((k) => LETTERS[k]).join(', ')})` });
    if (a.state === 'unsure') res.flags.push({ q: i, text: `Câu ${i + 1}: tô mờ, máy đoán ${LETTERS[a.pick]}` });
  });
  res.name = ROSTER.get(res.mssv) || '';
  if (v) { const p = picksOf(res); res.correct = p.filter((x, i) => x != null && x === v.items[i].key).length; res.score = Math.round(res.correct * 1000 / n()) / 100; }
  else { res.correct = null; res.score = null; }
  res.status = res.reviewed ? 'done' : res.flags.length ? 'warn' : 'ok';
  return res;
}
const STATUS = { ok: ['ok', 'Máy chấm'], warn: ['warn', 'Cần xem'], done: ['done', 'Đã duyệt'], bad: ['bad', 'Không đọc được'] };
function renderGrade() {
  rosterText(); renderHdLink(); renderStt(); renderBatches();
  const has = RESULTS.length > 0;
  ['gStats', 'gFilters', 'gTableWrap'].forEach((id) => { $(id).hidden = !has; });
  if (!has) return;
  const cnt = { all: RESULTS.length, warn: RESULTS.filter((r) => r.status === 'warn').length, done: RESULTS.filter((r) => r.status === 'done').length, bad: RESULTS.filter((r) => r.status === 'bad').length };
  const scored = RESULTS.filter((r) => r.score != null), avg = scored.reduce((a, r) => a + r.score, 0) / (scored.length || 1);
  const ms = RESULTS.filter((r) => r.ms), speed = ms.reduce((a, r) => a + r.ms, 0) / (ms.length || 1);
  $('gStats').innerHTML = `<div class="stat"><small>Đã chấm</small><b>${scored.length}<em> / ${RESULTS.length} phiếu</em></b></div>
    <div class="stat"><small>Điểm trung bình</small><b>${fmt(avg)}</b></div>
    <div class="stat"><small>Cần thầy xem</small><b style="color:${cnt.warn ? 'var(--warn)' : 'var(--ok)'}">${cnt.warn}</b></div>
    <div class="stat"><small>Tốc độ chấm</small><b>${Math.round(speed)}<em> ms/phiếu</em></b></div>`;
  $('gSeg').innerHTML = [['all', 'Tất cả'], ['warn', 'Cần xem'], ['done', 'Đã duyệt'], ['bad', 'Lỗi']].map(([k, t]) => `<button type="button" data-f="${k}" class="${gFilter === k ? 'on' : ''}">${t} ${cnt[k]}</button>`).join('');
  const rows = RESULTS.filter((r) => gFilter === 'all' || r.status === gFilter);
  $('gBody').innerHTML = rows.map((r) => {
    const [cls, txt] = STATUS[r.status];
    return `<tr data-id="${r.id}"><td class="num">${r.id}</td><td><img class="thumb" alt="" src="${r.thumb || ''}"></td>
      <td class="mono">${esc(r.mssv || '–')}</td><td>${esc(r.name || (r.error ? r.label : 'Chưa khớp danh sách'))}${r.sim && !r.error ? ' <span class="hint">· mô phỏng</span>' : ''}${guestTag(r)}</td><td class="mono">${esc(r.code || '–')}</td>
      <td class="num">${r.correct == null ? '–' : r.correct + '/' + n()}</td><td class="num"><span class="score">${fmt(r.score)}</span></td>
      <td><span class="pill ${cls}">${txt}${r.status === 'warn' ? ' · ' + r.flags.length : ''}</span></td></tr>`;
  }).join('') || `<tr><td colspan="8" class="hint" style="padding:18px">Không có phiếu nào ở mục này.</td></tr>`;
  renderSteps('grade');
}
$('gSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { gFilter = b.dataset.f; renderGrade(); } });
$('gBody').addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) openReview(+tr.dataset.id); });
$('toReport').addEventListener('click', () => openPanel('report'));

/* ---------- duyệt phiếu ---------- */
let cur = null, editQ = null;
function openReview(id) {
  cur = RESULTS.find((r) => r.id === id); if (!cur) return; editQ = null;
  $('modal').hidden = false; drawReview();
}
/* khoanh đáp án đúng (xanh), tô ô sinh viên chọn (xanh = đúng, đỏ = sai); dùng cho màn duyệt và phiếu trả bài */
function paintMarks(x, r, flagQ = new Set()) {
  const L0 = sheetLayout(sheetN()), v = versionOf(r.code), picks = picksOf(r), K = OMR.K;
  // v124: vẽ tại vị trí máy đã dò lệch (nếu có) để khung/ô khớp đúng vết tô trên ảnh
  const A = r.omr.adj, L = A ? { ...L0, id: A.id.length ? L0.id.map((b) => A.id.find((x) => x.c === b.c && x.d === b.d) || b) : L0.id, code: A.code.length ? A.code : L0.code, q: L0.q.map((q, i) => (A.q[i] ? { ...q, opts: A.q[i], y: A.q[i][0].y } : q)) } : L0;
  const circ = (b, stroke, fill, lw, grow) => { x.beginPath(); x.arc(b.x * K, b.y * K, (b.r + (grow || 0)) * K, 0, Math.PI * 2); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 3; x.stroke(); } };
  L.q.forEach((q, i) => {
    if (i >= n()) return;
    if (v) circ(q.opts[v.items[i].key], '#12b76a', null, 3, 0.9);
    const p = picks[i];
    if (p != null && v) circ(q.opts[p], null, p === v.items[i].key ? 'rgba(18,183,106,.45)' : 'rgba(240,68,92,.5)');
    if (flagQ.has(i)) { x.strokeStyle = '#f5a300'; x.lineWidth = 4; x.strokeRect((q.opts[0].x - 4.5) * K, (q.y - 3.6) * K, 33.5 * K, 7.2 * K); }
  });
  return { L, circ };
}
function drawReview() {
  const r = cur, cv = $('mCanvas'), x = cv.getContext('2d');
  $('mTitle').textContent = `Phiếu #${r.id}${r.name ? ' · ' + r.name : ''}`;
  if (r.error) {
    const src = r.preview; cv.width = src ? src.width : 600; cv.height = src ? src.height : 400;
    if (src) x.drawImage(src, 0, 0);
    else if (r.thumb) { const im = new Image(); im.onload = () => { cv.width = im.width * 4; cv.height = im.height * 4; x.drawImage(im, 0, 0, cv.width, cv.height); }; im.src = r.thumb; }
    mvBox.hidden = true; $('mFlags').innerHTML = `<div class="flag"><span>${esc(r.error)}</span></div>`;
    $('mGrid').innerHTML = ''; $('mMssv').value = ''; $('mCode').innerHTML = ''; $('mOk').textContent = 'Bỏ phiếu này';
    return;
  }
  $('mOk').textContent = 'Xác nhận đã duyệt';
  const K = OMR.K, src = r.omr.canvas;
  if (!src) {
    cv.width = 1050; cv.height = 1485; x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = '#555'; x.font = '32px sans-serif'; x.fillText(r.image_path ? 'Đang tải ảnh phiếu…' : 'Không có ảnh phiếu', 60, 120);
    if (r.image_path && !r.loading) {
      r.loading = true;
      store.downloadImage(r.image_path).then((b) => createImageBitmap(b)).then((bm) => { const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height; c.getContext('2d').drawImage(bm, 0, 0); r.omr.canvas = c; r.loading = false; if (cur === r) drawReview(); })
        .catch((e) => { r.loading = false; toast(e.message); });
    }
  } else { cv.width = src.width; cv.height = src.height; x.drawImage(src, 0, 0); }
  const v = versionOf(r.code), picks = picksOf(r), flagQ = new Set(r.flags.filter((f) => f.q != null).map((f) => f.q));
  const { L, circ } = paintMarks(x, r, flagQ);
  const digits = (arr, val, cols) => { for (let c = 0; c < cols; c++) { const d = val[c]; if (d === '?' || d == null) { const b = arr.find((bb) => bb.c === c && bb.d === 0); x.strokeStyle = '#f5a300'; x.lineWidth = 4; x.strokeRect((b.x - 3) * K, (b.y - 3) * K, 6 * K, 48 * K); } else circ(arr.find((bb) => bb.c === c && bb.d === +d), '#2f7cf6', null, 3, 0.6); } };
  digits(L.id, r.omr.mssv.value, OPTS.idMode === 'stt' ? 3 : 7); digits(L.code, r.omr.code.value, 3);
  renderMv(); $('mMssv').value = r.mssv; mList.innerHTML = [...ROSTER.entries()].map(([id, nm]) => `<option value="${esc(id)}">${esc(nm)}${OPTS.idMode === 'stt' && sttOf(id) ? ' · STT ' + sttOf(id) : ''}</option>`).join('');
  $('mCode').innerHTML = (v ? '' : `<option value="${esc(r.code)}">${esc(r.code)} (không hợp lệ)</option>`) + VERSIONS.map((vv) => `<option value="${vv.code}"${String(vv.code) === String(r.code) ? ' selected' : ''}>${vv.code}</option>`).join('');
  const pickRow = (q) => `<span class="pickrow" data-q="${q}">${LETTERS.map((t, k) => `<button type="button" data-k="${k}" class="${picks[q] === k ? 'on' : ''}">${t}</button>`).join('')}<button type="button" data-k="-1" class="${picks[q] == null ? 'on' : ''}" title="Để trống">–</button></span>`;
  const qFlags = r.omr.answers.map((a, i) => i).filter((i) => (['multi', 'unsure'].includes(r.omr.answers[i].state)));
  const other = r.flags.filter((f) => f.q == null);
  $('mFlags').innerHTML = other.map((f) => `<div class="flag"><span>${esc(f.text)}</span></div>`).join('')
    + qFlags.map((i) => { const a = r.omr.answers[i], fixed = r.manual[i] !== undefined; return `<div class="flag${fixed ? ' is-fixed' : ''}"><span>Câu ${i + 1}: ${a.state === 'multi' ? 'tô ' + a.marks.map((k) => LETTERS[k]).join(' + ') : 'tô mờ'}${fixed ? ' → đã chọn ' + (picks[i] == null ? 'để trống' : LETTERS[picks[i]]) : ''}</span>${pickRow(i)}</div>`; }).join('')
    || '<div class="hint">Máy đọc rõ toàn bộ phiếu, không có gì cần xem.</div>';
  $('mGrid').innerHTML = picks.map((p, i) => { const right = v && p === v.items[i].key, cls = flagQ.has(i) ? 'f' : p == null ? '' : right ? 'r' : 'w'; return `<button type="button" data-q="${i}" class="${cls}"><small>${i + 1}</small>${p == null ? '–' : LETTERS[p]}</button>`; }).join('');
  $('mEdit').hidden = editQ == null;
  if (editQ != null) $('mEdit').innerHTML = `<div class="flag is-fixed"><span>Sửa câu ${editQ + 1}${v ? ` (đáp án đúng ${LETTERS[v.items[editQ].key]})` : ''}</span>${pickRow(editQ)}</div>`;
  $('mNext').hidden = !RESULTS.some((o) => o !== r && o.status === 'warn');
}
function afterEdit() { RESULTS.forEach(evaluate); drawReview(); renderGrade(); if (cur) persistResult(cur); }
['mFlags', 'mEdit'].forEach((id) => $(id).addEventListener('click', (e) => {
  const b = e.target.closest('.pickrow button'); if (!b || !cur) return;
  const q = +b.closest('.pickrow').dataset.q, k = +b.dataset.k; cur.manual[q] = k < 0 ? null : k; afterEdit();
}));
$('mGrid').addEventListener('click', (e) => { const b = e.target.closest('[data-q]'); if (!b) return; editQ = +b.dataset.q; drawReview(); });
$('mMssv').addEventListener('change', () => { if (!cur || cur.error) return; const id = (OPTS.idMode === 'stt' && /^\d{1,3}$/.test($('mMssv').value.trim()) && STT.has(+$('mMssv').value.trim()) ? STT.get(+$('mMssv').value.trim()) : $('mMssv').value.replace(/\s+/g, '').slice(0, 24)) || cur.mssv; if (OPTS.idMode === 'stt') pickStudent(cur, id); else assign(cur, id); afterEdit(); });
$('mCode').addEventListener('change', () => { if (!cur || cur.error) return; cur.code = $('mCode').value; afterEdit(); });
$('mOk').addEventListener('click', () => {
  if (!cur) return;
  if (cur.error) { removeResult(cur); return; }
  if (/\?/.test(cur.mssv) || !versionOf(cur.code)) return toast('Cần sửa MSSV và mã đề trước khi xác nhận.');
  cur.reviewed = true; evaluate(cur); renderGrade(); persistResult(cur);
  const next = RESULTS.find((o) => o.status === 'warn'); if (next) { openReview(next.id); toast('Đã duyệt. Mở phiếu cần xem tiếp theo.'); } else { $('modal').hidden = true; toast('Đã duyệt xong tất cả phiếu cần xem.'); }
});
$('mNext').addEventListener('click', () => { const i = RESULTS.indexOf(cur), next = [...RESULTS.slice(i + 1), ...RESULTS.slice(0, i)].find((o) => o.status === 'warn'); if (next) openReview(next.id); });
$('mX').addEventListener('click', () => { $('modal').hidden = true; });
$('modal').addEventListener('click', (e) => { if (e.target === $('modal')) $('modal').hidden = true; });
const onKey = (e) => { if (e.key === 'Escape' && !$('modal').hidden) $('modal').hidden = true; };
document.addEventListener('keydown', onKey); cleanups.push(() => document.removeEventListener('keydown', onKey));

/* ---------- 4. Kho Điểm ---------- */
function analysis() {
  const S = RESULTS.filter((r) => r.score != null).map((r) => ({ r, v: versionOf(r.code), p: picksOf(r) }));
  const sorted = S.slice().sort((a, b) => b.r.score - a.r.score), g = Math.max(1, Math.round(S.length * 0.27));
  const top = new Set(sorted.slice(0, g)), bot = new Set(sorted.slice(-g));
  return BANK.map((q, qi) => {
    let ok = 0, tot = 0, okT = 0, okB = 0; const dist = [0, 0, 0, 0];
    S.forEach((s) => {
      const pos = s.v.items.findIndex((it) => it.qi === qi); if (pos < 0) return; tot++;
      const pk = s.p[pos]; if (pk == null) return;
      const orig = s.v.items[pos].perm[pk]; dist[orig]++;
      if (orig === 0) { ok++; if (top.has(s)) okT++; if (bot.has(s)) okB++; }
    });
    const p = tot ? ok / tot : 0, D = (okT - okB) / g;
    const dk = [1, 2, 3].sort((a, b) => dist[b] - dist[a])[0];
    const notes = [];
    if (p < 0.3) notes.push(['bad', 'Khó']); else if (p > 0.9) notes.push(['done', 'Dễ']);
    if (D < 0.2) notes.push(['warn', 'Phân loại kém']);
    if (tot >= 30 && [1, 2, 3].some((k) => dist[k] === 0)) notes.push(['warn', 'Đáp án nhiễu yếu']);
    if (!notes.length) notes.push(['ok', 'Tốt']);
    return { qi, q, p, D, tot, dk, dPct: tot ? dist[dk] / tot : 0, notes };
  }).filter((a) => a.tot > 0 || !S.length);
}
/* v134: Kho Điểm theo lớp — mọi bài thi đã có phiếu, chia theo từng lớp */
const khoBox = document.createElement('div'); khoBox.className = 'box kho'; $('rEmpty').before(khoBox);
const lopBox = document.createElement('div'); lopBox.className = 'box'; $('rFull').firstElementChild.after(lopBox);
const hdKho = mountKhoLop(khoBox, { toast, loadLib, saveFile, flush: () => council?.flush?.(), openClass: (cid) => { councilCid = cid; openPanel('council'); } }); // v141: điểm Phòng Hội Đồng theo lớp
let KHO = null, khoBusy = false, GUESTS = []; // GUESTS: phiếu thi ghép ca ở bài thi khác, đã chuyển về lớp mình
const guestRow = (id) => (EXAM.hdClass && EXAM.hdAsm ? GUESTS.find((g) => g.exam_id !== EXAM.id && g.cls === EXAM.hdClass && g.asm === EXAM.hdAsm && keyM(g.mssv) === keyM(id)) : null);
const guestNote = (g) => `Thi ca ${clsName(g.from)} · ${EXAMS.find((e) => e.id === g.exam_id)?.title || 'bài khác'}`;
function drawKho() {
  const here = (r) => r.exam === EXAM.id, rows = (KHO || []).filter((r) => !here(r)), mine = new Map();
  pool().forEach((r) => { const k = clsOf(r); if (!mine.has(k)) mine.set(k, []); mine.get(k).push(r); });
  mine.forEach((l, k) => { const sc = l.filter((r) => r.score != null); rows.push({ exam: EXAM.id, cls: k, n: l.length, done: sc.length, sum: sc.reduce((a, r) => a + +r.score, 0), warn: l.filter((r) => r.status === 'warn').length }); });
  const info = (r) => { const x = r.exam === EXAM.id ? { title: EXAM.title, class_name: EXAM.className } : EXAMS.find((e) => e.id === r.exam) || {}; return { ...r, title: x.title || 'Bài kiểm tra', name: r.cls ? clsName(r.cls) : r.exam === EXAM.id && EXAM.hdClass ? 'Chưa gắn lớp' : x.class_name || 'Chưa gắn lớp' }; };
  const list = rows.map(info).sort((a, b) => a.name.localeCompare(b.name, 'vi', { numeric: true }) || a.title.localeCompare(b.title, 'vi'));
  khoBox.hidden = !list.length && !!KHO;
  khoBox.innerHTML = `<h3>Điểm trắc nghiệm theo lớp <small>bấm một lớp để mở bảng điểm</small></h3><div class="kholist">${list.map((r) => `<button type="button" data-exam="${esc(r.exam || '')}" data-cls="${esc(r.cls)}" class="${here(r) && r.cls === (EXAM.hdClass || '') ? 'on' : ''}"><b>${esc(r.name)}</b><span>${esc(r.title)}</span><small>${r.done} bài có điểm${r.done ? ` · TB ${fmt(r.sum / r.done)}` : ''}${r.warn ? ` · ${r.warn} cần xem` : ''}</small></button>`).join('') || '<span class="hint">Đang tải…</span>'}</div>`;
}
async function loadKho() {
  hdKho.load(EXAM.hdClass); if (!LIVE || khoBusy) return; khoBusy = true;
  try { const rows = await store.listScores(), m = new Map(); if (!HD) await loadHD();
    rows.forEach((r) => { const k = r.exam_id + '|' + (r.cls || ''); if (!m.has(k)) m.set(k, { exam: r.exam_id, cls: r.cls || '', n: 0, done: 0, sum: 0, warn: 0 }); const g = m.get(k); g.n++; if (r.score != null) { g.done++; g.sum += +r.score; } if (r.status === 'warn') g.warn++; });
    GUESTS = rows.filter((r) => r.from && r.cls && r.from !== r.cls && r.score != null && (r.status === 'ok' || r.status === 'done')); KHO = [...m.values()]; } catch (e) { toast(e.message); KHO = KHO || []; }
  khoBusy = false; drawKho(); drawLop();
}
khoBox.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-exam]'); if (!b || busy) return; const { exam, cls } = b.dataset; if (cls) hdKho.select(cls); busy = true; lockClass(true);
  try { if (exam && exam !== EXAM.id) await loadExam(exam); if (cls !== (EXAM.hdClass || '') && (!cls || (HD || []).some((c) => c.id === cls))) await switchClass(cls); } catch (err) { toast(err.message); }
  busy = false; lockClass(false); renderReport();
});
lopBox.addEventListener('click', (e) => { const tr = e.target.closest('tr[data-id]'); if (tr) openReview(+tr.dataset.id); });
function drawLop() {
  const by = new Map(); RESULTS.forEach((r) => { if (r.error) return; const o = by.get(r.mssv); if (!o || (r.reviewed && !o.reviewed)) by.set(r.mssv, r); });
  const ids = [...new Set([...ROSTER.keys(), ...by.keys()])], stt = OPTS.idMode === 'stt'; if (stt) ids.sort((a, b) => (sttOf(a) || 1e9) - (sttOf(b) || 1e9));
  lopBox.innerHTML = `<h3>Bảng điểm lớp ${esc(EXAM.hdClass ? clsName(EXAM.hdClass) : EXAM.className)} <small>bấm một dòng để xem phiếu</small></h3><div class="tw" style="max-height:460px;overflow:auto"><table><thead><tr><th class="num">STT</th><th>MSSV</th><th>Họ tên</th><th>Mã đề</th><th class="num">Đúng</th><th class="num">Điểm</th><th>Trạng thái</th></tr></thead><tbody>${ids.map((id, i) => { const r = by.get(id), [c, t] = r ? STATUS[r.status] : ['', ''], g = r ? null : guestRow(id);
    return `<tr${r ? ` data-id="${r.id}"` : ''}><td class="num">${stt ? sttOf(id) || '–' : i + 1}</td><td class="mono">${esc(id)}</td><td>${esc(ROSTER.get(id) || 'Chưa khớp danh sách')}${r ? guestTag(r) : ''}</td><td class="mono">${r ? esc(r.code) : '–'}</td><td class="num">${r && r.correct != null ? r.correct + '/' + n() : '–'}</td><td class="num"><span class="score">${r ? fmt(r.score) : g ? fmt(g.score) : '–'}</span></td><td>${r ? `<span class="pill ${c}">${t}</span>` : g ? `<span class="hint">${esc(guestNote(g))}</span>` : '<span class="hint">Chưa có phiếu</span>'}</td></tr>`; }).join('')}</tbody></table></div>`;
}
/* ---------- v137: Phiếu trả bài — mỗi sinh viên 1 thư mục: PDF phiếu scan đã khoanh + Excel lời giải theo mã đề ---------- */
const tbBox = document.createElement('div'); tbBox.className = 'box tbx'; lopBox.after(tbBox);
const TB = { pdf: true, xls: true, text: true, note: '', miss: false };
const noLg = () => [...usedQ()].filter((i) => !tb.hasLg(BANK[i])).sort((a, b) => a - b);
function drawTraBai() {
  const U = usedQ().size, miss = noLg(), ok = U - miss.length, P = tbPlan(), hold = P.hold.length;
  tbBox.innerHTML = `<h3>Phiếu trả bài cho từng sinh viên <small>${esc(EXAM.hdClass ? clsName(EXAM.hdClass) : EXAM.className)}</small></h3>
    <div class="tbgrid"><div><b>1. Lời giải</b><p class="hint"><span class="pill ${miss.length ? 'warn' : 'ok'}">${ok}/${U} câu trong đề đã có lời giải</span></p>
      <p class="hint">Nhập file Excel có cột “Câu hỏi” và “Vì sao đúng”. Hệ thống ghép theo nội dung câu hỏi. Đề, đáp án và điểm giữ nguyên.</p>
      <div class="acts"><label class="btn sm${ok ? '' : ' pri'}"><input type="file" accept=".xlsx,.xls" data-tbfile hidden>Nhập lời giải</label><button class="btn sm" type="button" data-tbtpl>Tải file lời giải</button></div>
      ${TB.miss && miss.length ? `<p class="hint">Chưa có lời giải: câu gốc ${miss.slice(0, 20).map((i) => i + 1).join(', ')}${miss.length > 20 ? '…' : ''}.</p>` : ''}</div>
    <div><b>2. Xuất phiếu</b>
      <label class="toggle"><input type="checkbox" data-tbo="pdf"${TB.pdf ? ' checked' : ''}>PDF phiếu scan, khoanh đáp án đúng</label>
      <label class="toggle"><input type="checkbox" data-tbo="xls"${TB.xls ? ' checked' : ''}>Excel lời giải theo mã đề</label>
      <label class="toggle"><input type="checkbox" data-tbo="text"${TB.text ? ' checked' : ''}${TB.xls ? '' : ' disabled'}>Ghi cả nội dung câu hỏi và đáp án trong Excel</label>
      <div class="acts"><button class="btn sm pri" type="button" data-tbgo${P.ready.length ? '' : ' disabled'}>Xuất ${P.ready.length} sinh viên (.zip)</button></div>
      <p class="hint" data-tbnote>${esc(TB.note)}</p>${hold ? `<p class="hint"><span class="pill warn">${hold} phiếu chưa xuất</span> ${esc(P.hold.slice(0, 4).map((h) => `${h.name || h.mssv || 'Phiếu #' + h.id}: ${h.note}`).join(' · '))}${hold > 4 ? ' · …' : ''}</p>` : ''}</div></div>`;
}
/* chỉ xuất phiếu máy đọc rõ hoặc đã duyệt, đã khớp sinh viên trong lớp; mỗi sinh viên 1 phiếu */
function tbPlan(only) {
  const src = RESULTS.some((r) => !r.sim) ? RESULTS.filter((r) => !r.sim) : RESULTS, by = new Map(), hold = [];
  (only ? [only] : src).forEach((r) => {
    const nm = ROSTER.get(r.mssv) || '', why = r.error ? 'không đọc được phiếu' : r.score == null ? 'mã đề chưa hợp lệ' : r.status === 'warn' ? 'cần duyệt trước' : !nm ? 'chưa khớp danh sách lớp' : '';
    if (why) { hold.push({ id: r.id, mssv: r.mssv || '', name: nm, code: r.code, correct: r.correct, score: r.score, note: why }); return; }
    const o = by.get(r.mssv); if (!o) by.set(r.mssv, r);
    else { const drop = r.reviewed && !o.reviewed ? o : r; if (drop === o) by.set(r.mssv, r); hold.push({ id: drop.id, mssv: r.mssv, name: nm, code: drop.code, correct: drop.correct, score: drop.score, note: `trùng sinh viên, dùng phiếu #${by.get(r.mssv).id}` }); }
  });
  return { ready: [...by.values()], hold };
}
async function sheetCanvas(r) {
  let src = r.omr.canvas;
  if (!src) { if (!r.image_path) return null; const bm = await createImageBitmap(await store.downloadImage(r.image_path)); src = bm; }
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0); src.close?.(); paintMarks(x, r); return c;
}
async function tbFiles(r, opt) {
  const st = { mssv: r.mssv, name: ROSTER.get(r.mssv) || r.name || '', code: r.code, correct: r.correct, score: r.score }, exam = { title: EXAM.title, course: EXAM.course }, out = [], base = tb.folderOf(st); let noImg = false;
  if (opt.pdf) {
    const c = await sheetCanvas(r);
    if (!c) noImg = true;
    else { const pg = tb.scanPage(c, { exam, st, total: n() }), pdf = new jspdf.jsPDF({ unit: 'mm', format: 'a4', compress: true }); pdf.addImage(pg.toDataURL('image/jpeg', 0.86), 'JPEG', 0, 0, 210, 297); out.push([`${base} - Phieu cham.pdf`, pdf.output('arraybuffer')]); c.width = pg.width = 0; }
  }
  if (opt.xls) out.push([`${base} - Loi giai.xlsx`, await tb.studentBook(window.ExcelJS, { exam, st, showText: opt.text, rows: tb.answerRows({ version: versionOf(r.code), picks: picksOf(r), bank: BANK, lang: EXAM.lang || 'vi', showText: opt.text }) })]);
  return { st, base, out, noImg };
}
const tbNote = (t) => { TB.note = t; const el = tbBox.querySelector('[data-tbnote]'); if (el) el.textContent = t; };
async function exportTraBai(only) {
  if (busy) return toast('Hệ thống đang chạy việc khác, chờ xong rồi xuất.');
  const opt = { ...TB }; if (!opt.pdf && !opt.xls) return toast('Chọn ít nhất một loại file để xuất.');
  const lack = noLg(); if (opt.xls && lack.length) { TB.miss = true; drawTraBai(); return toast(`Còn ${lack.length} câu trong đề chưa có lời giải. Nhập lời giải trước, hoặc bỏ chọn Excel để chỉ xuất PDF.`); }
  const P = tbPlan(only); if (!P.ready.length) return toast(P.hold[0] ? `Chưa xuất được: ${P.hold[0].note}.` : 'Chưa có phiếu nào để xuất.');
  busy = true; lockClass(true); tbBox.querySelectorAll('button,input').forEach((b) => { b.disabled = true; });
  try {
    tbNote('Đang chuẩn bị…'); await Promise.all([loadLib('zip'), loadLib('exceljs'), opt.pdf && loadLib('jspdf')]); try { await document.fonts.ready; } catch (e) { /* bỏ qua */ }
    const z = new JSZip(), list = []; let i = 0;
    const cls = tb.safeName(EXAM.hdClass ? clsName(EXAM.hdClass) : EXAM.className), title = tb.safeName(EXAM.title);
    for (const r of P.ready) {
      tbNote(`Đang dựng ${++i}/${P.ready.length}: ${ROSTER.get(r.mssv) || r.mssv}…`);
      let f; try { f = await tbFiles(r, opt); } catch (e) { throw new Error(`Phiếu #${r.id} (${ROSTER.get(r.mssv) || r.mssv}): ${e.message}`); }
      const dir = only ? z : z.folder(f.base); f.out.forEach(([nm, d]) => dir.file(nm, d));
      list.push({ ...f.st, folder: f.out.length ? f.base : '', note: f.noImg ? 'Không có ảnh phiếu, thiếu PDF' : 'Đã xuất' }); await new Promise((ok) => setTimeout(ok));
    }
    if (!only) {
      const seen = new Set([...P.ready.map((r) => r.mssv), ...P.hold.map((h) => h.mssv)]);
      const absent = [...ROSTER].filter(([id]) => !seen.has(id)).map(([mssv, name]) => { const g = guestRow(mssv); return { mssv, name, score: g ? +g.score : null, note: g ? guestNote(g) + ' (xuất ở bài thi đó)' : 'Không có phiếu' }; });
      z.file('0 - Tong hop (chi giang vien).xlsx', await tb.summaryBook(window.ExcelJS, { title: [title, cls].filter(Boolean).join(' · '), list: [...list, ...P.hold.map((h) => ({ ...h, note: 'Chưa xuất: ' + h.note })), ...absent] }));
    }
    tbNote('Đang nén…'); const blob = await z.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 3 } });
    await saveFile(only ? `${tb.folderOf(list[0])}.zip` : `Phieu tra bai ${[cls, title].filter(Boolean).join(' - ')}.zip`, blob);
    const bad = list.filter((s) => s.note !== 'Đã xuất').length; if (!only) TB.note = `Đã xuất ${list.length} sinh viên${bad ? `, ${bad} bạn thiếu ảnh phiếu` : ''}.`; else { TB.note = ''; if (bad) toast('Phiếu này không có ảnh nên không có PDF.'); }
  } catch (e) { TB.note = 'Chưa xuất được. ' + e.message; toast(e.message); }
  busy = false; lockClass(false); drawTraBai();
}
tbBox.addEventListener('click', async (e) => {
  if (e.target.closest('[data-tbgo]')) return exportTraBai();
  if (e.target.closest('[data-tbtpl]')) { try { await loadLib('xlsx'); const ws = XLSX.utils.aoa_to_sheet(tb.loiGiaiRows(BANK, usedQ())); ws['!cols'] = [8, 60, 40, 60, 60, 20].map((wch) => ({ wch })); const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Lời giải'); await saveFile(`Loi giai ${tb.safeName(EXAM.title)}.xlsx`, XLSX.write(wb, { type: 'array', bookType: 'xlsx' })); } catch (err) { toast(err.message); } }
});
tbBox.addEventListener('change', async (e) => {
  const k = e.target.dataset.tbo; if (k) { TB[k] = e.target.checked; drawTraBai(); return; }
  if (!e.target.matches('[data-tbfile]')) return; const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (busy) return toast('Hệ thống đang chạy việc khác, chờ xong rồi nhập.');
  const id = EXAM.id;
  try {
    await loadLib('xlsx'); const wb = XLSX.read(await f.arrayBuffer()); if (EXAM.id !== id) return toast('Bài kiểm tra vừa đổi, nhập lại lời giải.');
    const got = tb.readLoiGiai(wb.SheetNames.map((name) => ({ name, rows: XLSX.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' }) })), BANK);
    if (!got) return toast('File cần có cột “Câu hỏi” và “Vì sao đúng”.');
    if (!got.hits.size) return toast(got.clash.length ? 'Đáp án đúng trong file khác với đề. Kiểm tra lại file lời giải.' : 'Không câu nào trong file trùng với đề này.');
    got.hits.forEach((g, qi) => { BANK[qi].gw = g.w; BANK[qi].gx = g.x; BANK[qi].gs = g.s; }); saveExamSoon(0); TB.miss = true;
    TB.note = [`Đã nhập lời giải cho ${got.hits.size} câu`, got.clash.length && `bỏ qua ${got.clash.length} câu vì đáp án đúng khác với đề (câu gốc ${got.clash.map((i) => i + 1).join(', ')})`, got.todo && `${got.todo} câu trong file còn đánh dấu “Cần sửa”`].filter(Boolean).join(', ') + '.';
    drawTraBai(); toast(`Đã nhập lời giải cho ${got.hits.size} câu.`);
  } catch (err) { toast('Không đọc được file: ' + err.message); }
});
{ const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.id = 'mTra'; b.textContent = 'Tải phiếu trả bài'; $('mNext').after(b); b.addEventListener('click', () => { if (cur) exportTraBai(cur); }); }
function renderReport() {
  drawKho(); drawLop(); drawTraBai();
  const S = RESULTS.filter((r) => r.score != null);
  $('rEmpty').hidden = S.length > 0; $('rFull').hidden = !S.length; if (!S.length) return;
  const sc = S.map((r) => r.score).sort((a, b) => a - b), avg = sc.reduce((a, b) => a + b, 0) / sc.length;
  const med = sc.length % 2 ? sc[(sc.length - 1) / 2] : (sc[sc.length / 2 - 1] + sc[sc.length / 2]) / 2, pass = sc.filter((x) => x >= 5).length;
  const absent = [...ROSTER.keys()].filter((id) => !S.some((r) => r.mssv === id) && !guestRow(id)).length;
  $('rSub').textContent = `${EXAM.title} · ${EXAM.course} · Lớp ${EXAM.className} · ${S.length} bài đã chấm${absent ? `, ${absent} SV trong danh sách chưa có phiếu` : ''}.`;
  $('rStats').innerHTML = `<div class="stat"><small>Điểm trung bình</small><b>${fmt(avg)}</b></div><div class="stat"><small>Trung vị</small><b>${fmt(med)}</b></div>
    <div class="stat"><small>Đạt từ 5 điểm</small><b>${Math.round(pass * 100 / sc.length)}%<em> · ${pass}/${sc.length}</em></b></div><div class="stat"><small>Cao nhất / thấp nhất</small><b>${fmt(sc[sc.length - 1])}<em> / ${fmt(sc[0])}</em></b></div>`;
  const bins = Array(11).fill(0); sc.forEach((x) => bins[Math.round(x)]++); const mx = Math.max(...bins, 1);
  $('rHist').innerHTML = bins.map((c, i) => `<div><em>${c || ''}</em><i class="${i < 5 ? 'low' : ''}" style="--h:${c / mx}"></i><span>${i}</span></div>`).join('');
  const A = analysis().filter((a) => rFilter === 'all' || a.notes.some((nn) => nn[1] !== 'Tốt'));
  const nBad = analysis().filter((a) => a.notes.some((nn) => nn[1] !== 'Tốt')).length;
  $('rSeg').innerHTML = `<button type="button" data-f="all" class="${rFilter === 'all' ? 'on' : ''}">Tất cả ${analysis().length}</button><button type="button" data-f="bad" class="${rFilter === 'bad' ? 'on' : ''}">Nên xem lại ${nBad}</button>`;
  $('rBody').innerHTML = A.map((a) => `<tr><td class="num">${a.qi + 1}</td><td class="qtext">${esc(qText(a.q))}</td>
    <td><span class="bar"><i style="width:${a.p * 100}%;background:${a.p < 0.3 ? 'var(--bad)' : a.p > 0.9 ? 'var(--info)' : 'var(--ok)'}"></i></span><span class="mono">${Math.round(a.p * 100)}%</span></td>
    <td class="num">${fmt(a.D)}</td><td class="qtext" style="min-width:180px">${esc(oText(a.q, a.dk))} <span class="hint mono">${Math.round(a.dPct * 100)}%</span></td>
    <td>${a.notes.map(([c, t]) => `<span class="pill ${c}">${t}</span>`).join(' ')}</td></tr>`).join('');
}
$('rSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (b) { rFilter = b.dataset.f; renderReport(); } });
$('xlsBtn').addEventListener('click', async () => {
  const S = RESULTS.filter((r) => r.score != null); if (!S.length) return toast('Chưa có bài nào để xuất.');
  try {
    await loadLib('xlsx');
    const byId = new Map(S.map((r) => [r.mssv, r]));
    const ids = [...new Set([...ROSTER.keys(), ...S.map((r) => r.mssv)])];
    const t1 = [['STT', 'MSSV', 'Họ tên', 'Mã đề', 'Số câu đúng', 'Điểm (thang 10)', 'Ghi chú']];
    if (OPTS.idMode === 'stt') ids.sort((a, b) => (sttOf(a) || 1e9) - (sttOf(b) || 1e9));
    ids.forEach((id, i) => { const r = byId.get(id), g = r ? null : guestRow(id); t1.push([OPTS.idMode === 'stt' ? sttOf(id) || '' : i + 1, id, ROSTER.get(id) || '', r ? +r.code : '', r ? r.correct : '', r ? r.score : g ? +g.score : '', r ? [r.status === 'done' ? 'Đã duyệt tay' : r.status === 'warn' ? 'Chưa duyệt' : '', guestOf(r) ? 'Thi ca ' + guestOf(r) : ''].filter(Boolean).join(' · ') : g ? guestNote(g) : 'Không có phiếu']); });
    const t2 = [['MSSV', 'Mã đề', ...Array.from({ length: n() }, (_, i) => 'C' + (i + 1))]];
    S.forEach((r) => t2.push([r.mssv, +r.code, ...picksOf(r).map((p) => (p == null ? '' : LETTERS[p]))]));
    const t3 = [['Câu gốc', 'Nội dung', 'Tỷ lệ đúng', 'Độ phân biệt', 'Đáp án nhiễu hút nhất', 'Nhận xét']];
    analysis().forEach((a) => t3.push([a.qi + 1, qText(a.q), Math.round(a.p * 100) / 100, Math.round(a.D * 100) / 100, oText(a.q, a.dk), a.notes.map((x) => x[1]).join(', ')]));
    const wb = XLSX.utils.book_new();
    const s1 = XLSX.utils.aoa_to_sheet(t1); s1['!cols'] = [{ wch: 5 }, { wch: 10 }, { wch: 24 }, { wch: 7 }, { wch: 11 }, { wch: 14 }, { wch: 16 }];
    XLSX.utils.book_append_sheet(wb, s1, 'Bảng điểm');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(t2), 'Chi tiết bài làm');
    const s3 = XLSX.utils.aoa_to_sheet(t3); s3['!cols'] = [{ wch: 8 }, { wch: 60 }, { wch: 10 }, { wch: 12 }, { wch: 40 }, { wch: 28 }];
    XLSX.utils.book_append_sheet(wb, s3, 'Phân tích câu');
    await saveFile(`Bang diem ${EXAM.className} ${EXAM.title}.xlsx`, XLSX.write(wb, { type: 'array', bookType: 'xlsx' }));
  } catch (e) { toast(e.message); }
});

/* ---------- 5. Kho Chứa Đề (v91) ---------- */
const vnDay = (ts) => new Date(Date.parse(ts) + 7 * 3600e3).toISOString().slice(0, 10);
const vnTime = (ts) => new Date(Date.parse(ts) + 7 * 3600e3).toISOString().slice(11, 16);
const WD = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const dayLabel = (d) => { const [y, m, dd] = d.split('-'); return `${WD[new Date(Date.UTC(+y, +m - 1, +dd)).getUTCDay()]}, ${dd}/${m}/${y}`; };
const kb = (b) => (b == null ? '' : b > 1048576 ? fmt(b / 1048576, 1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');
const KIND = { exam: 'Đề', sheet: 'Phiếu', keys: 'Đáp án' };
let arcErr = '';
async function loadArchive() {
  if (!LIVE) { ARC = []; arcErr = 'Cần kết nối Supabase để dùng Kho Chứa Đề.'; return; }
  try { ARC = await store.listArchive(); arcErr = ''; } catch (e) { ARC = []; arcErr = e.missing ? 'Kho chưa có bảng: chạy file supabase/migration_v91_ws_archive.sql trong Supabase → SQL Editor một lần.' : e.message; }
}
async function renderArchive() {
  if (ARC === null) { $('arcList').innerHTML = '<div class="empty">Đang mở kho…</div>'; await loadArchive(); renderSteps('archive'); }
  const courses = [...new Set(ARC.map((r) => r.course || '(Chưa ghi môn)'))].sort((a, b) => a.localeCompare(b, 'vi'));
  const cSel = $('arcCourse'), cur0 = cSel.value;
  cSel.innerHTML = '<option value="">Tất cả môn</option>' + courses.map((c) => `<option${c === cur0 ? ' selected' : ''}>${esc(c)}</option>`).join('');
  const fc = cSel.value, fd = $('arcDay').value;
  const rows = ARC.filter((r) => (!fc || (r.course || '(Chưa ghi môn)') === fc) && (!fd || vnDay(r.created_at) === fd));
  $('arcInfo').textContent = ARC.length ? `${rows.length} / ${ARC.length} file` : '';
  $('arcEmpty').hidden = !!rows.length;
  $('arcEmpty').textContent = arcErr || (ARC.length ? 'Không có file nào khớp bộ lọc.' : 'Kho còn trống. Vào Xưởng In Phiếu tải đề (để bật "Tự cất") hoặc bấm "Cất trọn bộ vào kho".');
  const days = new Map();
  rows.forEach((r) => { const d = vnDay(r.created_at); if (!days.has(d)) days.set(d, new Map()); const m = days.get(d), c = r.course || '(Chưa ghi môn)'; if (!m.has(c)) m.set(c, []); m.get(c).push(r); });
  $('arcList').innerHTML = [...days].map(([d, m]) => `<section class="arcday"><h3>${dayLabel(d)}<small>${[...m.values()].reduce((a, x) => a + x.length, 0)} file</small></h3>`
    + [...m].map(([c, list]) => `<div class="arccourse"><h4>${esc(c)}</h4>`
      + list.map((r) => `<div class="arcrow"><span class="kind k-${esc(r.kind)}">${KIND[r.kind] || 'File'}${r.code ? ' ' + esc(r.code) : ''}</span>`
        + `<div class="arcname"><b>${esc(r.file_name)}</b><small>${esc([r.title, r.class_name ? 'Lớp ' + r.class_name : '', r.exam_date ? 'thi ' + r.exam_date.split('-').reverse().join('/') : ''].filter(Boolean).join(' · '))}</small></div>`
        + `<span class="hint mono">${vnTime(r.created_at)} · ${kb(r.size)}</span>`
        + `<span class="arcacts"><button class="btn sm" type="button" data-get="${r.id}">Tải lại</button><button class="btn sm danger" type="button" data-del="${r.id}">Xoá</button></span></div>`).join('')
      + '</div>').join('') + '</section>').join('');
}
$('arcCourse').addEventListener('change', renderArchive);
$('arcDay').addEventListener('change', renderArchive);
$('arcClear').addEventListener('click', () => { $('arcCourse').value = ''; $('arcDay').value = ''; renderArchive(); });
$('arcRefresh').addEventListener('click', async () => { ARC = null; await renderArchive(); renderSteps('archive'); });
$('arcList').addEventListener('click', async (e) => {
  const g = e.target.closest('[data-get]'), dl = e.target.closest('[data-del]');
  const r = ARC?.find((x) => x.id === (g || dl)?.dataset.get || x.id === (g || dl)?.dataset.del); if (!r) return;
  if (g) {
    const old = g.textContent; g.disabled = true; g.textContent = 'Đang tải…';
    try { await saveFile(r.file_name, await store.downloadArchive(r.path)); } catch (err) { toast(err.message); }
    g.disabled = false; g.textContent = old;
  } else {
    arm(dl, 'Bấm lần nữa', async () => {
      try { await store.deleteArchive(r); ARC = ARC.filter((x) => x !== r); renderArchive(); renderSteps('archive'); toast('Đã xoá khỏi kho.'); } catch (err) { toast(err.message); }
    });
  }
});

// v99: Phòng Hội Đồng — dựng lần đầu khi mở trạm
let council = null, councilCid = null;
function renderCouncil() {
  const cid = councilCid; councilCid = null;
  if (council) { if (cid) council.open(cid); else council.refresh(); return; }
  council = mountCouncil(root.querySelector('[data-panel="council"]'), { toast, setSave, scroller: $('wsBody'), cid });
}
cleanups.push(() => { council?.destroy(); council = null; });
// v116: Phòng Lưu Bút — dựng lần đầu khi mở trạm
function renderYearbook() {
  if (yearbook) { yearbook.refresh(); return; }
  yearbook = mountYearbook(root.querySelector('[data-panel="yearbook"]'), { toast, setSave, loadLib, scroller: $('wsBody') });
}
cleanups.push(() => { yearbook?.destroy(); yearbook = null; });
// v122: Phòng Giáo Vụ — điểm danh; đổi hồ sơ lớp thì dựng lại Phòng Hội Đồng lần mở sau để không ghi đè
function renderGiaoVu() {
  if (giaovu) { giaovu.refresh(); return; }
  giaovu = mountGiaoVu(root.querySelector('[data-panel="giaovu"]'), { toast, setSave, scroller: $('wsBody'), openPanel, onGradebook: () => { council?.destroy(); council = null; } });
}
cleanups.push(() => { giaovu?.destroy(); giaovu = null; });
// v127: Hội Trường Tốt Nghiệp — tạo lớp mới thì dựng lại Phòng Hội Đồng / Giáo Vụ lần mở sau
function renderGradHall() {
  if (gradhall) { gradhall.refresh(); return; }
  gradhall = mountGradHall(root.querySelector('[data-panel="gradhall"]'), { toast, setSave, scroller: $('wsBody'), onGradebook: () => { council?.destroy(); council = null; giaovu?.destroy(); giaovu = null; } });
}
cleanups.push(() => { gradhall?.destroy(); gradhall = null; });
const RENDER = { bank: renderBank, print: renderPrint, grade: () => { renderGrade(); refreshHD(); }, report: () => { renderReport(); loadKho(); }, archive: renderArchive, council: renderCouncil, yearbook: renderYearbook, giaovu: renderGiaoVu, gradhall: renderGradHall };

/* ---------- lưu Supabase ---------- */
let saveT = null;
function setSave(t, err) { const el = $('saveState'); if (!el) return; el.textContent = t || ''; el.classList.toggle('err', !!err); }
function examToRow() {
  return {
    id: EXAM.id, title: EXAM.title, course: EXAM.course, class_name: EXAM.className, exam_date: EXAM.date || null, minutes: EXAM.minutes,
    codes: EXAM.versions, seed: EXAM.seed, shuffle_q: OPTS.shuffleQ, shuffle_o: OPTS.shuffleO,
    bank: BANK, versions: VERSIONS.map((v, vi) => ({ ...v, byClass: vi ? undefined : keepState(), lang: EXAM.lang || 'vi', sheet: sheetN(), print: printOpts(EXAM), idMode: OPTS.idMode, note: EXAM.note ?? null, noteEn: EXAM.noteEn ?? null, hdClass: EXAM.hdClass || null, hdAsm: EXAM.hdAsm || null, sttSrc: EXAM.sttSrc || null })), roster: rosterRows(),
  };
}
function examFromRow(row) {
  EXAM = {
    id: row.id, title: row.title || 'Bài kiểm tra', course: row.course || '', className: row.class_name || '', date: row.exam_date || '',
    minutes: row.minutes || 45, versions: row.codes?.length ? row.codes : [101, 102, 103, 104], seed: row.seed ?? 2026,
    lang: (Array.isArray(row.versions) && row.versions[0]?.lang) || 'vi',
    hdClass: (Array.isArray(row.versions) && row.versions[0]?.hdClass) || null, hdAsm: (Array.isArray(row.versions) && row.versions[0]?.hdAsm) || null, // v126: lớp + cột điểm Phòng Hội Đồng
    sttSrc: (Array.isArray(row.versions) && row.versions[0]?.sttSrc) || null, // v133: STT đánh theo lớp / tên / MSSV / file
    byClass: { ...((Array.isArray(row.versions) && row.versions[0]?.byClass) || {}) }, // v134: danh sách, STT, cột điểm riêng từng lớp
    print: (Array.isArray(row.versions) && row.versions[0]?.print) || null,
    note: Array.isArray(row.versions) && row.versions[0]?.note != null ? row.versions[0].note : null, noteEn: Array.isArray(row.versions) && row.versions[0]?.noteEn != null ? row.versions[0].noteEn : null, // v114: bố cục / cỡ chữ / font đề // v108: ngôn ngữ đề lưu kèm trong versions (không cần thêm cột)
  };
  OPTS.shuffleQ = row.shuffle_q !== false; OPTS.shuffleO = row.shuffle_o !== false;
  BANK = Array.isArray(row.bank) && row.bank.length ? row.bank : SAMPLE_BANK.map((q) => ({ q: q.q, o: q.o.slice() }));
  const okV = Array.isArray(row.versions) && row.versions.length && row.versions[0].items?.length && row.versions.every((v) => v.items?.length === row.versions[0].items.length && v.items.every((it) => it.qi < BANK.length));
  OPTS.count = okV && row.versions[0].items.length < BANK.length ? row.versions[0].items.length : 0; OPTS.pickEach = okV && row.versions[0].pick === 'each';
  OPTS.sheet60 = okV && row.versions[0].sheet === SHEET.maxQ && row.versions[0].items.length < SHEET.maxQ;
  VERSIONS = okV ? row.versions : makeVersions(BANK, EXAM.versions, EXAM.seed, OPTS);
  ROSTER = new Map(Array.isArray(row.roster) ? row.roster.map((e) => [e[0], e[1]]) : []); rebuildStt(Array.isArray(row.roster) ? row.roster : []); rosterSample = false; enEdit = -1;
  OPTS.idMode = Array.isArray(row.versions) && row.versions[0]?.idMode === 'stt' ? 'stt' : 'mssv';
}
function saveExamSoon(delay = 700) {
  if (!LIVE || !EXAM.id) return;
  clearTimeout(saveT); setSave('Đang lưu…');
  const row = examToRow();
  saveT = setTimeout(async () => {
    try { await store.saveExam(row); setSave('Đã lưu'); } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
  }, delay);
}
/* v124: vị trí ô sau khi máy dò lệch — lưu gọn (độ lệch từng nhóm) để mở lại phiếu vẫn vẽ đúng chỗ */
function adjPack(adj) {
  const L = sheetLayout(sheetN()), r2 = (v) => Math.round(v * 100) / 100;
  const off = (a, b) => (a && b ? [r2(a.x - b.x), r2(a.y - b.y)] : [0, 0]);
  return { i: off(adj.id[0], L.id[0]), c: off(adj.code[0], L.code[0]), q: adj.q.map((o, i) => off(o && o[0], L.q[i] && L.q[i].opts[0])) };
}
function adjUnpack(j) {
  const L = sheetLayout(sheetN()), mv = (b, o) => ({ ...b, x: b.x + (o?.[0] || 0), y: b.y + (o?.[1] || 0) });
  return { id: L.id.map((b) => mv(b, j.i)), code: L.code.map((b) => mv(b, j.c)), q: L.q.map((q, i) => q.opts.map((b) => mv(b, j.q?.[i]))) };
}
function resultRow(r) {
  return {
    id: r.uuid, exam_id: r.exam_id || EXAM.id, label: r.label || '', mssv: r.mssv || null, code: r.code || null,
    answers: r.omr ? { a: r.omr.answers.map((a) => ({ s: a.state, p: a.pick ?? null, m: a.marks || null })), m: r.omr.mssv.value, c: r.omr.code.value, ...(r.omr.adj ? { j: adjPack(r.omr.adj) } : {}) } : null,
    manual: r.manual || {}, reviewed: !!r.reviewed, correct: r.correct ?? null, score: r.score ?? null, status: r.status || null,
    error: r.error || null, thumb: r.thumb || null, image_path: r.image_path || null, ms: r.ms ? Math.round(r.ms) : null,
  };
}
function resultFromRow(row) {
  const res = { id: ++seq, uuid: row.id, exam_id: row.exam_id, label: row.label, thumb: row.thumb, ms: row.ms, manual: row.manual || {}, reviewed: !!row.reviewed, at: Date.parse(row.created_at) || 0, image_path: row.image_path, mssv: row.mssv || '', code: row.code || '', correct: row.correct ?? null, score: row.score == null ? null : +row.score, status: row.status || null, flags: [] };
  if (row.error || !row.answers) res.error = row.error || 'Không đọc được phiếu.';
  else res.omr = { answers: row.answers.a.map((a) => ({ state: a.s, pick: a.p, marks: a.m || [] })), mssv: { value: row.answers.m }, code: { value: row.answers.c }, canvas: null, adj: row.answers.j ? adjUnpack(row.answers.j) : null };
  return res;
}
const persistT = new Map();
function persistResult(r) {
  if (!LIVE || !r || r.sim) return;
  clearTimeout(persistT.get(r.uuid)); setSave('Đang lưu…'); if (clsOf(r) === (EXAM.hdClass || '')) syncDirty = true;
  const row = resultRow(r);
  persistT.set(r.uuid, setTimeout(async () => {
    try { await store.saveResult(row); setSave('Đã lưu'); syncSoon(); } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
  }, 500));
}
// nút xoá: bấm lần đầu đổi thành "Bấm lần nữa…", bấm lần hai mới xoá
function arm(btn, label, fn) {
  if (btn.classList.contains('arm')) { btn.classList.remove('arm'); btn.textContent = btn.dataset.orig; fn(); return; }
  btn.dataset.orig = btn.textContent; btn.textContent = label; btn.classList.add('arm');
  setTimeout(() => { if (btn.classList.contains('arm')) { btn.classList.remove('arm'); btn.textContent = btn.dataset.orig; } }, 4000);
}
async function removeResult(r) {
  RESULTS = RESULTS.filter((o) => o !== r); RESULTS.forEach(evaluate);
  $('modal').hidden = true; renderGrade();
  if (LIVE && !r.sim) { try { await store.deleteResult({ id: r.uuid, image_path: r.image_path }); setSave('Đã lưu'); } catch (e) { toast(e.message); } }
}
$('mDel').addEventListener('click', (e) => { if (cur) arm(e.currentTarget, 'Bấm lần nữa để xoá', () => removeResult(cur)); });
$('clearAll').addEventListener('click', (e) => arm(e.currentTarget, `Bấm lần nữa để xoá ${RESULTS.length} phiếu`, async () => {
  const gone = RESULTS.filter((r) => !r.sim), only = !OTHERS.length; RESULTS = []; renderGrade(); setProg(0, 0, '');
  if (LIVE) { try { if (only) await store.deleteAllResults(EXAM.id); else for (const r of gone) await store.deleteResult({ id: r.uuid, image_path: r.image_path }); setSave('Đã lưu'); toast(only ? 'Đã xoá tất cả phiếu của bài này.' : `Đã xoá ${gone.length} phiếu của lớp đang mở, các lớp khác giữ nguyên.`); } catch (err) { toast(err.message); } }
}));

/* ---------- chọn / tạo / xoá bài kiểm tra ---------- */
function renderExamSel() {
  const sel = $('examSel'); if (!sel) return;
  const list = EXAMS.some((x) => x.id === EXAM.id) ? EXAMS : [{ id: EXAM.id || 'local', title: EXAM.title, class_name: EXAM.className }, ...EXAMS];
  sel.innerHTML = list.map((x) => `<option value="${esc(x.id)}"${x.id === (EXAM.id || 'local') ? ' selected' : ''}>${esc(x.id === EXAM.id ? EXAM.title : x.title)} · ${esc(x.id === EXAM.id ? EXAM.className : x.class_name || '')}</option>`).join('');
  sel.disabled = !LIVE || busy;
}
async function refreshExams() { if (LIVE) { EXAMS = await store.listExams(); } renderExamSel(); }
async function loadExam(id) {
  if (EXAM.id) await flushSync();
  setSave('Đang tải…');
  const row = await store.getExam(id);
  examFromRow(row); hdInfo = ''; clearTimeout(syncT);
  if (EXAM.hdClass) { await loadHD(); const c = hdCls(); if (c) rosterFromClass(c, true); } else if (!HD) loadHD().then(renderHdLink);
  MOVED = new Map(); sttOpen = false;
  RESULTS = []; seq = 0; cur = null; pv = 'sheet'; $('modal').hidden = true; $('simNote').hidden = true; setProg(0, 0, '');
  OTHERS = []; const all = (await store.listResults(id)).map(resultFromRow);
  // phiếu chấm trước v134 chưa ghi lớp: gắn vào lớp mà bài thi đang chọn
  const old = EXAM.hdClass ? all.filter((r) => !clsOf(r)) : []; old.forEach((r) => setCls(r, EXAM.hdClass));
  showClass(all); RESULTS.forEach(evaluate); old.forEach((r) => persistResult(r));
  renderExamSel(); rosterText(); setSave('Đã lưu');
  const open = [...qa('[data-panel]')].find((p) => !p.hidden); if (open && !$('ws').hidden) RENDER[open.dataset.panel]();
}
$('examSel').addEventListener('change', async (e) => {
  if (busy) { renderExamSel(); return toast('Đang chấm dở, chờ xong rồi đổi bài.'); }
  try { await loadExam(e.target.value); toast('Đã mở ' + EXAM.title); } catch (err) { toast(err.message); }
});
$('examNew').addEventListener('click', async () => {
  if (!LIVE) return toast('Cần kết nối Supabase để tạo nhiều bài kiểm tra.');
  try {
    const row = { title: 'Bài kiểm tra mới', course: EXAM.course, class_name: '', exam_date: null, minutes: EXAM.minutes, codes: [101, 102, 103, 104], seed: Math.floor(Math.random() * 90000) + 1000, shuffle_q: true, shuffle_o: true, bank: BANK, versions: [], roster: [] };
    row.versions = makeVersions(BANK, row.codes, row.seed, OPTS);
    const id = await store.saveExam(row); await refreshExams(); await loadExam(id);
    toast('Đã tạo bài mới (chép ngân hàng câu hỏi hiện tại). Đổi tên, nhập câu hỏi và danh sách lớp nhé.');
    $('fTitle').focus();
  } catch (e) { toast(e.message); }
});
$('examDel').addEventListener('click', (e) => {
  if (!LIVE) return;
  arm(e.currentTarget, 'Bấm lần nữa: xoá bài + toàn bộ phiếu', async () => {
    try {
      await store.deleteExam(EXAM.id); await refreshExams();
      if (!EXAMS.length) { const id = await store.saveExam(sampleRow()); await refreshExams(); await loadExam(id); } else await loadExam(EXAMS[0].id);
      toast('Đã xoá bài kiểm tra.');
    } catch (err) { toast(err.message); }
  });
});
function sampleRow() {
  const bank = SAMPLE_BANK.map((q) => ({ q: q.q, o: q.o.slice() }));
  return {
    title: SAMPLE_EXAM.title + ' (mẫu)', course: SAMPLE_EXAM.course, class_name: SAMPLE_EXAM.className, exam_date: SAMPLE_EXAM.date, minutes: SAMPLE_EXAM.minutes,
    codes: SAMPLE_EXAM.versions, seed: SAMPLE_EXAM.seed, shuffle_q: true, shuffle_o: true, bank,
    versions: makeVersions(bank, SAMPLE_EXAM.versions, SAMPLE_EXAM.seed, { shuffleQ: true, shuffleO: true }), roster: SAMPLE_ROSTER,
  };
}

/* ---------- khởi động ---------- */
rosterText();
city = createWorkCity($('city'), { onSelect: (id) => selectDistrict(id, true) });
(async () => {
  if (!store.wsReady()) { setSave('Chưa nối Supabase', true); renderExamSel(); return; }
  try {
    EXAMS = await store.listExams();
    if (!EXAMS.length) { await store.saveExam(sampleRow()); EXAMS = await store.listExams(); }
    LIVE = true;
    await loadExam(EXAMS[0].id);
  } catch (e) {
    LIVE = false; setSave(e.missing ? 'Chưa có bảng' : 'Lỗi tải', true); renderExamSel();
    toast(e.missing ? 'Chưa chạy migration_v88_workstation.sql trên Supabase, đang dùng bản tạm (không lưu).' : e.message);
  }
  const h = (location.hash || '').slice(1); if (RENDER[h]) openPanel(h);
})();

return () => {
  clearTimeout(saveT); persistT.forEach((t) => clearTimeout(t));
  cleanups.forEach((f) => f());
  city?.destroy?.();
  host.innerHTML = '';
};
}
