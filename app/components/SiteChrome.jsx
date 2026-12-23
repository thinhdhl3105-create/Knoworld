'use client';

// v64: các thành phố đứng riêng (Creative City) không hiện menu, footer, Lumi, cổng visa,
// bảng đánh giá… của Knoworld City. Bọc các lớp chung trong layout bằng <SiteChrome>.
import { usePathname } from 'next/navigation';

const STANDALONE = ['/creative', '/aquarium', '/workstation', '/characters', '/party', '/tabs', '/diem-danh', '/tot-nghiep', '/vien']; // v84: Aquarium Island cũng là đảo đứng riêng; v88: WorkStation (admin); v92: My Characters; v122: trang điểm danh sinh viên; v127: hội trường tốt nghiệp
export const isStandalonePath = (p) => STANDALONE.some((s) => p === s || (p || '').startsWith(`${s}/`));

export default function SiteChrome({ children }) {
  const pathname = usePathname() || '/';
  if (isStandalonePath(pathname)) return null;
  return children;
}
