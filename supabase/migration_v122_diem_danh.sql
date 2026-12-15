-- v122: WorkStation — Phòng Giáo Vụ (điểm danh) + trang sinh viên /diem-danh.
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v64 (hàm cc_is_admin) và migration_v99_hoi_dong.sql (ws_gradebooks).
-- Danh sách lớp dùng chung với Phòng Hội Đồng (ws_gradebooks). Các bảng ws_dd_* chỉ admin đọc/ghi.
-- Sinh viên KHÔNG đọc bảng trực tiếp: chỉ gọi 4 hàm dd_me / dd_view / dd_checkin / dd_leave, mỗi lần đều kiểm MSSV + họ tên.

create table if not exists public.ws_dd_classes (
  gid text primary key,                         -- = ws_gradebooks.id
  data jsonb not null default '{}'::jsonb,      -- {opt:{share,mask,leave,leaveMax,late,lateRule,early,earlyMin,bonusMax,perAbs}, sessions:['2026-09-22',…]}
  updated_at timestamptz not null default now()
);
create table if not exists public.ws_dd_marks (
  gid text not null,
  sid text not null,                            -- = id sinh viên trong ws_gradebooks.data.students
  k int not null,                               -- buổi thứ k (0 = buổi 1)
  cg text check (cg in ('C','T','V','P')),      -- cuối giờ / điểm danh chính
  dg boolean not null default false,            -- đầu giờ (★, điểm cộng)
  updated_at timestamptz not null default now(),
  primary key (gid, sid, k)
);
create table if not exists public.ws_dd_leaves (
  id uuid primary key default gen_random_uuid(),
  gid text not null, sid text not null, k int not null,
  reason text not null default '', proof text not null default '',
  status text not null default 'new' check (status in ('new','done','skip')),
  created_at timestamptz not null default now()
);
create index if not exists ws_dd_leaves_gid on public.ws_dd_leaves (gid, created_at desc);
create table if not exists public.ws_dd_visits (
  gid text not null, sid text not null,
  count int not null default 0,
  first_at timestamptz not null default now(), last_at timestamptz not null default now(),
  primary key (gid, sid)
);
create table if not exists public.ws_dd_live (
  gid text primary key,
  k int not null, phase text not null check (phase in ('dau','cuoi','one')),
  secret text not null, opened_at timestamptz not null default now(), until timestamptz not null,
  closed boolean not null default false
);

alter table public.ws_dd_classes enable row level security;
alter table public.ws_dd_marks enable row level security;
alter table public.ws_dd_leaves enable row level security;
alter table public.ws_dd_visits enable row level security;
alter table public.ws_dd_live enable row level security;
do $$
declare t text;
begin
  foreach t in array array['ws_dd_classes','ws_dd_marks','ws_dd_leaves','ws_dd_visits','ws_dd_live'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin())', t || '_admin', t);
  end loop;
end $$;

-- bỏ dấu tiếng Việt, chữ thường, gộp khoảng trắng: "Trần Thị  Mai Anh" → "tran thi mai anh"
create or replace function public.dd_norm(t text) returns text language sql immutable as $$
  select btrim(regexp_replace(lower(translate(regexp_replace(normalize(coalesce(t,''), NFD), '[̀-ͯ]', '', 'g'), 'đĐ', 'dd')), '\s+', ' ', 'g'))
$$;
-- mã 4 số của màn chiếu QR, đổi mỗi 20 giây (trình duyệt admin tính y hệt bằng SHA-256)
create or replace function public.dd_code(p_secret text, p_w bigint) returns text language sql immutable as $$
  select ((('x' || lpad(substr(encode(sha256(convert_to(p_secret || ':' || p_w::text, 'UTF8')), 'hex'), 1, 8), 16, '0'))::bit(64)::bigint % 9000) + 1000)::text
$$;

-- tìm id sinh viên trong lớp (lớp phải đang mở cho sinh viên xem); null nếu không khớp
create or replace function public.dd_find(p_gid text, p_mssv text, p_name text) returns text
language sql stable security definer set search_path = public as $$
  select s->>'id'
  from public.ws_gradebooks g
  join public.ws_dd_classes d on d.gid = g.id
  cross join lateral jsonb_array_elements(coalesce(g.data->'students','[]'::jsonb)) s
  where g.id = p_gid
    and coalesce((d.data->'opt'->>'share')::boolean, true)
    and btrim(s->>'mssv') = btrim(p_mssv)
    and public.dd_norm(s->>'name') = public.dd_norm(p_name)
  limit 1
$$;

-- đăng nhập trang điểm danh: trả các lớp có MSSV + họ tên này
create or replace function public.dd_me(p_mssv text, p_name text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n_any int; res jsonb; nm text;
begin
  if coalesce(btrim(p_mssv),'') = '' then return jsonb_build_object('error','none'); end if;
  select count(*) into n_any
  from public.ws_gradebooks g join public.ws_dd_classes d on d.gid = g.id
  cross join lateral jsonb_array_elements(coalesce(g.data->'students','[]'::jsonb)) s
  where btrim(s->>'mssv') = btrim(p_mssv) and coalesce((d.data->'opt'->>'share')::boolean, true);
  if n_any = 0 then return jsonb_build_object('error','none'); end if;
  select jsonb_agg(jsonb_build_object(
           'gid', g.id, 'name', g.data->>'name', 'course', g.data->>'course', 'school', g.data->>'school', 'term', g.data->>'term',
           'live', exists(select 1 from public.ws_dd_live l where l.gid = g.id and not l.closed and l.opened_at > now() - interval '4 hours'))
         order by g.created_at),
         max(s->>'name')
    into res, nm
  from public.ws_gradebooks g join public.ws_dd_classes d on d.gid = g.id
  cross join lateral jsonb_array_elements(coalesce(g.data->'students','[]'::jsonb)) s
  where btrim(s->>'mssv') = btrim(p_mssv) and coalesce((d.data->'opt'->>'share')::boolean, true)
    and public.dd_norm(s->>'name') = public.dd_norm(p_name);
  if res is null then return jsonb_build_object('error','name'); end if;
  return jsonb_build_object('name', nm, 'mssv', btrim(p_mssv), 'classes', res);
end $$;

-- xem bảng điểm danh một lớp (p_count = true thì ghi một lượt vào xem)
create or replace function public.dd_view(p_gid text, p_mssv text, p_name text, p_count boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; g jsonb; d jsonb; mask boolean;
begin
  v_sid := public.dd_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('error','denied'); end if;
  if p_count then
    insert into public.ws_dd_visits (gid, sid, count) values (p_gid, v_sid, 1)
    on conflict (gid, sid) do update set count = ws_dd_visits.count + 1, last_at = now();
  end if;
  select data into g from public.ws_gradebooks where id = p_gid;
  select data into d from public.ws_dd_classes where gid = p_gid;
  mask := coalesce((d->'opt'->>'mask')::boolean, true);
  return jsonb_build_object(
    'cls', jsonb_build_object('gid', p_gid, 'name', g->>'name', 'course', g->>'course', 'school', g->>'school', 'term', g->>'term'),
    'opt', d->'opt', 'sessions', coalesce(d->'sessions','[]'::jsonb), 'me', v_sid,
    'roster', coalesce((select jsonb_agg(jsonb_build_object('sid', s->>'id', 'name', s->>'name',
                 'mssv', case when s->>'id' = v_sid or not mask then s->>'mssv' else left(s->>'mssv',4) || '•••' || right(s->>'mssv',3) end) order by i)
               from jsonb_array_elements(coalesce(g->'students','[]'::jsonb)) with ordinality as x(s, i)), '[]'::jsonb),
    'marks', coalesce((select jsonb_agg(jsonb_build_object('sid', m.sid, 'k', m.k, 'cg', m.cg, 'dg', m.dg)) from public.ws_dd_marks m where m.gid = p_gid), '[]'::jsonb),
    'live', (select jsonb_build_object('k', l.k, 'phase', l.phase, 'until', l.until, 'now', now()) from public.ws_dd_live l
             where l.gid = p_gid and not l.closed and l.opened_at > now() - interval '4 hours'),
    'leaves', coalesce((select jsonb_agg(jsonb_build_object('k', v.k, 'status', v.status, 'at', v.created_at) order by v.created_at) from public.ws_dd_leaves v where v.gid = p_gid and v.sid = v_sid), '[]'::jsonb)
  );
end $$;

-- sinh viên nhập mã 4 số / quét QR trên màn chiếu
create or replace function public.dd_checkin(p_gid text, p_mssv text, p_name text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; L public.ws_dd_live%rowtype; w bigint; d jsonb; v text; cur text;
begin
  v_sid := public.dd_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'denied'); end if;
  select * into L from public.ws_dd_live where gid = p_gid and not closed and opened_at > now() - interval '4 hours';
  if not found then return jsonb_build_object('ok', false, 'err', 'closed'); end if;
  w := floor(extract(epoch from now()) / 20)::bigint;
  if btrim(coalesce(p_code,'')) not in (public.dd_code(L.secret, w), public.dd_code(L.secret, w - 1), public.dd_code(L.secret, w + 1)) then
    return jsonb_build_object('ok', false, 'err', 'code');
  end if;
  if L.phase = 'dau' then
    if now() > L.until then return jsonb_build_object('ok', false, 'err', 'late'); end if;
    insert into public.ws_dd_marks (gid, sid, k, dg) values (p_gid, v_sid, L.k, true)
    on conflict (gid, sid, k) do update set dg = true, updated_at = now();
    return jsonb_build_object('ok', true, 'v', 'E', 'k', L.k);
  end if;
  select data into d from public.ws_dd_classes where gid = p_gid;
  v := case when L.phase = 'cuoi' or now() <= L.until or not coalesce((d->'opt'->>'late')::boolean, true) then 'C' else 'T' end;
  insert into public.ws_dd_marks (gid, sid, k, cg) values (p_gid, v_sid, L.k, v)
  on conflict (gid, sid, k) do update set cg = coalesce(ws_dd_marks.cg, excluded.cg), updated_at = now()
  returning cg into cur;
  return jsonb_build_object('ok', true, 'v', cur, 'k', L.k);
end $$;

-- sinh viên gửi phiếu xin nghỉ (giảng viên xem rồi tự đánh dấu P)
create or replace function public.dd_leave(p_gid text, p_mssv text, p_name text, p_k int, p_reason text, p_proof text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; d jsonb; mx int; used int;
begin
  v_sid := public.dd_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'denied'); end if;
  select data into d from public.ws_dd_classes where gid = p_gid;
  if not coalesce((d->'opt'->>'leave')::boolean, false) then return jsonb_build_object('ok', false, 'err', 'off'); end if;
  if p_k is null or p_k < 0 or p_k >= jsonb_array_length(coalesce(d->'sessions','[]'::jsonb)) then return jsonb_build_object('ok', false, 'err', 'k'); end if;
  if coalesce(btrim(p_reason),'') = '' then return jsonb_build_object('ok', false, 'err', 'reason'); end if;
  mx := coalesce((d->'opt'->>'leaveMax')::int, 2);
  select (select count(*) from public.ws_dd_marks where gid = p_gid and sid = v_sid and cg = 'P')
       + (select count(*) from public.ws_dd_leaves where gid = p_gid and sid = v_sid and status = 'new') into used;
  if used >= mx then return jsonb_build_object('ok', false, 'err', 'max'); end if;
  if exists(select 1 from public.ws_dd_leaves where gid = p_gid and sid = v_sid and k = p_k and status = 'new') then return jsonb_build_object('ok', false, 'err', 'dup'); end if;
  insert into public.ws_dd_leaves (gid, sid, k, reason, proof) values (p_gid, v_sid, p_k, left(btrim(p_reason), 1000), left(btrim(coalesce(p_proof,'')), 500));
  return jsonb_build_object('ok', true);
end $$;

-- admin mở màn chiếu QR (giờ lấy theo máy chủ để mã khớp)
create or replace function public.dd_live_open(p_gid text, p_k int, p_phase text, p_min int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare s text := md5(random()::text || clock_timestamp()::text || p_gid) || md5(random()::text); r public.ws_dd_live%rowtype;
begin
  if not public.cc_is_admin() then raise exception 'not admin'; end if;
  insert into public.ws_dd_live (gid, k, phase, secret, opened_at, until, closed)
  values (p_gid, p_k, p_phase, s, now(), now() + make_interval(mins => greatest(0, coalesce(p_min, 10))), false)
  on conflict (gid) do update set k = excluded.k, phase = excluded.phase, secret = excluded.secret, opened_at = now(), until = excluded.until, closed = false
  returning * into r;
  return jsonb_build_object('secret', r.secret, 'until', r.until, 'now', now(), 'k', r.k, 'phase', r.phase);
end $$;
create or replace function public.dd_live_end(p_gid text, p_close boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not public.cc_is_admin() then raise exception 'not admin'; end if;
  if p_close then update public.ws_dd_live set closed = true where gid = p_gid;
  else update public.ws_dd_live set until = now() where gid = p_gid; end if;
  return jsonb_build_object('now', now());
end $$;

revoke all on function public.dd_find(text, text, text) from public, anon, authenticated;
grant execute on function public.dd_me(text, text) to anon, authenticated;
grant execute on function public.dd_view(text, text, text, boolean) to anon, authenticated;
grant execute on function public.dd_checkin(text, text, text, text) to anon, authenticated;
grant execute on function public.dd_leave(text, text, text, int, text, text) to anon, authenticated;
revoke all on function public.dd_live_open(text, int, text, int) from public, anon;
revoke all on function public.dd_live_end(text, boolean) from public, anon;
grant execute on function public.dd_live_open(text, int, text, int) to authenticated;
grant execute on function public.dd_live_end(text, boolean) to authenticated;

notify pgrst, 'reload schema';
