// v137: PHIẾU TRẢ BÀI — đọc file lời giải, dựng Excel lời giải và trang phiếu scan cho từng sinh viên.
// Lời giải lưu ngay trong từng câu của ngân hàng (ws_exams.bank): gw = vì sao đúng, gx = vì sao các lựa chọn khác sai, gs = xem lại slide.
import { LETTERS, OMR, sheetLayout } from './engine';

const norm = (s) => String(s ?? '').normalize('NFC').toLowerCase().replace(/[“”„"'‘’`]/g, '').replace(/\s+/g, ' ').trim().replace(/[\s.:?!…]+$/, '');
const lines = (s) => { const t = String(s ?? ''); return [t, ...t.split(/\r?\n/)].map(norm).filter(Boolean); };
const str = (s) => String(s ?? '').trim();
export const hasLg = (q) => !!str(q?.gw);

const HEAD = { q: /^(câu hỏi|question|nội dung)/, a: /^(đáp án đúng|correct answer)/, w: /^vì sao đúng/, x: /^vì sao (các )?(lựa chọn|đáp án)/, s: /^(xem lại slide|slide)/, d: /^(anh duyệt|duyệt)/ };
function headOf(rows) {
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const m = {}; (rows[i] || []).forEach((c, j) => { const t = norm(c); for (const k in HEAD) if (m[k] == null && HEAD[k].test(t)) { m[k] = j; break; } });
    if (m.q != null && m.w != null) return { i, m };
  }
  return null;
}
/* sheets: [{ name, rows }]. Ghép theo NỘI DUNG câu hỏi (TV hoặc TA), không theo số thứ tự, và đối chiếu lại đáp án đúng.
   Trả về { hits: Map(qi → {w,x,s}), clash: [qi], todo: số câu còn đánh dấu "Cần sửa", sheet } của trang tính khớp nhiều nhất. */
export function readLoiGiai(sheets, bank) {
  const idx = new Map(); // nội dung câu → các câu trùng nội dung
  bank.forEach((q, qi) => new Set([norm(q.q), norm(q.qe)]).forEach((t) => { if (t) idx.set(t, [...(idx.get(t) || []), qi]); }));
  let best = null;
  for (const { name, rows } of sheets) {
    const h = headOf(rows); if (!h) continue;
    const { m } = h, hits = new Map(), clash = []; let todo = 0;
    rows.slice(h.i + 1).forEach((r) => {
      const cand = [...new Set(lines(r[m.q]).flatMap((t) => idx.get(t) || []))]; const w = str(r[m.w]); if (!cand.length || !w) return;
      const ans = m.a == null ? null : lines(r[m.a]).flatMap((t) => [t, t.replace(/^[a-d]\.\s*/, '')]);
      const ok = cand.filter((qi) => { const q = bank[qi]; return !ans?.length || [q.o?.[0], q.oe?.[0]].some((o) => str(o) && ans.includes(norm(o))); });
      if (!ok.length) { clash.push(cand[0]); return; }
      if (m.d != null && /sửa/i.test(str(r[m.d]))) todo++;
      ok.forEach((qi) => hits.set(qi, { w, x: m.x == null ? '' : str(r[m.x]), s: m.s == null ? '' : str(r[m.s]) }));
    });
    if (!best || hits.size > best.hits.size) best = { hits, clash, todo, sheet: name };
  }
  return best;
}
export const loiGiaiRows = (bank, used) => [['Câu gốc', 'Câu hỏi', 'Đáp án đúng', 'Vì sao đúng', 'Vì sao các lựa chọn khác sai', 'Xem lại slide'],
  ...bank.map((q, i) => [i + 1, both(q.qe, q.q), both(q.oe?.[0], q.o?.[0]), q.gw || '', q.gx || '', q.gs || '']).filter((r) => !used || used.has(r[0] - 1))];

/* nội dung theo ngôn ngữ của đề */
function both(en, vi) { en = str(en); vi = str(vi); return en && vi && en !== vi ? `${en}\n${vi}` : en || vi; }
function byLang(lang, vi, en) { vi = str(vi); en = str(en); if (!vi || !en) return vi || en; return lang === 'vi' ? vi : lang === 'en' ? en : vi === en ? vi : lang === 'vi-en' ? `${vi}\n${en}` : `${en}\n${vi}`; }

export function answerRows({ version, picks, bank, lang, showText = true }) {
  return version.items.map((it, i) => {
    const q = bank[it.qi], p = picks[i];
    const opt = (k) => (showText ? `${LETTERS[k]}. ${byLang(lang, q.o?.[it.perm[k]], q.oe?.[it.perm[k]])}` : LETTERS[k]);
    return { no: i + 1, q: byLang(lang, q.q, q.qe), pick: p == null ? '(bỏ trống)' : opt(p), key: opt(it.key), ok: p != null && p === it.key, blank: p == null, w: q.gw || '', x: q.gx || '', s: q.gs || '' };
  });
}

const LINE = { style: 'thin', color: { argb: 'FFD9D9D9' } }, BORDER = { top: LINE, left: LINE, bottom: LINE, right: LINE };
const fill = (c) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + c } });
const heightOf = (vals, widths) => Math.min(400, Math.max(20, 13.5 * Math.max(...vals.map((v, i) => String(v ?? '').split('\n').reduce((a, p) => a + Math.max(1, Math.ceil(p.length / (widths[i] * 1.02))), 0))) + 6));
export function table(ws, at, heads, widths, rows, style) {
  widths.forEach((w, i) => { ws.getColumn(i + 1).width = w; });
  const h = ws.getRow(at); heads.forEach((t, i) => { const c = h.getCell(i + 1); c.value = t; c.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = fill('1F3864'); c.border = BORDER; c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true }; }); h.height = 24;
  rows.forEach((r, k) => {
    const row = ws.getRow(at + 1 + k); row.height = heightOf(r, widths);
    r.forEach((v, i) => { const c = row.getCell(i + 1), st = style(k, i) || {}; c.value = v; c.font = { name: 'Arial', size: 10, bold: !!st.b, color: { argb: 'FF' + (st.c || '000000') } }; c.border = BORDER; c.alignment = { vertical: 'top', wrapText: true, horizontal: st.mid ? 'center' : 'left' }; if (st.f) c.fill = fill(st.f); });
  });
  ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, printTitlesRow: `${at}:${at}`, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } };
}
const vn = (x) => String(x).replace('.', ',');
/* Excel lời giải của MỘT sinh viên, theo đúng thứ tự câu trong mã đề của bạn đó */
export async function studentBook(ExcelJS, { exam, st, rows, showText = true }) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Kết quả và lời giải', { views: [{ state: 'frozen', ySplit: 9, showGridLines: false }] });
  const put = (r, a, b, bold) => { ws.getCell(r, 1).value = a; ws.getCell(r, 1).font = { name: 'Arial', size: 10, bold: true }; ws.mergeCells(r, 1, r, 2); const c = ws.getCell(r, 3); c.value = b; c.font = { name: 'Arial', size: 10, bold: !!bold }; c.alignment = { horizontal: 'left' }; };
  ws.getCell('A1').value = [exam.title, exam.course].filter(Boolean).join(' · '); ws.getCell('A1').font = { name: 'Arial', size: 14, bold: true, color: { argb: 'FF1F3864' } }; ws.getRow(1).height = 26;
  put(2, 'Họ và tên', st.name); put(3, 'MSSV', st.mssv); put(4, 'Mã đề', String(st.code)); put(5, 'Số câu đúng', `${st.correct} / ${rows.length}`); put(6, 'Điểm (thang 10)', vn(st.score), true);
  ws.getCell('A7').value = 'Câu sai hoặc bỏ trống được tô đỏ. Số câu và chữ cái A, B, C, D theo đúng đề của bạn.'; ws.getCell('A7').font = { name: 'Arial', size: 10, color: { argb: 'FF595959' } };
  const cols = [['Câu', 7, (r) => r.no], showText && ['Câu hỏi', 44, (r) => r.q], ['Bạn chọn', showText ? 32 : 13, (r) => r.pick], ['Đáp án đúng', showText ? 32 : 13, (r) => r.key], ['Kết quả', 11, (r) => (r.ok ? 'Đúng' : r.blank ? 'Bỏ trống' : 'Sai')], ['Vì sao đúng', 50, (r) => r.w], ['Vì sao các lựa chọn khác sai', 48, (r) => r.x], ['Xem lại slide', 17, (r) => r.s]].filter(Boolean);
  const last = cols.findIndex((c) => c[0] === 'Kết quả');
  table(ws, 9, cols.map((c) => c[0]), cols.map((c) => c[1]), rows.map((r) => cols.map((c) => c[2](r))), (k, i) => ({ mid: i === 0 || i === last || (!showText && i < last), b: cols[i][0] === 'Đáp án đúng' || (i === last && !rows[k].ok), f: !rows[k].ok && i <= last ? 'F8D7DA' : null }));
  return wb.xlsx.writeBuffer();
}
/* bảng tổng hợp cho giảng viên: ai có phiếu, ai bị giữ lại và vì sao */
export async function summaryBook(ExcelJS, { title, list }) {
  const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet('Tổng hợp', { views: [{ state: 'frozen', ySplit: 3, showGridLines: false }] });
  ws.getCell('A1').value = title + ' · chỉ dành cho giảng viên, không gửi sinh viên'; ws.getCell('A1').font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FF1F3864' } };
  table(ws, 3, ['TT', 'MSSV', 'Họ tên', 'Mã đề', 'Số câu đúng', 'Điểm', 'Phiếu trả bài', 'Thư mục'], [6, 16, 30, 9, 13, 9, 46, 48], list.map((s, i) => [i + 1, s.mssv, s.name, s.code || '', s.correct ?? '', s.score ?? '', s.note, s.folder || '']), (k, i) => ({ mid: [0, 3, 4, 5].includes(i), f: list[k].folder ? null : 'FFF2CC' }));
  return wb.xlsx.writeBuffer();
}

/* v144: khoanh đáp án đúng (xanh), tô ô sinh viên chọn (xanh = đúng, đỏ = sai) lên ảnh phiếu; dùng chung cho Phòng Chấm Thi và hồ sơ đầy đủ.
   sheetN = số câu in trên phiếu, total = số câu của đề, adj = vị trí ô máy đã dò lệch (v124), nếu có */
export function drawMarks(x, { sheetN, total, v, picks, adj: A, flagQ = new Set() }) {
  const L0 = sheetLayout(sheetN), K = OMR.K;
  const L = A ? { ...L0, id: A.id.length ? L0.id.map((b) => A.id.find((x) => x.c === b.c && x.d === b.d) || b) : L0.id, code: A.code.length ? A.code : L0.code, q: L0.q.map((q, i) => (A.q[i] ? { ...q, opts: A.q[i], y: A.q[i][0].y } : q)) } : L0;
  const circ = (b, stroke, fill, lw, grow) => { x.beginPath(); x.arc(b.x * K, b.y * K, (b.r + (grow || 0)) * K, 0, Math.PI * 2); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = lw || 3; x.stroke(); } };
  L.q.forEach((q, i) => {
    if (i >= total) return;
    if (v) circ(q.opts[v.items[i].key], '#12b76a', null, 3, 0.9);
    const p = picks[i];
    if (p != null && v) circ(q.opts[p], null, p === v.items[i].key ? 'rgba(18,183,106,.45)' : 'rgba(240,68,92,.5)');
    if (flagQ.has(i)) { x.strokeStyle = '#f5a300'; x.lineWidth = 4; x.strokeRect((q.opts[0].x - 4.5) * K, (q.y - 3.6) * K, 33.5 * K, 7.2 * K); }
  });
  return { L, circ };
}
export function adjUnpack(j, sheetN) {
  const L = sheetLayout(sheetN), mv = (b, o) => ({ ...b, x: b.x + (o?.[0] || 0), y: b.y + (o?.[1] || 0) });
  return { id: L.id.map((b) => mv(b, j.i)), code: L.code.map((b) => mv(b, j.c)), q: L.q.map((q, i) => q.opts.map((b) => mv(b, j.q?.[i]))) };
}

/* Trang A4: dòng thông tin + ảnh phiếu đã khoanh. sheet = canvas phiếu (tỉ lệ A4) */
export function scanPage(sheet, { exam, st, total }) {
  const W = sheet.width, H = Math.round(W * 297 / 210), c = document.createElement('canvas'), x = c.getContext('2d'), u = W / 210, top = 27 * u;
  c.width = W; c.height = H; x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.textBaseline = 'alphabetic';
  const F = (px, b) => `${b ? 700 : 400} ${px * u}px "Be Vietnam Pro", Arial, sans-serif`;
  const fit = (t, max) => { if (x.measureText(t).width <= max) return t; while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t + '…'; };
  x.fillStyle = '#1f3864'; x.font = F(5, 1); x.fillText(fit(`${st.name || 'Sinh viên'} · ${st.mssv}`, 140 * u), 12 * u, 11 * u);
  x.fillStyle = '#444'; x.font = F(3.4); x.fillText(fit([exam.title, exam.course, 'Mã đề ' + st.code].filter(Boolean).join(' · '), 140 * u), 12 * u, 17 * u);
  x.textAlign = 'right'; x.fillStyle = '#1f3864'; x.font = F(7.5, 1); x.fillText(vn(st.score) + ' điểm', 198 * u, 12 * u); x.fillStyle = '#444'; x.font = F(3.4); x.fillText(`Đúng ${st.correct}/${total} câu`, 198 * u, 17 * u); x.textAlign = 'left';
  const dot = (px, ring, bg) => { x.beginPath(); x.arc(px * u, 22.4 * u, 1.7 * u, 0, 7); if (bg) { x.fillStyle = bg; x.fill(); } if (ring) { x.strokeStyle = ring; x.lineWidth = .5 * u; x.stroke(); } x.fillStyle = '#444'; };
  x.font = F(3.1); dot(14, '#12b76a'); x.fillText('Đáp án đúng', 17 * u, 23.5 * u); dot(47, '#12b76a', 'rgba(18,183,106,.45)'); x.fillText('Bạn chọn đúng', 50 * u, 23.5 * u); dot(83, null, 'rgba(240,68,92,.5)'); x.fillText('Bạn chọn sai', 86 * u, 23.5 * u);
  const h = H - top - 3 * u, w = h * sheet.width / sheet.height; x.imageSmoothingQuality = 'high'; x.drawImage(sheet, (W - w) / 2, top, w, h); x.strokeStyle = '#d0d0d0'; x.lineWidth = 1; x.strokeRect((W - w) / 2, top, w, h);
  return c;
}
const safe = (s) => String(s ?? '').normalize('NFC').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '');
export const folderOf = (st) => safe([st.mssv, st.name].filter(Boolean).join(' - ')).slice(0, 90) || 'Sinh vien';
export const safeName = safe;
