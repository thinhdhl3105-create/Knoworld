import './totnghiep.css';

// v127: Hội Trường Tốt Nghiệp — trang sinh viên đứng riêng (không menu Knoworld), không cần tài khoản Knoworld.
export const metadata = {
  title: 'Hội trường tốt nghiệp — Knoworld',
  description: 'Đi qua cổng trường, vào phòng chiếu Graduation Ceremony và xem bộ phim về hành trình đại học của em.',
  robots: { index: false, follow: false },
};

export const viewport = {
  themeColor: '#07060c',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function TotNghiepLayout({ children }) {
  return children;
}
