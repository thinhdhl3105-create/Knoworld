// v127: Hội Trường Tốt Nghiệp — dùng chung cho WorkStation (admin) và trang sinh viên /tot-nghiep.
// v128: hội trường theo ĐỢT tốt nghiệp (trường + năm). Danh sách sinh viên của đợt nằm ngay trong ws_tn_classes.data.students,
// kèm các cột thêm đọc được từ file của trường (lớp, khóa, nơi sinh, tín chỉ, xếp loại, ngày tốt nghiệp…) để cá nhân hoá phim.
// Admin đọc/ghi thẳng các bảng ws_tn_* (RLS cc_is_admin()). Sinh viên chỉ gọi hàm tn_me / tn_open / tn_done / tn_note.
import { supabase, isSupabaseConfigured } from '../supabaseClient';

export const tnReady = () => isSupabaseConfigured && !!supabase;
// show: chi tiết cá nhân được đưa vào phim (máy chủ chỉ gửi cho sinh viên những mục đang bật)
export const SHOW = [
  ['home', 'Quê / nơi sinh', 'Cảnh mở đầu “Từ Hải Dương tới…”, thẻ hành trình'],
  ['years', 'Khóa nhập học + ngày tốt nghiệp', 'Năm thật trên từng chương phim, số ngày ở trường'],
  ['mates', 'Bạn cùng lớp', 'Cửa lớp riêng ở hành lang, credits “Cùng lớp TT21111”'],
  ['credits', 'Số tín chỉ', 'Trên màn LED và thẻ hành trình'],
  ['rank', 'Xếp loại tốt nghiệp', 'Dòng “Tốt nghiệp loại Giỏi” cuối phim'],
  ['gpa', 'Điểm TBTL (GPA)', 'Chỉ riêng em đó thấy · mặc định tắt'],
  ['bday', 'Sinh nhật', 'Lời chúc nếu em vào hội trường quanh ngày sinh nhật'],
];
export const DEF_SHOW = { home: true, years: true, mates: true, credits: true, rank: true, gpa: false, bday: true };
export const DEF_TN = {
  open: true, credits: true,
  title: '', major: 'Ngành Truyền thông', teacher: 'Thầy Thịnh',
  letter: 'những lần bị la, những đêm khóc, những buổi cãi nhau với nhóm… tất cả đã đưa {ten} tới hôm nay. Thầy tự hào về em. Chúc em luôn giữ sự tò mò của ngày đầu bước vào lớp.',
  lines: {},
};
export const tnOf = (d) => ({ ...DEF_TN, ...(d || {}), lines: { ...((d && d.lines) || {}) }, show: { ...DEF_SHOW, ...((d && d.show) || {}) } });
export const isCohort = (d) => !!d && Array.isArray(d.students);

const missing = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || e.code === '42883' || (/ws_tn_|tn_(me|open|done|note)/.test(e.message || '') && /does not exist|schema cache|Could not find/.test(e.message || '')));
function fail(error) {
  const err = new Error(missing(error) ? 'Chưa chạy migration trên Supabase (v127 + v128).' : (error?.message || 'Lỗi Supabase'));
  err.missing = missing(error); return err;
}
const chk = ({ data, error }) => { if (error) throw fail(error); return data; };

/* ---------- admin ---------- */
export async function loadAdmin() {
  const [g, t] = await Promise.all([
    supabase.from('ws_gradebooks').select('id,data,created_at').order('created_at', { ascending: true }).limit(500),
    supabase.from('ws_tn_classes').select('gid,data,updated_at').limit(500),
  ]);
  const gb = chk(g), tn = chk(t);
  return { gradebooks: gb.map((r) => ({ ...r.data, id: r.id })), tn: Object.fromEntries(tn.map((r) => [r.gid, r.data || {}])) };
}
export async function saveTN(gid, data) { chk(await supabase.from('ws_tn_classes').upsert({ gid, data, updated_at: new Date().toISOString() })); }
export async function deleteTN(gid) {
  for (const t of ['ws_tn_notes', 'ws_tn_visits']) chk(await supabase.from(t).delete().eq('gid', gid));
  chk(await supabase.from('ws_tn_classes').delete().eq('gid', gid));
}
export async function loadClass(gid) {
  const [v, n] = await Promise.all([
    supabase.from('ws_tn_visits').select('sid,count,done,first_at,last_at,done_at').eq('gid', gid).limit(2000),
    supabase.from('ws_tn_notes').select('*').eq('gid', gid).order('created_at', { ascending: false }).limit(1000),
  ]);
  return { visits: chk(v), notes: chk(n) };
}
export async function setNoteHidden(id, hidden) { chk(await supabase.from('ws_tn_notes').update({ hidden }).eq('id', id)); }
export async function deleteNote(id) { chk(await supabase.from('ws_tn_notes').delete().eq('id', id)); }

/* ---------- đọc danh sách tốt nghiệp của trường ---------- */
// rows: mảng các dòng (mảng ô) từ Excel (đọc với cellDates) hoặc dán từ Excel (tách tab). Trả null nếu không thấy dòng tiêu đề có MSSV.
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
const p2 = (n) => String(n).padStart(2, '0');
function toISO(v) {
  if (v == null || v === '') return '';
  if (v instanceof Date && !isNaN(v)) { const d = new Date(v.getTime() + 12 * 3600e3); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; }
  if (typeof v === 'number' && v > 15000 && v < 70000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 864e5); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())}`; }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${p2(m[2])}-${p2(m[3])}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/); if (m) return `${m[3]}-${p2(m[2])}-${p2(m[1])}`;
  return '';
}
const LABEL = { cls: 'Lớp', entry: 'Khóa', hometown: 'Nơi sinh', dob: 'Ngày sinh', gender: 'Giới tính', credits: 'Tín chỉ', gpa: 'TBTL', rank: 'Xếp loại', major: 'Ngành', gradDate: 'Ngày tốt nghiệp', email: 'Email' };
export const fieldLabel = (k) => LABEL[k] || k;
const isYear = (v) => /^(19|20)\d{2}$/.test(String(v ?? '').trim());
const isDateCell = (v) => v instanceof Date || /^\d{1,2}\/\d{1,2}\/\d{4}$|^\d{4}-\d{2}-\d{2}/.test(String(v ?? '').trim());
export function parseRoster(rows) {
  if (!Array.isArray(rows)) return null;
  let h = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) { if ((rows[i] || []).some((c) => /^(mssv|ma (so )?(sinh vien|sv))$/.test(norm(c)))) { h = i; break; } }
  if (h < 0) return null;
  const head = rows[h].map((c) => norm(c));
  const body = rows.slice(h + 1).filter((r) => r && r.some((c) => c != null && c !== ''));
  const col = {}, used = new Set();
  const find = (re, key) => { const i = head.findIndex((x, j) => !used.has(j) && re.test(x)); if (i >= 0) { col[key] = i; used.add(i); } };
  find(/^(mssv|ma (so )?(sinh vien|sv))$/, 'mssv');
  find(/^(ho (va )?ten|ho ten( sv| sinh vien)?|ten sinh vien)$/, 'full');
  if (col.full == null) { find(/^ho( lot| dem| va ten dem)?$/, 'last'); find(/^ten( sv)?$/, 'first'); }
  find(/ngay sinh/, 'dob'); find(/noi sinh|que quan/, 'hometown'); find(/gioi tinh|^phai$/, 'gender');
  find(/units|tin chi|^stc$|so tc/, 'credits'); find(/tbtl|gpa|diem tb|^dtb/, 'gpa'); find(/xep loai/, 'rank');
  find(/^lop/, 'cls'); find(/^nganh/, 'major'); find(/e-?mail/, 'email');
  // "Khóa" (năm nhập học) và "Khoa" (MKTT) bỏ dấu giống nhau: chọn cột mà giá trị phần lớn là năm
  { const i = head.findIndex((x, j) => !used.has(j) && /^khoa$|khoa hoc|nam nhap hoc|nien khoa/.test(x) && body.filter((r) => isYear(r[j])).length > body.length * 0.5); if (i >= 0) { col.entry = i; used.add(i); } }
  find(/ngay (tot nghiep|qd|ky|cong nhan)|quyet dinh/, 'gradDate');
  if (col.gradDate == null) { // cột ngày không có tên rõ (VD file trường để ngày tốt nghiệp dưới tiêu đề "Ghi chú")
    const i = head.findIndex((x, j) => !used.has(j) && body.filter((r) => isDateCell(r[j])).length > body.length * 0.5);
    if (i >= 0) { col.gradDate = i; used.add(i); }
  }
  const get = (r, k) => (col[k] == null ? null : r[col[k]]);
  const people = [], seen = new Set();
  for (const r of body) {
    const mssv = String(get(r, 'mssv') ?? '').trim().replace(/\.0+$/, '');
    if (!/\d{5,}/.test(mssv) || seen.has(mssv)) continue;
    const name = (col.full != null ? String(get(r, 'full') ?? '') : `${get(r, 'last') ?? ''} ${get(r, 'first') ?? ''}`).replace(/\s+/g, ' ').trim();
    if (!name) continue;
    seen.add(mssv);
    const p = { mssv, name };
    const str = (k) => { const v = get(r, k); if (v != null && String(v).trim()) p[k] = String(v).trim(); };
    str('hometown'); str('gender'); str('rank'); str('cls'); str('major'); str('email');
    const dob = toISO(get(r, 'dob')); if (dob) p.dob = dob;
    const gd = toISO(get(r, 'gradDate')); if (gd) p.gradDate = gd;
    const cr = parseFloat(String(get(r, 'credits') ?? '').replace(',', '.')); if (cr > 0) p.credits = Math.round(cr);
    const gp = parseFloat(String(get(r, 'gpa') ?? '').replace(',', '.')); if (gp > 0) p.gpa = Math.round(gp * 100) / 100;
    if (isYear(get(r, 'entry'))) p.entry = +String(get(r, 'entry')).trim();
    people.push(p);
  }
  const found = Object.keys(LABEL).filter((k) => people.some((p) => p[k] != null));
  return { people, found };
}
// gộp danh sách mới vào danh sách cũ theo MSSV: giữ id cũ (để không mất lời riêng, lượt xem), cập nhật thông tin, thêm bạn mới
export function mergeStudents(old, ppl, mkId) {
  const out = (old || []).map((s) => ({ ...s })), by = new Map(out.map((s) => [String(s.mssv).trim(), s]));
  let added = 0, updated = 0;
  for (const p of ppl) { const s = by.get(p.mssv); if (s) { Object.assign(s, p); updated++; } else { const n = { id: mkId(), ...p }; out.push(n); by.set(p.mssv, n); added++; } }
  return { students: out, added, updated };
}

// v129: ngày tốt nghiệp hiện trong phim, chỉnh cho cả đợt. d.gradDate = ngày thầy đặt ('' = theo file của trường).
// Ngày đang hiện nằm ở students[].gradDate (tn_open gửi sẵn, không cần migration); ngày gốc trong file cất ở d.fileDates {sid: ngày} để trả lại được.
// fresh: danh sách vừa tải từ file (mergeStudents), ngày trong đó là ngày gốc mới. Trả về phần cần lưu.
export function withGradDate(d, iso, fresh) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? iso : '', was = d.gradDate || '', src = { ...(d.fileDates || {}) };
  const byMssv = new Map((fresh || []).map((p) => [String(p.mssv).trim(), p]));
  const fileDates = {};
  const students = (d.students || []).map((s) => {
    const p = byMssv.get(String(s.mssv).trim());
    const orig = (p && p.gradDate) || (was ? src[s.id] : s.gradDate) || '';
    if (orig) fileDates[s.id] = orig;
    const n = { ...s }, v = date || orig;
    if (v) n.gradDate = v; else delete n.gradDate;
    return n;
  });
  return { gradDate: date, fileDates: date ? fileDates : {}, students };
}
// các ngày có trong file của trường: [[ngày, số bạn]] nhiều nhất trước
export function fileDateStats(d) {
  const c = {}, has = !!(d && d.gradDate);
  ((d && d.students) || []).forEach((s) => { const v = has ? (d.fileDates || {})[s.id] : s.gradDate; if (v) c[v] = (c[v] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1]);
}

/* ---------- sinh viên ---------- */
export async function me(mssv, name) { return chk(await supabase.rpc('tn_me', { p_mssv: mssv, p_name: name })); }
export async function open(gid, mssv, name) { return chk(await supabase.rpc('tn_open', { p_gid: gid, p_mssv: mssv, p_name: name })); }
export async function done(gid, mssv, name, look) { return chk(await supabase.rpc('tn_done', { p_gid: gid, p_mssv: mssv, p_name: name, p_look: look || null })); }
export async function note(gid, mssv, name, body) { return chk(await supabase.rpc('tn_note', { p_gid: gid, p_mssv: mssv, p_name: name, p_body: body })); }

/* dữ liệu mẫu cho /tot-nghiep?demo=1 (không cần Supabase) */
export const DEMO = {
  name: 'Nguyễn Minh Anh', title: 'Tân cử nhân Hoa Sen 2026', major: 'Quản trị Công nghệ Truyền thông', teacher: 'Thầy Thịnh',
  school: 'Đại học Hoa Sen (HSU)', addr: '08 Nguyễn Văn Tráng', year: '2026', cohort: true,
  letter: DEF_TN.letter,
  me: { hometown: 'Hải Dương', entry: 2021, cls: 'TT21111', credits: 129, rank: 'Giỏi', gradDate: '2026-09-11', gender: 'Nữ' },
  mates: ['Trần Bảo Châu', 'Lê Gia Huy', 'Phạm Thùy Linh'],
  stats: { n: 98, prov: 17 },
  classmates: ['Nguyễn Minh Anh', 'Trần Bảo Châu', 'Lê Gia Huy', 'Phạm Thùy Linh', 'Võ Quốc Nam', 'Đặng Ngọc Trâm', 'Bùi Đức Khang', 'Hồ Phương Vy'],
  notes: [{ name: 'Trần Bảo Châu', body: 'Nhớ mấy buổi thuyết trình run cầm cập ghê' }, { name: 'Lê Gia Huy', body: 'Cảm ơn nhóm mình đã không bỏ nhau lúc 2 giờ sáng' }],
};
