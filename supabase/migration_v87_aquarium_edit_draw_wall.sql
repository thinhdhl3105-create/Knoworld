-- ---------------------------------------------------------------------------
-- v87: AQUARIUM — vẽ xong vẫn chỉnh lại được con vật (vẽ lại, đổi tên, đổi kiểu bơi).
--      CREATIVE CITY — tranh nộp ở Xưởng Vẽ lên Phòng Tranh ngay (không chờ duyệt; thầy vẫn ẩn được).
-- Chạy 1 lần trong Supabase → SQL Editor (cần đã chạy v64, v84, v85).
-- ---------------------------------------------------------------------------

-- ===== Aquarium: khoá chỉnh sửa + ảnh gốc =====
alter table public.aq_creatures add column if not exists src_path  text;
alter table public.aq_creatures add column if not exists edit_key  uuid;
alter table public.aq_creatures add column if not exists edits     integer not null default 0;
alter table public.aq_creatures add column if not exists updated_at timestamptz;

-- Thả (bản mới): kèm ảnh gốc (để mở lại khung vẽ) và khoá chỉnh sửa do máy học sinh giữ
create or replace function public.aq_release2(p_room text, p_species text, p_move text, p_name text, p_owner text, p_path text, p_src text, p_key uuid)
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
  if p_src is not null and p_src not like 'art/aquarium/' || r.code || '/%' then raise exception 'bad_path'; end if;
  if (select count(*) from public.aq_creatures x where x.room = r.code) >= 400 then raise exception 'tank_full'; end if;
  if (select count(*) from public.aq_creatures x where x.room = r.code and x.created_at > now() - interval '3 seconds') >= 8 then raise exception 'slow_down'; end if;
  insert into public.aq_creatures(room, species, move, name, owner, image_path, src_path, edit_key)
  values (r.code, p_species, p_move, left(n, 16), left(trim(coalesce(p_owner, '')), 24), p_path, p_src, p_key)
  returning * into c;
  return json_build_object('id', c.id, 'room', c.room, 'species', c.species, 'move', c.move, 'name', c.name,
    'owner', c.owner, 'image_path', c.image_path, 'src_path', c.src_path, 'eat', c.eat, 'size', c.size, 'hearts', c.hearts, 'created_at', c.created_at);
end $$;

-- Chỉnh lại con vật đã thả: chỉ máy giữ đúng khoá mới sửa được. p_path null = giữ hình cũ.
create or replace function public.aq_edit(p_id uuid, p_key uuid, p_name text, p_owner text, p_move text, p_path text, p_src text)
returns json language plpgsql security definer set search_path = public as $$
declare c public.aq_creatures; r public.aq_rooms; n text := trim(coalesce(p_name, ''));
begin
  select * into c from public.aq_creatures where id = p_id and not hidden;
  if not found then raise exception 'creature_not_found'; end if;
  if c.edit_key is null or p_key is null or c.edit_key <> p_key then raise exception 'not_owner'; end if;
  select * into r from public.aq_rooms where code = c.room;
  if not r.open then raise exception 'room_closed'; end if;
  if n = '' then raise exception 'name_required'; end if;
  if c.edits >= 30 then raise exception 'edit_limit'; end if;
  if c.updated_at is not null and c.updated_at > now() - interval '2 seconds' then raise exception 'slow_down'; end if;
  if p_move is not null and p_move not in ('fish','jelly','turtle','crab','octopus') then raise exception 'bad_species'; end if;
  if c.species <> 'free' then p_move := c.species; end if; -- loài có khung giữ kiểu bơi của loài
  if p_path is not null and p_path not like 'art/aquarium/' || c.room || '/%' then raise exception 'bad_path'; end if;
  if p_src is not null and p_src not like 'art/aquarium/' || c.room || '/%' then raise exception 'bad_path'; end if;
  update public.aq_creatures set
    name = left(n, 16),
    owner = left(trim(coalesce(p_owner, owner)), 24),
    move = coalesce(p_move, move),
    image_path = coalesce(p_path, image_path),
    src_path = coalesce(p_src, src_path),
    edits = edits + 1, updated_at = now()
  where id = c.id returning * into c;
  return json_build_object('id', c.id, 'room', c.room, 'species', c.species, 'move', c.move, 'name', c.name,
    'owner', c.owner, 'image_path', c.image_path, 'src_path', c.src_path, 'eat', c.eat, 'size', c.size, 'hearts', c.hearts, 'created_at', c.created_at);
end $$;

grant execute on function public.aq_release2(text, text, text, text, text, text, text, uuid) to anon, authenticated;
grant execute on function public.aq_edit(uuid, uuid, text, text, text, text, text) to anon, authenticated;

-- Kích thước lưu lại không vượt 1.3 (bản cũ cho lớn tới 1.6 nên bể bị chật)
update public.aq_creatures set size = 1.3 where size > 1.3;

-- ===== Creative City: tranh nộp là lên Phòng Tranh ngay =====
alter table public.cc_art alter column status set default 'ok';
update public.cc_art set status = 'ok' where status = 'pending';
