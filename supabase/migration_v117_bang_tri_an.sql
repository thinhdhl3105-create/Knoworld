-- v117: Bảng tri ân ở Knoworld City — thả tim cho lời nhắn đã ghim trong Phòng Lưu Bút.
-- Chạy 1 lần trong Supabase → SQL Editor, SAU migration_v116_luu_but.sql.

alter table public.ws_feedback add column if not exists hearts integer not null default 0;

-- view công khai: chỉ lời nhắn + năm học + số tim của câu đã ghim (không lộ lớp, trường, ngày)
create or replace view public.ws_feedback_wall as
  select id, data->>'like' as message, year, hearts
  from public.ws_feedback where pinned;
grant select on public.ws_feedback_wall to anon, authenticated;

-- thả / bỏ tim: chỉ cộng trừ 1, chỉ với câu đã ghim, không âm
create or replace function public.ws_feedback_heart(fid text, d integer)
returns integer language sql security definer set search_path = public as $$
  update public.ws_feedback
     set hearts = greatest(0, hearts + sign(coalesce(d, 0))::int)
   where id = fid and pinned
  returning hearts;
$$;
revoke all on function public.ws_feedback_heart(text, integer) from public;
grant execute on function public.ws_feedback_heart(text, integer) to anon, authenticated;

notify pgrst, 'reload schema';
