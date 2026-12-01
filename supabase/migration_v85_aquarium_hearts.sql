-- ---------------------------------------------------------------------------
-- v85: AQUARIUM ISLAND (gồm luôn phần v84 — chạy lại an toàn) + THẢ TIM BÌNH CHỌN.
--   • aq_rooms: mỗi lớp một bể (mã PIN 6 số, QR riêng).
--   • aq_creatures: sinh vật đã thả (ảnh đã tách nền nằm trong bucket 'creative', thư mục art/aquarium/<lớp>/).
--   • Khách (không tài khoản) chỉ đi qua RPC aq_* (SECURITY DEFINER). Admin đọc/sửa trực tiếp bảng.
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v64_creative_city.sql (hàm cc_is_admin, bucket creative).
-- ---------------------------------------------------------------------------
create table if not exists public.aq_rooms (
  code        text primary key,
  title       text not null default 'Aquarium',
  open        boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.aq_creatures (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.aq_rooms(code) on delete cascade on update cascade,
  species     text not null,
  move        text not null,
  name        text not null,
  owner       text not null default '',
  image_path  text not null,
  eat         integer not null default 0,
  size        real not null default 1,
  hidden      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists aq_creatures_room_idx on public.aq_creatures(room, created_at);

do $$
declare t text;
begin
  foreach t in array array['aq_rooms','aq_creatures'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin())', t || '_admin', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Thông tin lớp cho điện thoại
create or replace function public.aq_room(p_room text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.aq_rooms;
begin
  select * into r from public.aq_rooms where code = upper(trim(p_room));
  if not found then raise exception 'room_not_found'; end if;
  return json_build_object('code', r.code, 'title', r.title, 'open', r.open,
    'count', (select count(*) from public.aq_creatures c where c.room = r.code and not c.hidden));
end $$;

-- Thả một sinh vật vào bể
create or replace function public.aq_release(p_room text, p_species text, p_move text, p_name text, p_owner text, p_path text)
returns json language plpgsql security definer set search_path = public as $$
declare r public.aq_rooms; c public.aq_creatures; n text := trim(coalesce(p_name, ''));
begin
  select * into r from public.aq_rooms where code = upper(trim(p_room));
  if not found then raise exception 'room_not_found'; end if;
  if not r.open then raise exception 'room_closed'; end if;
  if p_species not in ('fish','jelly','turtle','crab','octopus','free') then raise exception 'bad_species'; end if;
  if p_move not in ('fish','jelly','turtle','crab','octopus') then raise exception 'bad_species'; end if;
  if n = '' then raise exception 'name_required'; end if;
  if p_path is null or p_path not like 'art/aquarium/' || r.code || '/%' then raise exception 'bad_path'; end if;
  if (select count(*) from public.aq_creatures x where x.room = r.code) >= 400 then raise exception 'tank_full'; end if;
  if (select count(*) from public.aq_creatures x where x.room = r.code and x.created_at > now() - interval '3 seconds') >= 8 then raise exception 'slow_down'; end if;
  insert into public.aq_creatures(room, species, move, name, owner, image_path)
  values (r.code, p_species, p_move, left(n, 16), left(trim(coalesce(p_owner, '')), 24), p_path)
  returning * into c;
  return json_build_object('id', c.id, 'room', c.room, 'species', c.species, 'move', c.move, 'name', c.name,
    'owner', c.owner, 'image_path', c.image_path, 'eat', c.eat, 'size', c.size, 'created_at', c.created_at);
end $$;

-- Danh sách sinh vật đang bơi (màn chiếu công khai / điện thoại xem lại)
create or replace function public.aq_list(p_room text)
returns setof json language sql security definer set search_path = public as $$
  select json_build_object('id', c.id, 'species', c.species, 'move', c.move, 'name', c.name, 'owner', c.owner,
    'image_path', c.image_path, 'eat', c.eat, 'size', c.size, 'created_at', c.created_at)
  from public.aq_creatures c where c.room = upper(trim(p_room)) and not c.hidden order by c.created_at;
$$;

grant execute on function public.aq_room(text) to anon, authenticated;
grant execute on function public.aq_release(text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.aq_list(text) to anon, authenticated;

-- ============================== v85: thả tim bình chọn ==============================
-- Mỗi máy (mã người xem lưu trên trình duyệt) có tối đa 3 tim cho mỗi bể; bấm lại để rút tim.
alter table public.aq_creatures add column if not exists hearts integer not null default 0;

create table if not exists public.aq_hearts (
  creature    uuid not null references public.aq_creatures(id) on delete cascade,
  room        text not null references public.aq_rooms(code) on delete cascade on update cascade,
  voter       text not null,
  created_at  timestamptz not null default now(),
  primary key (creature, voter)
);
create index if not exists aq_hearts_room_voter_idx on public.aq_hearts(room, voter);
alter table public.aq_hearts enable row level security;
drop policy if exists aq_hearts_admin on public.aq_hearts;
create policy aq_hearts_admin on public.aq_hearts for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin());
revoke all on public.aq_hearts from anon;
grant select, insert, update, delete on public.aq_hearts to authenticated;

create or replace function public.aq_list(p_room text)
returns setof json language sql security definer set search_path = public as $$
  select json_build_object('id', c.id, 'species', c.species, 'move', c.move, 'name', c.name, 'owner', c.owner,
    'image_path', c.image_path, 'eat', c.eat, 'size', c.size, 'hearts', c.hearts, 'created_at', c.created_at)
  from public.aq_creatures c where c.room = upper(trim(p_room)) and not c.hidden order by c.created_at;
$$;

-- Bật/tắt tim. Trả về { id, hearts, on, left }
create or replace function public.aq_heart(p_creature uuid, p_voter text)
returns json language plpgsql security definer set search_path = public as $$
declare c public.aq_creatures; v text := trim(coalesce(p_voter, '')); was boolean; used integer; lim constant integer := 3;
begin
  if length(v) < 8 or length(v) > 80 then raise exception 'bad_voter'; end if;
  select * into c from public.aq_creatures where id = p_creature and not hidden;
  if not found then raise exception 'creature_not_found'; end if;
  select exists(select 1 from public.aq_hearts where creature = c.id and voter = v) into was;
  if was then
    delete from public.aq_hearts where creature = c.id and voter = v;
    update public.aq_creatures set hearts = greatest(0, hearts - 1) where id = c.id returning * into c;
  else
    select count(*) into used from public.aq_hearts h where h.room = c.room and h.voter = v;
    if used >= lim then raise exception 'heart_limit'; end if;
    insert into public.aq_hearts(creature, room, voter) values (c.id, c.room, v);
    update public.aq_creatures set hearts = hearts + 1 where id = c.id returning * into c;
  end if;
  select count(*) into used from public.aq_hearts h where h.room = c.room and h.voter = v;
  return json_build_object('id', c.id, 'hearts', c.hearts, 'on', not was, 'left', lim - used);
end $$;

-- Những con mình đã thả tim trong bể này
create or replace function public.aq_my_hearts(p_room text, p_voter text)
returns json language sql security definer set search_path = public as $$
  select coalesce(json_agg(h.creature), '[]'::json) from public.aq_hearts h
  where h.room = upper(trim(p_room)) and h.voter = trim(coalesce(p_voter, ''));
$$;

grant execute on function public.aq_list(text) to anon, authenticated;
grant execute on function public.aq_heart(uuid, text) to anon, authenticated;
grant execute on function public.aq_my_hearts(text, text) to anon, authenticated;
