'use client';

// v130: Viện Nghiên Cứu — văn phòng 3D + kho thẻ nghiên cứu, chỉ admin. Dữ liệu nằm trong Supabase (vn_items).
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import RequireAuth from '../components/RequireAuth';
import { useAuth } from '../components/AuthProvider';
import { CC_ADMIN_EMAIL } from '@/lib/creative';

const FONTS = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&family=JetBrains+Mono:wght@500;700&display=swap';

export default function VienPage() {
  return <RequireAuth><Gate /></RequireAuth>;
}

function Gate() {
  const { user } = useAuth();
  if ((user?.email || '').toLowerCase() !== CC_ADMIN_EMAIL) {
    return (
      <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, textAlign: 'center' }}>
        <div><p style={{ margin: '0 0 12px' }}>Khu này dành riêng cho quản trị Knoworld.</p><Link href="/">← Về Knoworld</Link></div>
      </div>
    );
  }
  return <Institute />;
}

function Institute() {
  const host = useRef(null);
  useEffect(() => {
    if (!document.querySelector('link[data-vn-fonts]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; l.dataset.vnFonts = '1'; document.head.appendChild(l);
    }
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    let off = null, dead = false;
    import('./controller').then(({ mountVien }) => { if (!dead && host.current) off = mountVien(host.current); });
    return () => { dead = true; off?.(); document.body.style.overflow = prev; };
  }, []);
  return <div ref={host} />;
}
