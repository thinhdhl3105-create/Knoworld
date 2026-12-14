// v116: Phòng Lưu Bút — lưu feedback sinh viên (ws_feedback) trên Supabase. RLS: chỉ admin (cc_is_admin()).
import { supabase, isSupabaseConfigured } from '../supabaseClient';

export const lbReady = () => isSupabaseConfigured && !!supabase;
const missing = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || (/ws_feedback/.test(e.message || '') && /does not exist|schema cache/.test(e.message || '')));
function fail(error) {
  const err = new Error(missing(error) ? 'Chưa chạy migration_v116_luu_but.sql trên Supabase.' : (error?.message || 'Lỗi Supabase'));
  err.missing = missing(error);
  return err;
}
const toRow = (e) => ({ id: e.id, school: e.school || '', year: e.year || '', term: e.term || '', course: e.course || '', cls: e.cls || '', date: e.date || '', src: e.src || '', pinned: !!e.pinned, data: { like: e.like || '', imp: e.imp || '', ratings: e.ratings || {} } });
const fromRow = (r) => ({ id: r.id, school: r.school, year: r.year, term: r.term, course: r.course, cls: r.cls, date: r.date, src: r.src, pinned: !!r.pinned, like: r.data?.like || '', imp: r.data?.imp || '', ratings: r.data?.ratings || {} });

export async function loadAll() {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('ws_feedback').select('*').order('date', { ascending: true }).range(from, from + 999);
    if (error) throw fail(error);
    out.push(...(data || []).map(fromRow));
    if (!data || data.length < 1000) break;
  }
  return out;
}
export async function saveMany(list) {
  for (let i = 0; i < list.length; i += 400) {
    const { error } = await supabase.from('ws_feedback').upsert(list.slice(i, i + 400).map(toRow));
    if (error) throw fail(error);
  }
}
export async function setPinned(id, pinned) {
  const { error } = await supabase.from('ws_feedback').update({ pinned }).eq('id', id);
  if (error) throw fail(error);
}
export async function deleteWhere(filter) { // filter: {school, year, term} — xoá một kỳ; rỗng = xoá hết
  let q = supabase.from('ws_feedback').delete();
  const keys = Object.keys(filter || {}).filter((k) => filter[k]);
  if (!keys.length) q = q.neq('id', '');
  keys.forEach((k) => { q = q.eq(k, filter[k]); });
  const { error } = await q;
  if (error) throw fail(error);
}
// Bảng tri ân ở Knoworld City (đọc công khai các câu đã ghim)
export async function loadWall(limit = 60) {
  if (!lbReady()) return [];
  const { data, error } = await supabase.from('ws_feedback_wall').select('*').limit(limit);
  if (error) return [];
  return data || [];
}
// v117: thả / bỏ tim cho câu đã ghim (ai cũng gọi được, chỉ +1/−1) — trả về số tim mới hoặc null
export async function heartWall(id, d) {
  if (!lbReady()) return null;
  const { data, error } = await supabase.rpc('ws_feedback_heart', { fid: id, d });
  if (error) return null;
  return typeof data === 'number' ? data : (Array.isArray(data) ? data[0] ?? null : data ?? null);
}
