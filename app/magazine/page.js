'use client';

// v76: Sạp Báo Góc Nhìn ở Knoworld City.
import { Suspense } from 'react';
import MagazineApp from './MagazineApp';

export default function MagazinePage() {
  return (
    <Suspense fallback={<div style={{ paddingTop: 120, textAlign: 'center', color: '#a6a0ba' }}>Đang mở sạp báo…</div>}>
      <MagazineApp city="knoworld" />
    </Suspense>
  );
}
