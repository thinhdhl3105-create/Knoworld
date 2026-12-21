# v128 — Hội Trường Tốt Nghiệp theo ĐỢT tốt nghiệp + phim cá nhân hoá

## Có gì mới
- Hội trường giờ tổ chức theo **đợt tốt nghiệp = Trường + Năm**, không theo lớp nữa. WorkStation → Hội Trường Tốt Nghiệp → **＋ Tạo đợt tốt nghiệp**: nhập trường, năm, rồi tải file danh sách của trường (hoặc dán từ Excel).
- Tối thiểu cần **MSSV + Họ tên** (hoặc Họ lót + Tên). Nếu file có thêm các cột dưới đây thì tự nhận và cá nhân hoá phim:
  - **Nơi sinh** → cảnh mở đầu "Từ Hải Dương tới 08 Nguyễn Văn Tráng", phụ đề năm nhất "Mới từ Hải Dương vào…"
  - **Khóa** + **ngày tốt nghiệp** → năm thật trên từng chương (2021 · Năm nhất … 11/09/2026), "1.836 ngày kể từ mùa nhập học"
  - **Lớp** → cửa lớp TT21111 ở đầu hành lang, slide "Khóa 2021 · Lớp TT21111", credits "Cùng lớp TT21111 với em"
  - **Units Used / Tín chỉ** → "129 tín chỉ" trên màn LED, cảnh những đêm dài, thẻ hành trình
  - **Xếp loại** → "Tốt nghiệp loại Giỏi. Chúc mừng em!" (GPA mặc định TẮT)
  - **Ngày sinh** → lời chúc sinh nhật nếu bạn vào hội trường trong ±3 ngày quanh sinh nhật; thầy thấy danh sách sinh nhật 2 tuần tới
  - **Giới tính** → kiểu tóc mặc định của nhân vật (bạn vẫn tự đổi được)
  - **Email** → tab Ai đã xem có nút "Sao chép email chưa vào" để nhắc
- Tab Thiết lập: bật/tắt từng loại chi tiết cá nhân. Máy chủ chỉ gửi cho mỗi bạn thông tin của chính bạn đó, đúng các mục đang bật. Email không bao giờ gửi ra.
- **Tải danh sách bổ sung**: gộp theo MSSV (thêm bạn mới, cập nhật thông tin, giữ lời riêng + lượt xem).
- Hội trường cũ theo lớp (nếu đã tạo ở v127) vẫn chạy, hiện ở nhóm "Hội trường theo lớp (bản cũ)".
- Không dùng cột "Tình trạng" kiểu "Quá 6 năm tối đa" trong phim.

## Supabase (chạy 1 lần — BẮT BUỘC)
Supabase → SQL Editor → dán toàn bộ `supabase/migration_v128_tn_dot_tot_nghiep.sql` → Run.
(Cần đã chạy migration_v127_hoi_truong_tot_nghiep.sql.)

## Deploy
Bấm đúp `push_v128.bat`.

## Thử nhanh
1. `knoworld.vercel.app/tot-nghiep?demo=1` — phim mẫu đã có chi tiết cá nhân (Hải Dương, Khóa 2021, TT21111, 129 tín chỉ, loại Giỏi).
2. WorkStation → Hội Trường Tốt Nghiệp → Tạo đợt: Đại học Hoa Sen (HSU) · 2026 → chọn file danh sách → Tạo.
3. Mở `/tot-nghiep`, đăng nhập bằng MSSV + họ tên một bạn trong file.
