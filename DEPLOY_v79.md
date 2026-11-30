# DEPLOY v79 — Creative City: tải tranh, tải câu hỏi, tự ghi đề, QR dính theo

## Đã sửa
1. **Tải tranh của lớp (.zip)**: nút ở Xưởng Vẽ (cạnh Hàng chờ duyệt), Phòng Tranh, và từng dòng trong tab Phòng (nút "Tranh").
   File zip gồm tất cả tranh chưa bị ẩn + `danh-sach-tranh.csv` (tác giả, đề, tim, trạng thái, giờ nộp). Bấm vào một tranh trong Phòng Tranh có nút "Tải tranh này".
2. **Tải câu hỏi Đảo Câu Hỏi (.xlsx)**: nút ở Đảo Câu Hỏi và tab Phòng (nút "Câu hỏi"). Cột: STT, Họ tên, Câu hỏi, Số bạn cũng muốn hỏi, Trạng thái, Giờ gửi.
   Học sinh tự chọn ghi họ tên hoặc tick "Gửi ẩn danh". Màn chiếu và các bạn KHÔNG bao giờ thấy tên; chỉ file tải về có tên.
3. **Tự ghi đề Xưởng Vẽ**: dưới nút Bốc đề có ô "…hoặc tự ghi đề thầy muốn" → "Dùng đề này".
4. **Cột QR bên phải dính theo** khi cuộn màn chiếu (máy tính, màn hình rộng).

## Supabase — CẦN chạy 1 lần
SQL Editor → chạy `supabase/migration_v79_creative_ask_names.sql`.
(Chưa chạy thì web vẫn chạy, nhưng câu hỏi chưa lưu được họ tên.)

## Deploy
Bấm đúp `push_v79.bat`.
