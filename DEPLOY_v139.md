# v139 — Điểm của một bài thi chỉ nằm ở một cột

**Nguyên nhân:** ở Phòng Chấm Thi, đổi ô "Lưu điểm vào cột" là máy chép ngay toàn bộ điểm của bài đang mở sang cột mới, cột cũ vẫn còn.

- Đổi cột khi bài đã có điểm: máy hỏi **Chuyển hẳn sang cột mới** hay **Giữ ở cột cũ**. Chưa bấm thì chưa ghi gì.
- Cột mới đang có điểm khác: báo trước số điểm sẽ bị ghi đè.
- Điểm đã lỡ bị trùng: hiện nút **Gỡ N điểm trùng**. Chỉ gỡ ô trùng y hệt điểm phiếu.

Supabase: **không cần chạy gì thêm**. Deploy: bấm đúp `push_v139.bat`.
