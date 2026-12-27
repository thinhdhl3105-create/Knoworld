# v141 — Kho Điểm có điểm Phòng Hội Đồng, nhập một cột điểm bằng file Excel

- **Kho Điểm**: thêm khung "Điểm Phòng Hội Đồng theo lớp". Mọi cột (ĐD, QT, GK, CK…), tổng kết và xếp loại tự hiện theo từng lớp, chia theo trường và học kỳ. Xuất Excel từng lớp. Lớp đã xoá vẫn xem được từ bản sao lưu.
- **Hồ sơ lớp → Nhập cột điểm (Excel)**: chọn cột (ví dụ Điểm danh), xuất file có sẵn danh sách lớp, điền rồi tải lên. Vẫn dán được như cũ. Tải nhầm file của cột khác thì máy báo.
- Công thức tính điểm chuyển sang `lib/workstation/diemlop.js`, dùng chung cho hai nơi.

Không cần chạy SQL. Bấm đúp `push_v141.bat`, đợi Vercel build xong.
