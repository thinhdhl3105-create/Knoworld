'use client';

// v84: khung bể cá — gói lib/aquariumTank.js vào React. onReady(api) được gọi một lần khi bể chạy.
import { useEffect, useRef } from 'react';
import { createTank } from '@/lib/aquariumTank';

export default function Tank({ onReady, onSelect, onEat, className = '', children }) {
  const wrap = useRef(null); const cv = useRef(null);
  const cb = useRef({ onSelect, onEat });
  cb.current = { onSelect, onEat };
  useEffect(() => {
    const api = createTank(wrap.current, cv.current, {
      onSelect: (c) => cb.current.onSelect?.(c),
      onEat: (c) => cb.current.onEat?.(c),
    });
    onReady?.(api);
    return () => api.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className={`aq-tank ${className}`} ref={wrap}>
      <canvas ref={cv} aria-label="Bể cá. Chạm vào nước để rắc mồi, chạm vào con vật để xem tên." />
      {children}
    </div>
  );
}
