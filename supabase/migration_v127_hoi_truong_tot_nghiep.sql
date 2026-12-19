-- v127: WorkStation — Hội Trường Tốt Nghiệp + trang sinh viên /tot-nghiep.
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v64 (cc_is_admin), migration_v99_hoi_dong.sql (ws_gradebooks)
-- và migration_v122_diem_danh.sql (hàm dd_norm; file này tạo lại hàm đó y hệt nên chạy trước hay sau đều được).
-- Danh sách lớp dùng chung với Phòng Hội Đồng (ws_gradebooks). Các bảng ws_tn_* chỉ admin đọc/ghi.
-- Sinh viên KHÔNG đọc bảng trực tiếp: chỉ gọi 4 hàm tn_me / tn_open / tn_done / tn_note, mỗi lần đều kiểm MSSV + họ tên.

create table if not exists public.ws_tn_classes (
  gid text primary key,                         -- = ws_gradebooks.id
  data jsonb not null default '{}'::jsonb,      -- {open, title, major, teacher, letter, credits, lines:{sid: lời riêng}}
  updated_at timestamptz not null default now()
);
create table if not exists public.ws_tn_visits (
  gid text not null, sid text not null,
  count int not null default 0,
  done boolean not null default false,          -- đã xem hết phim
  look jsonb,                                   -- màu tóc / áo sinh viên chọn
  first_at timestamptz not null default now(), last_at timestamptz not null default now(), done_at timestamptz,
  primary key (gid, sid)
);
create table if not exists public.ws_tn_notes (
  id uuid primary key default gen_random_uuid(),
  gid text not null, sid text not null,
  name text not null default '',
  body text not null,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists ws_tn_notes_gid on public.ws_tn_notes (gid, created_at desc);

alter table public.ws_tn_classes enable row level security;
alter table public.ws_tn_visits enable row level security;
alter table public.ws_tn_notes enable row level security;
do $$
declare t text;
begin
  foreach t in array array['ws_tn_classes','ws_tn_visits','ws_tn_notes'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin())', t || '_admin', t);
  end loop;
end $$;

-- bỏ dấu tiếng Việt, chữ thường, gộp khoảng trắng (giống v122)
create or replace function public.dd_norm(t text) returns text language sql immutable as $$
  select btrim(regexp_replace(lower(translate(regexp_replace(normalize(coalesce(t,''), NFD), '[̀-ͯ]', '', 'g'), 'đĐ', 'dd')), '\s+', ' ', 'g'))
$$;

-- id sinh viên trong lớp tốt nghiệp đang mở; null nếu không khớp
create or replace function public.tn_find(p_gid text, p_mssv text, p_name text) returns text
language sql stable security definer set search_path = public as $$
  select s->>'id'
  from public.ws_gradebooks g
  join public.ws_tn_classes c on c.gid = g.id
  cross join lateral jsonb_array_elements(coalesce(g.data->'students','[]'::jsonb)) s
  where g.id = p_gid
    and coalesce((c.data->>'open')::boolean, true)
    and btrim(s->>'mssv') = btrim(p_mssv)
    and public.dd_norm(s->>'name') = public.dd_norm(p_name)
  limit 1
$$;

-- đăng nhập: các lớp tốt nghiệp đang mở có MSSV + họ tên này
create or replace function public.tn_me(p_mssv text, p_name text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n_any int; res jsonb; nm text;
begin
  if coalesce(btrim(p_mssv),'') = '' then return jsonb_build_object('error','none'); end if;
  select count(*) into n_any
  from public.ws_gradebooks g join public.ws_tn_classes c on c.gid = g.id
  cross join lateral jsonb_array_elements(coalesce(g.data->'students','[]'::jsonb)) s
  where btrim(s->>'mssv') = btrim(p_mssv) and coalesce((c.data->>'open')::boolean, true);
  if n_any = 0 then return jsonb_build_object('error','none'); end if;
  select jsonb_agg(jsonb_build_object('gid', g.id, 'name', g.data->>'name', 'course', g.data->>'course',
           'title', coalesce(nullif(c.data->>'title',''), g.data->>'name')) order by g.created_at),
         max(s->>'name')
    into res, nm
  from public.ws_gradebooks g join public.ws_tn_classes c on c.gid = g.id
  cross join lateral jsonb_array_elements(coalesce(g.data->'students','[]'::jsonb)) s
  where btrim(s->>'mssv') = btrim(p_mssv) and coalesce((c.data->>'open')::boolean, true)
    and public.dd_norm(s->>'name') = public.dd_norm(p_name);
  if res is null then return jsonb_build_object('error','name'); end if;
  return jsonb_build_object('name', nm, 'mssv', btrim(p_mssv), 'classes', res);
end $$;

-- vào hội trường: ghi một lượt vào, trả nội dung phim (lời riêng nếu thầy có viết, không thì thư chung)
create or replace function public.tn_open(p_gid text, p_mssv text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; g jsonb; c jsonb; v_name text; v_look jsonb;
begin
  v_sid := public.tn_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('error','denied'); end if;
  insert into public.ws_tn_visits (gid, sid, count) values (p_gid, v_sid, 1)
  on conflict (gid, sid) do update set count = ws_tn_visits.count + 1, last_at = now()
  returning look into v_look;
  select data into g from public.ws_gradebooks where id = p_gid;
  select data into c from public.ws_tn_classes where gid = p_gid;
  select s->>'name' into v_name from jsonb_array_elements(coalesce(g->'students','[]'::jsonb)) s where s->>'id' = v_sid limit 1;
  return jsonb_build_object(
    'gid', p_gid, 'sid', v_sid, 'name', v_name, 'look', v_look,
    'title', coalesce(nullif(c->>'title',''), g->>'name'),
    'major', coalesce(nullif(c->>'major',''), 'Ngành Truyền thông'),
    'teacher', coalesce(nullif(c->>'teacher',''), 'Thầy'),
    'letter', coalesce(nullif(c->'lines'->>v_sid,''), c->>'letter', ''),
    'classmates', case when coalesce((c->>'credits')::boolean, true)
      then coalesce((select jsonb_agg(s->>'name' order by i) from jsonb_array_elements(coalesce(g->'students','[]'::jsonb)) with ordinality as x(s, i) where coalesce(s->>'name','') <> ''), '[]'::jsonb)
      else '[]'::jsonb end,
    'notes', coalesce((select jsonb_agg(jsonb_build_object('name', n.name, 'body', n.body) order by n.created_at desc)
      from (select * from public.ws_tn_notes where gid = p_gid and not hidden order by created_at desc limit 80) n), '[]'::jsonb)
  );
end $$;

-- xem hết phim: lưu lại nhân vật em chọn
create or replace function public.tn_done(p_gid text, p_mssv text, p_name text, p_look jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text;
begin
  v_sid := public.tn_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('ok', false); end if;
  insert into public.ws_tn_visits (gid, sid, count, done, look, done_at) values (p_gid, v_sid, 1, true, p_look, now())
  on conflict (gid, sid) do update set done = true, look = coalesce(excluded.look, ws_tn_visits.look), done_at = coalesce(ws_tn_visits.done_at, now()), last_at = now();
  return jsonb_build_object('ok', true);
end $$;

-- dán lời nhắn lên bảng trắng của lớp (tối đa 5 lời mỗi bạn), trả lại cả bảng
create or replace function public.tn_note(p_gid text, p_mssv text, p_name text, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; v_name text; g jsonb;
begin
  v_sid := public.tn_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'denied'); end if;
  if coalesce(btrim(p_body),'') = '' then return jsonb_build_object('ok', false, 'err', 'empty'); end if;
  if (select count(*) from public.ws_tn_notes where gid = p_gid and sid = v_sid) >= 5 then return jsonb_build_object('ok', false, 'err', 'max'); end if;
  select data into g from public.ws_gradebooks where id = p_gid;
  select s->>'name' into v_name from jsonb_array_elements(coalesce(g->'students','[]'::jsonb)) s where s->>'id' = v_sid limit 1;
  insert into public.ws_tn_notes (gid, sid, name, body) values (p_gid, v_sid, coalesce(v_name,''), left(btrim(p_body), 160));
  return jsonb_build_object('ok', true, 'notes', coalesce((select jsonb_agg(jsonb_build_object('name', n.name, 'body', n.body) order by n.created_at desc)
      from (select * from public.ws_tn_notes where gid = p_gid and not hidden order by created_at desc limit 80) n), '[]'::jsonb));
end $$;

revoke all on function public.tn_find(text, text, text) from public, anon, authenticated;
grant execute on function public.tn_me(text, text) to anon, authenticated;
grant execute on function public.tn_open(text, text, text) to anon, authenticated;
grant execute on function public.tn_done(text, text, text, jsonb) to anon, authenticated;
grant execute on function public.tn_note(text, text, text, text) to anon, authenticated;
