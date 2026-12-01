# DEPLOY v86 — Aquarium Island: vẽ ngang toàn màn hình, sửa nút quay lại

## Thay đổi
- **Khung vẽ mở ngang như Xưởng Vẽ**: chọn loài xong là vào toàn màn hình + khoá xoay ngang (Android).
  Máy vẫn dọc (iPhone, bật khoá xoay) thì cả khung tự quay 90°, cầm ngang là vẽ; nét vẽ, chụm hai ngón phóng to vẫn đúng chỗ.
  Màn ngang: bảng màu và công cụ thành một cột bên phải, khung vẽ to hết cỡ màn hình. Bấm "Xong" thì thoát toàn màn hình về lại điện thoại dọc.
- **Sửa nút "‹ Aquarium Island"** trên trang bể của lớp: bấm là về trang chính của đảo (trước đây đứng yên vì cùng trang, chỉ khác mã lớp).

## Supabase
Không cần chạy gì thêm (nếu chưa chạy `migration_v85_aquarium_hearts.sql` thì chạy file đó).

## Deploy
Bấm đúp `push_v86.bat`.
