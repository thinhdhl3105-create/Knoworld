'use client';

// v132: khung React của Tủ đồ 3D. Three.js chỉ tải khi cần (dynamic import).
import { useEffect, useRef, useState } from 'react';
import '@/lib/char3d/dressup.css';

const FONTS = 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap';

export default function DressUp3D({ options, onReady, onFail, className = 'kwdx-over' }) {
  const host = useRef(null);
  const [err, setErr] = useState(false);
  const opt = useRef(options); opt.current = options;
  useEffect(() => {
    if (!document.querySelector('link[data-kwch-fonts]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; l.dataset.kwchFonts = '1'; document.head.appendChild(l); }
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    let api = null, dead = false;
    import('@/lib/char3d/dressup').then(({ mountDressup }) => {
      if (dead || !host.current) return;
      const cb = (k) => (...a) => opt.current[k]?.(...a);
      api = mountDressup(host.current, { ...opt.current, onChange: cb('onChange'), onDone: cb('onDone') });
      onReady?.(api);
    }).catch((e) => { console.error(e); if (!dead) { setErr(true); onFail?.(e); } }); // máy không có WebGL thì cho đi tiếp
    return () => { dead = true; api?.destroy(); document.body.style.overflow = prev; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={className} ref={host} style={{ background: '#d9a37a' }}>
      <p style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: '#4a2b20', fontWeight: 700, padding: 24, textAlign: 'center' }}>
        {err ? 'Máy này chưa mở được nhân vật 3D. Bạn thử trình duyệt khác nhé.' : 'Đang mở tủ đồ…'}
      </p>
    </div>
  );
}
