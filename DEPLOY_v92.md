# v92 — My Characters (Đồi Sao) + Party Islands trên Game Island

## Có gì mới
- **My Characters** (`/characters`): khu riêng, tới / rời bằng máy bay như WorkStation. Có nút "My Characters" trên thanh gạt trang chủ (ai cũng thấy) và trong menu.
  - Tạo nhân vật chibi 3D trên đồi đêm sao (ngân hà, đom đóm, đèn lồng phát sáng), 7 bước, xoay 360°.
  - Nhà Tôi: Tủ đồ (3 bộ lưu), Chụp ảnh (thẻ cư dân tải về được), Chăm sóc (bạn đồng hành nở sau 5 ngày ghé, lớn sau 15 ngày; nhiệm vụ lấy Sao dựa trên tiến độ thật: xem case, khám phá concept, thả tim, hỏi ở Discussion, streak; cửa hàng), Theo mùa (mở theo ngày lễ thật), Ngắm sao cùng nhau (3 cư dân ghé gần nhất, đèn lồng sáng khi đang online).
  - Âm thanh dế kêu + tiếng "ting" (mặc định tắt, có nút bật).
- **Game Island → Party Islands**: 9 trò mới chia 3 vùng, ngay dưới Harbour Cup / Lucky Cards (giữ nguyên 2 trò cũ). Dùng chung danh sách nhóm với Harbour Cup, chơi toàn màn hình cho màn chiếu, giảng viên bấm "Công bố thứ tự" để lên Notice Board.

## Supabase (chạy 1 lần)
Supabase → SQL Editor → dán và chạy `supabase/migration_v92_my_characters.sql` (tạo bảng `kw_characters` + 4 hàm `kw_char_*`).
Chưa chạy thì My Characters vẫn chạy nhưng chỉ lưu trên máy đó, và mục "Ngắm sao cùng nhau" chưa có ai.

## Deploy
Bấm đúp `push_v92.bat`.
