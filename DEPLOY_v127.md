# v127 — Hội Trường Tốt Nghiệp (WorkStation) + trang sinh viên /tot-nghiep

## Có gì mới
- WorkStation có thêm ốc đảo góc **đông bắc**: **Hội Trường Tốt Nghiệp** (hội trường đỏ, mũ cử nhân khổng lồ xoay trên mái, màn LED "Tân Cử Nhân", thảm đỏ). Vào bằng toà nhà, thanh trạm, hoặc `/workstation#gradhall`.
- Danh sách lớp **dùng chung với Phòng Hội Đồng**. Lớp có sẵn bấm "Mở hội trường cho lớp này"; lớp mới bấm "＋ Nhập danh sách lớp" (Excel hoặc dán MSSV + Họ tên).
- Tab **Thiết lập**: tên hiển thị, ngành (hiện trên màn LED + slide khoá luận), ký tên thư, thư chung cuối phim (`{ten}` = tên gọi từng bạn), bật/tắt tên cả lớp ở credits, công tắc mở/đóng cửa.
- Tab **Lời riêng**: viết một câu riêng cho từng bạn (tự lưu), cuối phim hiện câu này thay cho thư chung.
- Tab **Ai đã xem**: ai đã vào, ai đã xem hết phim, sao chép danh sách chưa vào.
- Tab **Bảng trắng**: lời nhắn sinh viên dán sau khi xem phim (ẩn / xoá được).
- Tab **Link + thẻ QR**: link chung + QR, và nút **Tạo trang in thẻ QR** (mỗi bạn một thẻ có tên, QR điền sẵn MSSV, 8 thẻ/A4) để kẹp vào thư.
- Trang sinh viên **knoworld.vercel.app/tot-nghiep**: nhập MSSV + họ tên (không dấu cũng được, không cần tài khoản Knoworld) → tạo nhân vật → tự đi qua cổng Hoa Sen, hành lang các phòng học, vào phòng chiếu **Graduation Ceremony** một ghế → phim: năm nhất rụt rè, bài tập nhóm, quay phim, bị thầy cô la, những đêm khóc, bảo vệ hội đồng, lễ tốt nghiệp tung mũ → credits tên cả lớp + thư của thầy → bảng trắng lời nhắn.
- Xem phim mẫu không cần đăng nhập: `knoworld.vercel.app/tot-nghiep?demo=1`.

## Supabase (chạy 1 lần — BẮT BUỘC)
Supabase → SQL Editor → dán toàn bộ `supabase/migration_v127_hoi_truong_tot_nghiep.sql` → Run.
(Cần đã chạy migration_v99_hoi_dong.sql — bạn đã chạy rồi.)

## Deploy
Bấm đúp `push_v127.bat`.

## Thử nhanh sau khi deploy
1. WorkStation → Hội Trường Tốt Nghiệp → chọn một lớp → "Mở hội trường cho lớp này".
2. Mở `knoworld.vercel.app/tot-nghiep` trên điện thoại, nhập MSSV + họ tên một bạn trong lớp.
