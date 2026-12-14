-- v116: WorkStation — Phòng Lưu Bút (feedback sinh viên qua các kỳ → Teaching Wrapped).
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v64_creative_city.sql (hàm cc_is_admin) như các bảng ws_ khác.
-- Chỉ admin đọc/ghi toàn bộ. Câu được ghim (pinned) thì ai cũng đọc được phần lời nhắn, để treo ẩn danh ở Knoworld City.

create table if not exists public.ws_feedback (
  id text primary key,                        -- băm từ trường|năm|kỳ|lớp|thời gian|nội dung → nhập lại file cũ không bị trùng
  school text not null default '',            -- HSU, UEF, UFM, VLU, SIU, VAA…
  year text not null default '',              -- '2025–2026'
  term text not null default '',              -- 'HK1' | 'HK2' | 'HK3'
  course text not null default '',
  cls text not null default '',               -- lớp / đợt / ca
  date text not null default '',              -- ngày sinh viên gửi (yyyy-mm-dd)
  src text not null default '',               -- file + tab nguồn
  pinned boolean not null default false,      -- treo lên Bảng tri ân ở Knoworld City
  data jsonb not null default '{}'::jsonb,    -- {like, imp, ratings:{câu hỏi: 1–5}}
  created_at timestamptz not null default now()
);
create index if not exists ws_feedback_term_idx on public.ws_feedback (school, year, term);

alter table public.ws_feedback enable row level security;
drop policy if exists ws_feedback_admin on public.ws_feedback;
create policy ws_feedback_admin on public.ws_feedback for all to authenticated
  using (public.cc_is_admin()) with check (public.cc_is_admin());

-- Bảng tri ân: chỉ lộ lời nhắn của câu đã ghim, không lộ lớp/trường/ngày.
create or replace view public.ws_feedback_wall as
  select id, data->>'like' as message, year
  from public.ws_feedback where pinned;
grant select on public.ws_feedback_wall to anon, authenticated;
-- view chạy với quyền chủ sở hữu nên đọc được qua RLS; chỉ trả về câu đã ghim.

notify pgrst, 'reload schema';
