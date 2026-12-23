-- v130: Viện Nghiên Cứu — kho thẻ riêng của admin (bài, lý thuyết, gap, kết nối, nhận xét phản biện...).
-- Chạy 1 lần trong Supabase → SQL Editor. Cần đã chạy migration_v64_creative_city.sql (hàm cc_is_admin).
-- Chỉ thêm mới, không đụng bảng cũ. Chỉ tài khoản admin đọc/ghi được. File này không chứa nội dung nghiên cứu.

create table if not exists public.vn_items (
  kind text not null check (kind in ('paper','lib','theory','concept','taxo','gap','method','link','memory','case')),
  id text not null,
  ord int not null default 0,
  data jsonb not null default '{}'::jsonb,
  proposed jsonb,                               -- bản mới Viện đề xuất cho thẻ đã duyệt
  dismissed jsonb,                              -- bản đề xuất thầy đã bỏ qua (để không hỏi lại)
  status text not null default 'draft' check (status in ('draft','approved')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (kind, id)
);

alter table public.vn_items enable row level security;
drop policy if exists vn_items_admin on public.vn_items;
create policy vn_items_admin on public.vn_items for all to authenticated
  using (public.cc_is_admin()) with check (public.cc_is_admin());
revoke all on public.vn_items from anon, public;
grant select, insert, update, delete on public.vn_items to authenticated;

-- Đồng bộ từ kho-vien.json. Thẻ nháp thì cập nhật; thẻ đã duyệt KHÔNG bị ghi đè, bản mới nằm ở "proposed".
create or replace function public.vn_sync(p_items jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare x jsonb; r public.vn_items; a int := 0; u int := 0; p int := 0; s int := 0;
begin
  if not public.cc_is_admin() then raise exception 'not admin'; end if;
  for x in select * from jsonb_array_elements(p_items) loop
    select * into r from public.vn_items where kind = x->>'kind' and id = x->>'id';
    if not found then
      insert into public.vn_items(kind, id, ord, data) values (x->>'kind', x->>'id', coalesce((x->>'ord')::int, 0), x->'data');
      a := a + 1;
    elsif r.data = x->'data' then
      update public.vn_items set ord = coalesce((x->>'ord')::int, r.ord), proposed = null where kind = r.kind and id = r.id;
      s := s + 1;
    elsif r.status = 'approved' then
      if r.dismissed is not distinct from x->'data' or r.proposed is not distinct from x->'data' then s := s + 1;
      else
        update public.vn_items set proposed = x->'data', updated_at = now() where kind = r.kind and id = r.id;
        p := p + 1;
      end if;
    else
      update public.vn_items set data = x->'data', ord = coalesce((x->>'ord')::int, r.ord), updated_at = now() where kind = r.kind and id = r.id;
      u := u + 1;
    end if;
  end loop;
  return jsonb_build_object('added', a, 'updated', u, 'proposed', p, 'same', s);
end $$;
revoke all on function public.vn_sync(jsonb) from public, anon;
grant execute on function public.vn_sync(jsonb) to authenticated;

notify pgrst, 'reload schema';
