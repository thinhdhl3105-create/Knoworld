-- =====================================================================
-- v73 · Creative City
--   1) Xưởng Vẽ: giáo viên bốc MỘT đề chung cho cả lớp (cc_rooms.draw_brand), cc_state trả đề chung.
--   2) Đảo Câu Hỏi: học sinh quét QR, hỏi ẨN DANH (bảng cc_asks + cc_ask_votes, hàm cc_ask / cc_ask_list / cc_ask_vote).
--      Máy chủ không bao giờ trả tên người hỏi cho ai, kể cả màn chiếu.
--   3) Mỗi bạn nộp tối đa 10 tranh (trước là 3) vì có nhiều lượt vẽ.
--   4) Phòng Tiên Đoán (Ảnh Lạ cũ): phóng ảnh sát hơn ×1.6 (tối đa 7x) — chỉ chạy 1 lần.
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại cũng không sao.
-- =====================================================================

-- trạm / khu mới 'ask'
alter table public.cc_rooms drop constraint if exists cc_rooms_station_check;
alter table public.cc_rooms add constraint cc_rooms_station_check check (station in ('gate', 'guess', 'draw', 'wall', 'plaza', 'ask'));
alter table public.cc_rooms drop constraint if exists cc_rooms_zone_check;
alter table public.cc_rooms add constraint cc_rooms_zone_check check (zone is null or zone in ('guess', 'draw', 'wall', 'plaza', 'ask'));

-- 1) đề vẽ chung
alter table public.cc_rooms add column if not exists draw_brand text;

-- 2) Đảo Câu Hỏi -----------------------------------------------------------
create table if not exists public.cc_asks (
  id          uuid primary key default gen_random_uuid(),
  room        text not null references public.cc_rooms(code) on delete cascade on update cascade,
  player_id   uuid references public.cc_players(id) on delete set null,
  body        text not null check (length(body) between 1 and 300),
  votes       integer not null default 0,
  status      text not null default 'new' check (status in ('new', 'answered', 'hidden')),
  pinned      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists cc_asks_room_idx on public.cc_asks (room, created_at desc);
create table if not exists public.cc_ask_votes (
  ask_id     uuid not null references public.cc_asks(id) on delete cascade,
  player_id  uuid not null references public.cc_players(id) on delete cascade,
  primary key (ask_id, player_id)
);
do $$
declare t text;
begin
  foreach t in array array['cc_asks','cc_ask_votes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin())', t || '_admin', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

create or replace function public.cc_ask(p_room text, p_token uuid, p_body text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.cc_players := public.cc_player_row(p_room, p_token);
  v_b text := btrim(regexp_replace(coalesce(p_body, ''), '\s+', ' ', 'g'));
  v_id uuid;
begin
  if v_b = '' then raise exception 'empty'; end if;
  if length(v_b) > 300 then raise exception 'too_long'; end if;
  if (select count(*) from public.cc_asks where player_id = p.id) >= 20 then raise exception 'too_many'; end if;
  if exists (select 1 from public.cc_asks where player_id = p.id and created_at > now() - interval '4 seconds') then raise exception 'slow_down'; end if;
  insert into public.cc_asks (room, player_id, body) values (p.room, p.id, v_b) returning id into v_id;
  return jsonb_build_object('id', v_id);
end $$;

create or replace function public.cc_ask_list(p_room text, p_token uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  v_pid uuid;
begin
  if p_token is not null then select id into v_pid from public.cc_players where token = p_token and room = r.code; end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
             'id', a.id, 'body', a.body, 'votes', a.votes, 'status', a.status, 'pinned', a.pinned, 'at', a.created_at,
             'mine', v_pid is not null and a.player_id = v_pid,
             'voted', v_pid is not null and exists (select 1 from public.cc_ask_votes v where v.ask_id = a.id and v.player_id = v_pid))
           order by a.pinned desc, a.votes desc, a.created_at desc), '[]'::jsonb)
      from (select * from public.cc_asks x where x.room = r.code and x.status <> 'hidden' order by x.created_at desc limit 200) a
  );
end $$;

create or replace function public.cc_ask_vote(p_room text, p_token uuid, p_ask uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  p public.cc_players := public.cc_player_row(p_room, p_token);
  v_n integer; v_on boolean;
begin
  if not exists (select 1 from public.cc_asks where id = p_ask and room = p.room and status <> 'hidden') then raise exception 'not_found'; end if;
  delete from public.cc_ask_votes where ask_id = p_ask and player_id = p.id;
  get diagnostics v_n = row_count;
  if v_n = 0 then insert into public.cc_ask_votes (ask_id, player_id) values (p_ask, p.id); v_on := true; else v_on := false; end if;
  update public.cc_asks set votes = (select count(*) from public.cc_ask_votes where ask_id = p_ask) where id = p_ask returning votes into v_n;
  return jsonb_build_object('voted', v_on, 'votes', v_n);
end $$;
grant execute on function public.cc_ask(text, uuid, text) to anon, authenticated;
grant execute on function public.cc_ask_list(text, uuid) to anon, authenticated;
grant execute on function public.cc_ask_vote(text, uuid, uuid) to anon, authenticated;

-- "Làm mới phòng" xoá luôn câu hỏi + đề vẽ chung
create or replace function public.cc_admin_reset(p_room text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.cc_is_admin() then raise exception 'not admin'; end if;
  delete from public.cc_asks    where room = p_room;
  delete from public.cc_answers where room = p_room;
  delete from public.cc_words   where room = p_room;
  delete from public.cc_art     where room = p_room;
  delete from public.cc_players where room = p_room;
  update public.cc_rooms set station = 'gate', quiz_index = 0, quiz_phase = 'idle', quiz_started_at = null, draw_started_at = null, draw_brand = null
   where code = p_room;
end $$;

-- 3) Phóng ảnh sát hơn (chỉ 1 lần) -------------------------------------------
create table if not exists public.cc_flags (key text primary key, at timestamptz not null default now());
alter table public.cc_flags enable row level security;
revoke all on public.cc_flags from anon, authenticated;
do $$
begin
  if not exists (select 1 from public.cc_flags where key = 'zoom_v73') then
    update public.cc_questions
       set image_path = regexp_replace(image_path, '#z=[0-9.]+',
             '#z=' || (least(7, round((substring(image_path from '#z=([0-9.]+)')::numeric * 1.6) * 2) / 2))::float8::text)
     where image_path ~ '#z=[0-9.]+';
    update public.cc_questions set image_path = image_path || '#z=4&x=50&y=50'
     where image_path is not null and image_path not like '%#%';
    insert into public.cc_flags (key) values ('zoom_v73');
  end if;
end $$;

-- mỗi bạn nộp tối đa 10 tranh (nhiều lượt vẽ trong một buổi)
create or replace function public.cc_submit_art(p_room text, p_token uuid, p_path text, p_title text, p_caption text, p_brand text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  p public.cc_players := public.cc_player_row(p_room, p_token);
  v_id uuid;
begin
  if coalesce(p_path, '') !~ ('^art/' || r.code || '/[A-Za-z0-9._-]+$') then raise exception 'bad_path'; end if;
  if p.arts_sent >= 10 then raise exception 'too_many'; end if;
  insert into public.cc_art (room, player_id, author, image_path, title, caption, brand)
  values (r.code, p.id, p.name, p_path,
          left(btrim(coalesce(p_title, '')), 60), left(btrim(coalesce(p_caption, '')), 140), left(btrim(coalesce(p_brand, '')), 60))
  returning id into v_id;
  update public.cc_players set arts_sent = arts_sent + 1 where id = p.id;
  return jsonb_build_object('id', v_id);
end $$;


-- cc_state: thêm đề vẽ chung (draw.brand / draw.item)
create or replace function public.cc_state(p_room text, p_token uuid default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  r public.cc_rooms := public.cc_room_row(p_room);
  p public.cc_players;
  q public.cc_questions;
  v_total integer; v_quiz jsonb; v_reveal boolean; v_me jsonb := null;
begin
  if p_token is not null then
    select * into p from public.cc_players where token = p_token and room = r.code;
    if p.id is not null and p.last_seen < now() - interval '15 seconds' then
      update public.cc_players set last_seen = now() where id = p.id;
    end if;
  end if;

  select least(count(*), r.quiz_count) into v_total from public.cc_questions where active;
  q := public.cc_question_at(r.quiz_index);
  v_reveal := r.quiz_phase in ('reveal', 'board');
  if q.id is not null then
    v_quiz := jsonb_build_object(
      'index', r.quiz_index, 'total', v_total, 'phase', r.quiz_phase,
      'started_at', r.quiz_started_at, 'seconds', r.quiz_seconds,
      'answered', (select count(*) from public.cc_answers a where a.room = r.code and a.q_index = r.quiz_index),
      'question', case when r.quiz_phase <> 'idle' then q.question end,
      'opts',     case when r.quiz_phase <> 'idle' then to_jsonb(q.opts) end,
      'image_path', case when r.quiz_phase <> 'idle' then q.image_path end,
      'builtin',  case when r.quiz_phase <> 'idle' then q.builtin end,
      'ok',       case when v_reveal then q.ok end,
      'dist',     case when v_reveal then (
                     select jsonb_agg((select count(*) from public.cc_answers a
                                        where a.room = r.code and a.q_index = r.quiz_index and a.choice = g.i) order by g.i)
                       from generate_series(0, 3) as g(i)) end,
      'mine',     case when p.id is not null then (
                     select jsonb_build_object('choice', a.choice,
                                               'correct', case when v_reveal then a.correct end,
                                               'points',  case when v_reveal then a.points end)
                       from public.cc_answers a where a.room = r.code and a.q_index = r.quiz_index and a.player_id = p.id) end
    );
  end if;

  if p.id is not null then
    v_me := jsonb_build_object('name', p.name, 'color', p.color, 'score', p.score, 'brand', p.brand,
      'brand_item', (select b.item from public.cc_brands b where b.name = p.brand),
      'rank', 1 + (select count(*) from public.cc_players x where x.room = r.code and x.score > p.score),
      'words_left', greatest(0, 3 - p.words_sent), 'arts_left', greatest(0, 10 - p.arts_sent));
  end if;

  return jsonb_build_object(
    'now', now(), 'room', r.code, 'title', r.title, 'station', r.station, 'zone', r.zone,
    'menti_code', r.menti_code,
    'players', (select count(*) from public.cc_players x where x.room = r.code),
    'quiz', v_quiz, 'me', v_me,
    'draw', jsonb_build_object('started_at', r.draw_started_at, 'minutes', r.draw_minutes,
                               'brand', r.draw_brand, 'item', (select b.item from public.cc_brands b where b.name = r.draw_brand)),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('name', t.name, 'color', t.color, 'score', t.score) order by t.score desc, t.joined_at), '[]'::jsonb)
              from (select * from public.cc_players x where x.room = r.code order by x.score desc, x.joined_at limit 5) t),
    'words', (select coalesce(jsonb_agg(jsonb_build_object('w', w.word, 'n', w.n) order by w.n desc, w.word), '[]'::jsonb)
                from (select * from public.cc_words x where x.room = r.code order by x.n desc limit 40) w)
  );
end $$;
grant execute on function public.cc_state(text, uuid) to anon, authenticated;
