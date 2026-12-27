-- ============================================================================
-- migration_v140_khoa_sao_luu.sql
-- PHÒNG HỘI ĐỒNG: tự sao lưu điểm + khoá điểm bằng mật khẩu.
--   • ws_backups  : bản chụp hồ sơ lớp (kèm mẫu phiếu đang dùng), máy chủ tự ghi TRƯỚC khi điểm bị đổi/xoá
--   • ws_locks    : cột điểm nào đang khoá. Khoá chặn ngay ở cơ sở dữ liệu, tab cũ hay máy khác cũng không ghi đè được
--   • ws_lock_pw  : mật khẩu khoá điểm (chỉ lưu dạng băm, web không đọc được)
-- Cần đã chạy migration_v99_hoi_dong.sql. Không sửa điểm hiện có. An toàn khi chạy lại.
--
-- QUÊN MẬT KHẨU: chạy dòng này trong SQL Editor rồi đặt mật khẩu mới trên web (các cột vẫn khoá):
--   delete from public.ws_lock_pw;
-- ============================================================================
create schema if not exists extensions;
create extension if not exists pgcrypto with schema extensions;

create table if not exists public.ws_backups (
  id bigint generated always as identity primary key,
  gid text not null,                         -- = ws_gradebooks.id (không khoá ngoại: lớp bị xoá vẫn còn bản sao lưu)
  name text not null default '',
  course text not null default '',
  reason text not null default 'auto',       -- auto | big | tpl | rubric | delete | lock | manual | before_restore | first
  data jsonb not null,
  rubrics jsonb not null default '[]'::jsonb, -- [{id, name, data}] các mẫu phiếu lớp đang dùng lúc đó
  created_at timestamptz not null default now()
);
create index if not exists ws_backups_gid_idx on public.ws_backups (gid, id desc);

create table if not exists public.ws_locks (
  gid text not null,
  aid text not null,                         -- = id cột điểm trong data.asm
  locked_at timestamptz not null default now(),
  primary key (gid, aid)
);
create table if not exists public.ws_lock_pw (
  id int primary key default 1 check (id = 1),
  hash text not null,
  fails int not null default 0,
  wait_until timestamptz,
  updated_at timestamptz not null default now()
);

alter table public.ws_backups enable row level security;
alter table public.ws_locks   enable row level security;
alter table public.ws_lock_pw enable row level security;   -- không có policy: chỉ hàm bên dưới đọc được
revoke all on public.ws_backups, public.ws_locks, public.ws_lock_pw from anon, authenticated;
grant select on public.ws_backups, public.ws_locks to authenticated;
drop policy if exists ws_backups_admin on public.ws_backups;
create policy ws_backups_admin on public.ws_backups for select to authenticated using (public.cc_is_admin());
drop policy if exists ws_locks_admin on public.ws_locks;
create policy ws_locks_admin on public.ws_locks for select to authenticated using (public.cc_is_admin());

-- ---------------------------------------------------------------- tiện ích
create or replace function public.ws_arr(j jsonb) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(j) = 'array' then j else '[]'::jsonb end $$;
create or replace function public.ws_obj(j jsonb) returns jsonb language sql immutable as $$
  select case when jsonb_typeof(j) = 'object' then j else '{}'::jsonb end $$;

-- một cột điểm theo id
create or replace function public.ws_asm(d jsonb, p_aid text) returns jsonb language sql immutable
set search_path = public as $$
  select a from jsonb_array_elements(ws_arr(d -> 'asm')) a where a ->> 'id' = p_aid limit 1 $$;

-- phần quyết định điểm của một cột (tên cột, ngày thuyết trình không tính)
create or replace function public.ws_asm_core(a jsonb) returns jsonb language sql immutable
set search_path = public as $$
  select jsonb_build_object('type', a -> 'type', 'weight', a -> 'weight',
    'tpl', case when a ->> 'type' = 'rubric' then a -> 'tpl' end,
    'gs', ws_obj(a -> 'gs'), 'is', ws_obj(a -> 'is'), 'gc', ws_obj(a -> 'gc'), 'sc', ws_obj(a -> 'sc'),
    'ct', ws_obj(a -> 'ct'), 'scores', ws_obj(a -> 'scores'), 'lang', ws_obj(a -> 'lang'),
    'bw', ws_obj(a -> 'bw'), 'topic', ws_obj(a -> 'topic')) $$;

-- phần quyết định điểm của một mẫu phiếu (tên, mô tả, thứ tự, nhận xét nhanh không tính)
create or replace function public.ws_rubric_core(d jsonb) returns jsonb language sql immutable
set search_path = public as $$
  select jsonb_build_object(
    'mode', coalesce(d ->> 'mode', 'weighted'), 'gMax', coalesce(d ->> 'gMax', '7'), 'iMax', coalesce(d ->> 'iMax', '3'),
    'scale', coalesce(d ->> 'scale', '10'), 'wG', coalesce(d ->> 'wG', '0'), 'useContrib', coalesce(d ->> 'useContrib', 'false'),
    'langOn', coalesce(d ->> 'langOn', 'false'), 'langDef', coalesce(d ->> 'langDef', 'TV'),
    'langs', case when coalesce(d ->> 'langOn', 'false') = 'true' then ws_arr(d -> 'langs') end,
    'crit', (select jsonb_object_agg(c ->> 'id', jsonb_build_array(c -> 'max', c -> 'scope'))
             from jsonb_array_elements(ws_arr(d -> 'criteria')) c where coalesce(c ->> 'kind', '') <> 'head')) $$;

-- mọi con điểm trong một cột
create or replace function public.ws_marks(a jsonb) returns table (k text, v jsonb) language sql immutable
set search_path = public as $$
  select 'g|' || x.key || '|' || y.key, y.value from jsonb_each(ws_obj(a -> 'gs')) x, jsonb_each(ws_obj(x.value)) y
  union all
  select 'i|' || x.key || '|' || y.key, y.value from jsonb_each(ws_obj(a -> 'is')) x, jsonb_each(ws_obj(x.value)) y
  union all
  select 's|' || x.key, x.value from jsonb_each(ws_obj(a -> 'scores')) x $$;

-- số con điểm cũ bị mất hoặc bị đổi
create or replace function public.ws_marks_hit(o jsonb, n jsonb) returns int language sql immutable
set search_path = public as $$
  select count(*)::int from ws_marks(o) a left join ws_marks(n) b on b.k = a.k where b.v is distinct from a.v $$;

-- ---------------------------------------------------------------- ghi bản sao lưu
create or replace function public.ws_backup_put(p_gid text, p_name text, p_course text, p_data jsonb, p_reason text, p_force boolean)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_last ws_backups%rowtype; v_rub jsonb; v_id bigint;
begin
  select * into v_last from ws_backups where gid = p_gid order by id desc limit 1;
  if found and not p_force and v_last.created_at > now() - interval '10 minutes' then return null; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', r.id, 'name', r.name, 'data', r.data) order by r.id), '[]'::jsonb) into v_rub
    from ws_rubrics r
   where r.id in (select a ->> 'tpl' from jsonb_array_elements(ws_arr(p_data -> 'asm')) a where a ->> 'type' = 'rubric');
  if v_last.id is not null and v_last.data = p_data and v_last.rubrics = v_rub and p_reason <> 'delete' then  -- đã có bản y hệt
    if p_reason in ('lock', 'manual', 'before_restore') and v_last.reason in ('auto', 'big', 'tpl', 'rubric') then
      update ws_backups set reason = p_reason where id = v_last.id; end if;  -- để không bị dọn
    return v_last.id;
  end if;
  insert into ws_backups (gid, name, course, reason, data, rubrics)
  values (p_gid, coalesce(p_name, ''), coalesce(p_course, ''), p_reason, p_data, v_rub) returning id into v_id;
  -- giữ 150 bản tự động gần nhất mỗi lớp; bản bấm tay, bản lúc khoá, lúc xoá, lúc khôi phục và bản đầu tiên thì giữ hẳn
  delete from ws_backups where gid = p_gid and reason in ('auto', 'big', 'tpl', 'rubric')
     and id not in (select id from ws_backups where gid = p_gid and reason in ('auto', 'big', 'tpl', 'rubric') order by id desc limit 150);
  return v_id;
end $$;

-- ---------------------------------------------------------------- trigger hồ sơ lớp: khoá → sao lưu
create or replace function public.ws_gradebook_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare l record; oa jsonb; na jsonb; nm text; v_reason text := nullif(current_setting('ws.reason', true), ''); v_force boolean := false; v_bad text;
begin
  if tg_op = 'DELETE' then
    if exists (select 1 from ws_locks k where k.gid = old.id and ws_asm(old.data, k.aid) is not null) then
      raise exception 'ws_locked: Lớp % có cột điểm đang khoá. Mở khoá trước khi xoá lớp.', old.name; end if;
    perform ws_backup_put(old.id, old.name, old.course, old.data, 'delete', true);
    return old;
  end if;
  if new.data = old.data then return new; end if;

  for l in select aid from ws_locks where gid = old.id loop
    oa := ws_asm(old.data, l.aid); if oa is null then continue; end if;
    na := ws_asm(new.data, l.aid); nm := coalesce(nullif(oa ->> 'short', ''), oa ->> 'name');
    if na is null or ws_asm_core(oa) <> ws_asm_core(na) then
      raise exception 'ws_locked: Cột % của lớp % đang khoá điểm. Mở khoá ở tab Khoá & sao lưu rồi sửa.', nm, old.name; end if;
    -- bỏ sinh viên hoặc đổi nhóm cũng làm đổi điểm của cột đã khoá
    select s ->> 'name' into v_bad from jsonb_array_elements(ws_arr(old.data -> 'students')) s
      left join jsonb_array_elements(ws_arr(new.data -> 'students')) t on t ->> 'id' = s ->> 'id'
     where t is null or (oa ->> 'type' = 'rubric' and btrim(coalesce(t ->> 'group', '')) <> btrim(coalesce(s ->> 'group', ''))) limit 1;
    if found then
      raise exception 'ws_locked: Lớp % có cột % đang khoá điểm nên chưa đổi nhóm hoặc bỏ sinh viên được (%).', old.name, nm, v_bad; end if;
  end loop;

  if v_reason is not null then v_force := true;
  else
    v_reason := 'auto';
    for oa in select a from jsonb_array_elements(ws_arr(old.data -> 'asm')) a loop
      na := ws_asm(new.data, oa ->> 'id');
      if na is null or ws_marks_hit(oa, na) >= 3 then
        if exists (select 1 from ws_marks(oa)) then v_reason := 'big'; v_force := true; end if;
      elsif (na -> 'tpl') is distinct from (oa -> 'tpl') or (na -> 'type') is distinct from (oa -> 'type') then
        if exists (select 1 from ws_marks(oa)) then v_reason := 'tpl'; v_force := true; end if;
      end if;
    end loop;
    if exists (select 1 from jsonb_array_elements(ws_arr(old.data -> 'students')) s
               where not exists (select 1 from jsonb_array_elements(ws_arr(new.data -> 'students')) t where t ->> 'id' = s ->> 'id')) then
      v_reason := 'big'; v_force := true; end if;
  end if;
  perform ws_backup_put(old.id, old.name, old.course, old.data, v_reason, v_force);
  return new;
end $$;
drop trigger if exists ws_gradebook_guard on public.ws_gradebooks;
create trigger ws_gradebook_guard before update or delete on public.ws_gradebooks
  for each row execute function public.ws_gradebook_guard();

-- ---------------------------------------------------------------- trigger mẫu phiếu
create or replace function public.ws_rubric_guard() returns trigger language plpgsql security definer set search_path = public as $$
declare g record; v_force boolean; v_name text;
begin
  if tg_op = 'UPDATE' and ws_rubric_core(new.data) = ws_rubric_core(old.data) then return new; end if;
  select b.name || ' · ' || coalesce(nullif(a ->> 'short', ''), a ->> 'name') into v_name
    from ws_gradebooks b, jsonb_array_elements(ws_arr(b.data -> 'asm')) a, ws_locks k
   where a ->> 'type' = 'rubric' and a ->> 'tpl' = old.id and k.gid = b.id and k.aid = a ->> 'id' limit 1;
  if found then
    raise exception 'ws_locked: Mẫu phiếu "%" đang dùng cho cột đã khoá (%). Nhân đôi mẫu để chỉnh, hoặc mở khoá trước.', old.name, v_name; end if;
  v_force := tg_op = 'DELETE' or exists (
    select 1 from jsonb_each(ws_obj(ws_rubric_core(old.data) -> 'crit')) o
     where (ws_rubric_core(new.data) -> 'crit' -> o.key -> 1) is distinct from (o.value -> 1));
  for g in select b.* from ws_gradebooks b where exists (
      select 1 from jsonb_array_elements(ws_arr(b.data -> 'asm')) a where a ->> 'type' = 'rubric' and a ->> 'tpl' = old.id) loop
    perform ws_backup_put(g.id, g.name, g.course, g.data, 'rubric', v_force);
  end loop;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
drop trigger if exists ws_rubric_guard on public.ws_rubrics;
create trigger ws_rubric_guard before update or delete on public.ws_rubrics
  for each row execute function public.ws_rubric_guard();

-- ---------------------------------------------------------------- hàm web gọi (chỉ admin)
create or replace function public.ws_lock_status() returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not cc_is_admin() then raise exception 'not admin'; end if;
  return jsonb_build_object('hasPw', exists (select 1 from ws_lock_pw),
    'locks', coalesce((select jsonb_agg(jsonb_build_object('gid', gid, 'aid', aid, 'at', locked_at)) from ws_locks), '[]'::jsonb));
end $$;

-- kiểm mật khẩu: sai 5 lần thì chờ 1 phút
create or replace function public.ws_lock_check(p_pw text) returns text language plpgsql security definer set search_path = public, extensions as $$
declare r ws_lock_pw%rowtype;
begin
  select * into r from ws_lock_pw where id = 1 for update;
  if not found then return 'Chưa đặt mật khẩu khoá điểm.'; end if;
  if r.wait_until > now() then return 'Nhập sai nhiều lần. Chờ 1 phút rồi thử lại.'; end if;
  if r.hash = crypt(coalesce(p_pw, ''), r.hash) then update ws_lock_pw set fails = 0, wait_until = null where id = 1; return null; end if;
  update ws_lock_pw set fails = case when fails >= 4 then 0 else fails + 1 end,
         wait_until = case when fails >= 4 then now() + interval '1 minute' end where id = 1;
  return 'Mật khẩu chưa đúng.';
end $$;

create or replace function public.ws_lock_set_pw(p_new text, p_old text default null) returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare e text;
begin
  if not cc_is_admin() then raise exception 'not admin'; end if;
  if length(coalesce(p_new, '')) < 6 then return jsonb_build_object('ok', false, 'error', 'Mật khẩu cần ít nhất 6 ký tự.'); end if;
  if octet_length(p_new) > 72 then return jsonb_build_object('ok', false, 'error', 'Mật khẩu dài quá.'); end if;
  if exists (select 1 from ws_lock_pw) then
    e := ws_lock_check(p_old); if e is not null then return jsonb_build_object('ok', false, 'error', e); end if;
  end if;
  insert into ws_lock_pw (id, hash) values (1, crypt(p_new, gen_salt('bf', 8)))
  on conflict (id) do update set hash = excluded.hash, fails = 0, wait_until = null, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ws_lock(p_gid text, p_aids text[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare g ws_gradebooks%rowtype;
begin
  if not cc_is_admin() then raise exception 'not admin'; end if;
  if not exists (select 1 from ws_lock_pw) then return jsonb_build_object('ok', false, 'error', 'Đặt mật khẩu khoá điểm trước.'); end if;
  select * into g from ws_gradebooks where id = p_gid for update;
  if not found then return jsonb_build_object('ok', false, 'error', 'Không thấy lớp này.'); end if;
  perform ws_backup_put(g.id, g.name, g.course, g.data, 'lock', true);
  insert into ws_locks (gid, aid) select p_gid, x from unnest(p_aids) x where ws_asm(g.data, x) is not null on conflict do nothing;
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ws_unlock(p_gid text, p_aids text[], p_pw text) returns jsonb language plpgsql security definer set search_path = public as $$
declare e text;
begin
  if not cc_is_admin() then raise exception 'not admin'; end if;
  e := ws_lock_check(p_pw); if e is not null then return jsonb_build_object('ok', false, 'error', e); end if;
  delete from ws_locks where gid = p_gid and aid = any (p_aids);
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.ws_backup_now(p_gid text) returns bigint language plpgsql security definer set search_path = public as $$
declare g ws_gradebooks%rowtype; v bigint;
begin
  if not cc_is_admin() then raise exception 'not admin'; end if;
  select * into g from ws_gradebooks where id = p_gid; if not found then raise exception 'Không thấy lớp này.'; end if;
  v := ws_backup_put(g.id, g.name, g.course, g.data, 'manual', true);
  return v;
end $$;

-- Khôi phục cả lớp (p_aid null) hoặc đúng một cột. Trạng thái hiện tại luôn được sao lưu trước.
-- Mẫu phiếu đã bị xoá thì tạo lại; mẫu đã bị sửa cách tính thì tạo bản riêng cho lớp này, không đụng lớp khác.
create or replace function public.ws_restore(p_id bigint, p_aid text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare b ws_backups%rowtype; g ws_gradebooks%rowtype; has_g boolean; d jsonb; a jsonb; arr jsonb := '[]'::jsonb; r jsonb; cur jsonb; nid text; done boolean := false; n_old int; n_same int;
begin
  if not cc_is_admin() then raise exception 'not admin'; end if;
  select * into b from ws_backups where id = p_id; if not found then raise exception 'Không thấy bản sao lưu này.'; end if;
  select * into g from ws_gradebooks where id = b.gid for update; has_g := found;
  if p_aid is not null then
    if not has_g then raise exception 'Lớp đã bị xoá. Hãy khôi phục cả lớp.'; end if;
    if ws_asm(b.data, p_aid) is null then raise exception 'Bản sao lưu không có cột điểm này.'; end if;
    select count(*), count(*) filter (where exists (select 1 from jsonb_array_elements(ws_arr(g.data -> 'students')) t where t ->> 'id' = s ->> 'id'))
      into n_old, n_same from jsonb_array_elements(ws_arr(b.data -> 'students')) s;
    if n_old > 0 and n_same = 0 then raise exception 'Danh sách lớp đã được thay mới nên không ghép riêng cột này được. Hãy khôi phục cả lớp.'; end if;
  end if;

  for a in select x from jsonb_array_elements(ws_arr(b.data -> 'asm')) x loop
    if p_aid is not null and a ->> 'id' <> p_aid then continue; end if;
    if a ->> 'type' = 'rubric' then
      select x into r from jsonb_array_elements(b.rubrics) x where x ->> 'id' = a ->> 'tpl' limit 1;
      if found then
        select t.data into cur from ws_rubrics t where t.id = r ->> 'id';
        if not found then
          insert into ws_rubrics (id, name, data) values (r ->> 'id', r ->> 'name', r -> 'data');
        elsif ws_rubric_core(cur) <> ws_rubric_core(r -> 'data') then
          nid := (r ->> 'id') || '_b' || b.id;
          insert into ws_rubrics (id, name, data)
          values (nid, (r ->> 'name') || ' (khôi phục ' || to_char(b.created_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM') || ')',
                  (r -> 'data') || jsonb_build_object('id', nid, 'name', (r ->> 'name') || ' (khôi phục ' || to_char(b.created_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM') || ')'))
          on conflict (id) do nothing;
          a := jsonb_set(a, '{tpl}', to_jsonb(nid));
        end if;
      end if;
    end if;
    arr := arr || jsonb_build_array(a);
  end loop;

  if p_aid is null then d := jsonb_set(b.data, '{asm}', arr);
  else
    a := arr -> 0;
    select coalesce(jsonb_agg(case when x ->> 'id' = p_aid then a else x end order by o), '[]'::jsonb), bool_or(x ->> 'id' = p_aid)
      into cur, done from jsonb_array_elements(ws_arr(g.data -> 'asm')) with ordinality q(x, o);
    if not coalesce(done, false) then cur := cur || jsonb_build_array(a); end if;
    d := jsonb_set(g.data, '{asm}', cur);
  end if;

  perform set_config('ws.reason', 'before_restore', true);
  if has_g then update ws_gradebooks set name = coalesce(d ->> 'name', name), course = coalesce(d ->> 'course', course), data = d, updated_at = now() where id = b.gid;
  else insert into ws_gradebooks (id, name, course, data) values (b.gid, b.name, b.course, d); end if;
  perform set_config('ws.reason', '', true);
  return jsonb_build_object('ok', true, 'gid', b.gid);
end $$;

-- quyền gọi hàm
do $$
declare f text;
begin
  foreach f in array array['ws_backup_put(text,text,text,jsonb,text,boolean)', 'ws_lock_check(text)', 'ws_gradebook_guard()', 'ws_rubric_guard()'] loop
    execute format('revoke all on function public.%s from public, anon, authenticated', f);
  end loop;
  foreach f in array array['ws_lock_status()', 'ws_lock_set_pw(text,text)', 'ws_lock(text,text[])', 'ws_unlock(text,text[],text)', 'ws_backup_now(text)', 'ws_restore(bigint,text)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- chụp ngay bản đầu tiên của mọi lớp đang có
do $$
declare g record;
begin
  for g in select * from public.ws_gradebooks b where not exists (select 1 from public.ws_backups k where k.gid = b.id) loop
    perform public.ws_backup_put(g.id, g.name, g.course, g.data, 'first', true);
  end loop;
end $$;

notify pgrst, 'reload schema';

select name as "Lớp", to_char(created_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') as "Đã sao lưu lúc", reason as "Loại"
from public.ws_backups order by id desc limit 50;
