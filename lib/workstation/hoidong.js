// v99: Phòng Hội Đồng — lưu mẫu phiếu chấm (ws_rubrics) và hồ sơ điểm từng lớp (ws_gradebooks) trên Supabase.
// Mỗi dòng giữ nguyên một đối tượng JSON (data); RLS: chỉ admin (cc_is_admin()).
import { supabase, isSupabaseConfigured } from '../supabaseClient';

export const hdReady = () => isSupabaseConfigured && !!supabase;
const missing = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || (/ws_rubrics|ws_gradebooks/.test(e.message || '') && /does not exist|schema cache/.test(e.message || '')));
function fail(error) {
  const err = new Error(missing(error) ? 'Chưa chạy migration_v99_hoi_dong.sql trên Supabase.' : (error?.message || 'Lỗi Supabase'));
  err.missing = missing(error);
  return err;
}

export async function loadAll() {
  const [a, b] = await Promise.all([
    supabase.from('ws_rubrics').select('id,data').order('created_at', { ascending: true }).limit(500),
    supabase.from('ws_gradebooks').select('id,data').order('created_at', { ascending: true }).limit(500),
  ]);
  if (a.error) throw fail(a.error);
  if (b.error) throw fail(b.error);
  return {
    templates: (a.data || []).map((r) => ({ ...r.data, id: r.id })),
    classes: (b.data || []).map((r) => ({ ...r.data, id: r.id })),
  };
}
export async function saveRubric(t) {
  const { error } = await supabase.from('ws_rubrics').upsert({ id: t.id, name: t.name || '', data: t, updated_at: new Date().toISOString() });
  if (error) throw fail(error);
}
export async function deleteRubric(id) {
  const { error } = await supabase.from('ws_rubrics').delete().eq('id', id);
  if (error) throw fail(error);
}
export async function saveGradebook(c) {
  const { error } = await supabase.from('ws_gradebooks').upsert({ id: c.id, name: c.name || '', course: c.course || '', data: c, updated_at: new Date().toISOString() });
  if (error) throw fail(error);
}
export async function deleteGradebook(id) {
  const { error } = await supabase.from('ws_gradebooks').delete().eq('id', id);
  if (error) throw fail(error);
}
// v126: đọc lại một hồ sơ lớp mới nhất (Phòng Chấm Thi ghi điểm trắc nghiệm vào cột của lớp)
export async function getGradebook(id) {
  const { data, error } = await supabase.from('ws_gradebooks').select('id,data').eq('id', id).maybeSingle();
  if (error) throw fail(error);
  return data ? { ...data.data, id: data.id } : null;
}
