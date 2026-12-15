# v120 — Phòng Hội Đồng: vắng thuyết trình → lấy điểm thuyết trình từ cột khác

## Có gì mới
- Bước **Chấm thuyết trình**: mỗi thẻ sinh viên có menu nhỏ cạnh chữ "Thuyết trình": *Có thuyết trình* / *Vắng → lấy điểm TT CK* (liệt kê các cột chấm phiếu khác của lớp).
- Chỉ phần **thuyết trình cá nhân** được lấy sang; điểm nội dung nhóm (và % đóng góp) vẫn tính như cũ.
- Quy đổi theo tỉ lệ: (điểm TT ở cột nguồn / tối đa ở cột nguồn) × tối đa ở cột này; ngôn ngữ TA/TV theo cột nguồn. Cùng mẫu phiếu thì điểm giữ nguyên.
- Cột nguồn chưa chấm thì hiện "chưa chấm", chấm xong tự cập nhật. Điểm đã gõ trước đó không bị xoá — chọn lại "Có thuyết trình" là dùng lại.
- Phiếu chấm in, bảng Phiếu chấm (nhãn TT←CK), Excel (ghi chú ở cột Nhận xét riêng) và Hồ sơ lớp đều theo điểm mới.

## Supabase
Không cần chạy SQL (dữ liệu lưu trong hồ sơ lớp JSON sẵn có).

## Deploy
Bấm đúp `push_v120.bat`.
