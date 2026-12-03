// v88: WorkStation — thành phố làm việc riêng của admin (đứng riêng như Creative City, xem SiteChrome).
export const metadata = {
  title: 'WorkStation — Knoworld',
  description: 'Ra đề nhiều mã, in phiếu trắc nghiệm, chấm bài scan bằng máy và phân tích điểm.',
  robots: { index: false, follow: false },
};

export const viewport = {
  themeColor: '#0b0f20',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function WorkStationLayout({ children }) {
  return children;
}
