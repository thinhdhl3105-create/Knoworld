# v122 — Phòng Giáo Vụ (điểm danh) + trang sinh viên /diem-danh

## Có gì mới
- WorkStation có thêm ốc đảo phía **bắc**: **Phòng Giáo Vụ** (văn phòng, bảng đèn sĩ số, cổng chấm công, màn chiếu QR). Vào bằng toà nhà, thanh trạm, hoặc `/workstation#giaovu`.
- Danh sách lớp **dùng chung với Phòng Hội Đồng**. Lớp có sẵn bấm "Bật điểm danh"; lớp mới bấm "＋ Nhập danh sách lớp" (Excel hoặc dán MSSV + Họ tên).
- Bảng điểm danh: ✓ có mặt, T trễ, ✗ vắng, P có phép (tính có mặt, tối đa 2 lần, chỉnh được). "Ô trống → Có mặt" rồi chỉ bấm bạn vắng.
- Lớp bật **điểm danh 2 lần**: ★ đầu giờ (điểm cộng: đủ +1, thiếu mỗi buổi −0,2, thấp nhất 0, có phép không trừ) + ô cuối giờ (chuyên cần).
- Màn chiếu QR: mã 4 số đổi mỗi 20 giây, đếm số người đã vào, hết giờ thì không còn ★ (hoặc ghi Trễ nếu điểm danh 1 lần).
- Tab Phiếu xin nghỉ (sinh viên gửi, bạn bấm "Đánh dấu Có phép"), tab Ai đã vào xem (có nút sao chép danh sách chưa vào), tab Cài đặt (công tắc, sửa ngày học, link + QR).
- Xuất Excel, và "Đổ sang Phòng Hội Đồng" (điểm cộng hoặc chuyên cần thang 10 vào một cột nhập tay).
- Trang sinh viên **knoworld.vercel.app/diem-danh**: nhập MSSV + họ tên (không dấu cũng được), tự vào đúng các lớp có tên mình, học nhiều lớp thì có tab. Không phải tài khoản Knoworld. Chỉ xem được lớp của mình.

## Supabase (chạy 1 lần — BẮT BUỘC)
Supabase → SQL Editor → dán toàn bộ `supabase/migration_v122_diem_danh.sql` → Run.
(Cần đã chạy migration_v99_hoi_dong.sql trước đó — bạn đã chạy rồi.)

## Deploy
Bấm đúp `push_v122.bat`.

## Thử nhanh sau khi deploy
1. WorkStation → Phòng Giáo Vụ → chọn một lớp → "Bật điểm danh".
2. Mở `knoworld.vercel.app/diem-danh` trên điện thoại, nhập MSSV + họ tên một bạn trong lớp.
