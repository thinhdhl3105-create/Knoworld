# v140 — Khoá điểm và sao lưu ở Phòng Hội Đồng

**Nguyên nhân sự cố B01E:** cột GK bị gắn nhầm sang phiếu khác nên điểm cũ bị ẩn, máy không báo gì.

- Tab mới **6. Khoá & sao lưu**: khoá từng cột hoặc cả lớp. Mở khoá phải nhập mật khẩu khoá điểm. Khoá chặn ở cơ sở dữ liệu nên tab cũ, máy khác, Phòng Chấm Thi, Phòng Giáo Vụ cũng không ghi đè được.
- Máy tự sao lưu trước khi nhiều điểm bị đổi, đổi phiếu, sửa tiêu chí, thay danh sách, xoá cột, xoá lớp; và cách nhau 10 phút trong lúc chấm.
- Xem bản sao lưu so với điểm hiện tại, rồi khôi phục một cột hoặc cả lớp. Lớp đã xoá cũng khôi phục được.
- Đổi phiếu của cột đã có điểm: máy hỏi lại. Có điểm đang bị ẩn: máy chỉ ra phiếu đúng, bấm một nút để gắn lại.

Quên mật khẩu: chạy `delete from public.ws_lock_pw;` trong SQL Editor rồi đặt lại trên web. Các cột vẫn khoá.

Thứ tự: 1) Chạy `supabase/migration_v140_khoa_sao_luu.sql` trong Supabase SQL Editor. 2) Bấm đúp `push_v140.bat`, đợi Vercel build xong.
