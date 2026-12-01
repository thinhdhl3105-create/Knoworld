# DEPLOY v84 — Aquarium Island

## Có gì mới
- **Aquarium Island**: đảo riêng ở góc tây nam biển, không nối cầu với khu nào. Trên Knoworld City có thủy cung mái vòm kính, cá bơi vòng trong vòm, đuôi cá voi trên bãi cát. Menu có thêm mục "Aquarium Island", thanh chọn khu trên bản đồ cũng có.
- **/aquarium** (trang đảo): bể trưng bày có sẵn 8 con mẫu, ô nhập mã lớp. Admin thấy thêm "Bể của các lớp": tạo bể mới (mã 6 số tự sinh), mở màn chiếu, xoá bể.
- **/aquarium?r=MÃ** (màn chiếu): bể của lớp + QR to ở góc. Nút admin: Rắc mồi cả bể, Đàn xoáy, Cá voi ghé thăm, Đóng/Mở bể, Ẩn khỏi bể (chạm vào con vật). Ai cũng có: ánh sáng theo giờ thật/ngày/đêm, hiện tên, ẩn QR, toàn màn hình.
- **/aquarium/draw?r=MÃ** (điện thoại, không cần tài khoản): chọn Cá / Sứa / Rùa biển / Cua / Bạch tuộc / Tự do → khung vẽ toàn màn hình kiểu Xưởng Vẽ (chụm hai ngón để phóng to) → đặt tên → Thả xuống biển. Vẽ tự do thì chọn kiểu di chuyển. Sau khi thả: Rắc mồi, Gọi bé lại, xem số lần ăn và kích thước.
- Đồng bộ qua Supabase Realtime; màn chiếu tự hỏi lại mỗi 8 giây phòng khi rớt mạng. Số lần ăn và kích thước được lưu lại, tuần sau mở bể vẫn còn.

## Supabase — CẦN chạy 1 lần
SQL Editor → chạy `supabase/migration_v84_aquarium.sql`.
(Ảnh dùng chung bucket `creative` của Creative City, không cần tạo thêm.)

## Deploy
Bấm đúp `push_v84.bat`.
