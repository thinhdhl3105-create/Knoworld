'use client';

// v89: máy bay chở bạn qua khi đi tới / rời WorkStation (giống chuyển Knoworld City ↔ Creative City).
// Bắt mọi link tới /workstation (menu, nút ở trang chủ, ô tìm nhanh…) và link rời WorkStation:
// máy bay bay ngang + màn mây kéo qua, đổi trang, rồi màn mây mở ra ở trang mới.
import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import './planeTransit.css';

const KEY = 'kw_plane_arrive';
const isWS = (p) => p === '/workstation' || (p || '').startsWith('/workstation/');
const PLANE = '<svg width="150" height="90" viewBox="0 0 100 60" aria-hidden="true"><path d="M8 30 Q40 22 82 26 Q96 28 96 31 Q96 34 82 35 Q40 38 8 31Z" fill="#ece9f5"/><path d="M44 27 L30 6 L40 6 L62 27Z" fill="#c6bfff"/><path d="M44 34 L30 55 L40 55 L62 34Z" fill="#a99ff5"/><path d="M10 30 L4 16 L12 16 L20 28Z" fill="#ff8fb1"/><circle cx="84" cy="30" r="2.4" fill="#7ee8ff"/><circle cx="76" cy="30" r="2" fill="#7ee8ff" opacity=".8"/><circle cx="68" cy="30" r="2" fill="#7ee8ff" opacity=".6"/></svg>';

function overlay(phase, dir) {
  const el = document.createElement('div');
  el.className = `kwpt kwpt-${phase} kwpt-${dir}`;
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="kwpt-sky"><i></i><i></i><i></i></div><div class="kwpt-plane">${PLANE}</div>`;
  document.body.appendChild(el);
  return el;
}

export default function PlaneTransit() {
  const router = useRouter();
  const pathname = usePathname() || '/';

  // đến nơi: mở màn mây
  useEffect(() => {
    let dir = null;
    try { dir = sessionStorage.getItem(KEY); sessionStorage.removeItem(KEY); } catch { /* ignore */ }
    if (!dir) return undefined;
    document.querySelectorAll('.kwpt-out').forEach((n) => n.remove());
    const el = overlay('in', dir);
    const t = setTimeout(() => el.remove(), 1000);
    return () => { clearTimeout(t); el.remove(); };
  }, [pathname]);

  // bấm link tới / rời WorkStation: bay rồi mới đổi trang
  useEffect(() => {
    const onClick = (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target.closest?.('a[href]'); if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      let url; try { url = new URL(a.getAttribute('href'), location.href); } catch { return; }
      if (url.origin !== location.origin) return;
      const from = location.pathname, to = url.pathname;
      const going = isWS(to) && !isWS(from), leaving = isWS(from) && !isWS(to);
      if (!going && !leaving) return;
      e.preventDefault(); e.stopPropagation();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const href = url.pathname + url.search + url.hash;
      if (reduce) { router.push(href); return; }
      const dir = going ? 'r' : 'l';
      try { sessionStorage.setItem(KEY, dir); } catch { /* ignore */ }
      overlay('out', dir);
      setTimeout(() => router.push(href), 720);
      setTimeout(() => document.querySelectorAll('.kwpt-out').forEach((n) => n.remove()), 6000);
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);

  return null;
}
