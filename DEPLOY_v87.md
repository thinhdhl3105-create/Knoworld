# v87 — Aquarium chỉnh sửa được + bể thoáng; Xưởng Vẽ đẩy thẳng sang Phòng Tranh

## Có gì mới
- **Aquarium – chỉnh lại con vật:** thả xong, trên điện thoại có nút "✏️ Chỉnh sửa con này": mở lại đúng hình đã vẽ để tô thêm/vẽ lại, đổi tên, đổi kiểu bơi (vẽ tự do). Màn chiếu cập nhật tại chỗ, giữ vị trí và số lần ăn. Chỉ máy đã vẽ mới sửa được.
- **Aquarium – bể thoáng:** con vật nhỏ lại (~70%), cho ăn chỉ lớn tới 130% (trước 160%), bể càng đông mỗi con càng nhỏ bớt; các con giữ khoảng cách, chọn chỗ trống để bơi, mỗi viên mồi chỉ 2 con tranh; tên bị chồng thì tạm ẩn.
- **Xưởng Vẽ → Phòng Tranh:** nộp (tự bấm hoặc hết giờ) là lên Phòng Tranh ngay, không chờ duyệt. Thầy vẫn ẩn được bức không phù hợp ở màn chiếu. Trong Xưởng Vẽ có thêm kệ "Tranh của lớp" để xem lại và thả tim.

## Supabase — CẦN chạy 1 lần
SQL Editor → chạy `supabase/migration_v87_aquarium_edit_draw_wall.sql`.
(Tranh cũ còn "chờ duyệt" sẽ được đăng lên Phòng Tranh luôn.)

## Deploy
Bấm đúp `push_v87.bat`.
