// v99: Phòng Hội Đồng — lưu mẫu phiếu chấm (ws_rubrics) và hồ sơ điểm từng lớp (ws_gradebooks) trên Supabase.
// Mỗi dòng giữ nguyên một đối tượng JSON (data); RLS: chỉ admin (cc_is_admin()).
import { supabase, isSupabaseConfigured } from '../supabaseClient';

export const hdReady = () => isSupabaseConfigured && !!supabase;
const missing = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || (/ws_rubrics|ws_gradebooks/.test(e.message || '') && /does not exist|schema cache/.test(e.message || '')));
function fail(error) {
  const err = new Error(missing(error) ? 'Chưa chạy migration_v99_hoi_dong.sql trên Supabase.' : (error?.message || 'Lỗi Supabase'));
  err.missing = missing(error);
  if (/^ws_locked: /.test(err.message)) { err.locked = true; err.message = err.message.replace('ws_locked: ', ''); } // v140: cơ sở dữ liệu chặn vì cột đang khoá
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

/* ---------- v140: khoá điểm + sao lưu (migration_v140_khoa_sao_luu.sql) ---------- */
export const isLocked = (e) => !!e && e.locked === true;
async function rpc(fn, args) {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const err = fail(error);
    if (error.code === 'PGRST202' || error.code === '42883') { err.message = 'Chưa chạy migration_v140_khoa_sao_luu.sql trên Supabase.'; err.missing = true; }
    throw err;
  }
  if (data && data.ok === false) throw new Error(data.error || 'Không thực hiện được');
  return data;
}
export const lockStatus = () => rpc('ws_lock_status');
export const setLockPw = (pw, old) => rpc('ws_lock_set_pw', { p_new: pw, p_old: old || null });
export const lockCols = (gid, aids) => rpc('ws_lock', { p_gid: gid, p_aids: aids });
export const unlockCols = (gid, aids, pw) => rpc('ws_unlock', { p_gid: gid, p_aids: aids, p_pw: pw });
export const backupNow = (gid) => rpc('ws_backup_now', { p_gid: gid });
export const restoreBackup = (id, aid) => rpc('ws_restore', { p_id: id, p_aid: aid || null });
export async function listBackups(gid) {
  const { data, error } = await supabase.from('ws_backups').select('id,name,course,reason,created_at').eq('gid', gid).order('id', { ascending: false }).limit(200);
  if (error) throw fail(error);
  return data || [];
}
export async function getBackup(id) {
  const { data, error } = await supabase.from('ws_backups').select('id,gid,name,course,reason,data,rubrics,created_at').eq('id', id).maybeSingle();
  if (error) throw fail(error);
  if (!data) throw new Error('Không thấy bản sao lưu này.');
  return data;
}
// bản lưu lúc xoá lớp (mới nhất trước)
export async function listDeleted() {
  const { data, error } = await supabase.from('ws_backups').select('id,gid,name,course,created_at').eq('reason', 'delete').order('id', { ascending: false }).limit(100);
  if (error) throw fail(error);
  return data || [];
}
