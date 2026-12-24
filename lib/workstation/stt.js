// v133: đánh số thứ tự (STT) sinh viên — một nơi duy nhất cho Phòng Hội Đồng, Phòng Giáo Vụ và Phòng Chấm Thi.
export const keyId = (v) => String(v == null ? '' : v).replace(/\s+/g, '').replace(/^0+(?=\d)/, '');
const posInt = (v) => { const k = Math.trunc(+v); return k > 0 && k < 1000 ? k : null; };

/* STT của từng SV trong lớp (mảng số, cùng thứ tự students). Có STT riêng (s.stt) thì dùng đúng số đó,
   bạn chưa có số được đánh tiếp sau số lớn nhất; cả lớp chưa ai có số thì theo thứ tự dòng.
   Bạn thiếu MSSV vẫn chiếm một số để các bạn sau không bị dồn. */
export function classStt(students) {
  const own = (students || []).map((s) => posInt(s.stt));
  if (!own.some(Boolean)) return own.map((_, i) => i + 1);
  let max = Math.max(...own.filter(Boolean));
  return own.map((k) => k || ++max);
}
/* Ghi cố định STT hiện tại vào từng SV (trước khi thêm / xoá / sửa số) */
export function freezeStt(students) { classStt(students).forEach((k, i) => { students[i].stt = k; }); }

const coll = new Intl.Collator('vi', { sensitivity: 'variant', numeric: true });
export function byVnName(a, b) {
  const w = (s) => String(s || '').normalize('NFC').trim().split(/\s+/), x = w(a), y = w(b);
  return coll.compare(x[x.length - 1], y[y.length - 1]) || coll.compare(x.slice(0, -1).join(' '), y.slice(0, -1).join(' '));
}
/* students: [{mssv, name, stt?}] → [[mssv, họ tên, stt]] theo kiểu đánh số: class | name | mssv */
export function orderRows(students, kind) {
  const list = (students || []).map((s) => ({ id: String(s.mssv || '').replace(/\s+/g, ''), name: s.name || '', stt: s.stt }));
  let nums = classStt(list);
  if (kind === 'name' || kind === 'mssv') {
    const idx = list.map((_, i) => i).sort((a, b) => (kind === 'name' ? byVnName(list[a].name, list[b].name) : coll.compare(list[a].id, list[b].id)) || a - b);
    nums = []; idx.forEach((i, k) => { nums[i] = k + 1; });
  }
  const seen = new Set();
  return list.map((s, i) => [s.id, s.name, nums[i]]).filter((r) => r[0] && !seen.has(r[0]) && seen.add(r[0]));
}
/* rows → Map STT → mssv. Đã có số thì bạn không số bị bỏ qua, không tự đoán theo dòng. */
export function sttMap(rows) {
  const m = new Map(), any = (rows || []).some((r) => posInt(r[2]));
  (rows || []).forEach((r, i) => { const k = any ? posInt(r[2]) : i + 1; if (k && !m.has(k)) m.set(k, r[0]); });
  return m;
}
/* Đọc danh sách từ bảng Excel (mảng 2 chiều). Dò dòng tiêu đề có MSSV; không có thì đoán A STT, B MSSV, C tên hoặc A MSSV, B tên. */
export function readRoster(cellsIn) {
  const cells = (cellsIn || []).map((r) => Array.from(r || [], (c) => String(c ?? '').replace(/\s+/g, ' ').trim()));
  const isId = (h) => /mssv|mã\s*(số\s*)?(sv|sinh viên)|mã số|student\s*(id|code|no)|^id$/i.test(h), isStt = (h) => /^(stt|tt|số tt|số thứ tự|no\.?|#)$/i.test(h);
  const hi = cells.slice(0, 25).findIndex((r) => r.some(isId));
  let cId, cStt, cName, cLast = -1, body;
  if (hi >= 0) {
    const h = cells[hi]; body = cells.slice(hi + 1); cId = h.findIndex(isId); cStt = h.findIndex(isStt);
    cName = h.findIndex((x) => /họ.*tên|full\s*name/i.test(x)); if (cName < 0) cName = h.findIndex((x) => /^họ/i.test(x));
    cLast = h.findIndex((x, i) => i !== cName && /^(tên|first name)$/i.test(x));
    if (cName < 0) { cName = cLast >= 0 ? cLast : h.findIndex((x) => /tên|name/i.test(x)); cLast = -1; }
    // "Họ và tên" gộp hai cột: cột kế không có tiêu đề
    if (cLast < 0 && cName >= 0 && cName + 1 < h.length && h[cName + 1] === '' && cName + 1 !== cId && body.filter((r) => /^\p{L}[\p{L}\s]*$/u.test(r[cName + 1] || '')).length > body.filter((r) => r[cId]).length / 2) cLast = cName + 1;
  } else {
    body = cells.filter((r) => r[0] && !/^(stt|mssv|mã|no\.?|student)/i.test(r[0]));
    const s = body.length && body.filter((r) => /^\d{1,3}$/.test(r[0]) && r[1]).length >= body.length * 0.8;
    cStt = s ? 0 : -1; cId = s ? 1 : 0; cName = s ? 2 : 1;
  }
  const out = [], seen = new Set();
  body.forEach((r) => {
    const id = (r[cId] || '').replace(/\s+/g, ''), nm = [r[cName], cLast >= 0 ? r[cLast] : ''].filter(Boolean).join(' ');
    if (!id || !/\d/.test(id) || seen.has(id)) return; seen.add(id);
    out.push([id, nm, cStt >= 0 ? posInt(r[cStt]) : null]);
  });
  const nums = out.map((r) => r[2]).filter(Boolean), hasStt = nums.length > 0 && new Set(nums).size === nums.length;
  if (!hasStt) out.forEach((r, i) => { r[2] = i + 1; });
  return { rows: out, hasStt };
}
