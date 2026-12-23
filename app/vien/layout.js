// v130: Viện Nghiên Cứu — khu riêng của admin, đứng riêng như WorkStation (xem SiteChrome).
export const metadata = {
  title: 'Viện Nghiên Cứu — Knoworld',
  robots: { index: false, follow: false },
};
export const viewport = { themeColor: '#0d5a63', width: 'device-width', initialScale: 1, viewportFit: 'cover' };
export default function VienLayout({ children }) { return children; }
