# v91 — WorkStation: Kho Chứa Đề, sửa che khuất, máy bay mượt, nút gạt thành phố

## Có gì mới
- Sửa lỗi che: ô thời tiết bị kéo dài thành thanh đen chạy ngang đáy màn hình, đè lên thẻ "Kiểm tra giấy, máy chấm". Thẻ giới thiệu chuyển lên góc trên trái.
- Kho Chứa Đề (ốc đảo phía đông, thay công trường "Giảng đường mới (Đông)"): nhà kho mái vòm, kệ hồ sơ, tủ nhiều ngăn theo ngày, xe nâng chở thùng đề.
  - Mỗi lần tải đề / phiếu / đáp án ở Xưởng In Phiếu, file được tự cất vào kho (có ô tắt "Tự cất").
  - Nút "Cất trọn bộ vào kho": cất phiếu + mọi mã đề + đáp án một lần, không cần tải về.
  - Trạm Kho Chứa Đề: xếp theo ngày xuất → môn học, lọc theo môn và ngày, Tải lại đúng file đã in, Xoá.
- Phiếu trả lời và đề thi không còn in tên trường nào (chỉ môn học + tên bài).
- Máy bay chuyển cảnh tới / rời WorkStation không còn giật: chỉ dùng transform/opacity, màn trời che kín cho tới khi trang mới dựng xong, máy bay lượn nhẹ trong lúc chờ rồi mới bay ra.
- WorkStation có nút gạt giống trang chủ: Knoworld City · Creative City · WorkStation.

## Supabase (chạy 1 lần)
Supabase → SQL Editor → dán và chạy `supabase/migration_v91_ws_archive.sql` (tạo bảng `ws_archive`; file nằm trong bucket `workstation` đã có).
Chưa chạy thì WorkStation vẫn tải file bình thường, chỉ báo "Kho chưa có bảng".

## Deploy
Bấm đúp `push_v91.bat`.
