-- ============================================================================
-- migration_v136_dang_nhap_lai.sql
-- ĐĂNG NHẬP LẠI cho cư dân đã đăng ký (không cần mật khẩu):
--   • Sinh viên: MSSV + email đã đăng ký
--   • Khách (và cư dân cũ chưa có MSSV): họ tên + email đã đăng ký
-- Không thêm bảng, không sửa dữ liệu cũ. An toàn khi chạy lại.
-- ============================================================================

-- 1) Tìm hồ sơ cũ. Đăng ký nhiều lần -> lấy hồ sơ chưa bị khoá có nhiều lượt ghé nhất.
create or replace function public.kw_return_login(
  p_role text, p_email text, p_student_id text default null, p_full_name text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v public.site_visitors%rowtype;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_sid   text := upper(btrim(coalesce(p_student_id, '')));
  v_name  text := lower(regexp_replace(btrim(normalize(coalesce(p_full_name, ''), NFC)), '\s+', ' ', 'g'));
begin
  if v_email = '' or (p_role = 'student' and v_sid = '') or (p_role <> 'student' and v_name = '') then
    return jsonb_build_object('ok', false);
  end if;

  select sv.* into v
  from public.site_visitors sv
  where lower(btrim(sv.email)) = v_email
    and coalesce(btrim(sv.anon_id), '') <> ''
    and case when p_role = 'student'
          then upper(btrim(sv.student_id)) = v_sid
          else coalesce(btrim(sv.student_id), '') = ''
           and lower(regexp_replace(btrim(normalize(sv.full_name, NFC)), '\s+', ' ', 'g')) = v_name
        end
  order by coalesce(sv.blocked, false), coalesce(sv.visit_count, 0) desc, sv.created_at
  limit 1;

  if not found then return jsonb_build_object('ok', false); end if;
  if coalesce(v.blocked, false) then return jsonb_build_object('ok', false, 'blocked', true); end if;

  return jsonb_build_object(
    'ok', true, 'id', v.id, 'anon_id', v.anon_id, 'full_name', v.full_name, 'email', v.email,
    'birth_year', v.birth_year, 'field', v.field, 'role', v.role, 'student_id', v.student_id,
    'full_access', v.full_access, 'visit_count', v.visit_count,
    'avatar', v.avatar, 'onboarding', v.onboarding);
end;
$$;

-- 2) MSSV này đã có hồ sơ chưa? (chỉ trả true/false, để gợi ý đăng nhập lại khi đăng ký trùng)
create or replace function public.kw_student_registered(p_student_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.site_visitors
    where upper(btrim(student_id)) = upper(btrim(p_student_id)) and btrim(p_student_id) <> '');
$$;

grant execute on function public.kw_return_login(text, text, text, text) to anon, authenticated;
grant execute on function public.kw_student_registered(text) to anon, authenticated;

notify pgrst, 'reload schema';
