# v88 — WorkStation: thành phố làm việc (ra đề, in phiếu, chấm trắc nghiệm)

## Có gì mới
- **/workstation** — thành phố riêng của admin (giống Creative City, không menu/footer Knoworld). Chỉ tài khoản thinh.dhl3105@gmail.com vào được; người khác thấy màn hình khoá.
- Lối vào: nút **WorkStation** cạnh nút gạt Knoworld City / Creative City ở trang chủ (chỉ admin thấy) và mục **Admin → WorkStation** trên menu.
- 4 xưởng nối bằng băng chuyền, đúng thứ tự làm bài:
  1. **Xưởng Ra Đề**: ngân hàng câu hỏi (nhập Excel: Câu hỏi | Đáp án đúng | Sai 1 | Sai 2 | Sai 3), 2–8 mã đề, xáo câu + xáo A/B/C/D. Có chọn / tạo / xoá nhiều bài kiểm tra.
  2. **Xưởng In Phiếu**: tải phiếu trả lời PDF (4 ô định vị, MSSV 7 số, mã đề), đề thi PDF từng mã, đáp án Excel.
  3. **Phòng Chấm Thi**: kéo thả PDF scan hoặc ảnh chụp; chấm ngay trên trình duyệt (~0,1 giây/phiếu). Phiếu tô 2 ô, tô mờ, MSSV thiếu/trùng/không có trong lớp được đánh dấu để duyệt; sửa trực tiếp trên ảnh phiếu đã nắn phẳng. Nạp danh sách lớp Excel (cột A MSSV, cột B Họ tên). Nút "Thử với 24 phiếu mô phỏng" (không lưu).
  4. **Kho Điểm**: điểm TB, trung vị, tỷ lệ đạt, phổ điểm, phân tích từng câu (tỷ lệ đúng, độ phân biệt, đáp án nhiễu), xuất Excel bảng điểm (có cả SV vắng).
- Lưu Supabase: bài kiểm tra, kết quả, ảnh phiếu (bucket riêng tư `workstation`). Lần đầu mở sẽ tự tạo "Kiểm tra giữa kỳ (mẫu)" 40 câu.

## Supabase — CẦN chạy 1 lần
SQL Editor → chạy `supabase/migration_v88_workstation.sql`.
(Tạo bảng ws_exams, ws_results và bucket riêng tư `workstation`; RLS chỉ admin. Chưa chạy thì WorkStation vẫn mở được nhưng không lưu.)

## Deploy
Bấm đúp `push_v88.bat`.
