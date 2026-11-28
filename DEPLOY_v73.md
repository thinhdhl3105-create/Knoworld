# DEPLOY v73 — Creative City

## Đổi tên
- Phòng Ảnh Lạ → **Phòng Tiên Đoán**; Quảng trường → **Quảng trường Ngôn Từ** (cả bản đồ 3D, điện thoại, màn chiếu).

## Tạo phòng mới
- Ô "Mã phòng" tự có sẵn mã 6 số (không trùng lớp đang có), bấm 🎲 để đổi mã khác; chọn được khu ngay trong form.

## Phòng Tiên Đoán: ảnh khó hơn
- Toàn bộ ảnh thật trong bộ câu hỏi được phóng sát hơn ×1.6 (tối đa 7x) — SQL chỉ chạy 1 lần.
- Ảnh mới tải lên mặc định phóng 4x; thanh chỉnh phóng tới 8x. Hình minh hoạ cũ cắt sát hơn.

## Xưởng Vẽ: admin bốc đề chung
- Màn chiếu: ① 🎲 Bốc đề cho cả lớp (đề quay vòng rồi dừng) → ② chọn số phút, ▶ Bắt đầu vẽ → ③ đếm số bài đã nộp.
- Điện thoại: bấm giờ là tự sang Xưởng Vẽ, khung vẽ tự mở toàn màn hình NGANG (máy đang dọc thì khung tự quay 90°).
  Khung vẽ chiếm trọn màn hình, công cụ một hàng ở dưới; chụm 2 ngón để phóng to/thu nhỏ (có nút − 100% +).
  Có đồng hồ + nút Nộp bài. Hết giờ (hoặc giáo viên bấm "Kết thúc ngay") tranh tự nộp vào hàng chờ duyệt.
- Màn chiếu: "Duyệt & mở Phòng Tranh bình chọn" → điện thoại cả lớp tự chuyển sang Phòng Tranh để thả tim.
- Trò "Vẽ tiếp 30s" vẫn giữ. Mỗi bạn nộp tối đa 10 tranh/buổi.

## Phòng Tranh kiểu Pinterest
- Lưới so le, ảnh bo tròn, nút ♥ nổi trên ảnh, huy hiệu 🥇🥈🥉 cho 3 tranh nhiều tim nhất, sắp xếp Mới nhất / Nhiều tim.
- Màn chiếu: chế độ "Nhiều tim nhất" có bục vinh danh top 3.

## Quảng trường Ngôn Từ
- Từ càng nhiều người viết càng to, đậm, sáng và phát sáng (glow); từ đứng đầu nhấp nháy sáng.

## Đảo Câu Hỏi (mới)
- Ốc đảo bay nối cầu neon trên bản đồ 3D Creative City.
- Tạo lớp khu "Đảo Câu Hỏi" → QR. Học sinh quét là vào luôn, ẩn danh (không cần biệt danh), gửi câu hỏi,
  bấm "Mình cũng muốn hỏi" cho câu của bạn khác.
- Màn chiếu: câu hỏi hiện thành bong bóng lớn "Một bạn ẩn danh hỏi…" như hỏi trực tiếp (tự hiện câu mới nhất,
  hoặc bấm Chiếu để ghim câu); nút Đã trả lời / Câu nổi bật tiếp / Ẩn / Xoá tất cả.
- Máy chủ không bao giờ trả tên người hỏi, kể cả cho màn chiếu.

## Supabase (BẮT BUỘC, 1 lần)
SQL Editor → dán toàn bộ `supabase/migration_v73_creative_draw_ask.sql` → Run.

## Deploy
Bấm đúp `push_v73.bat`.
