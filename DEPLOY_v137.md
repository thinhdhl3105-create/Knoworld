# v137 — Phiếu trả bài cho từng sinh viên

- Kho Điểm có khung **Phiếu trả bài cho từng sinh viên**.
- **Nhập lời giải**: file Excel có cột "Câu hỏi" và "Vì sao đúng". Ghép theo nội dung câu hỏi, đối chiếu lại đáp án đúng. Không đổi đề, đáp án hay điểm. Nhập được cả khi bài đã chấm.
- **Xuất (.zip)**: mỗi sinh viên một thư mục gồm PDF phiếu scan đã khoanh đáp án đúng và Excel lời giải theo đúng thứ tự câu trong mã đề. Kèm một file tổng hợp cho giảng viên.
- Phiếu "Cần xem", không khớp danh sách hoặc trùng sinh viên bị giữ lại, có ghi lý do.
- Mở một phiếu → **Tải phiếu trả bài** để lấy riêng một bạn.
- File mẫu ngân hàng câu hỏi có thêm 3 cột lời giải (K–M), không bắt buộc.

Supabase: **không cần chạy gì thêm**. Deploy: bấm đúp `push_v137.bat`.
