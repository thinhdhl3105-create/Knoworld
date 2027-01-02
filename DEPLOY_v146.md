# v146 — Phòng Giáo Vụ: xoá lớp, tự điền tên bằng QR, đăng ký nhóm

- **Xoá lớp**: nút 🗑 Xoá lớp ở Phòng Giáo Vụ, xoá luôn ở Phòng Hội Đồng (và ngược lại). Xoá nhầm: Phòng Hội Đồng → Khoá & sao lưu → Lớp đã xoá → Khôi phục lớp, có lại cả điểm lẫn điểm danh. Lớp có cột đang khoá điểm thì phải mở khoá trước.
- **Lớp chưa có danh sách**: tạo lớp không cần danh sách → Mở QR điểm danh → sinh viên tự điền MSSV + họ tên, được điểm danh luôn. Có danh sách thật thì mở tab Danh sách lớp, chọn file, xem bảng đối chiếu rồi bấm thêm/ghép. Dấu điểm danh đi theo.
- **Nhóm**: tab Nhóm, tự xếp, xếp ngẫu nhiên, hoặc chiếu QR cho sinh viên chọn nhóm. Bấm Chốt thì nhóm mới sang Phòng Hội Đồng.
- Thêm nút "Ô trống → Vắng". Quét QR rồi gõ tên lâu vẫn điểm danh được (vé 10 phút).

Thứ tự: 1) Chạy `supabase/migration_v146_tu_dien_va_nhom.sql` trong Supabase SQL Editor. 2) Bấm đúp `push_v146.bat`, đợi Vercel build xong.
