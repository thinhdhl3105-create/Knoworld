'use client';

// v98: ô soạn cho các khối minh họa (đồ thị, sơ đồ, hình vẽ tay) — có bản xem nhanh ngay bên dưới.
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { magImg } from '@/lib/magazine';
import { ChartView, DiagramView, CHART_KINDS, DIAG_KINDS, EMOJIS } from './MagVisuals';

const DrawPad = dynamic(() => import('./MagDraw'), { ssr: false });

function Live({ children, layout = 1, color }) {
  return (
    <div className={`mgz L${layout} mge-live`} style={color ? { '--acc': color } : undefined}>
      <span className="mge-live-tag">Xem nhanh</span>
      {children}
    </div>
  );
}

function KindPick({ kinds, value, onPick }) {
  return (
    <div className="mge-kinds" role="radiogroup">
      {kinds.map((k) => (
        <button type="button" key={k.k} role="radio" aria-checked={value === k.k} className={value === k.k ? 'on' : ''} onClick={() => onPick(k.k)} title={k.hint || k.label}>
          <span className="material-symbols-outlined">{k.icon}</span>{k.label}
        </button>
      ))}
    </div>
  );
}

export function ChartEditor({ b, set, layout, color }) {
  const rows = b.rows || [];
  const [bulk, setBulk] = useState(null);
  const upd = (i, j, v) => set({ ...b, rows: rows.map((r, k) => (k === i ? (j ? [r[0], v] : [v, r[1]]) : r)) });
  const applyBulk = () => {
    const next = String(bulk || '').split('\n').map((ln) => ln.trim()).filter(Boolean).map((ln) => {
      const parts = ln.split(/\t|;|:|,(?=\s*-?\d)/);
      const v = parts.length > 1 ? parts.pop() : '0';
      return [parts.join(' ').trim(), Number(String(v).replace(/[^\d.,-]/g, '').replace(',', '.')) || 0];
    });
    if (next.length) set({ ...b, rows: next });
    setBulk(null);
  };
  return (
    <>
      <KindPick kinds={CHART_KINDS} value={b.kind || 'bar'} onPick={(k) => set({ ...b, kind: k })} />
      <div className="mge-cols">
        <label className="mge-f"><span>Tên đồ thị</span><input value={b.title || ''} onChange={(e) => set({ ...b, title: e.target.value })} placeholder="Ví dụ: Ngân sách theo kênh" /></label>
        <label className="mge-f"><span>Đơn vị <i>(tuỳ chọn)</i></span><input value={b.unit || ''} onChange={(e) => set({ ...b, unit: e.target.value })} placeholder="%, triệu, người…" /></label>
      </div>
      <div className="mge-f"><span>Số liệu</span>
        {bulk === null ? (
          <>
            {rows.map((r, i) => (
              <div className="mge-pair num" key={i}>
                <input value={r[0]} onChange={(e) => upd(i, 0, e.target.value)} placeholder="Nhãn" aria-label={`Nhãn ${i + 1}`} />
                <input type="number" value={r[1]} onChange={(e) => upd(i, 1, e.target.value === '' ? '' : Number(e.target.value))} placeholder="Số" aria-label={`Giá trị ${i + 1}`} />
                <button type="button" className="mge-x" onClick={() => set({ ...b, rows: rows.filter((_, k) => k !== i) })} aria-label="Xoá dòng">×</button>
              </div>
            ))}
            <div className="mge-row">
              <button type="button" className="mge-btn sm" onClick={() => set({ ...b, rows: [...rows, ['', 0]] })}>+ Thêm dòng</button>
              <button type="button" className="mge-btn sm" onClick={() => setBulk(rows.map((r) => `${r[0]}\t${r[1]}`).join('\n'))}><span className="material-symbols-outlined">table_view</span>Dán từ Excel</button>
            </div>
          </>
        ) : (
          <>
            <textarea rows={5} value={bulk} onChange={(e) => setBulk(e.target.value)} placeholder={'Dán 2 cột từ Excel / Google Sheets, hoặc gõ mỗi dòng:\nTV: 35\nDigital: 50'} aria-label="Dán số liệu" />
            <div className="mge-row"><button type="button" className="mge-btn gold sm" onClick={applyBulk}>Dùng số liệu này</button><button type="button" className="mge-btn sm" onClick={() => setBulk(null)}>Thôi</button></div>
          </>
        )}
      </div>
      <div className="mge-row">
        <label className="mge-row"><input type="checkbox" checked={!!b.face} onChange={(e) => set({ ...b, face: e.target.checked })} />Mặt cười dễ thương</label>
        <label className="mge-row"><input type="checkbox" checked={!!b.mono} onChange={(e) => set({ ...b, mono: e.target.checked })} />Một màu theo màu nhấn của số báo</label>
      </div>
      <label className="mge-f"><span>Chú thích <i>(dưới đồ thị, ví dụ nguồn số liệu)</i></span><input value={b.cap || ''} onChange={(e) => set({ ...b, cap: e.target.value })} /></label>
      <Live layout={layout} color={color}><ChartView b={b} /></Live>
    </>
  );
}

function EmojiBtn({ value, onPick }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mge-emo">
      <button type="button" className="mge-emo-b" onClick={() => setOpen((v) => !v)} aria-label="Chọn biểu tượng" aria-expanded={open}>{value || <span className="material-symbols-outlined">add_reaction</span>}</button>
      {open && (
        <div className="mge-emo-pop">
          <button type="button" onClick={() => { onPick(''); setOpen(false); }} aria-label="Bỏ biểu tượng">∅</button>
          {EMOJIS.map((em) => <button type="button" key={em} onClick={() => { onPick(em); setOpen(false); }}>{em}</button>)}
        </div>
      )}
    </div>
  );
}

export function DiagramEditor({ b, set, layout, color }) {
  const list = b.items || [];
  const k = b.kind || 'flow';
  const upd = (i, patch) => set({ ...b, items: list.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const mv = (i, d) => { const l = [...list]; const j = i + d; if (j < 0 || j >= l.length) return; [l[i], l[j]] = [l[j], l[i]]; set({ ...b, items: l }); };
  const cap = k === 'venn' ? 3 : k === 'compare' ? 3 : k === 'pyramid' ? 7 : 8;
  return (
    <>
      <KindPick kinds={DIAG_KINDS} value={k} onPick={(kk) => set({ ...b, kind: kk })} />
      <p className="mge-hint">{DIAG_KINDS.find((x) => x.k === k)?.hint}</p>
      <div className="mge-cols">
        <label className="mge-f"><span>Tên sơ đồ</span><input value={b.title || ''} onChange={(e) => set({ ...b, title: e.target.value })} /></label>
        {['cycle', 'mind', 'venn'].includes(k) && <label className="mge-f"><span>{k === 'venn' ? 'Phần chung ở giữa' : 'Ý chính ở giữa'}</span><input value={b.center || ''} onChange={(e) => set({ ...b, center: e.target.value })} /></label>}
      </div>
      <div className="mge-f"><span>Các ý <i>(tối đa {cap}{k === 'compare' ? ' cột — mỗi dòng mô tả là một gạch đầu dòng' : ''})</i></span>
        {list.map((it, i) => (
          <div className="mge-di" key={i}>
            <EmojiBtn value={it.e} onPick={(e) => upd(i, { e })} />
            <input value={it.h || ''} onChange={(e) => upd(i, { h: e.target.value })} placeholder={k === 'compare' ? 'Tên cột' : 'Ý ngắn'} aria-label={`Ý ${i + 1}`} />
            <textarea rows={k === 'compare' ? 3 : 1} value={it.x || ''} onChange={(e) => upd(i, { x: e.target.value })} placeholder={k === 'compare' ? 'Mỗi dòng một điểm' : 'Mô tả nhỏ (tuỳ chọn)'} aria-label={`Mô tả ${i + 1}`} />
            <div className="mge-di-a">
              <button type="button" onClick={() => mv(i, -1)} disabled={!i} aria-label="Lên"><span className="material-symbols-outlined">keyboard_arrow_up</span></button>
              <button type="button" onClick={() => mv(i, 1)} disabled={i === list.length - 1} aria-label="Xuống"><span className="material-symbols-outlined">keyboard_arrow_down</span></button>
              <button type="button" onClick={() => set({ ...b, items: list.filter((_, j) => j !== i) })} aria-label="Xoá ý"><span className="material-symbols-outlined">close</span></button>
            </div>
          </div>
        ))}
        {list.length < cap && <div><button type="button" className="mge-btn sm" onClick={() => set({ ...b, items: [...list, { e: EMOJIS[list.length % EMOJIS.length], h: '', x: '' }] })}>+ Thêm ý</button></div>}
      </div>
      <label className="mge-f"><span>Chú thích</span><input value={b.cap || ''} onChange={(e) => set({ ...b, cap: e.target.value })} /></label>
      <Live layout={layout} color={color}><DiagramView b={b} /></Live>
    </>
  );
}

export function DrawEditor({ b, set }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="mge-drawb">
        <button type="button" className="mge-drawprev" onClick={() => setOpen(true)} aria-label={b.path ? 'Vẽ tiếp hình này' : 'Mở bảng vẽ'}>
          {b.path ? <img src={magImg(b.path)} alt="" /> : <span><span className="material-symbols-outlined">draw</span>Chạm để mở bảng vẽ</span>}
        </button>
        <div className="mge-row">
          <button type="button" className="mge-btn gold sm" onClick={() => setOpen(true)}><span className="material-symbols-outlined">brush</span>{b.path ? 'Vẽ tiếp' : 'Mở bảng vẽ'}</button>
          {b.path && <button type="button" className="mge-btn sm danger" onClick={() => set({ ...b, path: '' })}>Bỏ hình</button>}
        </div>
      </div>
      <label className="mge-f"><span>Chú thích</span><input value={b.cap || ''} onChange={(e) => set({ ...b, cap: e.target.value })} placeholder="Ví dụ: Hành trình khách hàng, vẽ trên lớp" /></label>
      {open && <DrawPad path={b.path} onClose={() => setOpen(false)} onSave={(p) => { set({ ...b, path: p }); setOpen(false); }} />}
    </>
  );
}
