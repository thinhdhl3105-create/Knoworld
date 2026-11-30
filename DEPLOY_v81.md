# DEPLOY v81 — sửa 3 lỗi Creative City

## Đã sửa
1. **Tầng Thí Nghiệm B3 không còn "lộ" giữa trời**: trước đây ống thang máy kính và khoang B3 treo lơ lửng ngoài rìa thành phố.
   Nay tầng hầm được khoét vào khối đất dưới góc đông nam: trần là đáy thành phố, hai mặt ngoài là vách kính nhìn vào, thang máy chạy bên trong phòng.
2. **Bấm "Mở màn chiếu" ở khu nào thì mở TỔNG QUAN của khu đó** (không còn nhảy vào lớp Xưởng Vẽ gần nhất):
   giới thiệu khu, số lớp, số lớp đang mở, lượt vào lớp, danh sách lớp của khu (Mở lớp / Tải về / Xoá) và nút "Tạo lớp <khu>".
   Ở Trung tâm thì mở tổng quan toàn thành phố. Trên màn chiếu có thêm nút "Tổng quan khu" để quay lại trang này bất cứ lúc nào.
3. **Xoá lớp xong vẫn ở lại tab Phòng** (hoặc trang tổng quan), không bị đẩy về Cổng của khu.

## Supabase
Không cần chạy gì thêm.

## Deploy
Bấm đúp `push_v81.bat`.
