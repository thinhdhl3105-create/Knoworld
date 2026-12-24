// ---------------------------------------------------------------------------
// v136: ĐĂNG NHẬP LẠI — sinh viên: MSSV + email · khách: họ tên + email.
// Hồ sơ cũ gắn với anon_id, nên đăng nhập lại = lấy lại anon_id cũ cho trình duyệt này.
// Nhân vật, streak, công đức, vịt ở My Home… sau đó tự tải về theo anon_id.
// ---------------------------------------------------------------------------
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { loadCharacter } from './characters';

// Bản sao trên máy của người dùng trước -> bỏ đi để không đè lên dữ liệu cũ trên server.
const LOCAL_COPIES = [
  'kw_avatar', 'kw_mychar_v1', 'kw_temple', 'kw_home_ducks', 'kw_onboarding', 'kw_visited_concepts',
  'kw_badges_seen', 'kw_view_count', 'kw_review_done', 'kw_review_snooze', 'kw_last_visit_day', 'kw_blocked',
];

// -> { ok } | { ok:false, notFound|blocked|error }
export async function returnLogin({ role, email, studentId, fullName }) {
  if (!isSupabaseConfigured) return { ok: false, error: 'Supabase chưa được cấu hình.' };
  const { data, error } = await supabase.rpc('kw_return_login', {
    p_role: role === 'student' ? 'student' : 'stranger',
    p_email: (email || '').trim(),
    p_student_id: role === 'student' ? (studentId || '').trim() : null,
    p_full_name: role === 'student' ? null : (fullName || '').trim(),
  });
  if (error) return { ok: false, error: error.message };
  if (data?.blocked) return { ok: false, blocked: true };
  if (!data?.ok || !data.anon_id) return { ok: false, notFound: true };

  const ls = window.localStorage;
  if (ls.getItem('kw_anon_id') !== data.anon_id) {
    LOCAL_COPIES.forEach((k) => ls.removeItem(k));
    sessionStorage.removeItem('kw_visit_session');
  }
  ls.setItem('kw_anon_id', data.anon_id);
  ls.setItem('kw_visits', String(data.visit_count || 1));
  ls.setItem('kw_tour_done', '1');
  if (data.avatar) ls.setItem('kw_avatar', JSON.stringify(data.avatar));
  if (data.onboarding) ls.setItem('kw_onboarding', JSON.stringify({ stamps: [], ...data.onboarding }));
  try { await loadCharacter(); } catch { /* tải lại sau ở My Characters */ }
  // Ghi hồ sơ sau cùng: có dòng này thì cổng vào mới mở.
  ls.setItem('kw_visitor', JSON.stringify({
    id: data.id, full_name: data.full_name, email: data.email, birth_year: data.birth_year,
    field: data.field, role: data.role, student_id: data.student_id, full_access: !!data.full_access,
  }));
  return { ok: true, name: data.full_name };
}

export async function studentRegistered(studentId) {
  if (!isSupabaseConfigured) return false;
  const { data, error } = await supabase.rpc('kw_student_registered', { p_student_id: (studentId || '').trim() });
  return !error && data === true;
}
