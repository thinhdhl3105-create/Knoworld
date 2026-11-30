# DEPLOY v80 — Creative City: Đảo Chơi Chữ, Tầng Thí Nghiệm (B3), Đảo Phỏng Vấn

## Có gì mới
1. **Đảo Chơi Chữ** (ốc đảo bay phía đông, cầu neon vàng)
   - *Nối ca dao*: thầy chọn vế đầu (kho 24 câu ca dao, tục ngữ, hoặc tự ghi), cả lớp viết vế sau theo ý mình (mỗi bạn 3 câu/lượt),
     dán lên tường giấy note, thả tim; câu nhiều tim có huy chương. Nút "Hiện câu gốc".
   - *Nối từ cả lớp*: thầy mở ván (từ mở màn tự ghi hoặc ngẫu nhiên), ai cũng nối được, từ 2 tiếng, tiếng đầu = tiếng cuối từ trước,
     không lặp, không tự nối 2 lần liền; hết N giây (10–60, mặc định 20) không ai nối là đứt chuỗi. Từ lạ (ngoài từ điển) hiện màu vàng.
   - *Đấu Lumi*: học sinh luyện nối từ riêng với Lumi trên điện thoại.
2. **Tầng Thí Nghiệm · B3** (tầng hầm treo dưới góc đông nam thành phố, thang máy kính đi xuống)
   - Ngân hàng 25 đề phỏng vấn creative theo 8 nhóm + tự ghi đề + ràng buộc. Chọn 60s / 90s / 3 phút / 5 phút, bấm giờ theo giờ máy chủ.
   - Ứng viên quét QR, nhập tên, viết ý (mỗi ý một dòng); hết giờ bài tự nộp; nộp lại được tới khi có đề mới.
   - Thầy chấm 4 tiêu chí 1–5 (Trôi chảy, Linh hoạt, Độc đáo, Chi tiết) + ghi chú; có bảng tổng hợp ứng viên. Tải Excel bài + điểm.
3. **Đảo Phỏng Vấn** (ốc đảo bay phía nam)
   - Mỗi lớp của khu này = 1 phiếu khảo sát kiểu Google Form: trả lời ngắn, đoạn văn, trắc nghiệm, chọn nhiều, thang 1–5. 4 mẫu có sẵn.
   - Khách quét QR là điền luôn (không cần tên/tài khoản); sau khi gửi có nút "Điền phiếu khác" (phỏng vấn nhiều người trên cùng máy).
   - Màn chiếu: biểu đồ từng câu, điểm trung bình, bảng dữ liệu, tạm đóng phiếu, xoá câu trả lời, tải Excel (sheet dữ liệu + sheet tóm tắt).
4. Cả 3 khu có **QR riêng** như các khu khác: Tạo lớp mới → chọn khu → QR chỉ vào đúng khu đó. Tab Phòng có nút tải kết quả từng lớp.
   Lớp "Cả thành phố" có thêm Đảo Chơi Chữ; Tầng Thí Nghiệm và Đảo Phỏng Vấn chỉ mở bằng lớp riêng của khu.

## Supabase — CẦN chạy 1 lần
SQL Editor → chạy `supabase/migration_v80_creative_islands.sql`.
(Chưa chạy thì tạo lớp của 3 khu mới sẽ báo lỗi; các khu cũ vẫn chạy bình thường.)

## Deploy
Bấm đúp `push_v80.bat`.
