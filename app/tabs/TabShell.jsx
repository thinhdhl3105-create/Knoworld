'use client';

// v121: vỏ thanh tab (xem shell.js). Chỉ chạy ở cửa sổ ngoài cùng; lỡ mở /tabs bên trong một tab thì về trang chủ.
import { useEffect, useRef } from 'react';
import { initShell } from './shell';
import './tabs.css';

export default function TabShell() {
  const ref = useRef(null);
  useEffect(() => {
    if (window.top !== window) { location.replace('/'); return undefined; }
    document.documentElement.classList.add('kt-shell');
    const stop = initShell(ref.current);
    return () => { stop(); document.documentElement.classList.remove('kt-shell'); };
  }, []);
  return <div ref={ref} className="kt" />;
}
