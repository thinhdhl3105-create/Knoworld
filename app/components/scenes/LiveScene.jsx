'use client';

// v77: CẢNH SỐNG ĐỘNG — khung hiển thị một cảnh trong sceneArt.js.
// v77.1 (chống giật):
// - Mọi vật DI CHUYỂN (người đi, thang máy, giấy, tim, máy bay…) được tách ra lớp SVG nhỏ riêng và chạy bằng
//   Web Animations chỉ với transform/opacity → card đồ họa (GPU) lo, luồng chính rảnh, chuyển động mượt.
// - Cử động TAY CHÂN chạy kiểu hoạt hình lật khung 8 hình/giây bằng một bộ đếm chung (data-f/data-g trên khung),
//   thay vì hàng chục animation CSS chạy 60 hình/giây trong SVG.
// - Số liệu đổi (PIN, số cư dân, từ mới, số báo) chỉ cập nhật đúng chỗ, không dựng lại cả cảnh.
// - Bong bóng thoại là HTML (GPU). Tự dừng khi cuộn khỏi màn hình / tab ẩn / máy bật "giảm chuyển động".
import { forwardRef, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { SCENES } from './sceneArt';
import './scenes.css';

const NS = 'http://www.w3.org/2000/svg';
const FONT = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&display=swap';
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const PERSON_BOX = [-40, -100, 80, 106];

/* ------------------------------------------------ đạo diễn chuyển động */
function makeDirector(stage, vb) {
  const anims = []; // { a: Animation, n: name }
  const named = {};
  const pct = (v, total) => `${(v / total) * 100}%`;
  const overlay = (box, extra = '') => {
    const [bx, by, bw, bh] = box;
    const ov = document.createElementNS(NS, 'svg');
    ov.setAttribute('viewBox', `${bx} ${by} ${bw} ${bh}`);
    ov.setAttribute('class', `ls-ov ${extra}`);
    ov.setAttribute('aria-hidden', 'true');
    ov.style.left = pct(bx - vb.x, vb.width); ov.style.top = pct(by - vb.y, vb.height);
    ov.style.width = pct(bw, vb.width); ov.style.height = pct(bh, vb.height);
    stage.appendChild(ov);
    return ov;
  };
  const tf = (k, bw, bh) => `translate(${((k.x || 0) / bw) * 100}%, ${((k.y || 0) / bh) * 100}%) rotate(${k.r || 0}deg) scale(${k.sx ?? k.s ?? 1}, ${k.s ?? 1})`;
  const run = (el, kf, box, opt, name) => {
    const [, , bw, bh] = box;
    const timing = { duration: opt.d, iterations: opt.once ? 1 : Infinity, delay: opt.delay || 0, direction: opt.dir || 'normal', easing: 'linear', fill: opt.once ? 'forwards' : 'auto' };
    if (opt.dl) timing.delay = opt.dl; // âm = bắt đầu giữa chừng
    const frames = kf.map((k) => ({ offset: k.o, transform: tf(k, bw, bh), easing: opt.ease || 'linear' }));
    const a1 = el.animate(frames, timing); anims.push({ a: a1, n: name });
    let a2 = null;
    if (kf.some((k) => k.a != null)) {
      let last = 1;
      const of = kf.map((k) => { if (k.a != null) last = k.a; return { offset: k.o, opacity: last, easing: opt.ease || 'linear' }; });
      a2 = el.animate(of, timing); anims.push({ a: a2, n: name });
    }
    if (name) (named[name] = named[name] || []).push(a1, ...(a2 ? [a2] : []));
    return a1;
  };
  const strip = (el) => { el.removeAttribute('data-mv'); return el; };

  stage.querySelectorAll('svg.ls-main [data-mv]').forEach((el) => {
    let spec; try { spec = JSON.parse(el.getAttribute('data-mv')); } catch { return; }
    if (spec.t === 'pp' || spec.t === 'ow') {
      const b = spec.b || PERSON_BOX;
      const box = [spec.x0 + b[0], spec.y + b[1], b[2], b[3]];
      const dx = spec.x1 - spec.x0;
      const opt = { d: spec.d, dl: spec.dl };
      if (spec.t === 'ow') {
        const ov = overlay(box); const g = strip(el); g.setAttribute('transform', `translate(${spec.x0},${spec.y})`); ov.appendChild(g);
        run(ov, [{ o: 0, x: 0, a: 0 }, { o: 0.05, x: dx * 0.05, a: 1 }, { o: 0.88, x: dx * 0.88, a: 1 }, { o: 1, x: dx, a: 0 }], box, opt);
        return;
      }
      // đi qua đi lại: 2 bản (quay phải / quay trái), đổi bằng opacity — cả hai đều chạy trên GPU
      const e = 0.0005;
      const path = [{ o: 0, x: 0, on: 1 }, { o: 0.46 - e, x: dx * ((0.46 - e) / 0.46), on: 1 }, { o: 0.46, x: dx, on: 0 }, { o: 0.5, x: dx, on: 0 },
        { o: 0.96 - e, x: dx * (e / 0.46), on: 0 }, { o: 0.96, x: 0, on: 1 }, { o: 1, x: 0, on: 1 }];
      [1, -1].forEach((dir) => {
        const ov = overlay(box); const g = dir === 1 ? strip(el) : strip(el.cloneNode(true));
        g.setAttribute('transform', `translate(${spec.x0},${spec.y})${dir === -1 ? ' scale(-1,1)' : ''}`);
        ov.appendChild(g);
        const on = dir === 1 ? 1 : 0, off = 1 - on;
        run(ov, path.map((k) => ({ o: k.o, x: k.x, a: k.on ? on : off })), box, opt);
      });
      return;
    }
    // kf: vẽ sẵn ở toạ độ thật trong khung box
    const ov = overlay(spec.box); ov.appendChild(strip(el));
    if (spec.origin) ov.style.transformOrigin = spec.origin;
    if (spec.manual) { named[spec.n] = []; ov.dataset.n = spec.n; ov.dataset.box = JSON.stringify(spec.box); return; }
    run(ov, spec.kf, spec.box, { d: spec.d, dl: spec.dl, dir: spec.dir, ease: spec.ease }, spec.n);
  });

  return {
    pause() { anims.forEach(({ a }) => { try { a.pause(); } catch { /* ignore */ } }); },
    play() { anims.forEach(({ a }) => { try { if (a.playState !== 'finished') a.play(); } catch { /* ignore */ } }); },
    rate(name, r) { (named[name] || []).forEach((a) => { try { a.updatePlaybackRate ? a.updatePlaybackRate(r) : (a.playbackRate = r); } catch { /* ignore */ } }); },
    play1(name, kf, opt) {
      const ov = stage.querySelector(`.ls-ov[data-n="${name}"]`); if (!ov) return;
      const box = JSON.parse(ov.dataset.box);
      const a = run(ov, kf, box, { ...opt, once: true });
      a.finished.then(() => setTimeout(() => { try { a.cancel(); } catch { /* ignore */ } }, 1500)).catch(() => {});
    },
    spawn(markup, box, kf, opt = {}) {
      const ov = overlay(box, 'spawn'); ov.innerHTML = markup;
      if (opt.origin) ov.style.transformOrigin = opt.origin;
      const a = run(ov, kf, box, { d: opt.d, delay: opt.delay, ease: opt.ease, once: true });
      const done = () => { ov.remove(); for (let i = anims.length - 1; i >= 0; i--) if (anims[i].a.effect?.target === ov) anims.splice(i, 1); };
      a.finished.then(done).catch(done);
    },
    destroy() { anims.forEach(({ a }) => { try { a.cancel(); } catch { /* ignore */ } }); },
  };
}

/* ------------------------------------------------ component */
const LiveScene = forwardRef(function LiveScene({ id, data, onRoom, activeRoom, minWidth = 640, name, className = '' }, ref) {
  const scene = SCENES[id];
  const box = useRef(null);
  const [hidden, setHidden] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const visRef = useRef(true);
  const dirRef = useRef(null);
  const dataRef = useRef(data || {});
  dataRef.current = data || {};
  const dataKey = JSON.stringify(data || {});
  // Dựng cảnh MỘT lần theo dữ liệu đầu tiên; dữ liệu đổi về sau đi qua scene.update (không dựng lại).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => (scene
    ? `<div class="ls-stage" style="min-width:${minWidth}px"><svg class="ls-main" viewBox="${scene.viewBox}" role="img" aria-label="${scene.label}">${scene.build(dataRef.current)}</svg><div class="ls-bubbles"></div></div>`
    : ''), [scene, minWidth]);
  // QUAN TRỌNG: giữ nguyên object __html giữa các lần render. React (bản Next 14 dùng) so sánh object này theo tham chiếu;
  // object mới mỗi lần render = gán lại innerHTML = cả cảnh bị dựng lại, giật về đầu mỗi khi trang cha cập nhật.
  const inner = useMemo(() => ({ __html: html }), [html]);
  const linesRef = useRef({});
  linesRef.current = scene ? scene.lines(dataRef.current) : {};

  useEffect(() => { try { setHidden(localStorage.getItem(`ls_hide_${id}`) === '1'); } catch { /* ignore */ } }, [id]);

  const isPaused = useCallback(() => pausedRef.current || !visRef.current || (typeof document !== 'undefined' && document.hidden), []);

  const say = useCallback((key, text) => {
    const root = box.current; if (!root || !text) return;
    const stage = root.querySelector('.ls-stage'); const layer = root.querySelector('.ls-bubbles');
    const els = [...root.querySelectorAll(`[data-c="${key}"]`)];
    // bản đang hiện (đi qua đi lại có 2 bản, chỉ 1 bản hiện)
    const el = els.find((e) => { const ov = e.closest('.ls-ov'); return !ov || Number(getComputedStyle(ov).opacity) > 0.5; }) || els[0];
    if (!stage || !layer || !el) return;
    const target = el.querySelector('.head') || el;
    const r = target.getBoundingClientRect(); const sr = stage.getBoundingClientRect();
    if (!r.width && !r.height) return;
    const b = document.createElement('div'); b.className = 'ls-bub'; b.textContent = text;
    layer.appendChild(b);
    const w = b.offsetWidth; const cx = r.left + r.width / 2 - sr.left;
    const left = Math.min(Math.max(cx - w / 2, 6), sr.width - w - 6);
    b.style.left = `${left}px`; b.style.top = `${Math.max(r.top - sr.top - b.offsetHeight - 12, 4)}px`;
    b.style.setProperty('--tail', `${Math.min(Math.max(cx - left, 14), w - 14)}px`);
    setTimeout(() => b.remove(), 3300);
  }, []);

  useImperativeHandle(ref, () => ({
    say,
    fire(evt, info) {
      const fn = scene?.events?.[evt]; const d = dirRef.current;
      if (fn && box.current) fn(box.current, say, info, d ? { rate: d.rate, play: d.play1, spawn: d.spawn } : null);
    },
  }), [scene, say]);

  // dữ liệu đổi → chỉ cập nhật chỗ cần
  useEffect(() => { if (box.current && scene?.update) scene.update(box.current, dataRef.current); }, [dataKey, scene, html, hidden]);

  useEffect(() => {
    if (hidden || !scene) return undefined;
    const root = box.current; const stage = root?.querySelector('.ls-stage'); const svg = root?.querySelector('svg.ls-main');
    if (!root || !stage || !svg) return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const vb = svg.viewBox.baseVal;
    const dir = reduced || typeof Element.prototype.animate !== 'function' ? null : makeDirector(stage, { x: vb.x, y: vb.y, width: vb.width, height: vb.height });
    dirRef.current = dir;
    if (scene.update) scene.update(root, dataRef.current);
    const sc = root.querySelector('.ls-in'); if (sc && sc.scrollWidth > sc.clientWidth) sc.scrollLeft = (sc.scrollWidth - sc.clientWidth) / 2;

    let running = true;
    const sync = () => {
      const p = isPaused() || reduced;
      if (p && running) { running = false; dir?.pause(); root.classList.add('paused'); }
      if (!p && !running) { running = true; dir?.play(); root.classList.remove('paused'); }
    };
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver(([e]) => { visRef.current = e.isIntersecting; sync(); }, { threshold: 0.02 }) : null;
    io?.observe(root);
    const onVis = () => sync(); document.addEventListener('visibilitychange', onVis);
    const syncIv = setInterval(sync, 400);
    sync();

    // bộ đếm khung chung: f 0..3 (8 hình/giây), g 0..7 (2 nhịp/giây)
    let n = 0;
    const tick = setInterval(() => {
      if (!running) return;
      n++;
      const f = n % 4, g = Math.floor(n / 4) % 8;
      root.dataset.f = f; root.dataset.p = n % 2; root.dataset.g = g; root.dataset.q = g % 2;
      if (scene.tick) scene.tick(root, n);
    }, 125);

    const api = { say, paused: () => !running, data: () => dataRef.current, spawn: (...a) => dir?.spawn(...a) };
    const cleanup = scene.mount ? scene.mount(root, api) : null;

    let last = '';
    const chat = () => {
      if (!running) return;
      const lines = linesRef.current; const keys = Object.keys(lines); if (!keys.length) return;
      let k; let i = 0; do { k = rnd(keys); i++; } while (k === last && keys.length > 1 && i < 5); last = k;
      say(k, rnd(lines[k]));
    };
    const t0 = setTimeout(chat, 900); const iv = setInterval(chat, 2600);
    return () => {
      clearTimeout(t0); clearInterval(iv); clearInterval(tick); clearInterval(syncIv); io?.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      if (typeof cleanup === 'function') cleanup();
      dir?.destroy(); dirRef.current = null;
      // trả cảnh về nguyên bản để lần gắn sau (StrictMode / đổi trạng thái) tách lớp lại từ đầu
      const inEl = root.querySelector('.ls-in'); if (inEl) inEl.innerHTML = html;
      root.classList.remove('paused', 'rush');
    };
  }, [html, hidden, scene, say, isPaused]);

  useEffect(() => { pausedRef.current = paused; }, [paused]);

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
    const lines = linesRef.current;
    if (c && lines[c.dataset.c]) say(c.dataset.c, rnd(lines[c.dataset.c]));
  };
  const onKey = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const room = e.target.closest?.('[data-room]');
    if (room && onRoom) { e.preventDefault(); onRoom(room.dataset.room); }
  };
  return (
    <div ref={box} className={`ls ${className}`} data-f="0" data-p="0" data-g="0" data-q="0">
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
      <div className="ls-in" onClick={onClick} onKeyDown={onKey} dangerouslySetInnerHTML={inner} />
    </div>
  );
});

export default LiveScene;
