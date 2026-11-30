-- =====================================================================
-- v80 · Creative City — 3 khu mới
--   1) Đảo Chơi Chữ (zone/station 'words'): nối ca dao tục ngữ (cc_wp_lines + tim) và nối từ cả lớp (cc_wp_chain).
--   2) Tầng Thí Nghiệm (basement, 'lab'): đề phỏng vấn creative, đếm giờ theo máy chủ, ứng viên nộp bài (cc_lab_answers),
--      thầy chấm 4 tiêu chí (cột scores) + ghi chú.
--   3) Đảo Phỏng Vấn ('survey'): mỗi lớp/phòng là MỘT phiếu khảo sát (cc_rooms.form), khách quét QR là điền ngay,
--      câu trả lời lưu ở cc_form_responses.
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại cũng không sao.
-- =====================================================================

-- trạm / khu mới
alter table public.cc_rooms drop constraint if exists cc_rooms_station_check;
alter table public.cc_rooms add constraint cc_rooms_station_check
  check (station in ('gate', 'guess', 'draw', 'wall', 'plaza', 'ask', 'words', 'lab', 'survey'));
alter table public.cc_rooms drop constraint if exists cc_rooms_zone_check;
alter table public.cc_rooms add constraint cc_rooms_zone_check
  check (zone is null or zone in ('guess', 'draw', 'wall', 'plaza', 'ask', 'words', 'lab', 'survey'));

alter table public.cc_rooms
  add column if not exists wp_mode          text not null default 'cadao',
  add column if not exists wp_first         text,
  add column if not exists wp_full          text,
  add column if not exists wp_round         integer not null default 0,
  add column if not exists wp_reveal        boolean not null default false,
  add column if not exists wp_chain_round   integer not null default 0,
  add column if not exists wp_chain_seconds integer not null default 20,
  add column if not exists lab_cat          text,
  add column if not exists lab_prompt       text,
  add column if not exists lab_twist        text,
  add column if not exists lab_seconds      integer not null default 90,
  add column if not exists lab_started_at   timestamptz,
  add column if not exists lab_round        integer not null default 0,
  add column if not exists form             jsonb,
  add column if not exists form_open        boolean not null default true;
alter table public.cc_rooms drop constraint if exists cc_rooms_wp_mode_check;
alter table public.cc_rooms add constraint cc_rooms_wp_mode_check check (wp_mode in ('cadao', 'chain'));
alter table public.cc_rooms drop constraint if exists cc_rooms_wp_chain_seconds_check;
alter table public.cc_rooms add constraint cc_rooms_wp_chain_seconds_check check (wp_chain_seconds between 5 and 120);
alter table public.cc_rooms drop constraint if exists cc_rooms_lab_seconds_check;
alter table public.cc_rooms add constraint cc_rooms_lab_seconds_check check (lab_seconds between 10 and 1800);

-- bảng ---------------------------------------------------------------------
create table if not exists public.cc_wp_lines (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.cc_rooms(code) on delete cascade on update cascade,
  round       integer not null default 0,
  player_id   uuid references public.cc_players(id) on delete cascade,
  author      text not null default '',
  first       text not null default '',
  body        text not null check (length(body) between 1 and 120),
  hearts      integer not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists cc_wp_lines_room_idx on public.cc_wp_lines (room, round, hearts desc);
create table if not exists public.cc_wp_hearts (
  line_id    uuid not null references public.cc_wp_lines(id) on delete cascade,
  player_id  uuid not null references public.cc_players(id) on delete cascade,
  primary key (line_id, player_id)
);
create table if not exists public.cc_wp_chain (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.cc_rooms(code) on delete cascade on update cascade,
  round       integer not null default 0,
  player_id   uuid references public.cc_players(id) on delete set null,
  author      text not null default '',
  word        text not null check (length(word) between 3 and 30),
  created_at  timestamptz not null default now(),
  unique (room, round, word)
);
create index if not exists cc_wp_chain_room_idx on public.cc_wp_chain (room, round, created_at);
create table if not exists public.cc_lab_answers (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.cc_rooms(code) on delete cascade on update cascade,
  round       integer not null default 0,
  player_id   uuid references public.cc_players(id) on delete cascade,
  author      text not null default '',
  prompt      text not null default '',
  body        text not null default '' check (length(body) <= 3000),
  late        boolean not null default false,
  scores      integer[],
  note        text not null default '' check (length(note) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (room, round, player_id)
);
create table if not exists public.cc_form_responses (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.cc_rooms(code) on delete cascade on update cascade,
  player_id   uuid references public.cc_players(id) on delete set null,
  answers     jsonb not null,
  created_at  timestamptz not null default now()
);
create index if not exists cc_form_responses_room_idx on public.cc_form_responses (room, created_at);

do $$
declare t text;
begin
  foreach t in array array['cc_wp_lines','cc_wp_hearts','cc_wp_chain','cc_lab_answers','cc_form_responses'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin())', t || '_admin', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- ============================ Đảo Chơi Chữ ============================
create or replace function public.cc_wp_state(p_room text, p_token uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  v_pid uuid;
begin
  if p_token is not null then select id into v_pid from public.cc_players where token = p_token and room = r.code; end if;
  return jsonb_build_object(
    'now', now(), 'mode', r.wp_mode, 'round', r.wp_round, 'first', r.wp_first,
    'full', case when r.wp_reveal then r.wp_full end, 'reveal', r.wp_reveal,
    'lines', (select coalesce(jsonb_agg(jsonb_build_object(
                'id', l.id, 'author', l.author, 'body', l.body, 'hearts', l.hearts,
                'mine', v_pid is not null and l.player_id = v_pid,
                'hearted', v_pid is not null and exists (select 1 from public.cc_wp_hearts h where h.line_id = l.id and h.player_id = v_pid))
              order by l.hearts desc, l.created_at desc), '[]'::jsonb)
              from (select * from public.cc_wp_lines x where x.room = r.code and x.round = r.wp_round
                    order by x.hearts desc, x.created_at desc limit 200) l),
    'left', case when v_pid is null then 0 else greatest(0, 3 - (select count(*) from public.cc_wp_lines
              where room = r.code and round = r.wp_round and player_id = v_pid)) end,
    'chain_round', r.wp_chain_round, 'chain_seconds', r.wp_chain_seconds,
    'chain', (select coalesce(jsonb_agg(jsonb_build_object('w', c.word, 'author', c.author,
                'mine', v_pid is not null and c.player_id = v_pid, 'at', c.created_at) order by c.created_at), '[]'::jsonb)
              from public.cc_wp_chain c where c.room = r.code and c.round = r.wp_chain_round),
    'best', (select coalesce(max(n), 0) from (select count(*) as n from public.cc_wp_chain where room = r.code group by round) t)
  );
end $$;

create or replace function public.cc_wp_line(p_room text, p_token uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  p public.cc_players := public.cc_player_row(p_room, p_token);
  v_b text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  v_id uuid;
begin
  if coalesce(r.wp_first, '') = '' then raise exception 'not_running'; end if;
  if v_b = '' then raise exception 'empty'; end if;
  if length(v_b) > 120 then raise exception 'too_long'; end if;
  if (select count(*) from public.cc_wp_lines where room = r.code and round = r.wp_round and player_id = p.id) >= 3 then raise exception 'too_many'; end if;
  if exists (select 1 from public.cc_wp_lines where player_id = p.id and created_at > now() - interval '3 seconds') then raise exception 'slow_down'; end if;
  insert into public.cc_wp_lines (room, round, player_id, author, first, body)
  values (r.code, r.wp_round, p.id, p.name, r.wp_first, v_b) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.cc_wp_heart(p_room text, p_token uuid, p_line uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.cc_players := public.cc_player_row(p_room, p_token);
  l public.cc_wp_lines;
  v_n integer; v_on boolean;
begin
  select * into l from public.cc_wp_lines where id = p_line and room = p.room;
  if l.id is null then raise exception 'not_found'; end if;
  if l.player_id = p.id then raise exception 'own_line'; end if;
  delete from public.cc_wp_hearts where line_id = l.id and player_id = p.id;
  get diagnostics v_n = row_count;
  if v_n = 0 then insert into public.cc_wp_hearts (line_id, player_id) values (l.id, p.id); v_on := true; else v_on := false; end if;
  update public.cc_wp_lines set hearts = (select count(*) from public.cc_wp_hearts where line_id = l.id) where id = l.id returning hearts into v_n;
  return jsonb_build_object('hearted', v_on, 'hearts', v_n);
end $$;

-- nối từ: 2 tiếng, tiếng đầu = tiếng cuối của từ trước, không lặp, không tự nối 2 lần liền, chưa hết giờ
create or replace function public.cc_wp_word(p_room text, p_token uuid, p_word text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  p public.cc_players := public.cc_player_row(p_room, p_token);
  v_w text := btrim(regexp_replace(lower(normalize(coalesce(p_word, ''), NFC)), '\s+', ' ', 'g'));
  v_parts text[];
  v_last public.cc_wp_chain;
  v_prev text[];
begin
  perform pg_advisory_xact_lock(hashtext('ccwp:' || r.code));
  if v_w = '' then raise exception 'empty'; end if;
  if length(v_w) > 30 then raise exception 'too_long'; end if;
  v_parts := string_to_array(v_w, ' ');
  if coalesce(array_length(v_parts, 1), 0) <> 2 then raise exception 'two_syllables'; end if;
  select * into v_last from public.cc_wp_chain where room = r.code and round = r.wp_chain_round order by created_at desc limit 1;
  if v_last.id is null then raise exception 'chain_not_started'; end if;
  if v_last.created_at < now() - make_interval(secs => r.wp_chain_seconds) then raise exception 'chain_over'; end if;
  v_prev := string_to_array(v_last.word, ' ');
  if v_parts[1] <> v_prev[array_length(v_prev, 1)] then raise exception 'wrong_start'; end if;
  if v_last.player_id = p.id and (select count(*) from public.cc_players where room = r.code) > 1 then raise exception 'not_your_turn'; end if;
  if exists (select 1 from public.cc_wp_chain where room = r.code and round = r.wp_chain_round and word = v_w) then raise exception 'word_used'; end if;
  insert into public.cc_wp_chain (room, round, player_id, author, word) values (r.code, r.wp_chain_round, p.id, p.name, v_w);
  return jsonb_build_object('ok', true, 'word', v_w);
end $$;

-- ============================ Tầng Thí Nghiệm ============================
create or replace function public.cc_lab_state(p_room text, p_token uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  v_pid uuid;
begin
  if p_token is not null then select id into v_pid from public.cc_players where token = p_token and room = r.code; end if;
  return jsonb_build_object(
    'now', now(), 'round', r.lab_round, 'cat', r.lab_cat, 'prompt', r.lab_prompt, 'twist', r.lab_twist,
    'seconds', r.lab_seconds, 'started_at', r.lab_started_at,
    'mine', (select jsonb_build_object('body', a.body, 'at', a.updated_at, 'late', a.late)
               from public.cc_lab_answers a where a.room = r.code and a.round = r.lab_round and a.player_id = v_pid)
  );
end $$;

create or replace function public.cc_lab_answer(p_room text, p_token uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  p public.cc_players := public.cc_player_row(p_room, p_token);
  v_b text := btrim(coalesce(p_body, ''));
  v_late boolean;
begin
  if coalesce(r.lab_prompt, '') = '' then raise exception 'not_running'; end if;
  if v_b = '' then raise exception 'empty'; end if;
  if length(v_b) > 3000 then raise exception 'too_long'; end if;
  if exists (select 1 from public.cc_lab_answers where player_id = p.id and updated_at > now() - interval '2 seconds') then raise exception 'slow_down'; end if;
  v_late := r.lab_started_at is not null and now() > r.lab_started_at + make_interval(secs => r.lab_seconds + 8);
  insert into public.cc_lab_answers (room, round, player_id, author, prompt, body, late)
  values (r.code, r.lab_round, p.id, p.name, r.lab_prompt, v_b, v_late)
  on conflict (room, round, player_id) do update
    set body = excluded.body, late = excluded.late, author = excluded.author, updated_at = now();
  return jsonb_build_object('ok', true, 'late', v_late);
end $$;

create or replace function public.cc_admin_lab_start(p_room text, p_seconds integer default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.cc_is_admin() then raise exception 'not admin'; end if;
  update public.cc_rooms
     set lab_started_at = now(),
         lab_seconds = greatest(10, least(1800, coalesce(p_seconds, lab_seconds))),
         station = 'lab'
   where code = p_room;
end $$;

-- ============================ Đảo Phỏng Vấn ============================
create or replace function public.cc_form_get(p_room text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.cc_rooms := public.cc_room_row(p_room);
begin
  return jsonb_build_object('title', r.title, 'form', r.form, 'open', r.form_open);
end $$;

create or replace function public.cc_form_submit(p_room text, p_token uuid, p_answers jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  p public.cc_players := public.cc_player_row(p_room, p_token);
  v_id uuid;
begin
  if r.form is null then raise exception 'no_form'; end if;
  if not r.form_open then raise exception 'closed'; end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 20000 then raise exception 'bad_answers'; end if;
  if (select count(*) from public.cc_form_responses where player_id = p.id) >= 300 then raise exception 'too_many'; end if;
  if exists (select 1 from public.cc_form_responses where player_id = p.id and created_at > now() - interval '3 seconds') then raise exception 'slow_down'; end if;
  insert into public.cc_form_responses (room, player_id, answers) values (r.code, p.id, p_answers) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

grant execute on function public.cc_wp_state(text, uuid) to anon, authenticated;
grant execute on function public.cc_wp_line(text, uuid, text) to anon, authenticated;
grant execute on function public.cc_wp_heart(text, uuid, uuid) to anon, authenticated;
grant execute on function public.cc_wp_word(text, uuid, text) to anon, authenticated;
grant execute on function public.cc_lab_state(text, uuid) to anon, authenticated;
grant execute on function public.cc_lab_answer(text, uuid, text) to anon, authenticated;
grant execute on function public.cc_form_get(text) to anon, authenticated;
grant execute on function public.cc_form_submit(text, uuid, jsonb) to anon, authenticated;
grant execute on function public.cc_admin_lab_start(text, integer) to authenticated;

-- "Làm mới phòng" xoá luôn dữ liệu 3 khu mới (phiếu khảo sát vẫn giữ câu hỏi, chỉ xoá câu trả lời)
create or replace function public.cc_admin_reset(p_room text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.cc_is_admin() then raise exception 'not admin'; end if;
  delete from public.cc_form_responses where room = p_room;
  delete from public.cc_lab_answers     where room = p_room;
  delete from public.cc_wp_chain        where room = p_room;
  delete from public.cc_wp_lines        where room = p_room;
  delete from public.cc_asks    where room = p_room;
  delete from public.cc_answers where room = p_room;
  delete from public.cc_words   where room = p_room;
  delete from public.cc_art     where room = p_room;
  delete from public.cc_players where room = p_room;
  update public.cc_rooms set station = 'gate', quiz_index = 0, quiz_phase = 'idle', quiz_started_at = null, draw_started_at = null, draw_brand = null,
         wp_first = null, wp_full = null, wp_round = 0, wp_reveal = false, wp_chain_round = 0,
         lab_cat = null, lab_prompt = null, lab_twist = null, lab_started_at = null, lab_round = 0
   where code = p_room;
end $$;
grant execute on function public.cc_admin_reset(text) to authenticated;

notify pgrst, 'reload schema';
