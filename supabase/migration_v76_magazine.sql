-- =====================================================================
-- v76 · Tạp chí GÓC NHÌN (E-Magazine) — Sạp Báo ở Knoworld City và Creative City
--   • mag_issues : mỗi số báo = một bài học. Nội dung là danh sách khối (blocks jsonb),
--                  dàn trang theo layout (1–10 có sẵn; số lớn hơn dành cho layout riêng thiết kế sau).
--   • mag_keeps  : tường "Mang về" — mỗi người ghim một câu (chung cho cả hai thành phố).
--   • mag_hearts : thả tim mỗi số (theo máy / tài khoản).
--   • Storage 'magazine' : ảnh bìa + ảnh trong bài (công khai để đọc, chỉ admin tải lên).
-- Khách (không đăng nhập) chỉ đọc số đã phát hành; ghim câu và thả tim đi qua RPC mag_*.
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại cũng không sao.
-- =====================================================================

create or replace function public.mag_is_admin() returns boolean
language sql stable as $$ select coalesce(auth.jwt() ->> 'email', '') = 'thinh.dhl3105@gmail.com' $$;

create table if not exists public.mag_issues (
  id           uuid primary key default gen_random_uuid(),
  no           int  not null default 1,
  title        text not null default 'Số mới',
  dek          text,
  lesson       text,
  question     text,
  author       text not null default 'Thầy Thịnh',
  layout       int  not null default 1 check (layout between 1 and 99),
  color        text,
  cover_path   text,
  blocks       jsonb not null default '[]'::jsonb,
  in_knoworld  boolean not null default true,
  in_creative  boolean not null default true,
  status       text not null default 'draft' check (status in ('draft', 'scheduled', 'published')),
  publish_at   timestamptz,
  read_min     int not null default 5,
  hearts       int not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists mag_issues_no_idx on public.mag_issues (no desc);


alter table public.mag_issues enable row level security;
drop policy if exists mag_issues_read on public.mag_issues;
create policy mag_issues_read on public.mag_issues for select to anon, authenticated
  using (status = 'published' or (status = 'scheduled' and publish_at <= now()) or public.mag_is_admin());
drop policy if exists mag_issues_admin on public.mag_issues;
create policy mag_issues_admin on public.mag_issues for all to authenticated
  using (public.mag_is_admin()) with check (public.mag_is_admin());
grant select on public.mag_issues to anon, authenticated;
grant insert, update, delete on public.mag_issues to authenticated;

-- Số sắp phát hành: chỉ lộ bìa (không lộ nội dung) để sạp báo hiện "Sắp phát hành".
create or replace function public.mag_upcoming()
returns table (id uuid, no int, title text, lesson text, layout int, color text, publish_at timestamptz, in_knoworld boolean, in_creative boolean)
language sql stable security definer set search_path = public as $$
  select i.id, i.no, i.title, i.lesson, i.layout, i.color, i.publish_at, i.in_knoworld, i.in_creative
    from public.mag_issues i
   where i.status = 'scheduled' and i.publish_at > now()
   order by i.publish_at
$$;
grant execute on function public.mag_upcoming() to anon, authenticated;

-- ------------------------------------------------------------- Mang về
create table if not exists public.mag_keeps (
  id         uuid primary key default gen_random_uuid(),
  issue_id   uuid not null references public.mag_issues(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 100),
  name       text,
  city       text not null default 'knoworld' check (city in ('knoworld', 'creative')),
  visitor    text not null,
  created_at timestamptz not null default now()
);
create index if not exists mag_keeps_issue_idx on public.mag_keeps (issue_id, created_at desc);
alter table public.mag_keeps enable row level security;
drop policy if exists mag_keeps_read on public.mag_keeps;
create policy mag_keeps_read on public.mag_keeps for select to anon, authenticated using (true);
drop policy if exists mag_keeps_admin on public.mag_keeps;
create policy mag_keeps_admin on public.mag_keeps for delete to authenticated using (public.mag_is_admin());
revoke all on public.mag_keeps from anon;
grant select on public.mag_keeps to anon;
grant select, delete on public.mag_keeps to authenticated;

create or replace function public.mag_keep(p_issue uuid, p_body text, p_name text, p_city text, p_visitor text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_body text := btrim(coalesce(p_body, '')); v_id uuid;
begin
  if v_body = '' then raise exception 'empty'; end if;
  if char_length(v_body) > 100 then raise exception 'too_long'; end if;
  if coalesce(p_visitor, '') = '' or length(p_visitor) > 64 then raise exception 'bad_visitor'; end if;
  if not exists (select 1 from public.mag_issues i where i.id = p_issue
                 and (i.status = 'published' or (i.status = 'scheduled' and i.publish_at <= now()))) then
    raise exception 'not_found';
  end if;
  if (select count(*) from public.mag_keeps where issue_id = p_issue and visitor = p_visitor) >= 3 then raise exception 'too_many'; end if;
  if exists (select 1 from public.mag_keeps where visitor = p_visitor and created_at > now() - interval '10 seconds') then raise exception 'slow_down'; end if;
  insert into public.mag_keeps (issue_id, body, name, city, visitor)
  values (p_issue, v_body, nullif(left(btrim(coalesce(p_name, '')), 40), ''),
          case when p_city = 'creative' then 'creative' else 'knoworld' end, p_visitor)
  returning id into v_id;
  return v_id;
end $$;
grant execute on function public.mag_keep(uuid, text, text, text, text) to anon, authenticated;

-- ------------------------------------------------------------- Tim
create table if not exists public.mag_hearts (
  issue_id uuid not null references public.mag_issues(id) on delete cascade,
  visitor  text not null,
  at       timestamptz not null default now(),
  primary key (issue_id, visitor)
);
alter table public.mag_hearts enable row level security;
revoke all on public.mag_hearts from anon, authenticated;

create or replace function public.mag_heart(p_issue uuid, p_visitor text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare v_on boolean; v_n int;
begin
  if coalesce(p_visitor, '') = '' or length(p_visitor) > 64 then raise exception 'bad_visitor'; end if;
  if exists (select 1 from public.mag_hearts where issue_id = p_issue and visitor = p_visitor) then
    delete from public.mag_hearts where issue_id = p_issue and visitor = p_visitor; v_on := false;
  else
    insert into public.mag_hearts (issue_id, visitor) values (p_issue, p_visitor); v_on := true;
  end if;
  select count(*) into v_n from public.mag_hearts where issue_id = p_issue;
  update public.mag_issues set hearts = v_n where id = p_issue;
  return jsonb_build_object('on', v_on, 'hearts', v_n);
end $$;
grant execute on function public.mag_heart(uuid, text) to anon, authenticated;

create or replace function public.mag_hearted(p_issue uuid, p_visitor text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.mag_hearts where issue_id = p_issue and visitor = p_visitor)
$$;
grant execute on function public.mag_hearted(uuid, text) to anon, authenticated;

-- ------------------------------------------------------------- Storage 'magazine'
insert into storage.buckets (id, name, public)
values ('magazine', 'magazine', true)
on conflict (id) do update set public = true;

drop policy if exists "Magazine admin insert" on storage.objects;
drop policy if exists "Magazine admin update" on storage.objects;
drop policy if exists "Magazine admin delete" on storage.objects;
create policy "Magazine admin insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'magazine' and (auth.jwt() ->> 'email') = 'thinh.dhl3105@gmail.com');
create policy "Magazine admin update" on storage.objects for update to authenticated
  using (bucket_id = 'magazine' and (auth.jwt() ->> 'email') = 'thinh.dhl3105@gmail.com');
create policy "Magazine admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'magazine' and (auth.jwt() ->> 'email') = 'thinh.dhl3105@gmail.com');


-- Số mẫu (BẢN NHÁP, chỉ thầy thấy trong Tòa soạn): bài "Nhìn lạ, nghĩ khác" để xem thử 10 layout.
-- Thầy sửa rồi phát hành, hoặc xoá đi. Chỉ thêm khi bảng còn trống.
insert into public.mag_issues (no, title, dek, lesson, question, layout, blocks, status, read_min)
select 1, 'Nhìn *lạ*, nghĩ khác.', 'Ý tưởng mới hiếm khi đến từ một thứ mới. Thường nó đến từ việc nhìn một thứ quen theo một hướng chưa ai đứng.',
       'Sáng tạo từ góc nhìn khác', 'Làm sao để nghĩ ra cái mới từ một thứ quá quen?', 1, $mag$[{"t":"lede","x":"Hãy nghĩ tới một chai nước suối. Em đã thấy nó hàng nghìn lần: thân trong, nắp xanh, nhãn dán quanh eo. Vì quá quen, não chúng ta ngừng nhìn nó, và đó là lúc ý tưởng biến mất. Người làm sáng tạo không cần một chai nước mới. Họ cần một chỗ đứng mới để nhìn cái chai cũ."},{"t":"p","x":"Số này đi qua ba cách đổi chỗ đứng. Mỗi cách đều dùng được ngay trong buổi học hôm nay, với một tờ giấy và cây bút."},{"t":"chap","title":"Đổi góc máy","sub":"Đứng chỗ khác, thấy thứ khác","q":"Đứng ở đâu để thấy cái mới?"},{"t":"p","x":"Cách dễ nhất là đổi góc nhìn theo nghĩa đen. Người chụp ảnh gọi đó là **góc máy**. Cùng một vật, ta có thể nhìn từ trên xuống, từ dưới lên hoặc đưa mắt sát vào một chi tiết thật nhỏ."},{"t":"p","x":"Phòng Tiên Đoán của Creative City chơi đúng trò này: ảnh thật được phóng sát tới mức em phải đoán đó là gì. Khi bức ảnh mở ra toàn cảnh, cả lớp thường bật cười vì vật đó quá quen."},{"t":"try","s":60,"h":"Vẽ cây bút của em từ 3 góc","x":"Lấy cây bút trên bàn. Vẽ nhanh nó nhìn từ trên xuống, từ đầu ngòi và từ một vết xước nhỏ trên thân. Khung nào làm em bất ngờ nhất?"},{"t":"chap","title":"Đổi vai","sub":"Nhìn bằng mắt người khác","q":"Người khác sẽ thấy điều gì mà mình bỏ qua?"},{"t":"p","x":"Cách thứ hai là mượn đôi mắt của một người khác. Cùng một sản phẩm, mỗi người nhìn vào sẽ thấy một vấn đề khác. Người làm truyền thông giỏi luyện thói quen tự hỏi: nếu mình là họ, mình để ý điều gì trước?"},{"t":"lst","items":[["Em bé 6 tuổi","Cái chai này có chơi được không? Bóp có kêu không?"],["Bà ngoại","Nắp này vặn có khó không? Chữ trên nhãn có đủ to không?"],["Người giao hàng","Thùng chai có nặng không? Có dễ vỡ khi chở xe máy không?"],["Người ngoài hành tinh","Vì sao người Trái Đất mua nước đựng trong một vật họ vứt đi ngay sau đó?"]]},{"t":"pull","x":"Một câu hỏi lạ từ một người lạ thường mở ra ý tưởng mà người trong nghề không thấy.","c":"Ghi chú buổi học"},{"t":"chap","title":"Đổi luật","sub":"Đảo ngược điều hiển nhiên","q":"Nếu điều ai cũng biết là sai thì sao?"},{"t":"p","x":"Cách thứ ba táo bạo hơn: lấy một điều \"ai cũng biết\" rồi đảo ngược nó. Chai nước phải trong suốt? Thử làm nó đục. Nước để uống? Thử biến cái chai thành đồ chơi, chậu cây, đèn ngủ. Bảy câu hỏi SCAMPER giúp em đổi luật có hệ thống:"},{"t":"chips","items":["**S**ubstitute · Thay","**C**ombine · Ghép","**A**dapt · Mượn","**M**odify · Phóng/thu","**P**ut to other use · Dùng khác","**E**liminate · Bỏ bớt","**R**everse · Đảo ngược"]},{"t":"p","x":"Đừng cố dùng cả bảy. Chọn một chữ, áp vào vật quen, rồi viết ra ý tưởng đầu tiên dù nó nghe ngớ ngẩn. Ý tưởng ngớ ngẩn hôm nay hay là bước đệm cho ý tưởng tốt ngày mai."},{"t":"take","items":["Đổi góc máy: nhìn từ trên, từ dưới, sát chi tiết.","Đổi vai: hỏi như một người thật khác mình.","Đổi luật: đảo ngược điều hiển nhiên bằng một chữ SCAMPER."]},{"t":"refs","items":["Osborn, A. F. (1953). *Applied Imagination*. Charles Scribner’s Sons.","Eberle, B. (1971). *SCAMPER: Games for Imagination Development*. D.O.K. Publishers."]}]$mag$::jsonb, 'draft', 3
where not exists (select 1 from public.mag_issues);


-- kiểm tra
select 'mag_issues' as bang, count(*) from public.mag_issues;
