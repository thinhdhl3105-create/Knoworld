# v124 — Máy chấm trắc nghiệm đọc được phiếu bút chì nhạt + nhạc nền cho Game Island

## Máy chấm (WorkStation · Phòng Chấm Thi)
- Chấm theo độ đậm **của chính từng phiếu** (không dùng ngưỡng cố định), nên phiếu tô bút chì nhạt, lấm tấm, photo mờ vẫn đọc được — trước đây gần như câu nào cũng báo "tô mờ".
- Dùng trung vị độ xám trong ô, có nền riêng cho chữ A/B/C/D, nên chữ in trong ô và vệt sáng của bút chì không làm lệch kết quả.
- Tự dò lệch theo từng vùng (khung STT/MSSV, mã đề, từng cột câu) bằng viền tròn in sẵn.
- Tìm 4 ô đen định vị chắc hơn: ảnh sáng không đều, ô in lấm tấm, nét bút gạch chạm vào ô góc, hoặc mất hẳn một góc.
- Ô tô 2 đáp án rõ → báo "tô 2 ô" thay vì tự chọn; vết rất nhạt nhưng nổi hẳn → báo "tô mờ" thay vì im lặng tính trống.
- Chế độ STT: không còn khung cam báo lỗi ở 4 cột MSSV không dùng; khung/ô trên ảnh duyệt vẽ đúng chỗ máy đọc.

## Game Island
- Nhạc nền tự soạn bằng Web Audio (không file nhạc, không bản quyền): đua thuyền, Lucky Cards, 9 trò Party Islands (màn chiếu + phòng chơi điện thoại trên màn chiếu). Có đoạn nhạc chiến thắng khi về đích. Nút "♫ Nhạc: bật/tắt" cạnh nút bắt đầu và trên thanh trò chơi. Điện thoại sinh viên không phát nhạc.

## Gói kèm bản v123 (chưa đẩy lần trước)
- Toà Phòng Điểm Danh trong Main City + mục "Điểm danh" trên menu.

## Supabase
Không cần chạy gì thêm.

## Deploy
Bấm đúp `push_v124.bat`.
