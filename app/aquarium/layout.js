import './aquarium.css';

// v84: Aquarium Island — đảo đứng riêng (không menu/footer của Knoworld City, xem SiteChrome).
export const metadata = {
  title: 'Aquarium Island — Knoworld',
  description: 'Vẽ một sinh vật biển trên điện thoại rồi thả vào bể của lớp: nó bơi, ăn mồi và lớn dần trên màn chiếu.',
};

export const viewport = {
  themeColor: '#061a2e',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function AquariumLayout({ children }) {
  return children;
}
