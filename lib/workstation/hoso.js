// v144: HỒ SƠ ĐẦY ĐỦ — gom phiếu điểm học phần, phiếu chấm thuyết trình, bài trắc nghiệm đã chấm và điểm danh
// của từng sinh viên vào một file .zip (mỗi bạn một thư mục) + bảng tổng hợp cho giảng viên.
// Chỉ đọc dữ liệu, không ghi gì lên Supabase và không đụng tới bài thi đang mở ở Phòng Chấm Thi.
import { SHEET, esc, makeVersions } from './engine';
import * as store from './store';
import * as dd from './diemdanh';
import * as tb from './trabai';
import { classStt, keyId } from './stt';

const tick = () => new Promise((ok) => setTimeout(ok));
const vn = (x) => (x == null || isNaN(x) ? '–' : String(Math.round(x * 100) / 100).replace('.', ','));

/* ---------- trắc nghiệm: dựng lại bài thi từ dòng ws_exams, cùng quy tắc với Phòng Chấm Thi (controller.js) ---------- */
export function examOf(row) {
  const bank = Array.isArray(row.bank) ? row.bank : [], V = Array.isArray(row.versions) ? row.versions : [], v0 = V[0];
  const ok = !!v0?.items?.length && V.every((v) => v.items?.length === v0.items.length && v.items.every((it) => it.qi < bank.length));
  const versions = ok ? V : bank.length ? makeVersions(bank, row.codes?.length ? row.codes : [101, 102, 103, 104], row.seed ?? 2026, { shuffleQ: row.shuffle_q !== false, shuffleO: row.shuffle_o !== false, count: 0, pickEach: false }) : [];
  const total = versions[0]?.items.length || 0, used = new Set(versions.flatMap((v) => v.items.map((it) => it.qi)));
  return { id: row.id, title: row.title || 'Bài kiểm tra', course: row.course || '', lang: v0?.lang || 'vi', bank, versions, total,
    sheetN: ok && v0.sheet === SHEET.maxQ && total < SHEET.maxQ ? SHEET.maxQ : total, hasLg: used.size > 0 && [...used].every((i) => tb.hasLg(bank[i])) };
}
const picksOf = (r) => r.answers.a.map((a, i) => (r.manual?.[i] !== undefined ? r.manual[i] : ['ok', 'light', 'erased'].includes(a.s) ? a.p ?? null : null));
const whyHold = (r, v) => (r.error || !r.answers ? 'máy không đọc được phiếu' : !v ? 'mã đề chưa hợp lệ' : r.status === 'warn' ? 'phiếu cần duyệt trước' : '');

/* mọi phiếu trắc nghiệm của lớp: [{ E, by: Map(mã SV → phiếu dùng được), hold: Map(mã SV → lý do), stray }] */
async function loadExams(gid, ids) {
  const [scores, links] = await Promise.all([store.listScores(), store.listExamLinks()]), link = new Map(links.map((x) => [x.id, x]));
  const m = new Map(); // phiếu chấm trước v134 chưa ghi lớp thì theo lớp mà bài thi đang chọn
  scores.forEach((r) => { if ((r.cls || link.get(r.exam_id)?.hdClass || '') !== gid) return; if (!m.has(r.exam_id)) m.set(r.exam_id, []); m.get(r.exam_id).push(r.id); });
  const out = [];
  for (const [examId, rids] of m) {
    const E = examOf(await store.getExam(examId)), rows = await store.getResults(rids), by = new Map(), hold = new Map(); let stray = 0;
    rows.forEach((r) => {
      const k = keyId(r.mssv); if (!k || !ids.has(k)) { stray++; return; }
      const v = E.versions.find((x) => String(x.code) === String(r.code)), why = whyHold(r, v); if (why) { hold.set(k, why); return; }
      const o = by.get(k); if (!o || (r.reviewed && !o.reviewed)) by.set(k, r);
    });
    out.push({ E, by, hold, stray, date: link.get(examId)?.exam_date || '' });
  }
  out.sort((a, b) => a.date.localeCompare(b.date) || a.E.title.localeCompare(b.E.title, 'vi', { numeric: true }));
  const seen = new Map(); out.forEach((x) => { const t = tb.safeName(x.E.title).slice(0, 60) || 'Bai kiem tra', n = (seen.get(t) || 0) + 1; seen.set(t, n); x.file = n > 1 ? `${t} (${n})` : t; });
  return out;
}
/* phiếu scan đã khoanh + Excel lời giải của một bạn trong một bài thi */
async function examFiles({ E, by, file }, s, libs) {
  const r = by.get(keyId(s.mssv)), v = E.versions.find((x) => String(x.code) === String(r.code)), picks = picksOf(r), out = []; let note = '';
  const correct = picks.filter((p, i) => p != null && p === v.items[i]?.key).length, score = Math.round(correct * 1000 / E.total) / 100;
  const st = { mssv: s.mssv, name: s.name, code: r.code, correct, score }, exam = { title: E.title, course: E.course };
  if (r.image_path) try {
    const bm = await createImageBitmap(await store.downloadImage(r.image_path)), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = bm.width; c.height = bm.height; x.drawImage(bm, 0, 0); bm.close?.();
    tb.drawMarks(x, { sheetN: E.sheetN, total: E.total, v, picks, adj: r.answers.j ? tb.adjUnpack(r.answers.j, E.sheetN) : null });
    const pg = tb.scanPage(c, { exam, st, total: E.total }); out.push([`3 - Trac nghiem ${file}.pdf`, toPdf([pg.toDataURL('image/jpeg', 0.86)], libs)]); c.width = pg.width = 0;
  } catch (e) { note = 'không tải được ảnh phiếu'; } else note = 'không có ảnh phiếu';
  if (E.hasLg) out.push([`3 - Trac nghiem ${file} - Loi giai.xlsx`, await tb.studentBook(libs.ExcelJS, { exam, st, rows: tb.answerRows({ version: v, picks, bank: E.bank, lang: E.lang }) })]);
  return { out, note, st };
}

/* ---------- điểm danh ---------- */
const DDN = { C: 'Có mặt', T: 'Trễ', V: 'Vắng', P: 'Có phép' };
export function ddSheetHTML(c, s, D) {
  const o = D.opt, mm = D.mm[s.id] || {}, t = dd.stats(o, mm), no = (k) => (mm[k]?.cg ? DDN[mm[k].cg] : mm[k]?.dg ? '' : '<span style="color:#888">Chưa điểm danh</span>');
  return `<div class="sheet"><h1>TÓM TẮT ĐIỂM DANH</h1><div class="sub">Môn: ${esc(c.course)} · Lớp: ${esc(c.name)}${c.term ? ' · ' + esc(c.term) : ''}</div>
  <div class="info"><div><span>Họ tên:</span> <b>${esc(s.name)}</b></div><div><span>MSSV:</span> ${esc(s.mssv)}</div></div>
  <table><thead><tr><th class="c">Đã điểm danh</th><th class="c">Có mặt đúng giờ</th>${o.late || t.T ? '<th class="c">Trễ</th>' : ''}<th class="c">Vắng</th><th class="c">Có phép</th><th class="c">Chuyên cần</th>${o.early ? '<th class="c">Đủ đầu giờ</th><th class="c">Điểm cộng</th>' : ''}</tr></thead>
  <tbody><tr><td class="c">${t.rec}/${D.sessions.length} buổi</td><td class="c"><b>${t.C}</b></td>${o.late || t.T ? `<td class="c"><b>${t.T}</b></td>` : ''}<td class="c"><b>${t.V}</b></td><td class="c"><b>${t.P}</b></td><td class="c"><b>${t.rec ? t.rate + '%' : '–'}</b></td>${o.early ? `<td class="c">${t.E}</td><td class="c">${t.rec ? vn(t.bonus) : '–'}</td>` : ''}</tr></tbody></table>
  <table class="mt" style="margin-top:12px"><thead><tr><th class="c" style="width:60px">Buổi</th><th class="c" style="width:130px">Ngày</th><th>Điểm danh</th>${o.early ? '<th class="c" style="width:90px">Đầu giờ</th>' : ''}</tr></thead>
  <tbody>${D.sessions.map((d, k) => `<tr><td class="c">${k + 1}</td><td class="c">${dd.wday(d)} ${d ? d.split('-').reverse().join('/') : ''}</td><td>${no(k)}</td>${o.early ? `<td class="c">${mm[k]?.dg ? 'Có' : ''}</td>` : ''}</tr>`).join('')}</tbody></table></div>`;
}

/* ---------- HTML phiếu → trang PDF ---------- */
function toPdf(pages, { jsPDF }) {
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  pages.forEach((p, i) => { if (i) pdf.addPage(); pdf.addImage(p, 'JPEG', 0, 0, 210, 297); });
  return pdf.output('arraybuffer');
}
/* chụp một phiếu .sheet trong khung ẩn; phiếu dài hơn một trang thì ngắt giữa hai dòng bảng, không cắt ngang chữ */
async function shoot(stage, html, libs) {
  stage.innerHTML = html; const el = stage.firstElementChild; await document.fonts.ready;
  const box = el.getBoundingClientRect(), W = box.width, H = W * 297 / 210, M = W * 12 / 210, K = 2;
  const c = await libs.html2canvas(el, { scale: K, backgroundColor: '#ffffff', logging: false, ignoreElements: (x) => x.parentElement === document.body && x !== stage });
  const glued = (x) => { // không ngắt ngay sau dòng tiêu đề bảng / tiêu đề phần
    if (x.tagName === 'TABLE') return x.previousElementSibling?.tagName === 'P'; if (x.tagName !== 'TR') return false; if (x.closest('thead')) return true;
    const p = x.previousElementSibling; return p ? p.matches('.hrow') || !!p.querySelector('.sec') : x.parentElement.tagName === 'TBODY'; };
  const cuts = [...el.querySelectorAll('tr,.cm,.sign,table,.rbs')].filter((x) => !glued(x)).map((x) => x.getBoundingClientRect().top - box.top).sort((a, b) => a - b), out = [];
  for (let y = 0, first = true; y < box.height - 1; first = false) {
    const top = first ? 0 : M, room = H - top; let end = box.height;
    if (box.height - y > room + 2) { const lim = y + room - M, cut = cuts.filter((v) => v > y + 40 && v <= lim).pop(); end = cut ?? lim; }
    const pg = document.createElement('canvas'), x = pg.getContext('2d'), h = Math.min(end - y, room); pg.width = Math.round(W * K); pg.height = Math.round(H * K);
    x.fillStyle = '#fff'; x.fillRect(0, 0, pg.width, pg.height); x.drawImage(c, 0, y * K, W * K, h * K, 0, top * K, W * K, h * K);
    out.push(pg.toDataURL('image/jpeg', 0.9)); pg.width = 0; y = end;
  }
  c.width = 0; stage.innerHTML = ''; return out;
}

/* ---------- xuất ----------
   c: lớp; list: sinh viên cần xuất; opt: { rec, rub, grp, exam, att }; calc + html: hàm tính điểm và dựng phiếu của Phòng Hội Đồng.
   Trả về { blob, rows, notes }: rows = tình trạng từng bạn, notes = ghi chú chung cả lớp. */
export async function buildHoso({ c, list, opt, live, calc, html, groups, stage, loadLib, say, alive, single }) {
  say('Đang chuẩn bị…'); const notes = [];
  await Promise.all(['zip', 'jspdf', 'h2c', 'exceljs'].map(loadLib));
  const libs = { jsPDF: window.jspdf.jsPDF, html2canvas: window.html2canvas, ExcelJS: window.ExcelJS };
  try { await Promise.all(['400', '600', '700'].map((w) => document.fonts.load(`${w} 16px "Be Vietnam Pro"`, 'Điểm ở'))); } catch (e) { /* dùng font dự phòng */ }
  const ids = new Map(); c.students.forEach((s) => { const k = keyId(s.mssv); if (k) ids.set(k, (ids.get(k) || 0) + 1); });
  let exams = [], D = null;
  if (opt.exam) {
    if (!live) notes.push('Trắc nghiệm: cần kết nối Supabase');
    else { say('Đang đọc bài trắc nghiệm…'); exams = await loadExams(c.id, ids); if (!exams.length) notes.push('Lớp chưa có phiếu trắc nghiệm nào');
      exams.forEach((x) => { if (x.stray && !single) notes.push(`${x.E.title}: ${x.stray} phiếu chưa khớp sinh viên nào trong lớp`); if (x.by.size && !x.E.hasLg) notes.push(`${x.E.title}: chưa nhập đủ lời giải nên không kèm file lời giải`); }); }
  }
  if (opt.att) {
    if (!live) notes.push('Điểm danh: cần kết nối Supabase');
    else { say('Đang đọc điểm danh…'); D = await dd.loadForHoso(c.id); if (!D) notes.push('Lớp chưa bật điểm danh ở Phòng Giáo Vụ'); }
  }
  const zip = new window.JSZip(), rubs = c.asm.filter((A) => A.type === 'rubric'), grpCache = new Map(), rows = [], dirs = new Set(), stt = new Map(classStt(c.students).map((k, i) => [c.students[i].id, k])), gl = groups(c);
  const pdfOf = async (h) => toPdf(await shoot(stage, h, libs), libs), nameA = (A) => tb.safeName(A.short || A.name).slice(0, 40) || 'cot';
  const nmA = new Map(); rubs.forEach((A) => { let n = nameA(A), i = 2; while ([...nmA.values()].includes(n)) n = `${nameA(A)} (${i++})`; nmA.set(A.id, n); });
  let i = 0;
  for (const s of list) {
    say(`Đang dựng ${++i}/${list.length}: ${s.name}…`); if (!alive()) return null;
    let dir = tb.folderOf(s); for (let k = 2, b = dir; dirs.has(dir); k++) dir = `${b} (${k})`; dirs.add(dir);
    const F = zip.folder(dir), R = calc.record(c, s), miss = [], have = [], ex = [];
    R.parts.forEach((p) => { if (p.A.type !== 'rubric' && p.b == null) miss.push(`${p.A.short || p.A.name} chưa có điểm`); });
    if (opt.rec) { F.file('1 - Phieu diem hoc phan.pdf', await pdfOf(html.rec(c, s))); have.push('Phiếu điểm'); }
    for (const A of rubs) {
      const X = calc.mk(c, A), r = calc.result(X, s), nm = A.short || A.name;
      if (!r.filled) { miss.push(`${nm} chưa chấm`); continue; } if (!r.done) miss.push(`${nm} chấm chưa đủ`);
      if (opt.rub) { F.file(`2 - Phieu cham ${nmA.get(A.id)}.pdf`, await pdfOf(html.sheet(X, s))); have.push(`Phiếu chấm ${nm}`); }
      const g = opt.grp && gl.find((x) => !x.solo && x.members.includes(s));
      if (g) { const k = A.id + '|' + g.key; if (!grpCache.has(k)) grpCache.set(k, await pdfOf(html.group(X, g))); F.file(`2 - Phieu nhom ${nmA.get(A.id)}.pdf`, grpCache.get(k)); have.push(`Phiếu nhóm ${nm}`); }
    }
    for (const x of exams) {
      const k = keyId(s.mssv);
      if (!k || ids.get(k) > 1) { miss.push(`${x.E.title}: ${k ? 'MSSV bị trùng trong lớp' : 'chưa có MSSV'}`); continue; }
      if (!x.by.has(k)) { miss.push(`${x.E.title}: ${x.hold.get(k) || 'không có phiếu'}`); continue; }
      const f = await examFiles(x, s, libs); f.out.forEach(([n, d]) => F.file(n, d)); ex.push(`${x.E.title}: ${vn(f.st.score)}`);
      if (f.out.length) have.push(x.E.title); if (f.note) miss.push(`${x.E.title}: ${f.note}`);
    }
    let att = ''; if (D) { const t = dd.stats(D.opt, D.mm[s.id]); att = `${t.present}/${t.rec} buổi`; F.file('4 - Diem danh.pdf', await pdfOf(ddSheetHTML(c, s, D))); have.push('Điểm danh'); }
    if (!have.length) { zip.remove(dir); dir = ''; }
    rows.push({ stt: stt.get(s.id), s, R, have, miss, ex, att, dir }); await tick();
  }
  if (!rows.some((r) => r.dir)) throw new Error('Chưa có phiếu nào để xuất với các mục đã chọn.');
  if (!single) zip.file('0 - Tong hop (chi giang vien).xlsx', await summary(libs.ExcelJS, c, rows, notes));
  say('Đang nén…'); if (!alive()) return null;
  return { blob: await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 3 } }), rows, notes };
}
async function summary(ExcelJS, c, rows, notes) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Tổng hợp', { views: [{ state: 'frozen', ySplit: 4, showGridLines: false }] });
  ws.getCell('A1').value = `Hồ sơ đầy đủ · ${[c.course, c.name, c.term].filter(Boolean).join(' · ')} · chỉ dành cho giảng viên, không gửi sinh viên`; ws.getCell('A1').font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FF1F3864' } };
  ws.getCell('A2').value = notes.length ? 'Ghi chú: ' + notes.join('. ') + '.' : 'Dòng tô vàng là bạn còn thiếu điểm hoặc phiếu.'; ws.getCell('A2').font = { name: 'Arial', size: 10, color: { argb: 'FF595959' } };
  const A = c.asm, heads = ['STT', 'MSSV', 'Họ tên', 'Nhóm', ...A.map((x) => `${x.short || x.name} (${x.weight}%)`), 'Tổng kết', 'Xếp loại', 'Trắc nghiệm', 'Điểm danh', 'Đã xuất', 'Còn thiếu'], n0 = 4, n1 = n0 + A.length + 2;
  tb.table(ws, 4, heads, [6, 14, 28, 12, ...A.map(() => 11), 10, 9, 28, 13, 40, 46],
    rows.map((r) => [r.stt, r.s.mssv, r.s.name, r.s.group || '', ...r.R.parts.map((p) => p.v ?? ''), r.R.total ?? '', r.R.letter || '', r.ex.join('\n'), r.att, r.have.join(', '), r.miss.join('\n')]),
    (k, i) => ({ mid: i === 0 || (i >= n0 && i < n1) || i === n1 + 1, b: i === n1 - 2, f: rows[k].miss.length ? 'FFF2CC' : null }));
  return wb.xlsx.writeBuffer();
}
