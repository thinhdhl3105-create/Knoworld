# v144 — Xuất hồ sơ đầy đủ của sinh viên

- **Phòng Hội Đồng → Hồ sơ lớp → Xuất hồ sơ đầy đủ**: xuất cả lớp, hoặc mở "Từng bạn" để xuất một bạn. Kết quả là file .zip, mỗi bạn một thư mục `MSSV - Họ tên`.
- Mỗi thư mục gồm: phiếu điểm học phần, phiếu chấm thuyết trình của mọi cột, phiếu nhóm, bài trắc nghiệm đã chấm (kèm Excel lời giải nếu đã nhập đủ), tóm tắt điểm danh. Bỏ chọn mục không cần trước khi xuất.
- Xuất cả lớp có thêm `0 - Tong hop (chi giang vien).xlsx`, cột "Còn thiếu" ghi rõ bạn nào thiếu điểm hoặc phiếu. Phiếu trắc nghiệm "Cần xem" chỉ được xuất sau khi duyệt.
- Phiếu nhóm có điểm và nhận xét của cả nhóm: bỏ chọn nếu gửi thư mục cho từng bạn.
- Sửa kèm: phiếu in từ Phòng Hội Đồng có lề và cỡ chữ đúng như bản xem trước.

Không cần chạy SQL. Bấm đúp `push_v144.bat`, đợi Vercel build xong.
