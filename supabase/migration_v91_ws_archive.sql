-- v91: WorkStation — Kho Chứa Đề: mọi đề thi / phiếu / đáp án đã xuất ở Xưởng In Phiếu được cất lại theo ngày và môn học.
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v88_workstation.sql (bucket "workstation", hàm cc_is_admin).
-- File PDF/Excel nằm trong bucket riêng tư "workstation", thư mục archive/<ngày>/. Chỉ admin đọc/ghi.

create table if not exists public.ws_archive (
  id uuid primary key default gen_random_uuid(),
  exam_id uuid references public.ws_exams(id) on delete set null,
  course text default '',
  title text default '',
  class_name text default '',
  exam_date date,
  kind text not null default 'exam',      -- exam | sheet | keys
  code text,                              -- mã đề (với kind = exam)
  file_name text not null,
  path text not null,
  size int,
  created_at timestamptz not null default now()
);
create index if not exists ws_archive_day_idx on public.ws_archive (created_at desc);
create index if not exists ws_archive_course_idx on public.ws_archive (course, created_at desc);

alter table public.ws_archive enable row level security;
drop policy if exists ws_archive_admin on public.ws_archive;
create policy ws_archive_admin on public.ws_archive for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin());
