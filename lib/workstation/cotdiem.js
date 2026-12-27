// v139: điểm của một bài thi chỉ nằm ở MỘT cột của lớp. Hàm thuần: gom điểm phiếu, tìm cột đang bị trùng, chuyển / gỡ điểm.
export const keyM = (v) => String(v == null ? '' : v).replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
export const val10 = (s) => Math.max(0, Math.min(10, Math.round(+s * 100) / 100));

/* phiếu được tính điểm của từng sinh viên: MSSV → phiếu (ưu tiên phiếu đã duyệt) */
export function bestSheets(results) {
  const best = new Map();
  results.forEach((r) => {
    if (r.sim || r.score == null || (r.status !== 'ok' && r.status !== 'done')) return;
    const k = keyM(r.mssv); if (!k) return;
    const b = best.get(k); if (!b || (r.reviewed && !b.reviewed)) best.set(k, r);
  });
  return best;
}
/* so điểm phiếu với một cột: n = số SV có phiếu, same = ô trùng y hệt, diff = ô đang có điểm khác */
export function compare(c, A, best) {
  let n = 0, same = 0, diff = 0; const vals = new Set();
  (c.students || []).forEach((s) => {
    const r = best.get(keyM(s.mssv)); if (!r) return;
    const v = val10(r.score), o = A.scores?.[s.id]; n++;
    if (o == null) return;
    if (+o === v) { same++; vals.add(v); } else diff++;
  });
  return { n, same, diff, kinds: vals.size };
}
/* các cột nhập tay khác đang chứa bản sao điểm của bài này: ≥ 3 bạn, ≥ 80% trùng, có ít nhất 2 mức điểm (tránh nhầm cột toàn 10) */
export function copies(c, best, exceptId) {
  return (c?.asm || []).filter((A) => A.type === 'manual' && A.id !== exceptId)
    .map((A) => ({ A, ...compare(c, A, best) })).filter((x) => x.same >= 3 && x.same >= x.n * 0.8 && x.kinds >= 2);
}
/* gỡ khỏi cột đúng những ô trùng y hệt điểm phiếu; ô thầy đã sửa khác đi thì giữ */
export function clearCopies(c, A, best) {
  let k = 0;
  (c.students || []).forEach((s) => { const r = best.get(keyM(s.mssv)); if (r && A.scores?.[s.id] != null && +A.scores[s.id] === val10(r.score)) { delete A.scores[s.id]; k++; } });
  return k;
}
export function moveScores(c, from, to, best) {
  const gone = clearCopies(c, from, best); let put = 0; to.scores = to.scores || {};
  (c.students || []).forEach((s) => { const r = best.get(keyM(s.mssv)); if (r) { to.scores[s.id] = val10(r.score); put++; } });
  return { gone, put };
}
