# v133 — Dò đúng STT ↔ sinh viên khi chấm trắc nghiệm

**Nguyên nhân lệch:** file lớp nhập vào Phòng Hội Đồng bị bỏ cột STT; bạn thiếu MSSV hoặc bị xoá làm các STT phía sau dồn lên; mỗi lần mở bài STT bị đánh lại theo lớp trong khi phiếu cũ không được dò lại.

- **Phòng Hội Đồng:** giữ STT trong file Excel, cột STT sửa được, xoá/thêm SV không làm đổi số các bạn khác.
- **Phòng Chấm Thi:** khung "STT đánh theo" (thứ tự lớp / Tên A–Z / MSSV / file Excel). Đổi kiểu thì mọi phiếu được gán lại, trừ phiếu thầy đã chọn tay.
- **Đối chiếu tên trên phiếu:** ảnh dòng họ tên + MSSV viết tay nằm cạnh sinh viên máy gán, chọn lại ngay tại chỗ.
- STT của bài thi được giữ cố định khi mở lại. Điểm từng ghi nhầm cho bạn khác được gỡ khỏi cột điểm của lớp.
- Ô MSSV khi duyệt nhận đủ 24 ký tự (trước chỉ 7) và gợi ý theo tên.

Supabase: **không cần chạy gì thêm**. Deploy: bấm đúp `push_v133.bat`.
