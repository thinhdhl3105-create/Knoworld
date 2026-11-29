// v66: Creative City 3D — các khu chức năng (dùng chung cho cảnh 3D và thẻ thông tin).
// Trung tâm Sáng tạo ở giữa bao gồm toàn bộ hoạt động; 4 khu xung quanh ứng với 4 trạm của buổi học.
export const CC_DISTRICTS = [
  { id: 'hub', name: 'Trung tâm Sáng tạo', short: 'Trung tâm', color: '#ffd27a', icon: 'emoji_objects', cx: 0, cz: 0, size: 26,
    desc: 'Trái tim của Creative City, nơi gom mọi hoạt động của buổi học. Nhập mã PIN để vào lớp; giáo viên mở trạm nào, cả lớp được đưa tới khu đó.' },
  { id: 'guess', name: 'Phòng Tiên Đoán', short: 'Tiên Đoán', color: '#7ee8ff', icon: 'photo_camera', cx: -34, cz: -34, size: 30, station: 'guess',
    desc: 'Tiên đoán vật thể qua ảnh chụp phóng thật sát một chi tiết nhỏ. Chơi kiểu Kahoot: 4 đáp án, tự chuyển câu, đúng và nhanh thì nhiều điểm.' },
  { id: 'draw', name: 'Xưởng Vẽ Sáng Tạo', short: 'Xưởng Vẽ', color: '#ff8fb1', icon: 'brush', cx: 34, cz: -34, size: 30, station: 'draw',
    desc: 'Giáo viên bốc một đề vẽ chung cho cả lớp, ai cũng vẽ cùng đề trên điện thoại xoay ngang toàn màn hình (chụm hai ngón để phóng to). Hết giờ tranh tự nộp sang Phòng Tranh để duyệt và bình chọn. Thêm trò Vẽ tiếp 30 giây.' },
  { id: 'wall', name: 'Phòng Tranh', short: 'Phòng Tranh', color: '#5ee0a0', icon: 'collections', cx: -34, cz: 34, size: 30, station: 'wall',
    desc: 'Tường tranh kiểu Pinterest: tranh được duyệt hiện lên tường, cả lớp thả tim bình chọn bức mình thích nhất.' },
  { id: 'plaza', name: 'Quảng trường Ngôn Từ', short: 'Ngôn Từ', color: '#c6bfff', icon: 'cloud', cx: 34, cz: 34, size: 30, station: 'plaza',
    desc: 'Word cloud "Sáng tạo với em là…": mỗi bạn góp tối đa 3 từ. Từ nào nhiều người viết thì càng to, càng đậm và phát sáng trên màn chiếu.' },
  { id: 'ask', name: 'Đảo Câu Hỏi', short: 'Đảo Câu Hỏi', color: '#ffb876', icon: 'forum', cx: 0, cz: -86, size: 24, station: 'ask', island: true,
    desc: 'Ốc đảo bay cạnh thành phố. Quét QR là vào hỏi ngay, hoàn toàn ẩn danh. Câu hỏi hiện lên màn chiếu như đang hỏi trực tiếp; cả lớp bấm "Mình cũng muốn hỏi" để đẩy câu hay lên đầu.' },
  // v76: Sạp Báo Góc Nhìn — ốc đảo bay phía tây, nối bằng cầu neon. Mở thẳng tạp chí, không cần mã PIN.
  { id: 'mag', name: 'Sạp Báo Góc Nhìn', short: 'Sạp Báo', color: '#ff6fa3', icon: 'auto_stories', cx: -86, cz: 0, size: 24, island: true, route: '/creative/magazine',
    desc: 'Ốc đảo sạp báo mái sọc hồng–trắng. Mỗi số tạp chí Góc Nhìn là một bài học thầy biên soạn, dàn trang như tạp chí thật. Đọc không cần đăng nhập; cuối bài ghim một câu mang về lên tường chung.' },
];
export const ccDistrict = (id) => CC_DISTRICTS.find((d) => d.id === id) || CC_DISTRICTS[0];
