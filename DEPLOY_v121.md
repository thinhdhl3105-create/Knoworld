# v121 — Thanh tab cho app Knoworld trên máy tính

## Có gì mới
- Khi Knoworld được **cài thành app trên máy tính** (Chrome/Edge), thanh tiêu đề thành **thanh tab** giống File Explorer.
- **+** mở tab mới (bảng chọn khu: Knoworld City, Creative City, WorkStation và từng phòng, Dashboard, Góc Nhìn…).
- **Ctrl+click / chuột giữa** vào link → mở ở tab mới phía sau. Link `target=_blank` trong Knoworld → tab mới.
- Kéo tab để đổi chỗ; chuột giữa vào tab để đóng; chuột phải: tab mới bên phải, nhân bản, tải lại, cho ngủ ngay, đóng tab khác / bên phải, mở lại tab vừa đóng.
- Phím tắt: Ctrl+T, Ctrl+W, Ctrl+Shift+T, Ctrl+Tab / Ctrl+Shift+Tab, Ctrl+PgUp/PgDn, Ctrl+1…9.
- Mỗi tab giữ nguyên chỗ đang làm. Tên tab theo khu, WorkStation hiện tên phòng (Phòng Hội Đồng, Kho Chứa Đề…).

## Nhẹ máy
- Tab ẩn: hoạt cảnh (requestAnimationFrame) tạm dừng.
- Tab để yên 15 phút → ngủ (gỡ khỏi bộ nhớ), bấm lại thì mở đúng địa chỉ cũ.
- Giữ tối đa 2 khu 3D cùng lúc; khu cũ nhất tự ngủ.
- Mở lại app: chỉ tải tab đang xem.
- Không bao giờ cho ngủ: phòng WorkStation đang mở, admin, upload, tòa soạn, màn chiếu Creative, đăng nhập dở.
- Nút **⋯** trên thanh tab: chỉnh thời gian ngủ (5/15/30/60 phút/không), số khu 3D (1–4), tắt thanh tab. Bật lại ở nút cài app (Widget) trên menu.

## Không đổi
- Điện thoại và trình duyệt thường: như cũ.

## Sau khi deploy
- Đóng hẳn app Knoworld rồi mở lại. Nếu thanh tiêu đề chưa thành thanh tab sau 1–2 lần mở, gỡ app rồi cài lại từ knoworld.vercel.app.

## Supabase
Không cần chạy SQL.

## Deploy
Bấm đúp `push_v121.bat`.
