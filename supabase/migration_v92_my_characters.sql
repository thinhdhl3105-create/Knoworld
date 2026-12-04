-- ============================================================================
-- migration_v92_my_characters.sql
-- MY CHARACTERS (Đồi Sao) — mỗi trình duyệt / tài khoản có 1 nhân vật 3D.
--   • Bảng kw_characters: tên, cấu hình nhân vật (cfg), trạng thái nuôi (state: Sao, đồ đã mở, tủ đồ…)
--   • Không ai đọc/ghi thẳng bảng: mọi thao tác qua RPC SECURITY DEFINER (giống set_visitor_avatar).
--     - kw_char_get(anon_id)        : lấy nhân vật của mình (theo anon_id, hoặc theo email nếu đã đăng nhập)
--     - kw_char_save(anon_id, …)    : tạo / cập nhật nhân vật của mình
--     - kw_char_ping(anon_id)       : báo "đang online" (đèn lồng sáng)
--     - kw_char_neighbors(anon_id)  : 3 cư dân khác ghé gần nhất (chỉ tên + ngoại hình, không có email)
--
-- Chạy trong: Supabase Dashboard > SQL Editor > New query. An toàn khi chạy lại.
-- ============================================================================

create table if not exists public.kw_characters (
  id          bigserial primary key,
  anon_id     text not null unique,
  user_email  text,
  name        text not null default '',
  cfg         jsonb not null default '{}'::jsonb,
  state       jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  seen_at     timestamptz not null default now()
);

create index if not exists kw_characters_seen_idx  on public.kw_characters (seen_at desc);
create index if not exists kw_characters_email_idx on public.kw_characters (lower(user_email));

alter table public.kw_characters enable row level security;
-- Không tạo policy select/insert: khách chỉ đi qua các hàm bên dưới.
revoke all on public.kw_characters from anon, authenticated;

-- Lấy nhân vật của chính mình -------------------------------------------------
create or replace function public.kw_char_get(p_anon_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
  r public.kw_characters;
begin
  select * into r from public.kw_characters c
  where c.anon_id = p_anon_id or (v_email is not null and lower(c.user_email) = v_email)
  order by (c.anon_id = p_anon_id) desc, c.updated_at desc
  limit 1;
  if r.id is null then return null; end if;
  return jsonb_build_object('id', r.id, 'name', r.name, 'cfg', r.cfg, 'state', r.state,
                            'created_at', r.created_at, 'seen_at', r.seen_at);
end;
$$;

-- Tạo / cập nhật nhân vật của mình -------------------------------------------
create or replace function public.kw_char_save(p_anon_id text, p_name text, p_cfg jsonb, p_state jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
  v_id bigint;
  v_created timestamptz;
begin
  if p_anon_id is null or length(trim(p_anon_id)) < 8 then return null; end if;
  if p_cfg is null or jsonb_typeof(p_cfg) <> 'object' or length(p_cfg::text) > 4000 then return null; end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' or length(p_state::text) > 12000 then return null; end if;
  p_name := left(coalesce(trim(p_name), ''), 24);

  select id into v_id from public.kw_characters
  where anon_id = p_anon_id or (v_email is not null and lower(user_email) = v_email)
  order by (anon_id = p_anon_id) desc, updated_at desc
  limit 1;

  if v_id is null then
    insert into public.kw_characters (anon_id, user_email, name, cfg, state)
    values (p_anon_id, v_email, p_name, p_cfg, p_state)
    returning id, created_at into v_id, v_created;
  else
    update public.kw_characters
    set name = p_name, cfg = p_cfg, state = p_state,
        user_email = coalesce(v_email, user_email),
        updated_at = now(), seen_at = now()
    where id = v_id
    returning created_at into v_created;
  end if;
  return jsonb_build_object('id', v_id, 'created_at', v_created);
end;
$$;

-- Đang online ------------------------------------------------------------------
create or replace function public.kw_char_ping(p_anon_id text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(nullif(auth.jwt() ->> 'email', ''));
begin
  update public.kw_characters set seen_at = now()
  where anon_id = p_anon_id or (v_email is not null and lower(user_email) = v_email);
  return found;
end;
$$;

-- Hàng xóm cùng ngắm sao --------------------------------------------------------
create or replace function public.kw_char_neighbors(p_anon_id text, p_limit int default 3)
returns table (id bigint, name text, cfg jsonb, seen_at timestamptz)
language sql
security definer
set search_path = public
as $$
  select c.id, c.name, c.cfg, c.seen_at
  from public.kw_characters c
  where c.anon_id <> coalesce(p_anon_id, '')
    and (auth.jwt() ->> 'email' is null or lower(coalesce(c.user_email, '')) <> lower(auth.jwt() ->> 'email'))
    and length(c.name) > 0
  order by c.seen_at desc
  limit least(greatest(coalesce(p_limit, 3), 1), 6);
$$;

grant execute on function public.kw_char_get(text) to anon, authenticated;
grant execute on function public.kw_char_save(text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.kw_char_ping(text) to anon, authenticated;
grant execute on function public.kw_char_neighbors(text, int) to anon, authenticated;
