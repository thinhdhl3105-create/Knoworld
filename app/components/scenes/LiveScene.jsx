'use client';

// v77: CẢNH SỐNG ĐỘNG — khung hiển thị một cảnh trong sceneArt.js.
// - Nhân vật tự nói chuyện (bong bóng thoại), bấm vào nhân vật để nghe họ nói.
// - Tự dừng khi cuộn khỏi màn hình / tab ẩn / máy bật "giảm chuyển động".
// - Nút Tạm dừng và Thu gọn (nhớ theo từng cảnh trên máy).
// - ref.fire('publish' | 'newIssue' | ...) để cảnh phản ứng với việc thật (vd. phát hành số báo).
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { SCENES } from './sceneArt';
import './scenes.css';

const NS = 'http://www.w3.org/2000/svg';
const FONT = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&display=swap';
const rnd = (a) => a[Math.floor(Math.random() * a.length)];

const LiveScene = forwardRef(function LiveScene({ id, data, onRoom, activeRoom, minWidth = 640, name, className = '' }, ref) {
  const scene = SCENES[id];
  const box = useRef(null);
  const [hidden, setHidden] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const visRef = useRef(true);
  const dataKey = JSON.stringify(data || {});
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const d = useMemo(() => data || {}, [dataKey]);
  const html = useMemo(() => (scene
    ? `<svg viewBox="${scene.viewBox}" role="img" aria-label="${scene.label}" style="min-width:${minWidth}px">${scene.build(d)}<g class="ls-bubbles"></g></svg>`
    : ''), [scene, d, minWidth]);
  const lines = useMemo(() => (scene ? scene.lines(d) : {}), [scene, d]);

  useEffect(() => { try { setHidden(localStorage.getItem(`ls_hide_${id}`) === '1'); } catch { /* ignore */ } }, [id]);
  useEffect(() => { pausedRef.current = paused; }, [paused]);

  const say = useCallback((key, text) => {
    const root = box.current; if (!root) return;
    const svg = root.querySelector('svg'); const layer = root.querySelector('.ls-bubbles');
    const el = root.querySelector(`[data-c="${key}"]`); if (!svg || !layer || !el || !text) return;
    const ctm = svg.getScreenCTM(); if (!ctm) return;
    const target = el.querySelector('.head') || el;
    const r = target.getBoundingClientRect(); if (!r.width && !r.height) return;
    const p = svg.createSVGPoint(); p.x = r.left + r.width / 2; p.y = r.top;
    const pt = p.matrixTransform(ctm.inverse());
    const vb = svg.viewBox.baseVal;
    const g = document.createElementNS(NS, 'g'); g.setAttribute('class', 'bubble');
    const t = document.createElementNS(NS, 'text');
    t.setAttribute('font-size', '15'); t.setAttribute('font-weight', '800'); t.setAttribute('fill', '#17141f'); t.textContent = text;
    g.appendChild(t); layer.appendChild(g);
    const w = t.getComputedTextLength() + 24;
    const bx = Math.min(Math.max(pt.x - w / 2, vb.x + 8), vb.x + vb.width - w - 8);
    const by = Math.max(pt.y - 44, vb.y + 6);
    t.setAttribute('x', 12); t.setAttribute('y', 20);
    const tail = Math.min(Math.max(pt.x - bx, 14), w - 14);
    g.insertAdjacentHTML('afterbegin', `<rect x="3" y="4" width="${w}" height="30" rx="15" fill="#0d0b14"/><path d="M${tail - 7},33 l7,10 l5,-10z" fill="#fff" stroke="#0d0b14" stroke-width="2.5" stroke-linejoin="round"/><rect width="${w}" height="30" rx="15" fill="#fff" stroke="#0d0b14" stroke-width="2.5"/>`);
    g.style.setProperty('--bx', `${bx}px`); g.style.setProperty('--by', `${by}px`);
    setTimeout(() => g.remove(), 3300);
  }, []);

  useImperativeHandle(ref, () => ({
    say,
    fire(evt, info) { const fn = scene?.events?.[evt]; if (fn && box.current) fn(box.current, say, info); },
  }), [scene, say]);

  useEffect(() => {
    if (hidden || !scene) return undefined;
    const root = box.current; if (!root) return undefined;
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isPaused = () => pausedRef.current || !visRef.current || document.hidden || reduced;
    // cuộn cảnh rộng vào giữa trên điện thoại
    const sc = root.querySelector('.ls-in'); if (sc && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => { visRef.current = e.isIntersecting; root.classList.toggle('offscreen', !e.isIntersecting); }, { threshold: 0.05 }) : null;
    io?.observe(root);
    const cleanup = scene.mount ? scene.mount(root, { say, paused: isPaused, data: d }) : null;
    const keys = Object.keys(lines); let last = '';
    const chat = () => {
      if (isPaused() || !keys.length) return;
      let k; let n = 0; do { k = rnd(keys); n++; } while (k === last && keys.length > 1 && n < 5); last = k;
      say(k, rnd(lines[k]));
    };
    const t0 = setTimeout(chat, 700); const iv = setInterval(chat, 2300);
    return () => { clearTimeout(t0); clearInterval(iv); io?.disconnect(); if (typeof cleanup === 'function') cleanup(); };
  }, [html, hidden, scene, lines, say, d]);

  useEffect(() => {
    const root = box.current; if (!root) return;
    root.querySelectorAll('.room').forEach((r) => r.classList.toggle('on', r.dataset.room === activeRoom));
  }, [activeRoom, html, hidden]);

  if (!scene) return null;
  const toggleHide = (v) => { setHidden(v); try { if (v) localStorage.setItem(`ls_hide_${id}`, '1'); else localStorage.removeItem(`ls_hide_${id}`); } catch { /* ignore */ } };
  if (hidden) {
    return <button type="button" className="ls-show" onClick={() => toggleHide(false)}><span className="material-symbols-outlined" aria-hidden="true">animation</span>Hiện cảnh {name || ''}</button>;
  }
  const onClick = (e) => {
    const room = e.target.closest?.('[data-room]');
    if (room && onRoom) { onRoom(room.dataset.room); return; }
    const c = e.target.closest?.('[data-c]');
    if (c && lines[c.dataset.c]) say(c.dataset.c, rnd(lines[c.dataset.c]));
  };
  const onKey = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const room = e.target.closest?.('[data-room]');
    if (room && onRoom) { e.preventDefault(); onRoom(room.dataset.room); }
  };
  return (
    <div ref={box} className={`ls${paused ? ' paused' : ''} ${className}`}>
      <link rel="stylesheet" href={FONT} />
      <div className="ls-tools">
        <button type="button" onClick={() => setPaused((p) => !p)} aria-pressed={paused}>
          <span className="material-symbols-outlined" aria-hidden="true">{paused ? 'play_arrow' : 'pause'}</span><span>{paused ? 'Chạy tiếp' : 'Tạm dừng'}</span>
        </button>
        <button type="button" onClick={() => toggleHide(true)} aria-label="Thu gọn cảnh">
          <span className="material-symbols-outlined" aria-hidden="true">expand_less</span><span>Thu gọn</span>
        </button>
      </div>
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div className="ls-in" onClick={onClick} onKeyDown={onKey} dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
});

export default LiveScene;
