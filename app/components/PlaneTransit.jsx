'use client';

// v89: máy bay chở bạn qua khi đi tới / rời WorkStation (v92: và My Characters) (giống chuyển Knoworld City ↔ Creative City).
// Bắt mọi link tới /workstation (menu, nút ở trang chủ, ô tìm nhanh…) và link rời WorkStation:
// máy bay bay ngang + màn trời kéo qua, đổi trang, rồi màn trời mở ra ở trang mới.
// v91: hết giật — chỉ dùng transform/opacity (chạy trên GPU, không khựng khi trang mới dựng thành phố 3D),
//      giữ nguyên một lớp phủ suốt chuyến bay và chỉ mở màn khi trang mới đã dựng xong (rảnh tay),
//      máy bay lượn nhẹ trong lúc chờ thay vì bay vụt qua.
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import './planeTransit.css';

const KEY = 'kw_plane_arrive';
const OUT_MS = 900;
// v92: My Characters (Đồi Sao) cũng bay máy bay như WorkStation. Mỗi khu là một "vùng"; đổi vùng thì bay.
const ZONES = ['/workstation', '/characters', '/vien'];
const zoneOf = (p) => ZONES.find((z) => p === z || (p || '').startsWith(`${z}/`)) || null;
const PLANE = '<svg width="150" height="90" viewBox="0 0 100 60" aria-hidden="true"><path d="M8 30 Q40 22 82 26 Q96 28 96 31 Q96 34 82 35 Q40 38 8 31Z" fill="#ece9f5"/><path d="M44 27 L30 6 L40 6 L62 27Z" fill="#c6bfff"/><path d="M44 34 L30 55 L40 55 L62 34Z" fill="#a99ff5"/><path d="M10 30 L4 16 L12 16 L20 28Z" fill="#ff8fb1"/><circle cx="84" cy="30" r="2.4" fill="#7ee8ff"/><circle cx="76" cy="30" r="2" fill="#7ee8ff" opacity=".8"/><circle cx="68" cy="30" r="2" fill="#7ee8ff" opacity=".6"/></svg>';

function overlay(phase, dir) {
  const el = document.createElement('div');
  el.className = `kwpt kwpt-${phase} kwpt-${dir}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="kwpt-sky"><i></i><i></i><i></i></div><div class="kwpt-plane"><div class="kwpt-bob"><div class="kwpt-face">${PLANE}</div></div></div>`;
  document.body.appendChild(el);
  return el;
}
// chờ trang mới dựng xong: tối thiểu một chút, rồi đợi luồng chính rảnh (cảnh 3D đã dựng), rồi 2 khung hình
function whenSettled(cb) {
  let done = false, idle = 0;
  const fire = () => { if (done) return; done = true; requestAnimationFrame(() => requestAnimationFrame(cb)); };
  const t1 = setTimeout(() => {
    if ('requestIdleCallback' in window) idle = requestIdleCallback(fire, { timeout: 1600 });
    else setTimeout(fire, 450);
  }, 380);
  const t2 = setTimeout(fire, 2400); // không bao giờ chờ quá lâu
  return () => { done = true; clearTimeout(t1); clearTimeout(t2); if (idle && 'cancelIdleCallback' in window) cancelIdleCallback(idle); };
}

export default function PlaneTransit() {
  const router = useRouter();
  const pathname = usePathname() || '/';

  // đến nơi: giữ màn trời, đợi trang mới sẵn sàng rồi mới mở
  useEffect(() => {
    let dir = null;
    try { dir = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { /* ignore */ }
    if (!dir) return undefined;
    const outs = [...document.querySelectorAll('.kwpt-out')];
    const el = outs.pop() || overlay('hold', dir);
    outs.forEach((n) => n.remove());
    el.className = `kwpt kwpt-hold kwpt-${dir}`;
    let t = 0;
    const cancel = whenSettled(() => {
      el.className = `kwpt kwpt-in kwpt-${dir}`;
      t = setTimeout(() => el.remove(), 1200);
    });
    return () => { cancel(); clearTimeout(t); el.remove(); };
  }, [pathname]);

  // bấm link tới / rời WorkStation: bay rồi mới đổi trang
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      let url; try { url = new URL(a.getAttribute('href'), location.href); } catch { return; }
      if (url.origin !== location.origin) return;
      const from = location.pathname, to = url.pathname;
      const zf = zoneOf(from), zt = zoneOf(to);
      if (zf === zt) return;
      const going = !!zt;
      e.preventDefault(); e.stopPropagation();
      const href = url.pathname + url.search + url.hash;
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduce) { router.push(href); return; }
      if (document.querySelector('.kwpt-out, .kwpt-hold')) return; // đang bay rồi
      try { router.prefetch(href); } catch { /* ignore */ }
      const dir = going ? 'r' : 'l';
      try { sessionStorage.setItem(KEY, dir); } catch { /* ignore */ }
      overlay('out', dir);
      setTimeout(() => router.push(href), OUT_MS);
      setTimeout(() => document.querySelectorAll('.kwpt-out').forEach((n) => n.remove()), 8000);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);

  return null;
}
