'use client';

// v84: khung vẽ toàn màn hình kiểu Xưởng Vẽ — nền trắng phủ kín, công cụ nổi, chụm hai ngón / lăn chuột để phóng to.
// v86: mở là vào chế độ NGANG như Xưởng Vẽ: xin toàn màn hình + khoá xoay ngang; máy vẫn dọc (iPhone, khoá xoay)
//      thì cả khung tự quay 90°, cầm ngang là vẽ. Màn ngang: công cụ thành một cột bên phải để khung vẽ to hết cỡ.
// Luôn gắn sẵn (ẩn khi đóng) để hình vẽ còn nguyên khi mở lại. ref: { art, guide, dirty(), reset(species) }
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AQ_W as W, AQ_H as H, AQ_SPECIES, drawGuide } from '@/lib/aquariumArt';

const COLORS = ['#1d2b3a', '#ff6b4a', '#ffb03b', '#ffe066', '#3ddc97', '#2bb3c0', '#3a86ff', '#8e6cff', '#ff6fb5', '#8b5a3c'];
const SIZES = [6, 14, 28];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const isTouch = () => typeof window !== 'undefined' && (matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0);

// gọi ngay trong lúc bấm (cần thao tác của người dùng thì trình duyệt mới cho toàn màn hình)
export async function studioGoLandscape() {
  if (!isTouch()) return;
  try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch { /* iPhone không hỗ trợ */ }
  try { await window.screen?.orientation?.lock?.('landscape'); } catch { /* không khoá được thì khung tự quay 90° */ }
}
export function studioLeaveLandscape() {
  try { window.screen?.orientation?.unlock?.(); } catch { /* ignore */ }
  try { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch { /* ignore */ }
}

const Studio = forwardRef(function Studio({ open, species, onDone, onBack, backLabel = '‹ Đổi loài' }, ref) {
  const root = useRef(null), vp = useRef(null), board = useRef(null), guide = useRef(null), art = useRef(null), topRef = useRef(null), dockRef = useRef(null);
  const st = useRef({ color: COLORS[1], size: SIZES[1], erasing: false, undo: [], dirty: false, Z: 1, PX: 0, PY: 0, fitZ: 1 });
  const [color, setColor] = useState(COLORS[1]);
  const [size, setSize] = useState(SIZES[1]);
  const [erasing, setErasing] = useState(false);
  const [rot, setRot] = useState(false);
  const [side, setSide] = useState(false);
  const rotRef = useRef(false); rotRef.current = rot;

  useImperativeHandle(ref, () => ({
    get art() { return art.current; },
    get guide() { return guide.current; },
    dirty: () => st.current.dirty,
    reset(sp) {
      const g = guide.current.getContext('2d'); g.clearRect(0, 0, W, H); drawGuide(g, sp, 1);
      art.current.getContext('2d').clearRect(0, 0, W, H); st.current.undo = []; st.current.dirty = false;
    },
    // v87: mở lại hình đã vẽ để chỉnh (ảnh gốc của khung vẽ)
    load(img) {
      const ac = art.current.getContext('2d'); ac.clearRect(0, 0, W, H); ac.drawImage(img, 0, 0, W, H);
      st.current.undo = []; st.current.dirty = true;
    },
  }), []);

  // toạ độ trên màn hình -> toạ độ trong khung (khung có thể đang quay 90°)
  const toLocal = useCallback((cx, cy) => {
    const r = vp.current.getBoundingClientRect();
    return rotRef.current ? [cy - r.top, r.right - cx] : [cx - r.left, cy - r.top];
  }, []);
  const apply = () => { const s = st.current; if (board.current) board.current.style.transform = `translate(${s.PX}px,${s.PY}px) scale(${s.Z})`; };
  const fit = useCallback(() => {
    const s = st.current, v = vp.current; if (!v) return;
    const VW = v.clientWidth, VH = v.clientHeight; if (!VW || !VH) return;
    const wide = VW > VH * 1.15; setSide(wide);
    let x0 = 8, y0, aw, ah;
    if (wide) { // công cụ cột phải; nút trên cùng nằm đè góc trên trái của khung
      const dw = (dockRef.current?.offsetWidth || 120) + 16;
      aw = VW - dw - 16; y0 = 8; ah = VH - 16;
    } else {
      const top = topRef.current?.offsetHeight || 56, bot = dockRef.current?.offsetHeight || 80;
      aw = VW - 16; y0 = top + 4; ah = Math.max(120, VH - top - bot - 20);
    }
    s.fitZ = Math.min(aw / W, ah / H); s.Z = s.fitZ; s.PX = x0 + (aw - W * s.Z) / 2; s.PY = y0 + (ah - H * s.Z) / 2; apply();
  }, []);
  const zoomAt = (f, cx, cy) => { const s = st.current, nz = clamp(s.Z * f, s.fitZ * 0.7, s.fitZ * 6), bx = (cx - s.PX) / s.Z, by = (cy - s.PY) / s.Z; s.Z = nz; s.PX = cx - bx * s.Z; s.PY = cy - by * s.Z; apply(); };

  // mở: khoá cuộn trang, quay khung nếu máy còn dọc, căn khung
  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    const check = () => { setRot(isTouch() && window.innerWidth < window.innerHeight); };
    check();
    const onR = () => { check(); requestAnimationFrame(() => requestAnimationFrame(fit)); };
    window.addEventListener('resize', onR); window.addEventListener('orientationchange', onR);
    const onK = (e) => { if (e.key === 'Escape') onDone?.(); }; window.addEventListener('keydown', onK);
    return () => {
      window.removeEventListener('resize', onR); window.removeEventListener('orientationchange', onR); window.removeEventListener('keydown', onK);
      document.body.style.overflow = '';
    };
  }, [open, fit, onDone]);
  useEffect(() => { if (open) { const id = requestAnimationFrame(() => requestAnimationFrame(fit)); return () => cancelAnimationFrame(id); } return undefined; }, [open, rot, side, fit]);

  // vẽ + chụm hai ngón
  useEffect(() => {
    const v = vp.current, a = art.current, ac = a.getContext('2d');
    const ptrs = new Map(); let pinch = null, drawing = false, saved = false, lx = 0, ly = 0;
    const pos = (e) => { const s = st.current, [x, y] = toLocal(e.clientX, e.clientY); return [(x - s.PX) / s.Z, (y - s.PY) / s.Z]; };
    const seg = (x0, y0, x1, y1) => {
      const s = st.current; ac.globalCompositeOperation = s.erasing ? 'destination-out' : 'source-over';
      ac.strokeStyle = s.color; ac.lineWidth = s.erasing ? s.size * 1.6 : s.size; ac.lineCap = 'round'; ac.lineJoin = 'round';
      ac.beginPath(); ac.moveTo(x0, y0); ac.lineTo(x1 + 0.01, y1); ac.stroke(); ac.globalCompositeOperation = 'source-over';
    };
    const down = (e) => {
      if (e.target.closest?.('button')) return;
      e.preventDefault(); try { v.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const s = st.current;
      if (ptrs.size === 1) {
        s.undo.push(ac.getImageData(0, 0, W, H)); if (s.undo.length > 15) s.undo.shift(); saved = true;
        drawing = true; [lx, ly] = pos(e); seg(lx, ly, lx, ly); if (!s.erasing) s.dirty = true;
      } else if (ptrs.size === 2) {
        if (drawing && saved) { const d = s.undo.pop(); if (d) ac.putImageData(d, 0, 0); }
        drawing = false; saved = false;
        const [p, q] = [...ptrs.values()].map((o) => toLocal(o.x, o.y));
        pinch = { d0: Math.hypot(p[0] - q[0], p[1] - q[1]) || 1, z0: s.Z, bx: ((p[0] + q[0]) / 2 - s.PX) / s.Z, by: ((p[1] + q[1]) / 2 - s.PY) / s.Z };
      }
    };
    const move = (e) => {
      if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const s = st.current;
      if (pinch && ptrs.size >= 2) {
        const [p, q] = [...ptrs.values()].map((o) => toLocal(o.x, o.y)), cx = (p[0] + q[0]) / 2, cy = (p[1] + q[1]) / 2;
        s.Z = clamp(pinch.z0 * Math.hypot(p[0] - q[0], p[1] - q[1]) / pinch.d0, s.fitZ * 0.7, s.fitZ * 6); s.PX = cx - pinch.bx * s.Z; s.PY = cy - pinch.by * s.Z; apply(); return;
      }
      if (!drawing) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs) { const [x, y] = pos(ev); seg(lx, ly, x, y); lx = x; ly = y; }
    };
    const end = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) { drawing = false; saved = false; } };
    const wheel = (e) => { e.preventDefault(); const [x, y] = toLocal(e.clientX, e.clientY); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, x, y); };
    v.addEventListener('pointerdown', down); v.addEventListener('pointermove', move); v.addEventListener('pointerup', end); v.addEventListener('pointercancel', end);
    v.addEventListener('wheel', wheel, { passive: false });
    return () => { v.removeEventListener('pointerdown', down); v.removeEventListener('pointermove', move); v.removeEventListener('pointerup', end); v.removeEventListener('pointercancel', end); v.removeEventListener('wheel', wheel); };
  }, [toLocal]); // eslint-disable-line react-hooks/exhaustive-deps

  const pickColor = (c) => { st.current.color = c; st.current.erasing = false; setColor(c); setErasing(false); };
  const pickSize = (z) => { st.current.size = z; setSize(z); };
  const undo = () => { const d = st.current.undo.pop(); if (d) art.current.getContext('2d').putImageData(d, 0, 0); };
  const clear = () => { const ac = art.current.getContext('2d'); st.current.undo.push(ac.getImageData(0, 0, W, H)); ac.clearRect(0, 0, W, H); st.current.dirty = false; };
  const mid = () => [vp.current.clientWidth / 2, vp.current.clientHeight / 2];

  return (
    <div ref={root} className={`aq-studio${rot ? ' rot' : ''}${side ? ' side' : ''}`} hidden={!open} role="dialog" aria-label="Khung vẽ">
      <div className="aq-vp" ref={vp}>
        <div className="aq-board" ref={board}>
          <canvas ref={guide} width={W} height={H} />
          <canvas ref={art} className="art" width={W} height={H} />
        </div>
      </div>
      <div className="aq-float top" ref={topRef}>
        <button type="button" className="aq-fpill" onClick={onBack}>{backLabel}</button>
        <span className="aq-fpill" style={{ fontWeight: 600 }}>{species === 'free' ? 'Vẽ tự do' : `Vẽ ${(AQ_SPECIES[species]?.label || '').toLowerCase()}`}</span>
        <span className="grow" />
        <button type="button" className="aq-fpill" title="Thu nhỏ" aria-label="Thu nhỏ" onClick={() => zoomAt(1 / 1.3, ...mid())}>−</button>
        <button type="button" className="aq-fpill" onClick={fit}>Vừa khung</button>
        <button type="button" className="aq-fpill" title="Phóng to" aria-label="Phóng to" onClick={() => zoomAt(1.3, ...mid())}>+</button>
      </div>
      <div className="aq-float bottom">
        <div className="aq-dock" ref={dockRef}>
          <div className="aq-swatches">
            {COLORS.map((c) => <button key={c} type="button" className="aq-sw" style={{ background: c }} aria-label="Màu" aria-pressed={!erasing && color === c} onClick={() => pickColor(c)} />)}
          </div>
          <span className="aq-vsep" />
          <div className="aq-sizes">
            {SIZES.map((z, i) => <button key={z} type="button" title={['Nét nhỏ', 'Nét vừa', 'Nét to'][i]} aria-label={['Nét nhỏ', 'Nét vừa', 'Nét to'][i]} aria-pressed={size === z && !erasing} onClick={() => pickSize(z)}><span className="aq-dot" style={{ width: 6 + i * 5.5, height: 6 + i * 5.5 }} /></button>)}
          </div>
          <div className="aq-tools">
            <button type="button" aria-pressed={erasing} onClick={() => { st.current.erasing = !erasing; setErasing(!erasing); }}>Tẩy</button>
            <button type="button" onClick={undo}>Hoàn tác</button>
            <button type="button" onClick={clear}>Xóa hết</button>
          </div>
          <span className="aq-vsep" />
          <button type="button" className="aq-primary aq-done" onClick={onDone}>Xong</button>
        </div>
      </div>
    </div>
  );
});
export default Studio;
