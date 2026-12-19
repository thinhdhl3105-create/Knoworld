# v126 — Phòng Chấm Thi chọn lớp từ Phòng Hội Đồng

- Phòng Chấm Thi có khung mới "Lớp chấm (Phòng Hội Đồng)": chọn một lớp đã nhập ở Phòng Hội Đồng, máy lấy luôn danh sách SV của lớp (MSSV, họ tên, STT theo thứ tự lớp) — không cần nạp Excel.
- Phiếu có MSSV ngoài lớp vào mục "Cần xem".
- "Lưu điểm vào cột": chọn một cột Nhập điểm của lớp (VD: CK). Phiếu máy chấm rõ hoặc đã duyệt tự ghi điểm (thang 10) vào cột đó trong hồ sơ lớp; phiếu "Cần xem" ghi sau khi duyệt.
- Ô "Lớp" ở Xưởng Ra Đề tự điền tên lớp và khoá khi đã liên kết. Nạp file Excel danh sách sẽ bỏ liên kết.
- Liên kết lưu kèm bài thi (trong versions), bài cũ không đổi gì.
- Supabase: không cần chạy gì.
- Deploy: bấm đúp `push_v126.bat`.
