# DEPLOY v76 — Tạp chí GÓC NHÌN (Sạp Báo, E-Magazine)

## Có gì mới
- **Sạp Báo ở Knoworld City**: ki-ốt mái sọc hồng–trắng cạnh Knowledge Hub, cuốn tạp chí khổng lồ xoay trên nóc.
  Menu trên cùng có mục **Góc Nhìn** (/magazine). Lumi cũng dẫn đường tới đây.
- **Sạp Báo ở Creative City**: ốc đảo bay phía tây, nối bằng cầu neon (/creative/magazine). Khách đọc không cần đăng nhập.
- **Trang đọc**: mỗi số = một bài học, dàn theo 1 trong 10 layout (Khối Hình, Ảnh Tràn Bìa, Chữ Khổng Lồ, Chia Đôi,
  Thanh Lịch, Hồ Sơ Case, Dòng Thời Gian, Lưới Bento, Zine Cắt Dán, Hỏi – Đáp). Có mục lục, thanh tiến độ,
  ô Thử ngay có đồng hồ, khối Video/Image case study (mở đúng case trên Knoworld), Nguồn tham khảo,
  tường "Mang về" dùng chung hai thành phố, thả tim.
- **Tòa soạn** (/magazine/toa-soan, chỉ admin): soạn theo khối hoặc dán cả bài từ Word/Google Docs, tải ảnh,
  chọn layout + màu, chọn hiện ở Knoworld / Creative City, Xem trước (đổi qua lại 10 layout), lưu nháp / hẹn giờ / phát hành,
  xoá câu trên tường Mang về.
- Số mới phát hành tự lên City Notice Board.
- Có sẵn 1 số mẫu (BẢN NHÁP) "Nhìn lạ, nghĩ khác" để thầy xem thử — sửa rồi phát hành, hoặc xoá.

## Supabase (BẮT BUỘC, 1 lần)
SQL Editor → dán toàn bộ `supabase/migration_v76_magazine.sql` → Run.
(Tạo bảng mag_issues, mag_keeps, mag_hearts, các hàm mag_*, kho ảnh 'magazine'.)

## Deploy
Bấm đúp `push_v76.bat`.
