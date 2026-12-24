# v134 — Mỗi phiếu trắc nghiệm thuộc hẳn một lớp · Kho Điểm theo lớp

**Nguyên nhân:** phiếu chỉ gắn với bài thi. Đổi "Lớp chấm" trong cùng bài là mọi phiếu bị kéo sang lớp mới, cột lưu điểm bị bỏ chọn.

- Một bài thi chấm được nhiều lớp: đổi lớp chỉ đổi phiếu đang xem. Danh sách, STT, cột điểm nhớ riêng từng lớp.
- **Phiếu nhầm lớp? Chuyển lớp** (Phòng Chấm Thi): chuyển cả đợt chấm hoặc một khoảng phiếu; máy dò lại STT theo lớp mới và gỡ điểm ghi nhầm.
- **Kho Điểm:** danh sách lớp đã có điểm của mọi bài thi + bảng điểm từng sinh viên.
- "Xoá tất cả phiếu" chỉ xoá phiếu của lớp đang mở. Đang chấm thì khoá đổi lớp / đổi bài.
- Lấy điểm trắc nghiệm ở Phòng Hội Đồng chỉ lấy phiếu của đúng lớp đó.

Supabase: **không cần chạy gì thêm**. Deploy: bấm đúp `push_v134.bat`.
