import './party-phone.css';

// v93: trang chơi Party Islands trên điện thoại — đứng riêng (không menu, không cổng visa), không cần đăng nhập.
export const metadata = {
  title: 'Party Islands — Knoworld',
  description: 'Quét QR, đăng kí nhóm và chơi trò chọn thứ tự thuyết trình ngay trên điện thoại.',
};

export const viewport = {
  themeColor: '#13121b',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
};

export default function PartyLayout({ children }) {
  return children;
}
