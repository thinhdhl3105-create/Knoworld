'use client';

// v98: BẢNG VẼ trong tòa soạn — vẽ tay, hình khối dễ thương, mũi tên, chữ, sticker emoji.
// Lưu ra ảnh PNG/JPG lên bucket magazine; vẽ lại được trên hình cũ.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { uploadMagImage, magImg, magError } from '@/lib/magazine';

const W = 1600, H = 1000;
const COLORS = ['#17141f', '#ff4f8b', '#ff8fab', '#ff9f6b', '#ffcf4d', '#6fdba5', '#4fd1c5', '#5cc8ef', '#6f9dff', '#b39dff', '#8b5e3c', '#ffffff'];
const SIZES = [{ k: 's', w: 5, label: 'Mảnh' }, { k: 'm', w: 12, label: 'Vừa' }, { k: 'l', w: 26, label: 'Dày' }];
const TOOLS = [
  { k: 'pen', icon: 'edit', label: 'Bút' },
  { k: 'marker', icon: 'brush', label: 'Bút dạ' },
  { k: 'eraser', icon: 'ink_eraser', label: 'Tẩy' },
  { k: 'line', icon: 'horizontal_rule', label: 'Đường thẳng' },
  { k: 'arrow', icon: 'north_east', label: 'Mũi tên' },
  { k: 'rect', icon: 'crop_square', label: 'Khung bo góc' },
  { k: 'ellipse', icon: 'circle', label: 'Hình tròn' },
  { k: 'star', icon: 'star', label: 'Ngôi sao' },
  { k: 'heart', icon: 'favorite', label: 'Trái tim' },
  { k: 'bubble', icon: 'chat_bubble', label: 'Bong bóng thoại' },
  { k: 'cloud', icon: 'cloud', label: 'Đám mây' },
  { k: 'text', icon: 'title', label: 'Chữ' },
  { k: 'sticker', icon: 'add_reaction', label: 'Sticker' },
];
const STICKERS = ['😀', '😍', '🤔', '😎', '🥳', '😴', '👍', '👏', '💡', '⭐', '❤️', '🔥', '✨', '🎯', '🚀', '📱', '💬', '📣', '🛒', '💰', '📈', '🏆', '🌱', '🌈', '☀️', '☕', '🐣', '🐱', '🐶', '🦄', '🍀', '🎨', '📸', '🎬', '✅', '❌', '❓', '❗'];
const BGS = [{ k: 'white', label: 'Trắng' }, { k: 'dots', label: 'Chấm bi' }, { k: 'grid', label: 'Ô li' }, { k: 'cream', label: 'Giấy kem' }];
const SHAPES = ['line', 'arrow', 'rect', 'ellipse', 'star', 'heart', 'bubble', 'cloud'];

function paintBg(ctx, bg) {
  ctx.fillStyle = bg === 'cream' ? '#fbf4e4' : '#ffffff';
  ctx.fillRect(0, 0, W, H);
  if (bg === 'dots') { ctx.fillStyle = '#d9d4e6'; for (let x = 25; x < W; x += 50) for (let y = 25; y < H; y += 50) { ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill(); } }
  if (bg === 'grid') { ctx.strokeStyle = '#e4e8f4'; ctx.lineWidth = 2; for (let x = 0; x <= W; x += 50) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); } for (let y = 0; y <= H; y += 50) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } }
}

function shapePath(ctx, o) {
  const x = Math.min(o.x1, o.x2), y = Math.min(o.y1, o.y2), w = Math.abs(o.x2 - o.x1), h = Math.abs(o.y2 - o.y1);
  const cx = x + w / 2, cy = y + h / 2;
  ctx.beginPath();
  switch (o.k) {
    case 'rect': { const r = Math.min(28, w / 4, h / 4); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); break; }
    case 'ellipse': ctx.ellipse(cx, cy, w / 2 || 1, h / 2 || 1, 0, 0, Math.PI * 2); break;
    case 'star': for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5; const rr = i % 2 ? 0.45 : 1; const px = cx + (w / 2) * rr * Math.cos(a), py = cy + (h / 2) * rr * Math.sin(a) + h * 0.04; i ? ctx.lineTo(px, py) : ctx.moveTo(px, py); } ctx.closePath(); break;
    case 'heart': ctx.moveTo(cx, y + h * 0.28); ctx.bezierCurveTo(cx, y, x, y, x, y + h * 0.32); ctx.bezierCurveTo(x, y + h * 0.62, cx, y + h * 0.8, cx, y + h); ctx.bezierCurveTo(cx, y + h * 0.8, x + w, y + h * 0.62, x + w, y + h * 0.32); ctx.bezierCurveTo(x + w, y, cx, y, cx, y + h * 0.28); ctx.closePath(); break;
    case 'bubble': { const bh = h * 0.78, r = Math.min(40, w / 4, bh / 3); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r); ctx.lineTo(x + w, y + bh - r); ctx.quadraticCurveTo(x + w, y + bh, x + w - r, y + bh); ctx.lineTo(x + w * 0.38, y + bh); ctx.lineTo(x + w * 0.18, y + h); ctx.lineTo(x + w * 0.24, y + bh); ctx.lineTo(x + r, y + bh); ctx.quadraticCurveTo(x, y + bh, x, y + bh - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath(); break; }
    case 'cloud': { const by = y + h * 0.72; ctx.moveTo(x + w * 0.18, by); ctx.bezierCurveTo(x - w * 0.04, by, x - w * 0.02, y + h * 0.36, x + w * 0.2, y + h * 0.4); ctx.bezierCurveTo(x + w * 0.2, y + h * 0.04, x + w * 0.56, y - h * 0.02, x + w * 0.6, y + h * 0.28); ctx.bezierCurveTo(x + w * 0.72, y + h * 0.1, x + w * 1.02, y + h * 0.22, x + w * 0.9, y + h * 0.46); ctx.bezierCurveTo(x + w * 1.06, y + h * 0.56, x + w, by, x + w * 0.84, by); ctx.closePath(); ctx.moveTo(x + w * 0.18, by); break; }
    default: ctx.moveTo(o.x1, o.y1); ctx.lineTo(o.x2, o.y2);
  }
}

function drawOp(ctx, o, bgNow) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (o.k === 'pen' || o.k === 'marker' || o.k === 'eraser') {
    ctx.strokeStyle = o.k === 'eraser' ? (bgNow || '#ffffff') : o.c;
    ctx.globalAlpha = o.k === 'marker' ? 0.45 : 1;
    ctx.lineWidth = o.k === 'marker' ? o.w * 2.2 : o.k === 'eraser' ? o.w * 2.5 : o.w;
    const p = o.pts; if (!p.length) { ctx.restore(); return; }
    ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]);
    if (p.length === 1) ctx.lineTo(p[0][0] + 0.1, p[0][1]);
    for (let i = 1; i < p.length - 1; i++) { const mx = (p[i][0] + p[i + 1][0]) / 2, my = (p[i][1] + p[i + 1][1]) / 2; ctx.quadraticCurveTo(p[i][0], p[i][1], mx, my); }
    if (p.length > 1) ctx.lineTo(p[p.length - 1][0], p[p.length - 1][1]);
    ctx.stroke();
  } else if (SHAPES.includes(o.k)) {
    ctx.lineWidth = o.w; ctx.strokeStyle = o.c;
    shapePath(ctx, o);
    if (o.fill && !['line', 'arrow'].includes(o.k)) { ctx.fillStyle = o.c; ctx.globalAlpha = 0.28; ctx.fill(); ctx.globalAlpha = 1; }
    ctx.stroke();
    if (o.k === 'arrow') {
      const a = Math.atan2(o.y2 - o.y1, o.x2 - o.x1); const L = 18 + o.w * 2.2;
      ctx.beginPath(); ctx.moveTo(o.x2 - L * Math.cos(a - 0.5), o.y2 - L * Math.sin(a - 0.5)); ctx.lineTo(o.x2, o.y2); ctx.lineTo(o.x2 - L * Math.cos(a + 0.5), o.y2 - L * Math.sin(a + 0.5)); ctx.stroke();
    }
  } else if (o.k === 'text') {
    ctx.fillStyle = o.c; ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.font = `700 ${o.fs}px "Bricolage Grotesque", "Comic Sans MS", system-ui, sans-serif`;
    if (o.c === '#ffffff') { ctx.lineWidth = o.fs / 7; ctx.strokeStyle = '#17141f'; ctx.strokeText(o.txt, o.x, o.y); }
    ctx.fillText(o.txt, o.x, o.y);
  } else if (o.k === 'sticker') {
    ctx.textBaseline = 'middle'; ctx.textAlign = 'center';
    ctx.font = `${o.fs}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`;
    ctx.fillText(o.em, o.x, o.y);
  }
  ctx.restore();
}

export default function DrawPad({ path, onSave, onClose }) {
  const cvs = useRef(null);
  const base = useRef(null); // ảnh cũ (nếu vẽ tiếp)
  const [ops, setOps] = useState([]);
  const [redo, setRedo] = useState([]);
  const draft = useRef(null);
  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState('#17141f');
  const [size, setSize] = useState('m');
  const [fill, setFill] = useState(true);
  const [bg, setBg] = useState('white');
  const [txt, setTxt] = useState('Ý tưởng!');
  const [em, setEm] = useState('😍');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [baseOn, setBaseOn] = useState(!!path);
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); const ov = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ov; }; }, []);

  const sw = SIZES.find((s) => s.k === size)?.w || 12;

  const render = useCallback(() => {
    const c = cvs.current; if (!c) return;
    const ctx = c.getContext('2d');
    paintBg(ctx, bg);
    if (baseOn && base.current) {
      const im = base.current; const k = Math.min(W / im.naturalWidth, H / im.naturalHeight);
      const w = im.naturalWidth * k, h = im.naturalHeight * k;
      ctx.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
    }
    const bn = bg === 'cream' ? '#fbf4e4' : '#ffffff';
    ops.forEach((o) => drawOp(ctx, o, bn));
    if (draft.current) drawOp(ctx, draft.current, bn);
  }, [ops, bg, baseOn]);
  useEffect(() => { render(); }, [render]);

  useEffect(() => {
    if (!path) return;
    const im = new Image(); im.crossOrigin = 'anonymous';
    im.onload = () => { base.current = im; render(); };
    im.onerror = () => { setBaseOn(false); setErr('Không mở được hình cũ để vẽ tiếp — vẽ hình mới nhé.'); };
    im.src = magImg(path);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path]);

  const pt = (e) => { const r = cvs.current.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const commit = (o) => { setOps((l) => [...l, o]); setRedo([]); };
  const down = (e) => {
    e.preventDefault();
    const [x, y] = pt(e);
    if (tool === 'text') { if (txt.trim()) commit({ k: 'text', x, y, txt: txt.trim(), c: color, fs: sw * 5 + 20 }); return; }
    if (tool === 'sticker') { commit({ k: 'sticker', x, y, em, fs: sw * 7 + 50 }); return; }
    cvs.current.setPointerCapture?.(e.pointerId);
    draft.current = ['pen', 'marker', 'eraser'].includes(tool) ? { k: tool, c: color, w: sw, pts: [[x, y]] } : { k: tool, c: color, w: Math.max(4, sw * 0.8), fill, x1: x, y1: y, x2: x, y2: y };
    render();
  };
  const move = (e) => {
    const d = draft.current; if (!d) return;
    const [x, y] = pt(e);
    if (d.pts) d.pts.push([x, y]);
    else if (e.shiftKey && !['line', 'arrow'].includes(d.k)) { const s = Math.max(Math.abs(x - d.x1), Math.abs(y - d.y1)); d.x2 = d.x1 + Math.sign(x - d.x1 || 1) * s; d.y2 = d.y1 + Math.sign(y - d.y1 || 1) * s; }
    else { d.x2 = x; d.y2 = y; }
    render();
  };
  const up = () => {
    const d = draft.current; if (!d) return; draft.current = null;
    if (d.pts || Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 6) commit(d); else render();
  };
  const undo = () => setOps((l) => { if (!l.length) return l; setRedo((r) => [l[l.length - 1], ...r]); return l.slice(0, -1); });
  const redoOne = () => setRedo((r) => { if (!r.length) return r; setOps((l) => [...l, r[0]]); return r.slice(1); });
  useEffect(() => {
    const k = (e) => {
      if (e.target?.tagName === 'INPUT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redoOne(); else undo(); }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redoOne(); }
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const save = async () => {
    setBusy(true); setErr('');
    try {
      render();
      const blob = await new Promise((res) => cvs.current.toBlob(res, 'image/png'));
      if (!blob) throw new Error('Không xuất được hình.');
      const file = new File([blob], 'hinh-ve.png', { type: 'image/png' });
      onSave(await uploadMagImage(file));
    } catch (e) { setErr(String(e?.name) === 'SecurityError' ? 'Hình cũ chặn xuất ảnh — bấm "Ẩn hình cũ" rồi lưu lại.' : magError(e)); } finally { setBusy(false); }
  };

  if (!mounted) return null;
  return createPortal(
    <div className="mdp" role="dialog" aria-modal="true" aria-label="Bảng vẽ minh họa">
      <div className="mdp-top">
        <b className="mdp-t"><span className="material-symbols-outlined">draw</span>Bảng vẽ</b>
        <div className="mdp-g">
          <button type="button" onClick={undo} disabled={!ops.length} title="Hoàn tác (Ctrl+Z)" aria-label="Hoàn tác"><span className="material-symbols-outlined">undo</span></button>
          <button type="button" onClick={redoOne} disabled={!redo.length} title="Làm lại (Ctrl+Y)" aria-label="Làm lại"><span className="material-symbols-outlined">redo</span></button>
          <button type="button" onClick={() => { if (ops.length) { setRedo([]); setOps([]); } }} title="Xoá hết nét vẽ" aria-label="Xoá hết"><span className="material-symbols-outlined">delete_sweep</span></button>
        </div>
        <select value={bg} onChange={(e) => setBg(e.target.value)} aria-label="Nền giấy">{BGS.map((x) => <option key={x.k} value={x.k}>Nền: {x.label}</option>)}</select>
        {path && <button type="button" className="mdp-pill" onClick={() => setBaseOn((v) => !v)}>{baseOn ? 'Ẩn hình cũ' : 'Hiện hình cũ'}</button>}
        <span className="sp" />
        {err && <span className="mdp-err">{err}</span>}
        <button type="button" className="mdp-pill" onClick={onClose}>Huỷ</button>
        <button type="button" className="mdp-pill gold" onClick={save} disabled={busy}><span className="material-symbols-outlined">check</span>{busy ? 'Đang lưu…' : 'Lưu hình vào bài'}</button>
      </div>
      <div className="mdp-stage">
        <canvas ref={cvs} width={W} height={H} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ cursor: tool === 'text' ? 'text' : tool === 'sticker' ? 'copy' : 'crosshair' }} />
      </div>
      <div className="mdp-tools">
        <div className="mdp-g tools">
          {TOOLS.map((t) => <button type="button" key={t.k} className={tool === t.k ? 'on' : ''} onClick={() => setTool(t.k)} title={t.label} aria-label={t.label} aria-pressed={tool === t.k}><span className="material-symbols-outlined">{t.icon}</span></button>)}
        </div>
        <div className="mdp-g">
          {COLORS.map((c) => <button type="button" key={c} className={`sw${color === c ? ' on' : ''}`} style={{ background: c }} onClick={() => setColor(c)} aria-label={`Màu ${c}`} />)}
          <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Màu khác" />
        </div>
        <div className="mdp-g">
          {SIZES.map((s) => <button type="button" key={s.k} className={size === s.k ? 'on' : ''} onClick={() => setSize(s.k)} title={s.label} aria-label={`Nét ${s.label}`}><i style={{ width: s.w / 1.6 + 4, height: s.w / 1.6 + 4 }} /></button>)}
          {SHAPES.includes(tool) && !['line', 'arrow'].includes(tool) && <button type="button" className={`mdp-pill${fill ? ' on' : ''}`} onClick={() => setFill((v) => !v)}>{fill ? 'Có tô màu' : 'Chỉ viền'}</button>}
        </div>
        {tool === 'text' && <div className="mdp-g"><input value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Gõ chữ rồi chạm lên giấy" aria-label="Chữ cần đặt" maxLength={60} /></div>}
        {tool === 'sticker' && <div className="mdp-g stk">{STICKERS.map((s) => <button type="button" key={s} className={em === s ? 'on' : ''} onClick={() => setEm(s)} aria-label={`Sticker ${s}`}>{s}</button>)}</div>}
        <p className="mdp-hint">{tool === 'text' ? 'Gõ chữ ở ô bên trên rồi chạm lên giấy để đặt.' : tool === 'sticker' ? 'Chọn sticker rồi chạm lên giấy — chạm nhiều lần để dán nhiều cái.' : SHAPES.includes(tool) ? 'Kéo để vẽ hình. Giữ Shift để vẽ hình vuông/tròn đều.' : 'Vẽ bằng chuột, bút cảm ứng hoặc ngón tay.'}</p>
      </div>
    </div>,
    document.body,
  );
}
