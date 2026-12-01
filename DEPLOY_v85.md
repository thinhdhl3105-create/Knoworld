# DEPLOY v85 — Aquarium Island về Creative City + thả tim bình chọn

## Thay đổi
- **Aquarium Island chuyển sang Creative City**: ốc đảo bay ở góc tây bắc, nối thành phố bằng cầu neon chéo, có thủy cung mái vòm kính, đàn cá bơi vòng, bong bóng nổi, đuôi cá voi. Có trong thanh chọn khu của Creative City; thẻ khu có nút "Mở Aquarium" (admin thêm nút "Bể của các lớp").
  Đã gỡ đảo khỏi bản đồ Knoworld City và khỏi menu Knoworld. Nút quay lại trên trang Aquarium về Creative City.
- **Sửa lỗi bể trưng bày bị co nhỏ** trên trang /aquarium (khung bể giờ rộng hết cột).
- **Thả tim bình chọn**: mỗi người 3 tim/bể, bấm lại để rút.
  - Điện thoại: tab "Bình chọn ♥" xem tất cả các con trong bể (xếp theo tim) và thả tim.
  - Màn chiếu: chạm vào con vật → "Thả tim"; bảng "Đẹp nhất bể" (top 3) ở góc phải dưới, con nhiều tim nhất có vương miện ♛ trên tên. Nút "Bảng tim" để ẩn/hiện.
- **Bấm ra ngoài bể hoặc phím Esc** để đóng thẻ con vật. Thêm nút thoát toàn màn hình nằm trong bể.

## Supabase — CẦN chạy 1 lần
SQL Editor → chạy `supabase/migration_v85_aquarium_hearts.sql`.
File này gồm cả phần v84, nên dù đã chạy hay chưa chạy v84 đều chạy được.

## Deploy
Bấm đúp `push_v85.bat`.
