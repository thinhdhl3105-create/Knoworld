-- =====================================================================
-- v74 · Creative City
--   1) Xưởng Vẽ: đề vẽ ngắn gọn, đơn giản ("Vẽ chai tương ớt", "Vẽ con mèo"…).
--      Các đề dài cũ được TẮT (không xoá) — bật lại được ở tab Đề vẽ trên màn chiếu.
--   2) Phòng Tiên Đoán: câu "Lớp da nhăn này của con gì?" (ảnh con voi) phóng vào vùng tai/da nhăn
--      thay vì ngay ngà voi (trước đó nhìn ngà là đoán ra).
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại cũng không sao.
-- =====================================================================
with v(name, item, sort) as (values
  ('Chai tương ớt', 'Vẽ chai tương ớt', 1),
  ('Con mèo',       'Vẽ con mèo', 2),
  ('Con khỉ',       'Vẽ con khỉ', 3),
  ('Con voi',       'Vẽ con voi', 4),
  ('Ly trà sữa',    'Vẽ ly trà sữa', 5),
  ('Đôi giày',      'Vẽ đôi giày', 6),
  ('Ổ bánh mì',     'Vẽ ổ bánh mì', 7),
  ('Con gà trống',  'Vẽ con gà trống', 8),
  ('Cá voi',        'Vẽ con cá voi', 9),
  ('Bút chì',       'Vẽ cây bút chì', 10),
  ('Đèn lồng',      'Vẽ chiếc đèn lồng', 11),
  ('Ngôi nhà',      'Vẽ ngôi nhà', 12),
  ('Con rùa',       'Vẽ con rùa', 13),
  ('Xe máy',        'Vẽ chiếc xe máy', 14),
  ('Gấu trúc',      'Vẽ con gấu trúc', 15),
  ('Cây dù',        'Vẽ cây dù', 16)
), up as (
  insert into public.cc_brands (name, item, sort, active)
  select name, item, sort, true from v
  on conflict (name) do update set item = excluded.item, sort = excluded.sort, active = true
  returning name
)
update public.cc_brands set active = false
 where name not in (select name from v);

update public.cc_questions
   set image_path = regexp_replace(image_path, '#.*$', '') || '#z=6&x=82&y=32'
 where image_path like '%African_Bush_Elephant%';
