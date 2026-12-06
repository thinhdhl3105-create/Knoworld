'use client';

// v96: Intro chào (giống portfolio). Chỉ chạy khi vào thẳng trang chủ "/".
// Lần đầu: bản dài ~8s. Các lần sau: bản ngắn ~3s, mỗi phiên trình duyệt 1 lần.
// Code intro nằm ở public/kw-intro.js (?intro=long | short | 0 để thử).
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

let started = false;

export default function IntroGate() {
  const pathname = usePathname();
  useEffect(() => {
    if (started) return;
    started = true;
    const html = document.documentElement;
    if (pathname !== '/') { html.classList.remove('intro-pending'); return; }
    const run = () => { if (window.KWIntro) window.KWIntro(); else html.classList.remove('intro-pending'); };
    if (window.KWIntro) { run(); return; }
    const s = document.createElement('script');
    s.src = '/kw-intro.js?v=96';
    s.async = true;
    s.onload = run;
    s.onerror = () => html.classList.remove('intro-pending');
    document.body.appendChild(s);
  }, [pathname]);
  return null;
}
