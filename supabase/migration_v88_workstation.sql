-- v88: WorkStation — bài kiểm tra trắc nghiệm, kết quả chấm máy, ảnh phiếu đã nắn phẳng.
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v64_creative_city.sql (hàm cc_is_admin).
-- Chỉ tài khoản admin đọc/ghi được (RLS). Sinh viên không thấy gì.

create table if not exists public.ws_exams (
  id uuid primary key default gen_random_uuid(),
  title text not null default 'Bài kiểm tra',
  course text default '',
  class_name text default '',
  exam_date date,
  minutes int default 45,
  codes int[] not null default '{101,102,103,104}',
  seed int not null default 2026,
  shuffle_q boolean not null default true,
  shuffle_o boolean not null default true,
  bank jsonb not null default '[]'::jsonb,      -- [{q, o:[đúng, sai1, sai2, sai3]}]
  versions jsonb not null default '[]'::jsonb,  -- [{code, items:[{qi, perm, key}]}]
  roster jsonb not null default '[]'::jsonb,    -- [[mssv, họ tên]]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ws_results (
  id uuid primary key,
  exam_id uuid not null references public.ws_exams(id) on delete cascade,
  label text,
  mssv text,
  code text,
  answers jsonb,                -- {a:[{s,p,m}], m: mssv máy đọc, c: mã đề máy đọc}
  manual jsonb not null default '{}'::jsonb,
  reviewed boolean not null default false,
  correct int,
  score numeric(5,2),
  status text,
  error text,
  thumb text,
  image_path text,
  ms int,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ws_results_exam_idx on public.ws_results (exam_id, created_at);

alter table public.ws_exams enable row level security;
alter table public.ws_results enable row level security;
do $$
declare t text;
begin
  foreach t in array array['ws_exams', 'ws_results'] loop
    execute format('drop policy if exists %I on public.%I', t || '_admin', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.cc_is_admin()) with check (public.cc_is_admin())', t || '_admin', t);
  end loop;
end $$;

-- Ảnh phiếu đã nắn phẳng (để duyệt lại sau) — bucket riêng tư, chỉ admin.
insert into storage.buckets (id, name, public) values ('workstation', 'workstation', false)
on conflict (id) do update set public = false;

drop policy if exists "WorkStation admin read" on storage.objects;
drop policy if exists "WorkStation admin insert" on storage.objects;
drop policy if exists "WorkStation admin update" on storage.objects;
drop policy if exists "WorkStation admin delete" on storage.objects;
create policy "WorkStation admin read" on storage.objects for select to authenticated using (bucket_id = 'workstation' and public.cc_is_admin());
create policy "WorkStation admin insert" on storage.objects for insert to authenticated with check (bucket_id = 'workstation' and public.cc_is_admin());
create policy "WorkStation admin update" on storage.objects for update to authenticated using (bucket_id = 'workstation' and public.cc_is_admin());
create policy "WorkStation admin delete" on storage.objects for delete to authenticated using (bucket_id = 'workstation' and public.cc_is_admin());
