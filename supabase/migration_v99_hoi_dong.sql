-- v99: WorkStation — Phòng Hội Đồng (chấm thuyết trình theo phiếu + hồ sơ điểm lớp QT/GK/CK).
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v64_creative_city.sql (hàm cc_is_admin) như các bảng ws_ khác.
-- Chỉ tài khoản admin đọc/ghi được (RLS). Sinh viên không thấy gì.

create table if not exists public.ws_rubrics (
  id text primary key,                       -- mẫu phiếu chấm dùng chung cho mọi lớp
  name text not null default '',
  data jsonb not null default '{}'::jsonb,   -- {name, title, scale, wG, useContrib, criteria:[{id,name,desc,max,scope}], quick:[]}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ws_gradebooks (
  id text primary key,                       -- mỗi lớp một hồ sơ điểm
  name text not null default '',
  course text not null default '',
  data jsonb not null default '{}'::jsonb,   -- {name, course, date, lecturer, students:[{id,mssv,name,group}], asm:[cột điểm + điểm đã chấm]}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ws_rubrics enable row level security;
alter table public.ws_gradebooks enable row level security;
do $$
declare t text;
begin
  foreach t in array array['ws_rubrics', 'ws_gradebooks'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin())', t || '_admin', t);
  end loop;
end $$;

notify pgrst, 'reload schema';
