'use client';

// v92: My Characters — Đồi Sao. Khu đứng riêng (không menu Knoworld), tới / rời bằng máy bay (PlaneTransit).
// Ai cũng vào được (khách hay đã đăng nhập): nhân vật gắn với trình duyệt, đăng nhập thì theo cả tài khoản.
import { useEffect, useRef } from 'react';
import './characters.css';

const FONTS = 'https://fonts.googleapis.com/css2?family=Baloo+2:wght@600;700;800&family=Be+Vietnam+Pro:wght@400;500;600;700&display=swap';

export default function CharactersPage() {
  const host = useRef(null);
  useEffect(() => {
    if (!document.querySelector('link[data-kwch-fonts]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; l.dataset.kwchFonts = '1'; document.head.appendChild(l);
    }
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    let off = null; let dead = false;
    import('./controller').then(({ mountCharacters }) => { if (!dead && host.current) off = mountCharacters(host.current); });
    return () => { dead = true; off?.(); document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="kwch-host" ref={host}>
      <noscript>My Characters cần JavaScript để dựng nhân vật 3D.</noscript>
    </div>
  );
}
