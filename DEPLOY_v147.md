# v147 — Phòng Giáo Vụ: có mặt / vắng hết, form xin nghỉ, lịch Thinh's Island

- **Bảng điểm danh**: chọn buổi rồi bấm Bình thường / ✓ Có mặt hết / ✗ Vắng hết. Bấm một lần vào ô là ra ngoại lệ. "Bình thường" trả lại như trước, giữ những ô đã sửa tay hoặc sinh viên đã quét QR. "Vắng hết" + mở QR: ai quét tự thành có mặt.
- **Phiếu xin nghỉ**: tab riêng, xem trước form, sao chép link hoặc tin nhắn kèm link, QR. Link mở thẳng form của lớp.
- **Lịch Thinh's Island**: Cài đặt lớp & link → Buổi học → chọn lớp → Nối lịch. Nghỉ, bù, kéo buổi trên đảo thì lịch điểm danh đổi theo và ngược lại; dấu điểm danh đi theo đúng buổi. Nếu có dấu sẽ mất thì máy hỏi trước. Sinh viên thấy ngày nghỉ và ngày bù, không thấy lý do.

Thứ tự: 1) Nếu chưa chạy thì chạy `supabase/migration_v146_tu_dien_va_nhom.sql`. 2) Chạy `supabase/migration_v147_lich_va_hang_loat.sql`. 3) Bấm đúp `push_v147.bat`, đợi Vercel build xong.
