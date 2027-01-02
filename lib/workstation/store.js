// v88: WorkStation — lưu bài kiểm tra và kết quả chấm trên Supabase.
// Bảng ws_exams, ws_results + bucket riêng tư "workstation" (ảnh phiếu đã nắn phẳng). RLS: chỉ admin (cc_is_admin()).
import { supabase, isSupabaseConfigured } from '../supabaseClient';

const BUCKET = 'workstation';
export const wsReady = () => isSupabaseConfigured && !!supabase;
const missing = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /ws_exams|ws_results/.test(e.message || '') && /does not exist|schema cache/.test(e.message || ''));

function fail(error) { const err = new Error(missing(error) ? 'Chưa chạy migration_v88_workstation.sql trên Supabase.' : (error?.message || 'Lỗi Supabase')); err.missing = missing(error); return err; }

export async function listExams() {
  if (!wsReady()) return [];
  const { data, error } = await supabase.from('ws_exams').select('id,title,course,class_name,exam_date,updated_at').order('updated_at', { ascending: false }).limit(200);
  if (error) throw fail(error);
  return data || [];
}
export async function getExam(id) {
  const { data, error } = await supabase.from('ws_exams').select('*').eq('id', id).single();
  if (error) throw fail(error);
  return data;
}
export async function saveExam(row) {
  const payload = { ...row, updated_at: new Date().toISOString() };
  const { data, error } = await supabase.from('ws_exams').upsert(payload).select('id').single();
  if (error) throw fail(error);
  return data.id;
}
export async function deleteExam(id) {
  await removeImages(id);
  const { error } = await supabase.from('ws_exams').delete().eq('id', id);
  if (error) throw fail(error);
}

export async function listResults(examId) {
  const { data, error } = await supabase.from('ws_results').select('*').eq('exam_id', examId).order('created_at', { ascending: true }).limit(2000);
  if (error) throw fail(error);
  return data || [];
}
// v134: điểm gọn của mọi bài thi (Kho Điểm theo lớp). Supabase trả tối đa 1000 dòng mỗi lần nên đọc từng trang.
export async function listScores() {
  const out = [];
  for (let i = 0; i < 40; i++) {
    const { data, error } = await supabase.from('ws_results').select('id,exam_id,mssv,score,status,cls:manual->>cls,from:manual->>from,asm:manual->>asm').order('id').range(i * 1000, i * 1000 + 999);
    if (error) throw fail(error);
    out.push(...(data || [])); if (!data || data.length < 1000) break;
  }
  return out;
}
// v144: hồ sơ đầy đủ — bài thi đang gắn với lớp nào, và các phiếu theo id (không lấy ảnh nhỏ cho nhẹ)
export async function listExamLinks() {
  const { data, error } = await supabase.from('ws_exams').select('id,exam_date,hdClass:versions->0->>hdClass').limit(1000);
  if (error) throw fail(error);
  return data || [];
}
export async function getResults(ids) {
  const out = [];
  for (let i = 0; i < ids.length; i += 80) {
    const { data, error } = await supabase.from('ws_results').select('id,mssv,code,answers,manual,reviewed,status,error,image_path,created_at').in('id', ids.slice(i, i + 80));
    if (error) throw fail(error);
    out.push(...(data || []));
  }
  return out.sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
}
export async function saveResult(row) {
  const { error } = await supabase.from('ws_results').upsert({ ...row, updated_at: new Date().toISOString() });
  if (error) throw fail(error);
}
export async function deleteResult(row) {
  if (row.image_path) await supabase.storage.from(BUCKET).remove([row.image_path]);
  const { error } = await supabase.from('ws_results').delete().eq('id', row.id);
  if (error) throw fail(error);
}
export async function deleteAllResults(examId) {
  await removeImages(examId);
  const { error } = await supabase.from('ws_results').delete().eq('exam_id', examId);
  if (error) throw fail(error);
}

export async function uploadImage(path, blob) {
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: 'image/jpeg', upsert: true });
  if (error) throw new Error('Không lưu được ảnh phiếu: ' + error.message);
  return path;
}
export async function downloadImage(path) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) throw new Error('Không tải được ảnh phiếu: ' + error.message);
  return data;
}
async function removeImages(examId) {
  try {
    const { data } = await supabase.storage.from(BUCKET).list(examId, { limit: 1000 });
    if (data?.length) await supabase.storage.from(BUCKET).remove(data.map((f) => `${examId}/${f.name}`));
  } catch { /* ignore */ }
}

/* ---------- v91: Kho Chứa Đề (bảng ws_archive + bucket workstation/archive/<ngày>/) ---------- */
const missingArchive = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || /ws_archive/.test(e.message || '') && /does not exist|schema cache/.test(e.message || ''));
function failA(error) { const err = new Error(missingArchive(error) ? 'Chưa chạy migration_v91_ws_archive.sql trên Supabase.' : (error?.message || 'Lỗi Supabase')); err.missing = missingArchive(error); return err; }
export async function listArchive() {
  const { data, error } = await supabase.from('ws_archive').select('*').order('created_at', { ascending: false }).limit(1000);
  if (error) throw failA(error);
  return data || [];
}
export async function addArchive(row, blob, ext, mime) {
  const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // ngày theo giờ Việt Nam
  const path = `archive/${day}/${row.id}.${ext}`;
  const up = await supabase.storage.from(BUCKET).upload(path, blob, { contentType: mime, upsert: true });
  if (up.error) throw new Error('Không cất được file vào kho: ' + up.error.message);
  const { error } = await supabase.from('ws_archive').insert({ ...row, path, size: blob.size });
  if (error) { await supabase.storage.from(BUCKET).remove([path]); throw failA(error); }
  return path;
}
export async function downloadArchive(path) {
  const { data, error } = await supabase.storage.from(BUCKET).download(path);
  if (error) throw new Error('Không tải được file trong kho: ' + error.message);
  return data;
}
export async function deleteArchive(row) {
  if (row.path) await supabase.storage.from(BUCKET).remove([row.path]);
  const { error } = await supabase.from('ws_archive').delete().eq('id', row.id);
  if (error) throw failA(error);
}
