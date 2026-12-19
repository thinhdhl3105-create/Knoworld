# v125 — Sửa khung duyệt phiếu chấm bị đè

- Ô "Sửa câu …" (và các dòng "Cần thầy xem" đã sửa) mang lớp tên `fixed` — trùng lớp Tailwind `position: fixed` nên nổi lên đè các nút Xác nhận / Phiếu tiếp theo. Đổi tên lớp thành `is-fixed`.
- Khung duyệt: ảnh phiếu và cột bên phải tự cuộn trong khung, không bị cắt mất phần đầu/cuối trên màn hình thấp.
- Supabase: không cần chạy gì.
- Deploy: bấm đúp `push_v125.bat`.
