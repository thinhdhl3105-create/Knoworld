-- ============================================================================
-- migration_v146_tu_dien_va_nhom.sql
-- PHÒNG GIÁO VỤ: sinh viên quét QR tự điền tên (lớp chưa có danh sách) + tự đăng ký nhóm.
--   • ws_dd_regs   : bạn tự điền MSSV + họ tên, chờ giảng viên đối chiếu với danh sách chính thức
--   • ws_dd_groups : nhóm đang chia (nháp). Bấm "Chốt nhóm" trên web thì mới ghi sang Phòng Hội Đồng
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v122_diem_danh.sql.
-- Không sửa, không xoá dữ liệu đang có. An toàn khi chạy lại.
-- ============================================================================
create table if not exists public.ws_dd_regs (
  gid text not null,                            -- = ws_gradebooks.id
  id text not null,                             -- dùng làm sid trong ws_dd_marks cho tới khi đối chiếu
  mssv text not null, name text not null,
  k int not null default 0,                     -- buổi tự điền
  created_at timestamptz not null default now(),
  primary key (gid, id),
  unique (gid, mssv)
);
create table if not exists public.ws_dd_groups (
  gid text not null, sid text not null,
  grp text not null default '',                 -- '' = rời nhóm
  by_sv boolean not null default false,         -- sinh viên tự chọn hay giảng viên xếp
  updated_at timestamptz not null default now(),
  primary key (gid, sid)
);
alter table public.ws_dd_regs enable row level security;
alter table public.ws_dd_groups enable row level security;
do $$
declare t text;
begin
  foreach t in array array['ws_dd_regs','ws_dd_groups'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin())', t || '_admin', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------- tiện ích
-- MSSV: bỏ khoảng trắng, chữ hoa
create or replace function public.dd_id(t text) returns text language sql immutable as $$
  select upper(regexp_replace(coalesce(t,''), '\s+', '', 'g')) $$;

-- mọi người trong lớp: danh sách Phòng Hội Đồng + các bạn tự điền chưa đối chiếu; grp = nhóm nháp nếu có, không thì nhóm đã chốt
create or replace function public.dd_people(p_gid text)
returns table (sid text, mssv text, name text, grp text, tmp boolean, ord bigint)
language sql stable security definer set search_path = public as $$
  with st as (
    select x.s->>'id' as sid, btrim(x.s->>'mssv') as mssv, x.s->>'name' as name, btrim(coalesce(x.s->>'group','')) as g0, x.i as ord
    from public.ws_gradebooks g cross join lateral jsonb_array_elements(coalesce(g.data->'students','[]'::jsonb)) with ordinality as x(s, i)
    where g.id = p_gid and x.s->>'id' is not null
  ), al as (
    select st.sid, st.mssv, st.name, st.g0, false as tmp, st.ord from st
    union all
    select r.id, r.mssv, r.name, '', true, 100000 + row_number() over (order by r.created_at, r.id)
    from public.ws_dd_regs r where r.gid = p_gid and not exists (select 1 from st where public.dd_id(st.mssv) = r.mssv)
  )
  select al.sid, al.mssv, al.name, coalesce(q.grp, al.g0), al.tmp, al.ord
  from al left join public.ws_dd_groups q on q.gid = p_gid and q.sid = al.sid
$$;

-- Vé quét QR: mã 4 số đổi mỗi 20 giây, mà gõ MSSV + họ tên thì lâu hơn. Mở trang là đổi mã lấy vé, vé dùng được 10 phút.
create or replace function public.dd_ticket(p_secret text, p_ep bigint) returns text language sql immutable as $$
  select p_ep::text || '.' || substr(encode(sha256(convert_to(p_secret || ':ve:' || p_ep::text, 'UTF8')), 'hex'), 1, 32) $$;
-- mã hoặc vé hợp lệ → thời điểm quét; sai → null
create or replace function public.dd_scan_at(p_secret text, p_code text) returns timestamptz
language plpgsql stable as $$
declare c text := btrim(coalesce(p_code,'')); w bigint := floor(extract(epoch from now()) / 20)::bigint; ep bigint;
begin
  if c ~ '^\d{4}$' then
    if c in (public.dd_code(p_secret, w), public.dd_code(p_secret, w - 1), public.dd_code(p_secret, w + 1)) then return now(); end if;
    return null;
  end if;
  if c !~ '^\d{9,11}\.[0-9a-f]{32}$' then return null; end if;
  ep := split_part(c, '.', 1)::bigint;
  if c = public.dd_ticket(p_secret, ep) and to_timestamp(ep) between now() - interval '10 minutes' and now() + interval '5 seconds' then return to_timestamp(ep); end if;
  return null;
end $$;

-- ---------------------------------------------------------------- đăng nhập, xem bảng (thêm các bạn tự điền + nhóm)
create or replace function public.dd_find(p_gid text, p_mssv text, p_name text) returns text
language sql stable security definer set search_path = public as $$
  select p.sid from public.ws_dd_classes d cross join lateral public.dd_people(d.gid) p
  where d.gid = p_gid
    and coalesce((d.data->'opt'->>'share')::boolean, true)
    and public.dd_id(p_mssv) <> '' and public.dd_id(p.mssv) = public.dd_id(p_mssv)
    and public.dd_norm(p.name) = public.dd_norm(p_name)
  limit 1
$$;

create or replace function public.dd_me(p_mssv text, p_name text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare n_any int; res jsonb; nm text;
begin
  if public.dd_id(p_mssv) = '' then return jsonb_build_object('error','none'); end if;
  with hit as materialized (
    select g.id, g.data, g.created_at, p.name as pname, public.dd_norm(p.name) = public.dd_norm(p_name) as ok
    from public.ws_gradebooks g join public.ws_dd_classes d on d.gid = g.id
    cross join lateral public.dd_people(g.id) p
    where coalesce((d.data->'opt'->>'share')::boolean, true) and public.dd_id(p.mssv) = public.dd_id(p_mssv)
  )
  select count(*), max(pname) filter (where ok),
    jsonb_agg(jsonb_build_object(
      'gid', id, 'name', data->>'name', 'course', data->>'course', 'school', data->>'school', 'term', data->>'term',
      'live', exists(select 1 from public.ws_dd_live l where l.gid = id and not l.closed and l.opened_at > now() - interval '4 hours'))
      order by created_at) filter (where ok)
    into n_any, nm, res from hit;
  if n_any = 0 then return jsonb_build_object('error','none'); end if;
  if res is null then return jsonb_build_object('error','name'); end if;
  return jsonb_build_object('name', nm, 'mssv', btrim(p_mssv), 'classes', res);
end $$;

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
    'roster', coalesce((select jsonb_agg(jsonb_build_object('sid', p.sid, 'name', p.name, 'grp', p.grp, 'tmp', p.tmp,
                 'mssv', case when p.sid = v_sid or not mask then p.mssv else left(p.mssv,4) || '•••' || right(p.mssv,3) end) order by p.ord)
               from public.dd_people(p_gid) p), '[]'::jsonb),
    'marks', coalesce((select jsonb_agg(jsonb_build_object('sid', m.sid, 'k', m.k, 'cg', m.cg, 'dg', m.dg)) from public.ws_dd_marks m where m.gid = p_gid), '[]'::jsonb),
    'live', (select jsonb_build_object('k', l.k, 'phase', l.phase, 'until', l.until, 'now', now()) from public.ws_dd_live l
             where l.gid = p_gid and not l.closed and l.opened_at > now() - interval '4 hours'),
    'leaves', coalesce((select jsonb_agg(jsonb_build_object('k', v.k, 'status', v.status, 'at', v.created_at) order by v.created_at) from public.ws_dd_leaves v where v.gid = p_gid and v.sid = v_sid), '[]'::jsonb)
  );
end $$;

-- ---------------------------------------------------------------- điểm danh bằng mã 4 số hoặc vé quét QR
create or replace function public.dd_mark_live(p_gid text, p_sid text, L public.ws_dd_live, p_at timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb; v text; cur text;
begin
  if L.phase = 'dau' then
    if p_at > L.until then return jsonb_build_object('ok', false, 'err', 'late'); end if;
    insert into public.ws_dd_marks (gid, sid, k, dg) values (p_gid, p_sid, L.k, true)
    on conflict (gid, sid, k) do update set dg = true, updated_at = now();
    return jsonb_build_object('ok', true, 'v', 'E', 'k', L.k);
  end if;
  select data into d from public.ws_dd_classes where gid = p_gid;
  v := case when L.phase = 'cuoi' or p_at <= L.until or not coalesce((d->'opt'->>'late')::boolean, true) then 'C' else 'T' end;
  insert into public.ws_dd_marks (gid, sid, k, cg) values (p_gid, p_sid, L.k, v)
  on conflict (gid, sid, k) do update set cg = coalesce(ws_dd_marks.cg, excluded.cg), updated_at = now()
  returning cg into cur;
  return jsonb_build_object('ok', true, 'v', cur, 'k', L.k);
end $$;

create or replace function public.dd_checkin(p_gid text, p_mssv text, p_name text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; L public.ws_dd_live%rowtype; t timestamptz;
begin
  v_sid := public.dd_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'denied'); end if;
  select * into L from public.ws_dd_live where gid = p_gid and not closed and opened_at > now() - interval '4 hours';
  if not found then return jsonb_build_object('ok', false, 'err', 'closed'); end if;
  t := public.dd_scan_at(L.secret, p_code);
  if t is null then return jsonb_build_object('ok', false, 'err', 'code'); end if;
  return public.dd_mark_live(p_gid, v_sid, L, t);
end $$;

-- vừa quét QR: tên lớp, có được tự điền tên không, và vé
create or replace function public.dd_gate(p_gid text, p_code text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare g jsonb; d jsonb; L public.ws_dd_live%rowtype; tk text;
begin
  select data into d from public.ws_dd_classes where gid = p_gid;
  select data into g from public.ws_gradebooks where id = p_gid;
  if d is null or g is null or not coalesce((d->'opt'->>'share')::boolean, true) then return jsonb_build_object('ok', false); end if;
  select * into L from public.ws_dd_live where gid = p_gid and not closed and opened_at > now() - interval '4 hours';
  if found and p_code ~ '^\s*\d{4}\s*$' and public.dd_scan_at(L.secret, p_code) is not null then tk := public.dd_ticket(L.secret, floor(extract(epoch from now()))::bigint); end if;
  return jsonb_build_object('ok', true, 'name', g->>'name', 'course', g->>'course', 'live', L.gid is not null, 'ticket', tk,
    'self', coalesce((d->'opt'->>'selfReg')::boolean, false), 'grp', coalesce((d->'opt'->>'grpOpen')::boolean, false));
end $$;

-- sinh viên tự điền tên vào lớp chưa có danh sách (chỉ khi lớp bật "tự điền" và đang mở QR), đồng thời điểm danh luôn
create or replace function public.dd_join(p_gid text, p_mssv text, p_name text, p_code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb; L public.ws_dd_live%rowtype; t timestamptz; v_id text := public.dd_id(p_mssv); v_name text := btrim(regexp_replace(coalesce(p_name,''), '\s+', ' ', 'g')); v_sid text; v_new boolean := false; r jsonb;
begin
  select data into d from public.ws_dd_classes where gid = p_gid;
  if d is null or not coalesce((d->'opt'->>'share')::boolean, true) then return jsonb_build_object('ok', false, 'err', 'denied'); end if;
  select * into L from public.ws_dd_live where gid = p_gid and not closed and opened_at > now() - interval '4 hours';
  if not found then return jsonb_build_object('ok', false, 'err', 'closed'); end if;
  t := public.dd_scan_at(L.secret, p_code);
  if t is null then return jsonb_build_object('ok', false, 'err', 'code'); end if;
  v_sid := public.dd_find(p_gid, v_id, v_name);
  if v_sid is null then
    if exists (select 1 from public.dd_people(p_gid) p where public.dd_id(p.mssv) = v_id) then return jsonb_build_object('ok', false, 'err', 'taken'); end if;
    if not coalesce((d->'opt'->>'selfReg')::boolean, false) then return jsonb_build_object('ok', false, 'err', 'off'); end if;
    if v_id !~ '^[A-Z]{0,3}[0-9]{6,12}$' then return jsonb_build_object('ok', false, 'err', 'mssv'); end if;
    if length(v_name) < 4 or length(v_name) > 80 or v_name !~ ' ' or v_name ~ '[0-9<>]' then return jsonb_build_object('ok', false, 'err', 'hoten'); end if;
    if (select count(*) from public.ws_dd_regs where gid = p_gid) >= 300 then return jsonb_build_object('ok', false, 'err', 'full'); end if;
    v_sid := 'r' || substr(md5(random()::text || clock_timestamp()::text || v_id), 1, 12);
    insert into public.ws_dd_regs (gid, id, mssv, name, k) values (p_gid, v_sid, v_id, v_name, L.k) on conflict (gid, mssv) do nothing;
    if not found then -- hai lần bấm cùng lúc
      v_sid := public.dd_find(p_gid, v_id, v_name); if v_sid is null then return jsonb_build_object('ok', false, 'err', 'taken'); end if;
    else v_new := true; end if;
  end if;
  r := public.dd_mark_live(p_gid, v_sid, L, t);
  return jsonb_build_object('ok', true, 'new', v_new, 'mark', r);
end $$;

-- sinh viên chọn nhóm (p_n = 0: rời nhóm). Khoá theo lớp để hai bạn không cùng giành chỗ cuối.
create or replace function public.dd_group(p_gid text, p_mssv text, p_name text, p_n int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v_sid text; d jsonb; mx int; lab text;
begin
  v_sid := public.dd_find(p_gid, p_mssv, p_name);
  if v_sid is null then return jsonb_build_object('ok', false, 'err', 'denied'); end if;
  perform pg_advisory_xact_lock(hashtext('dd_group:' || p_gid));
  select data into d from public.ws_dd_classes where gid = p_gid;
  if not coalesce((d->'opt'->>'grpOpen')::boolean, false) then return jsonb_build_object('ok', false, 'err', 'off'); end if;
  if p_n is null or p_n < 0 or p_n > coalesce((d->'opt'->>'grpN')::int, 0) then return jsonb_build_object('ok', false, 'err', 'n'); end if;
  lab := case when p_n = 0 then '' else 'Nhóm ' || p_n end; mx := coalesce((d->'opt'->>'grpMax')::int, 5);
  if p_n > 0 and (select count(*) from public.dd_people(p_gid) p where p.grp = lab and p.sid <> v_sid) >= mx then return jsonb_build_object('ok', false, 'err', 'full'); end if;
  insert into public.ws_dd_groups (gid, sid, grp, by_sv) values (p_gid, v_sid, lab, true)
  on conflict (gid, sid) do update set grp = excluded.grp, by_sv = true, updated_at = now();
  return jsonb_build_object('ok', true, 'grp', lab);
end $$;

-- ---------------------------------------------------------------- admin: ghép bạn tự điền vào sinh viên trong danh sách
-- p_pairs: [{"from": id tự điền, "to": id sinh viên}] — dấu điểm danh, phiếu nghỉ, lượt xem, nhóm đi theo
create or replace function public.dd_merge(p_gid text, p_pairs jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare x record; n int := 0;
begin
  if not public.cc_is_admin() then raise exception 'not admin'; end if;
  for x in select j->>'from' as f, j->>'to' as t from jsonb_array_elements(p_pairs) j loop
    if x.t is null or x.f = x.t or not exists (select 1 from public.ws_dd_regs where gid = p_gid and id = x.f) then continue; end if;
    if not exists (select 1 from public.ws_gradebooks g, jsonb_array_elements(coalesce(g.data->'students','[]'::jsonb)) s where g.id = p_gid and s->>'id' = x.t) then continue; end if;
    insert into public.ws_dd_marks (gid, sid, k, cg, dg, updated_at) select gid, x.t, k, cg, dg, updated_at from public.ws_dd_marks where gid = p_gid and sid = x.f
    on conflict (gid, sid, k) do update set cg = coalesce(ws_dd_marks.cg, excluded.cg), dg = ws_dd_marks.dg or excluded.dg;
    delete from public.ws_dd_marks where gid = p_gid and sid = x.f;
    update public.ws_dd_leaves set sid = x.t where gid = p_gid and sid = x.f;
    insert into public.ws_dd_visits (gid, sid, count, first_at, last_at) select gid, x.t, count, first_at, last_at from public.ws_dd_visits where gid = p_gid and sid = x.f
    on conflict (gid, sid) do update set count = ws_dd_visits.count + excluded.count, first_at = least(ws_dd_visits.first_at, excluded.first_at), last_at = greatest(ws_dd_visits.last_at, excluded.last_at);
    delete from public.ws_dd_visits where gid = p_gid and sid = x.f;
    insert into public.ws_dd_groups (gid, sid, grp, by_sv) select gid, x.t, grp, by_sv from public.ws_dd_groups where gid = p_gid and sid = x.f on conflict (gid, sid) do nothing;
    delete from public.ws_dd_groups where gid = p_gid and sid = x.f;
    delete from public.ws_dd_regs where gid = p_gid and id = x.f;
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- quyền gọi hàm
do $$
declare f text;
begin
  foreach f in array array['dd_people(text)', 'dd_find(text,text,text)', 'dd_ticket(text,bigint)', 'dd_scan_at(text,text)', 'dd_mark_live(text,text,public.ws_dd_live,timestamptz)'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['dd_me(text,text)', 'dd_view(text,text,text,boolean)', 'dd_checkin(text,text,text,text)', 'dd_gate(text,text)', 'dd_join(text,text,text,text)', 'dd_group(text,text,text,int)'] loop
    execute format('grant execute on function public.%s to anon, authenticated', f);
  end loop;
  revoke all on function public.dd_merge(text, jsonb) from public, anon;
  grant execute on function public.dd_merge(text, jsonb) to authenticated;
end $$;

notify pgrst, 'reload schema';
select 'Xong v146: tự điền tên + đăng ký nhóm đã sẵn sàng' as "Kết quả";
