import './diemdanh.css';

// v122: trang điểm danh cho sinh viên — đứng riêng (không menu Knoworld, không cổng visa), không cần tài khoản Knoworld.
export const metadata = {
  title: 'Điểm danh — Knoworld',
  description: 'Xem điểm danh lớp, điểm danh đầu giờ bằng mã QR và gửi phiếu xin nghỉ.',
  robots: { index: false, follow: false },
};

export const viewport = {
  themeColor: '#0b0f20',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function DiemDanhLayout({ children }) {
  return children;
}
