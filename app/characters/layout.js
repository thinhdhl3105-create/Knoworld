// v92: My Characters — khu nhân vật 3D đứng riêng (xem SiteChrome).
export const metadata = {
  title: 'My Characters — Knoworld',
  description: 'Tạo nhân vật 3D trên Đồi Sao, thay đồ, chụp thẻ cư dân, chăm bạn đồng hành và ngắm sao cùng cư dân Knoworld.',
};

export const viewport = {
  themeColor: '#0f0e2e',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function CharactersLayout({ children }) {
  return children;
}
