# DEPLOY v78 — Chống giật cho cảnh sống động (và Lumi)

## Đã sửa
- **Nguyên nhân giật chính**: mỗi lần trang cập nhật (Creative City cập nhật trạng thái lớp liên tục, có học sinh vào lớp,
  có từ mới…), React gán lại toàn bộ nội dung cảnh → cảnh bị dựng lại và giật về đầu. Nay nội dung cảnh được giữ nguyên;
  số liệu (mã PIN, số cư dân, đám mây chữ, bìa báo, bảng kế hoạch các số) chỉ cập nhật đúng chỗ.
- Cùng lỗi đó ở **Lumi trên menu, Lumi ló ra, Onboarding, avatar cư dân, trang đọc tạp chí** — đã sửa luôn.
- **Chuyển động chạy trên card đồ họa (GPU)**: người đi lại, thang máy, giấy in, tim bay, máy bay giấy, đèn quét, đồng hồ đếm,
  xe giao báo… tách ra lớp riêng, chỉ dùng transform/opacity → mượt trên điện thoại và máy chiếu.
- **Tay chân kiểu hoạt hình lật khung** 8 hình/giây bằng một bộ đếm chung (trước là hàng chục animation chạy 60 hình/giây trong SVG).
- Bỏ các hiệu ứng nặng: đảo nổi bập bềnh, bóng phát sáng (drop-shadow) của chữ.
- Đo trên máy giả lập chậm 4 lần: mỗi cảnh chỉ còn ~1–2% luồng chính.
- Cảnh Cổng: bảng MÃ PIN dời sang phải cửa (người đi không đè lên nữa); chưa có ai thì ghi "Chờ cư dân".
- Bong bóng thoại thành HTML (viền đen, bóng đổ), không còn giật khi hiện.

## Supabase
Không cần chạy SQL.

## Deploy
Bấm đúp `push_v78.bat` (đã gồm cả thay đổi v77 nếu thầy chưa đẩy v77).
