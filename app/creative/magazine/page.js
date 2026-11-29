'use client';

// v76: Sạp Báo Góc Nhìn ở Creative City (khách đọc không cần tài khoản).
import { Suspense } from 'react';
import MagazineApp from '../../magazine/MagazineApp';

export default function CreativeMagazinePage() {
  return (
    <Suspense fallback={<div style={{ paddingTop: 80, textAlign: 'center', color: '#a6a0ba' }}>Đang mở sạp báo…</div>}>
      <MagazineApp city="creative" />
    </Suspense>
  );
}
