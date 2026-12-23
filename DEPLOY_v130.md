# v130 — Viện Nghiên Cứu (/vien), khu riêng của admin

- Văn phòng 3D + kho thẻ nghiên cứu. Chỉ tài khoản admin vào và đọc được (RLS bảng `vn_items`).
- Nội dung nghiên cứu KHÔNG nằm trong mã nguồn. Kho gốc là `kho-vien.json` trên máy, trang web đồng bộ file này lên Supabase.
- Lối vào: nút "Viện Nghiên Cứu" cạnh WorkStation ở trang chủ, hoặc menu Admin.
- Thêm gói `three-r160` (three 0.160) chỉ cho trang này. Các thành phố khác vẫn dùng three 0.128.
- Không đăng tin lên City Notice Board vì đây là khu riêng.

## Supabase (chạy 1 lần, BẮT BUỘC, làm trước)
SQL Editor → dán toàn bộ `supabase/migration_v130_vien_nghien_cuu.sql` → Run.

## Deploy
Bấm đúp `push_v130.bat`.

## Lần đầu mở
`/vien` → Phòng Chủ tịch → "Nối thư mục Vien Nghien Cuu" → chọn thư mục `Vien Nghien Cuu` trong Research Paper.
