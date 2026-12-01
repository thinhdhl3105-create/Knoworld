'use client';

// v84: khung vẽ toàn màn hình kiểu Xưởng Vẽ — nền trắng phủ kín, công cụ nổi, chụm hai ngón / lăn chuột để phóng to.
// Luôn gắn sẵn (ẩn khi đóng) để hình vẽ còn nguyên khi mở lại. ref: { art (canvas), dirty(), reset(species) }
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { AQ_W as W, AQ_H as H, AQ_SPECIES, drawGuide } from '@/lib/aquariumArt';

const COLORS = ['#1d2b3a', '#ff6b4a', '#ffb03b', '#ffe066', '#3ddc97', '#2bb3c0', '#3a86ff', '#8e6cff', '#ff6fb5', '#8b5a3c'];
const SIZES = [6, 14, 28];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const Studio = forwardRef(function Studio({ open, species, onDone, onBack }, ref) {
  const vp = useRef(null), board = useRef(null), guide = useRef(null), art = useRef(null), topRef = useRef(null), botRef = useRef(null);
  const st = useRef({ color: COLORS[1], size: SIZES[1], erasing: false, undo: [], dirty: false, Z: 1, PX: 0, PY: 0, fitZ: 1 });
  const [color, setColor] = useState(COLORS[1]);
  const [size, setSize] = useState(SIZES[1]);
  const [erasing, setErasing] = useState(false);

  useImperativeHandle(ref, () => ({
    get art() { return art.current; },
    get guide() { return guide.current; },
    dirty: () => st.current.dirty,
    reset(sp) {
      const g = guide.current.getContext('2d'); g.clearRect(0, 0, W, H); drawGuide(g, sp, 1);
      art.current.getContext('2d').clearRect(0, 0, W, H); st.current.undo = []; st.current.dirty = false;
    },
  }), []);

  const apply = () => { const s = st.current; if (board.current) board.current.style.transform = `translate(${s.PX}px,${s.PY}px) scale(${s.Z})`; };
  const fit = useCallback(() => {
    const s = st.current, v = vp.current; if (!v) return;
    const VW = v.clientWidth, VH = v.clientHeight, top = topRef.current?.offsetHeight || 56, bot = botRef.current?.offsetHeight || 80;
    const aw = VW - 24, ah = Math.max(120, VH - top - bot - 16);
    s.fitZ = Math.min(aw / W, ah / H); s.Z = s.fitZ; s.PX = (VW - W * s.Z) / 2; s.PY = top + 8 + (ah - H * s.Z) / 2; apply();
  }, []);
  const zoomAt = (f, cx, cy) => { const s = st.current, nz = clamp(s.Z * f, s.fitZ * 0.7, s.fitZ * 6), bx = (cx - s.PX) / s.Z, by = (cy - s.PY) / s.Z; s.Z = nz; s.PX = cx - bx * s.Z; s.PY = cy - by * s.Z; apply(); };

  useEffect(() => {
    if (!open) return undefined;
    document.body.style.overflow = 'hidden';
    const id = requestAnimationFrame(fit);
    try { const o = window.screen?.orientation; if (o?.lock && matchMedia('(pointer:coarse)').matches) o.lock('landscape').catch(() => {}); } catch { /* ignore */ }
    const onR = () => fit(); window.addEventListener('resize', onR);
    const onK = (e) => { if (e.key === 'Escape') onDone?.(); }; window.addEventListener('keydown', onK);
    return () => { cancelAnimationFrame(id); window.removeEventListener('resize', onR); window.removeEventListener('keydown', onK); document.body.style.overflow = ''; try { window.screen?.orientation?.unlock?.(); } catch { /* ignore */ } };
  }, [open, fit, onDone]);

  // vẽ + chụm hai ngón
  useEffect(() => {
    const v = vp.current, a = art.current, ac = a.getContext('2d');
    const ptrs = new Map(); let pinch = null, drawing = false, saved = false, lx = 0, ly = 0;
    const pos = (e) => { const r = a.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const seg = (x0, y0, x1, y1) => {
      const s = st.current; ac.globalCompositeOperation = s.erasing ? 'destination-out' : 'source-over';
      ac.strokeStyle = s.color; ac.lineWidth = s.erasing ? s.size * 1.6 : s.size; ac.lineCap = 'round'; ac.lineJoin = 'round';
      ac.beginPath(); ac.moveTo(x0, y0); ac.lineTo(x1 + 0.01, y1); ac.stroke(); ac.globalCompositeOperation = 'source-over';
    };
    const down = (e) => {
      e.preventDefault(); try { v.setPointerCapture(e.pointerId); } catch { /* ignore */ }
      ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const s = st.current;
      if (ptrs.size === 1 && e.target === a) {
        s.undo.push(ac.getImageData(0, 0, W, H)); if (s.undo.length > 15) s.undo.shift(); saved = true;
        drawing = true; [lx, ly] = pos(e); seg(lx, ly, lx, ly); if (!s.erasing) s.dirty = true;
      } else if (ptrs.size === 2) {
        if (drawing && saved) { const d = s.undo.pop(); if (d) ac.putImageData(d, 0, 0); }
        drawing = false; saved = false;
        const [p, q] = [...ptrs.values()], r = v.getBoundingClientRect();
        pinch = { d0: Math.hypot(p.x - q.x, p.y - q.y) || 1, z0: s.Z, bx: ((p.x + q.x) / 2 - r.left - s.PX) / s.Z, by: ((p.y + q.y) / 2 - r.top - s.PY) / s.Z };
      }
    };
    const move = (e) => {
      if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const s = st.current;
      if (pinch && ptrs.size >= 2) {
        const [p, q] = [...ptrs.values()], r = v.getBoundingClientRect(), cx = (p.x + q.x) / 2 - r.left, cy = (p.y + q.y) / 2 - r.top;
        s.Z = clamp(pinch.z0 * Math.hypot(p.x - q.x, p.y - q.y) / pinch.d0, s.fitZ * 0.7, s.fitZ * 6); s.PX = cx - pinch.bx * s.Z; s.PY = cy - pinch.by * s.Z; apply(); return;
      }
      if (!drawing) return;
      const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
      for (const ev of evs) { const [x, y] = pos(ev); seg(lx, ly, x, y); lx = x; ly = y; }
    };
    const end = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = null; if (!ptrs.size) { drawing = false; saved = false; } };
    const wheel = (e) => { e.preventDefault(); const r = v.getBoundingClientRect(); zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top); };
    v.addEventListener('pointerdown', down); v.addEventListener('pointermove', move); v.addEventListener('pointerup', end); v.addEventListener('pointercancel', end);
    v.addEventListener('wheel', wheel, { passive: false });
    return () => { v.removeEventListener('pointerdown', down); v.removeEventListener('pointermove', move); v.removeEventListener('pointerup', end); v.removeEventListener('pointercancel', end); v.removeEventListener('wheel', wheel); };
  }, []);

  const pickColor = (c) => { st.current.color = c; st.current.erasing = false; setColor(c); setErasing(false); };
  const pickSize = (z) => { st.current.size = z; setSize(z); };
  const undo = () => { const d = st.current.undo.pop(); if (d) art.current.getContext('2d').putImageData(d, 0, 0); };
  const clear = () => { const ac = art.current.getContext('2d'); st.current.undo.push(ac.getImageData(0, 0, W, H)); ac.clearRect(0, 0, W, H); st.current.dirty = false; };
  const mid = () => [vp.current.clientWidth / 2, vp.current.clientHeight / 2];

  return (
    <div className="aq-studio" hidden={!open} role="dialog" aria-label="Khung vẽ">
      <div className="aq-vp" ref={vp}>
        <div className="aq-board" ref={board}>
          <canvas ref={guide} width={W} height={H} />
          <canvas ref={art} className="art" width={W} height={H} />
        </div>
      </div>
      <div className="aq-float top" ref={topRef}>
        <button type="button" className="aq-fpill" onClick={onBack}>‹ Đổi loài</button>
        <span className="aq-fpill" style={{ fontWeight: 600 }}>{species === 'free' ? 'Vẽ tự do' : `Vẽ ${(AQ_SPECIES[species]?.label || '').toLowerCase()}`}</span>
        <span className="aq-rotate">Xoay ngang điện thoại để có chỗ vẽ rộng hơn</span>
        <span className="grow" />
        <button type="button" className="aq-fpill" title="Thu nhỏ" aria-label="Thu nhỏ" onClick={() => zoomAt(1 / 1.3, ...mid())}>−</button>
        <button type="button" className="aq-fpill" onClick={fit}>Vừa khung</button>
        <button type="button" className="aq-fpill" title="Phóng to" aria-label="Phóng to" onClick={() => zoomAt(1.3, ...mid())}>+</button>
      </div>
      <div className="aq-float bottom" ref={botRef}>
        <div className="aq-dock">
          <div className="aq-swatches">
            {COLORS.map((c) => <button key={c} type="button" className="aq-sw" style={{ background: c }} aria-label="Màu" aria-pressed={!erasing && color === c} onClick={() => pickColor(c)} />)}
          </div>
          <span className="aq-vsep" />
          <div className="aq-tools">
            {SIZES.map((z, i) => <button key={z} type="button" title={['Nét nhỏ', 'Nét vừa', 'Nét to'][i]} aria-label={['Nét nhỏ', 'Nét vừa', 'Nét to'][i]} aria-pressed={size === z} onClick={() => pickSize(z)}><span className="aq-dot" style={{ width: 6 + i * 5.5, height: 6 + i * 5.5 }} /></button>)}
            <button type="button" aria-pressed={erasing} onClick={() => { st.current.erasing = !erasing; setErasing(!erasing); }}>Tẩy</button>
            <button type="button" onClick={undo}>Hoàn tác</button>
            <button type="button" onClick={clear}>Xóa hết</button>
          </div>
          <span className="aq-vsep" />
          <button type="button" className="aq-primary" style={{ padding: '8px 18px', fontSize: 14 }} onClick={onDone}>Xong</button>
        </div>
      </div>
    </div>
  );
});
export default Studio;
