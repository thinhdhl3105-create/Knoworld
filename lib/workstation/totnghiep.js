// v127: Hội Trường Tốt Nghiệp — dùng chung cho WorkStation (admin) và trang sinh viên /tot-nghiep.
// Admin đọc/ghi thẳng các bảng ws_tn_* (RLS cc_is_admin()). Sinh viên chỉ gọi hàm tn_me / tn_open / tn_done / tn_note.
import { supabase, isSupabaseConfigured } from '../supabaseClient';

export const tnReady = () => isSupabaseConfigured && !!supabase;
export const DEF_TN = {
  open: true, credits: true,
  title: '', major: 'Ngành Truyền thông', teacher: 'Thầy Thịnh',
  letter: 'những lần bị la, những đêm khóc, những buổi cãi nhau với nhóm… tất cả đã đưa {ten} tới hôm nay. Thầy tự hào về em. Chúc em luôn giữ sự tò mò của ngày đầu bước vào lớp.',
  lines: {},
};
export const tnOf = (d) => ({ ...DEF_TN, ...(d || {}), lines: { ...((d && d.lines) || {}) } });

const missing = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || e.code === '42883' || (/ws_tn_|tn_(me|open|done|note)/.test(e.message || '') && /does not exist|schema cache|Could not find/.test(e.message || '')));
function fail(error) {
  const err = new Error(missing(error) ? 'Chưa chạy migration_v127_hoi_truong_tot_nghiep.sql trên Supabase.' : (error?.message || 'Lỗi Supabase'));
  err.missing = missing(error); return err;
}
const chk = ({ data, error }) => { if (error) throw fail(error); return data; };

/* ---------- admin ---------- */
export async function loadAdmin() {
  const [g, t] = await Promise.all([
    supabase.from('ws_gradebooks').select('id,data,created_at').order('created_at', { ascending: true }).limit(500),
    supabase.from('ws_tn_classes').select('gid,data').limit(500),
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

/* ---------- sinh viên ---------- */
export async function me(mssv, name) { return chk(await supabase.rpc('tn_me', { p_mssv: mssv, p_name: name })); }
export async function open(gid, mssv, name) { return chk(await supabase.rpc('tn_open', { p_gid: gid, p_mssv: mssv, p_name: name })); }
export async function done(gid, mssv, name, look) { return chk(await supabase.rpc('tn_done', { p_gid: gid, p_mssv: mssv, p_name: name, p_look: look || null })); }
export async function note(gid, mssv, name, body) { return chk(await supabase.rpc('tn_note', { p_gid: gid, p_mssv: mssv, p_name: name, p_body: body })); }

/* dữ liệu mẫu cho /tot-nghiep?demo=1 (không cần Supabase) */
export const DEMO = {
  name: 'Nguyễn Minh Anh', title: 'Lớp Truyền thông', major: 'Ngành Truyền thông', teacher: 'Thầy Thịnh',
  letter: DEF_TN.letter,
  classmates: ['Nguyễn Minh Anh', 'Trần Bảo Châu', 'Lê Gia Huy', 'Phạm Thùy Linh', 'Võ Quốc Nam', 'Đặng Ngọc Trâm', 'Bùi Đức Khang', 'Hồ Phương Vy'],
  notes: [{ name: 'Trần Bảo Châu', body: 'Nhớ mấy buổi thuyết trình run cầm cập ghê' }, { name: 'Lê Gia Huy', body: 'Cảm ơn nhóm mình đã không bỏ nhau lúc 2 giờ sáng' }],
};
