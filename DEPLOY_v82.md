# DEPLOY v82 — Chùa, My Home và Medisland chuyển sang 3D isometric

## Thay đổi
- **3 khu dùng chung bộ dựng 3D mới** (`public/iso3d/engine.js`): cùng góc camera với Knoworld City, phong cách "đồ chơi đất sét" (khối bo tròn, bóng mềm, cây tròn, đường có vạch kẻ).
  - Ánh sáng theo giờ Việt Nam: chiều tối ngả cam, ban đêm đèn lồng, đèn đá và đèn đường sáng ấm.
  - Trời mưa thật ở TP.HCM thì trong đảo cũng có mưa.
- **Điều khiển**:
  - Phím ↑ ↓ ← → / WASD đi theo hướng màn hình.
  - **Nhấp/chạm vào đâu là nhân vật tự tìm đường đi tới.** Bấm vào quầy, bàn, cư dân… thì đi tới rồi tương tác luôn.
  - Cuộn chuột hoặc nút + / − để zoom.
- **Chùa** (`lib/temple3d.js`):
  - Chánh điện ba tầng mái, lầu chuông, lầu trống, bảo tháp, nhà mõ, cây bồ đề, hồ sen.
  - Cây đa: tán mờ đi khi đứng dưới để không che nhân vật.
  - Sân võ, cổng tam quan, quầy nhang, bến phà.
  - Lá đa rơi, khói nhang.
- **My Home** (`lib/home3d.js`):
  - Nhà kiểu búp bê: tường trước thấp để nhìn thấy cả 6 phòng.
  - Khoảng 35 loại nội thất có mẫu 3D riêng, đổi màu theo chủ nhà chọn.
  - **Ảnh thật hiện ngay trên khung, giá vẽ và dây polaroid.**
  - Vịt có trang phục.
  - Khách bị khoá cửa thì thấy mái nhà.
  - Chế độ trang trí: kéo thả trên sàn 3D, có bóng mờ xanh/đỏ khi đặt đồ.
- **Medisland** (`public/medisland/medis3d.js`):
  - Thành phố trắng có mái hiên sọc, xe chạy theo làn, cư dân đi lại kèm biểu tượng cảm xúc và lời nói.
  - Billboard và màn LED hiện quảng cáo của nhóm, logo thương hiệu trên tháp.
  - Booth activation, sóng truyền hình.
  - Văn phòng agency 3D: phòng họp kính, bàn điều phối, bàn làm việc.
- **Giữ nguyên toàn bộ logic**: công đức, xin xăm, luyện võ, quét lá, nhiều người chơi, khoá cửa, mã mời, vịt, chiến dịch quảng cáo, phỏng vấn, Supabase.
- Máy không chạy được WebGL tự quay về bản pixel cũ.

## Supabase
Không cần chạy gì thêm.

## Deploy
Bấm đúp `push_v82.bat`.
