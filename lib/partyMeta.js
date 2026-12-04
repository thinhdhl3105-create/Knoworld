// v93: hằng số dùng chung cho Party Islands (màn chiếu) và chơi trên điện thoại (partyLive.js)
export const COLORS = ['#ff6b6b', '#ffd27a', '#5ee0a0', '#7ef0ff', '#a48bff', '#ff9bd2', '#2fd4c1', '#ffa25a', '#c9f27a', '#8fb8ff', '#e2a8ff', '#ffa3a3', '#b0e57c', '#ffcf6e', '#9be7ff', '#d7b4ff'];
export const ZONES = {
  luck: { t: 'Bến May Mắn', c: '#ff6b6b', d: '100% may mắn, công bằng tuyệt đối', games: ['gacha', 'lixi', 'bomb'] },
  skill: { t: 'Sân Kỹ Năng', c: '#5ee0a0', d: 'Phản xạ, tay nhanh và một chút hên', games: ['duck', 'react', 'claw', 'fish'] },
  strat: { t: 'Lâu Đài Chiến Thuật', c: '#a48bff', d: 'Tính toán, đấu trí, lật kèo', games: ['auction', 'chooser'] },
};
export const GAMES = {
  gacha: { t: 'Máy Gacha', z: 'luck', d: 'Lần lượt quay, viên nang rơi ra mở số thứ tự.', hint: 'Chạm máy hoặc nút Quay' },
  lixi: { t: 'Lì Xì Bí Ẩn', z: 'luck', d: 'Mỗi nhóm chọn một bao, mở cùng lúc.', hint: 'Chọn bao theo lượt, rồi mở tất cả' },
  bomb: { t: 'Bom Chuyền Tay', z: 'luck', d: 'Bom nổ ở tay nhóm nào, nhóm đó lên trước.', hint: 'Phím Space hoặc nút Chuyền' },
  duck: { t: 'Đua Vịt', z: 'skill', d: 'Bấm thật nhanh để vịt bơi, về đích theo thứ tự.', hint: 'Bấm nút hoặc phím Space liên tục' },
  react: { t: 'Đèn Xanh Phản Xạ', z: 'skill', d: 'Đèn xanh là bấm, nhanh nhất xếp đầu.', hint: 'Bấm sớm là phạm quy' },
  claw: { t: 'Máy Gắp Thú', z: 'skill', d: 'Mỗi nhóm một lượt gắp, thú nào mang số nấy.', hint: 'Canh móc rồi bấm Thả' },
  fish: { t: 'Câu Cá Số', z: 'skill', d: 'Chạm vào cá để thả câu, mỗi nhóm 2 lần.', hint: 'Chạm vào hồ để thả lưỡi' },
  auction: { t: 'Đấu Giá Thứ Tự', z: 'strat', d: '100 xu, đặt giá kín. Giá cao chọn suất trước.', hint: 'Giá kín, lật cùng lúc' },
  chooser: { t: 'Người Thắng Được Chọn', z: 'strat', d: 'Đổ xúc xắc giành quyền chọn suất, kèm thẻ quyền năng.', hint: 'Thẻ Đổi chỗ, Đẩy lượt, Khiên' },
};
export const ICONS = {
  gacha: '<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="10" r="8" fill="#fff"/><rect x="6" y="15" width="14" height="9" rx="3" fill="#fff"/><circle cx="10" cy="9" r="2" fill="#ffd27a"/><circle cx="15" cy="11" r="2" fill="#7ef0ff"/></svg>',
  lixi: '<svg width="26" height="26" viewBox="0 0 26 26"><rect x="5" y="3" width="16" height="21" rx="3" fill="#fff"/><path d="M5 6l8 6 8-6" fill="none" stroke="#ff6b6b" stroke-width="2"/><circle cx="13" cy="16" r="3.5" fill="#ffd27a"/></svg>',
  bomb: '<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="12" cy="15" r="8" fill="#fff"/><path d="M17 8l3-3" stroke="#fff" stroke-width="2.5"/><circle cx="21" cy="4" r="2" fill="#ffd27a"/></svg>',
  duck: '<svg width="26" height="26" viewBox="0 0 26 26"><ellipse cx="12" cy="16" rx="9" ry="6" fill="#fff"/><circle cx="18" cy="9" r="5" fill="#fff"/><path d="M22 9l4 1-4 2z" fill="#ffd27a"/></svg>',
  react: '<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" fill="#fff"/><circle cx="13" cy="13" r="5" fill="#5ee0a0"/></svg>',
  claw: '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M13 2v8M7 18l6-8 6 8" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="13" cy="22" r="3" fill="#ffd27a"/></svg>',
  fish: '<svg width="26" height="26" viewBox="0 0 26 26"><ellipse cx="12" cy="13" rx="9" ry="6" fill="#fff"/><path d="M20 13l6-5v10z" fill="#fff"/><circle cx="8" cy="12" r="1.5" fill="#1d2142"/></svg>',
  auction: '<svg width="26" height="26" viewBox="0 0 26 26"><rect x="4" y="5" width="12" height="6" rx="2" fill="#fff" transform="rotate(-35 10 8)"/><path d="M11 12l9 9" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="3" y="21" width="12" height="3" rx="1.5" fill="#ffd27a"/></svg>',
  chooser: '<svg width="26" height="26" viewBox="0 0 26 26"><rect x="3" y="6" width="12" height="16" rx="3" fill="#fff" transform="rotate(-10 9 14)"/><rect x="11" y="4" width="12" height="16" rx="3" fill="#ffd27a" transform="rotate(10 17 12)"/></svg>',
};

