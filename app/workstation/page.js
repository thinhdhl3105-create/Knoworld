'use client';

// v88: WorkStation — thành phố làm việc của admin: Xưởng Ra Đề → Xưởng In Phiếu → Phòng Chấm Thi → Kho Điểm.
// Giao diện + máy chấm viết bằng JS thuần (controller.js), trang này chỉ kiểm tra quyền và gắn vào.
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import RequireAuth from '../components/RequireAuth';
import { useAuth } from '../components/AuthProvider';
import { CC_ADMIN_EMAIL } from '@/lib/creative';
import './workstation.css';

const FONTS = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@500;700&display=swap';

export default function WorkStationPage() {
  return (
    <RequireAuth>
      <Gate />
    </RequireAuth>
  );
}

function Gate() {
  const { user } = useAuth();
  if ((user?.email || '').toLowerCase() !== CC_ADMIN_EMAIL) {
    return (
      <div className="wsx">
        <div className="gate">
          <div>
            <h1 style={{ fontFamily: 'var(--f-display)', fontSize: 24, color: 'var(--fg)', margin: '0 0 8px' }}>WorkStation</h1>
            <p style={{ margin: '0 0 16px' }}>Thành phố này dành riêng cho giảng viên quản trị Knoworld.</p>
            <Link className="homelink" href="/">← Về Knoworld</Link>
          </div>
        </div>
      </div>
    );
  }
  return <Station />;
}

function Station() {
  const host = useRef(null);
  useEffect(() => {
    if (!document.querySelector('link[data-ws-fonts]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; l.dataset.wsFonts = '1'; document.head.appendChild(l);
    }
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    let off = null; let dead = false;
    import('./controller').then(({ mountWorkStation }) => { if (!dead && host.current) off = mountWorkStation(host.current); });
    return () => { dead = true; off?.(); document.body.style.overflow = prev; };
  }, []);
  return <div ref={host} />;
}
