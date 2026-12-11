'use client';

// v76: TÒA SOẠN GÓC NHÌN — chỉ admin. Thầy soạn nội dung theo khối (hoặc dán cả bài),
// chọn 1 trong 10 layout, chèn case study từ kho Knoworld, xem trước rồi phát hành.
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/app/components/AuthProvider';
import MagReader from '../MagReader';
import { MagFonts } from '../MagazineApp';
import {
  MAG_NAME, MAG_LAYOUTS, MAG_COLORS, MAG_BLOCKS, PASTE_HELP, blockMeta, newBlock, parsePaste, readMinutes,
  isMagAdmin, adminList, adminSave, adminDelete, adminDeleteKeep, fetchIssue, fetchKeeps, uploadMagImage, magImg,
  searchCases, caseThumb, magError,
} from '@/lib/magazine';
import '../magazine.css';
import LiveScene from '@/app/components/scenes/LiveScene';
import { ChartEditor, DiagramEditor, DrawEditor } from '../VisualEditors';

// v98: mỗi khối có khoá tạm _k (không lưu lên Supabase) để kéo thả / thu gọn không bị lẫn khối
let KSEQ = 0;
const kid = () => `k${Date.now().toString(36)}${(KSEQ++).toString(36)}`;
const withKeys = (bl) => (Array.isArray(bl) ? bl : []).map((b) => (b && b._k ? b : { ...b, _k: kid() }));
const plainTxt = (s) => String(s || '').replace(/\*\*?([^*]+)\*\*?/g, '$1').replace(/\s+/g, ' ').trim();
const CHART_NAMES = { bar: 'cột', hbar: 'thanh ngang', line: 'đường', pie: 'tròn', donut: 'vành khuyên' };
const DIAG_NAMES = { flow: 'các bước', cycle: 'vòng lặp', mind: 'tư duy', pyramid: 'kim tự tháp', venn: 'Venn', compare: 'so sánh' };
function blockSummary(b) {
  let t = '';
  switch (b.t) {
    case 'chap': t = b.title; break;
    case 'chart': t = `${CHART_NAMES[b.kind] || 'cột'}${b.title ? ` · ${b.title}` : ''} · ${(b.rows || []).length} số liệu`; break;
    case 'diag': t = `${DIAG_NAMES[b.kind] || ''}${b.title ? ` · ${b.title}` : ''} · ${(b.items || []).map((i) => i.h).filter(Boolean).join(' → ')}`; break;
    case 'draw': t = b.path ? (b.cap || 'Đã có hình') : 'Chưa vẽ'; break;
    case 'gal': t = `${(b.items || []).filter((x) => x?.path).length} ảnh${b.cap ? ` · ${b.cap}` : ''}`; break;
    case 'case': t = b.snap?.title || 'Chưa chọn case'; break;
    case 'try': t = `${b.s || 60}s · ${b.h || b.x || ''}`; break;
    case 'lst': t = (b.items || []).map((r) => r[0]).filter(Boolean).join(' · '); break;
    case 'pull': t = b.x; break;
    default: t = b.x || (b.items || []).filter((x) => typeof x === 'string').join(' · ');
  }
  t = plainTxt(t);
  return t.length > 90 ? `${t.slice(0, 89)}…` : t;
}

const STARTER = () => withKeys([
  { t: 'lede', x: '' },
  { t: 'chap', title: '', sub: '', q: '' },
  { t: 'p', x: '' },
  { t: 'take', items: [] },
  { t: 'refs', items: [] },
]);
const blank = (no) => ({
  id: null, no, title: '', dek: '', lesson: '', question: '', author: 'Thầy Thịnh', layout: 1, color: '', cover_path: '',
  blocks: STARTER(), in_knoworld: true, in_creative: true, status: 'draft', publish_at: null,
});
const toLocal = (iso) => { if (!iso) return ''; const d = new Date(iso); const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
const lines = (arr) => (arr || []).join('\n');
const unlines = (s) => String(s || '').split('\n').map((x) => x.trim()).filter(Boolean);

const NEED = [
  ['Tiêu đề bìa + 1 câu dẫn', 'req'], ['Đoạn mở bài (3–5 câu)', 'req'], ['2–5 chương: tên, dòng phụ, các đoạn văn', 'req'],
  ['Ảnh bìa (layout 1, 2, 4, 6, 8, 9) và ảnh minh họa', 'opt'], ['1–2 câu trích lớn', 'opt'], ['Thử ngay: hoạt động nhỏ + số giây', 'opt'],
  ['Case study từ kho Knoworld + 1 câu vì sao nên xem', 'opt'], ['Mang về: 3 ý tóm tắt', 'req'], ['Nguồn tham khảo: tác giả, năm, sách, trang', 'req'],
];

function ImgSlot({ path, onPath, label = 'Tải ảnh' }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return;
    setBusy(true); setErr('');
    try { onPath(await uploadMagImage(f)); } catch (ex) { setErr(magError(ex)); } finally { setBusy(false); }
  };
  return (
    <div className="mge-img">
      <label className="th" style={{ cursor: 'pointer' }}>
        {path ? <img src={magImg(path)} alt="" /> : <span>{busy ? 'Đang tải…' : label}</span>}
        <input type="file" accept="image/*" onChange={pick} className="sr-only" style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }} />
      </label>
      {path && <button type="button" className="mge-btn sm danger" onClick={() => onPath('')}>Bỏ ảnh</button>}
      {err && <p className="mge-msg err">{err}</p>}
    </div>
  );
}

function CasePicker({ b, set }) {
  const [term, setTerm] = useState('');
  const [res, setRes] = useState(null);
  const [err, setErr] = useState('');
  const kind = b.kind === 'image' ? 'image' : 'video';
  useEffect(() => {
    let live = true;
    const t = setTimeout(() => { searchCases(kind, term.trim()).then((r) => live && setRes(r)).catch((e) => live && setErr(magError(e))); }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [kind, term]);
  const choose = (r) => set({ ...b, id: r.id, snap: { title: r.title, brand: r.brand, summary: r.summary, cover: r.cover_url, media: r.media_url, images: r.images || [] } });
  return (
    <div className="mge-case">
      <div className="mge-row">
        <select value={kind} onChange={(e) => set({ ...b, kind: e.target.value, id: null, snap: null })} style={{ width: 170 }} aria-label="Loại case study">
          <option value="video">Video case study</option><option value="image">Image case study</option>
        </select>
        <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Tìm theo tên hoặc thương hiệu" style={{ flex: 1, minWidth: 160 }} aria-label="Tìm case study" />
      </div>
      {b.snap && <p className="mge-hint">Đã chọn: <b style={{ color: '#fff' }}>{b.snap.title}</b>{b.snap.brand ? ` · ${b.snap.brand}` : ''}</p>}
      {err && <p className="mge-msg err">{err}</p>}
      <div className="mge-case-res">
        {res === null ? <span className="mge-hint">Đang tải kho…</span> : res.length === 0 ? <span className="mge-hint">Không có case nào khớp.</span> : res.map((r) => {
          const th = caseThumb({ cover: r.cover_url, media: r.media_url, images: r.images });
          return (
            <button type="button" key={r.id} className={b.id === r.id ? 'on' : ''} onClick={() => choose(r)}>
              {th ? <img src={th} alt="" referrerPolicy="no-referrer" /> : <span className="ph" />}
              <span style={{ minWidth: 0 }}><b>{r.title}</b><small>{r.brand || (kind === 'video' ? 'Video' : 'Ảnh')}</small></span>
            </button>
          );
        })}
      </div>
      <label className="mge-f"><span>Vì sao nên xem <i>(hiện trong bài)</i></span><textarea rows={2} value={b.note || ''} onChange={(e) => set({ ...b, note: e.target.value })} /></label>
    </div>
  );
}

function BlockEditor({ b, set, layout, color }) {
  const f = (k) => (e) => set({ ...b, [k]: e.target.value });
  switch (b.t) {
    case 'lede': case 'p': case 'note':
      return <textarea rows={b.t === 'note' ? 2 : 4} value={b.x || ''} onChange={f('x')} placeholder={b.t === 'lede' ? 'Đoạn mở bài…' : b.t === 'note' ? 'Ghi chú nhỏ…' : 'Đoạn văn… (dùng **đậm**, *nghiêng*)'} aria-label={blockMeta(b.t).label} />;
    case 'chap':
      return (
        <>
          <div className="mge-cols">
            <label className="mge-f"><span>Tên chương</span><input value={b.title || ''} onChange={f('title')} /></label>
            <label className="mge-f"><span>Dòng phụ <i>(mục lục)</i></span><input value={b.sub || ''} onChange={f('sub')} /></label>
          </div>
          <label className="mge-f"><span>Câu hỏi <i>(dùng cho layout Hỏi – Đáp)</i></span><input value={b.q || ''} onChange={f('q')} /></label>
        </>
      );
    case 'pull':
      return (
        <>
          <textarea rows={2} value={b.x || ''} onChange={f('x')} placeholder="Câu trích…" aria-label="Câu trích" />
          <label className="mge-f"><span>Nguồn câu trích</span><input value={b.c || ''} onChange={f('c')} placeholder="Ví dụ: Ghi chú buổi học" /></label>
        </>
      );
    case 'try':
      return (
        <>
          <div className="mge-cols c3">
            <label className="mge-f"><span>Số giây</span><input type="number" min={10} max={600} value={b.s || 60} onChange={(e) => set({ ...b, s: Number(e.target.value) || 60 })} /></label>
            <label className="mge-f" style={{ gridColumn: 'span 2' }}><span>Tiêu đề hoạt động</span><input value={b.h || ''} onChange={f('h')} /></label>
          </div>
          <textarea rows={3} value={b.x || ''} onChange={f('x')} placeholder="Hướng dẫn hoạt động…" aria-label="Hướng dẫn" />
        </>
      );
    case 'lst':
      return (
        <>
          {(b.items || []).map((r, i) => (
            <div className="mge-pair" key={i}>
              <input value={r[0]} onChange={(e) => set({ ...b, items: b.items.map((x, j) => (j === i ? [e.target.value, x[1]] : x)) })} placeholder="Tên" aria-label="Tên" />
              <input value={r[1]} onChange={(e) => set({ ...b, items: b.items.map((x, j) => (j === i ? [x[0], e.target.value] : x)) })} placeholder="Nội dung" aria-label="Nội dung" />
              <button type="button" className="mge-x" onClick={() => set({ ...b, items: b.items.filter((_, j) => j !== i) })} aria-label="Xoá dòng">×</button>
            </div>
          ))}
          <div><button type="button" className="mge-btn sm" onClick={() => set({ ...b, items: [...(b.items || []), ['', '']] })}>+ Thêm dòng</button></div>
        </>
      );
    case 'chips': case 'take': case 'refs':
      return <textarea rows={4} value={lines(b.items)} onChange={(e) => set({ ...b, items: e.target.value.split('\n') })} onBlur={(e) => set({ ...b, items: unlines(e.target.value) })} placeholder={b.t === 'refs' ? 'Mỗi dòng một nguồn. *Tên sách* để in nghiêng.' : 'Mỗi dòng một ý'} aria-label={blockMeta(b.t).label} />;
    case 'gal': {
      const items = [...(b.items || [])];
      while (items.length < 3) items.push({ path: '', title: '', cap: '' });
      const upd = (i, patch) => set({ ...b, items: items.map((x, j) => (j === i ? { ...x, ...patch } : x)).filter((x, j) => x.path || j < 3) });
      return (
        <>
          <div className="mge-imgs">
            {items.slice(0, 3).map((g, i) => (
              <div key={i} style={{ display: 'grid', gap: 6 }}>
                <ImgSlot path={g.path} onPath={(p) => upd(i, { path: p })} label={`Ảnh ${i + 1}`} />
                <input value={g.title || ''} onChange={(e) => upd(i, { title: e.target.value })} placeholder="Tên ảnh" aria-label={`Tên ảnh ${i + 1}`} />
                <input value={g.cap || ''} onChange={(e) => upd(i, { cap: e.target.value })} placeholder="Chú thích" aria-label={`Chú thích ảnh ${i + 1}`} />
              </div>
            ))}
          </div>
          <label className="mge-f"><span>Chú thích chung <i>(dưới bộ ảnh)</i></span><input value={b.cap || ''} onChange={f('cap')} /></label>
          <p className="mge-hint">1 ảnh hiện khổ lớn; 2–3 ảnh xếp thành hàng.</p>
        </>
      );
    }
    case 'case': return <CasePicker b={b} set={set} />;
    case 'chart': return <ChartEditor b={b} set={set} layout={layout} color={color} />;
    case 'diag': return <DiagramEditor b={b} set={set} layout={layout} color={color} />;
    case 'draw': return <DrawEditor b={b} set={set} />;
    default: return null;
  }
}

function Editor() {
  const { user, loading } = useAuth();
  const sp = useSearchParams();
  const want = sp.get('so');
  const [list, setList] = useState(null);
  const [row, setRow] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [msg, setMsg] = useState({ t: '', err: false });
  const [busy, setBusy] = useState(false);
  const [paste, setPaste] = useState('');
  const [preview, setPreview] = useState(false);
  const [pLayout, setPLayout] = useState(1);
  const [keeps, setKeeps] = useState([]);
  const [confirmDel, setConfirmDel] = useState(false);
  // v97: tự lưu — gõ tới đâu lưu tới đó (chờ ~1,2 giây sau lần gõ cuối)
  const [auto, setAuto] = useState({ st: 'idle', at: null }); // idle | wait | saving | saved | err | hold
  const verRef = useRef(0);          // tăng mỗi lần sửa
  const rowRef = useRef(null);       // bản mới nhất của row
  const savingRef = useRef(null);    // promise đang lưu (tránh lưu chồng / tạo trùng số)
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const admin = isMagAdmin(user);
  // v77: tòa soạn sống động — bấm phòng nào thì cuộn tới phần việc của phòng đó
  const sceneRef = useRef(null);
  const [roomOn, setRoomOn] = useState('tbt');
  const goRoom = (k) => {
    setRoomOn(k);
    const ids = { tbt: 'mge-issues', hop: 'mge-lay', bientap: 'mge-body', anh: 'mge-cover', kho: 'mge-body', in: 'mge-pub', sanh: 'mge-need' };
    let el = document.getElementById(ids[k]);
    if (k === 'kho') { const c = document.querySelector('.mge-case'); if (c) el = c; else setMsg({ t: 'Kho case: thêm khối "Case study" ở cuối phần Nội dung để chèn case từ kho Knoworld.' }); }
    if (k === 'sanh' && el) el.open = true;
    if (!el) el = document.getElementById('mge-issues');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const sceneIssues = useMemo(() => (list || []).slice().sort((a, b) => a.no - b.no).slice(-4)
    .map((it) => ({ no: it.no, color: it.color || MAG_LAYOUTS[(it.layout || 1) - 1]?.color })), [list]);
  const stats = useMemo(() => {
    const l = list || [];
    return { draft: l.filter((x) => x.status === 'draft').length, sched: l.filter((x) => x.status === 'scheduled').length, pub: l.filter((x) => x.status === 'published').length };
  }, [list]);

  const flushRef = useRef(null);
  const reload = useCallback(async () => { const r = await adminList(); setList(r); return r; }, []);
  const open = useCallback(async (id) => {
    await flushRef.current?.();
    const r = await fetchIssue(id);
    if (r) { setRow({ ...r, color: r.color || '', cover_path: r.cover_path || '', blocks: withKeys(r.blocks) }); setDirty(false); setFold({}); setConfirmDel(false); setMsg({ t: '' }); fetchKeeps(r.id).then(setKeeps); }
  }, []);
  useEffect(() => {
    if (!admin) return;
    reload().then((r) => {
      if (want) open(want);
      else if (r.length) open(r[0].id);
      else setRow(blank(1));
    }).catch((e) => setMsg({ t: magError(e), err: true }));
  }, [admin, want, reload, open]);

  const set = (patch) => { setRow((r) => ({ ...r, ...patch })); setDirty(true); verRef.current += 1; };
  const setBlock = (i, b) => set({ blocks: row.blocks.map((x, j) => (j === i ? b : x)) });
  const move = (i, d) => {
    const bl = [...row.blocks]; const j = i + d; if (j < 0 || j >= bl.length) return;
    [bl[i], bl[j]] = [bl[j], bl[i]]; set({ blocks: bl });
    const k = bl[j]._k; requestAnimationFrame(() => document.querySelector(`[data-k="${k}"] .mge-grip`)?.focus());
  };
  const del = (i) => set({ blocks: row.blocks.filter((_, j) => j !== i) });
  const [focusK, setFocusK] = useState(null);
  // chèn khối mới vào vị trí at (mặc định: cuối bài)
  const insert = (t, at) => {
    const nb = { ...newBlock(t), _k: kid() };
    const bl = [...(rowRef.current || row).blocks];
    const pos = at == null || at > bl.length ? bl.length : Math.max(0, at);
    bl.splice(pos, 0, nb); set({ blocks: bl }); setInsAt(null); setFocusK(nb._k);
  };
  const add = (t) => insert(t);
  const dup = (i) => { const bl = [...row.blocks]; const c = { ...JSON.parse(JSON.stringify(bl[i])), _k: kid() }; bl.splice(i + 1, 0, c); set({ blocks: bl }); setFocusK(c._k); };
  useEffect(() => {
    if (!focusK) return;
    const el = document.querySelector(`[data-k="${focusK}"]`);
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('fresh'); setTimeout(() => el.classList.remove('fresh'), 1400); }
    setFocusK(null);
  }, [focusK]);

  // ---- v98: thu gọn / kéo thả khối
  const [fold, setFold] = useState({});           // _k -> true (thu gọn)
  const [insAt, setInsAt] = useState(null);       // chỗ đang mở menu chèn
  const [drag, setDrag] = useState(null);         // { mode, k, t, label, icon, x, y, over }
  const dragRef = useRef(null);
  const listRef = useRef(null);
  const noClickRef = useRef(0);
  const allFolded = row ? row.blocks.length > 0 && row.blocks.every((b) => fold[b._k]) : false;
  const toggleAll = () => setFold(allFolded ? {} : Object.fromEntries(row.blocks.map((b) => [b._k, true])));
  const calcOver = (y) => {
    const els = listRef.current ? [...listRef.current.querySelectorAll(':scope > .mge-b')] : [];
    for (let i = 0; i < els.length; i++) { const r = els[i].getBoundingClientRect(); if (y < r.top + r.height / 2) return i; }
    return els.length;
  };
  const finishDrop = (d) => {
    if (!d || d.over == null) return;
    const bl = [...(rowRef.current || row).blocks];
    if (d.mode === 'move') {
      const from = bl.findIndex((b) => b._k === d.k); if (from < 0) return;
      let to = d.over; if (to === from || to === from + 1) return;
      const [it] = bl.splice(from, 1); if (to > from) to -= 1; bl.splice(to, 0, it);
      set({ blocks: bl }); setFocusK(it._k);
    } else insert(d.t, d.over);
  };
  const startDrag = (e, info) => {
    if (e.button != null && e.button !== 0) return;
    const sx = e.clientX, sy = e.clientY; let started = false; let raf = 0;
    const loop = () => {
      const d = dragRef.current; if (!d) return;
      const edge = 110, h = window.innerHeight;
      let v = 0; if (d.y < edge) v = -(edge - d.y) / 5; else if (d.y > h - edge) v = (d.y - (h - edge)) / 5;
      if (v) { window.scrollBy(0, v); d.over = calcOver(d.y); setDrag({ ...d }); }
      raf = requestAnimationFrame(loop);
    };
    const mv = (ev) => {
      if (!started) {
        if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
        started = true; dragRef.current = { ...info, x: ev.clientX, y: ev.clientY, over: null, adjust: info.mode === 'move' };
        document.body.classList.add('mge-dragging'); setInsAt(null); raf = requestAnimationFrame(loop);
      }
      ev.preventDefault();
      const d = dragRef.current; d.x = ev.clientX; d.y = ev.clientY; d.over = calcOver(ev.clientY); setDrag({ ...d });
    };
    const up = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      cancelAnimationFrame(raf); document.body.classList.remove('mge-dragging');
      if (started) { noClickRef.current = Date.now(); const d = dragRef.current; dragRef.current = null; setDrag(null); finishDrop(d); }
    };
    window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  // khi bắt đầu kéo, các khối thu gọn lại → giữ khối đang kéo nằm ngay dưới ngón tay / con trỏ
  useLayoutEffect(() => {
    const d = dragRef.current;
    if (!drag || !d || !d.adjust) return;
    d.adjust = false;
    const el = document.querySelector(`[data-k="${d.k}"]`);
    if (el) { const r = el.getBoundingClientRect(); window.scrollBy(0, r.top + 18 - d.y); d.over = calcOver(d.y); }
  }, [drag]);
  const clickPalette = (t) => { if (Date.now() - noClickRef.current < 350) return; add(t); };
  const newIssue = async () => { await flushRef.current?.(); const no = ((list || [])[0]?.no || 0) + 1; setRow(blank(no)); setFold({}); setDirty(true); setKeeps([]); setMsg({ t: 'Số mới — soạn xong bấm Lưu.' }); sceneRef.current?.fire('newIssue', { no }); };

  const cleanBlocks = (bl) => bl.map(({ _k, ...b }) => (['chips', 'take', 'refs'].includes(b.t) ? { ...b, items: unlines(lines(b.items)) } : b))
    .filter((b) => !((b.t === 'p' || b.t === 'lede' || b.t === 'note') && !String(b.x || '').trim()));
  rowRef.current = row;
  // Lưu ngầm bản hiện tại, KHÔNG ghi đè những gì thầy đang gõ (chỉ nhận lại id).
  const autoSave = useCallback(async () => {
    if (savingRef.current) { try { await savingRef.current; } catch {} }
    const r = rowRef.current;
    if (!r) return;
    const ver = verRef.current;
    if (r.status === 'scheduled' && !r.publish_at) { setAuto({ st: 'hold', at: null }); return; }
    if (!r.id && !String(r.title || '').trim() && !r.blocks.some((b) => String(b.x || b.title || '').trim())) return;
    setAuto((a) => ({ ...a, st: 'saving' }));
    const job = (async () => {
      const saved = await adminSave({ ...r, title: String(r.title || '').trim() ? r.title : 'Số mới (chưa đặt tên)', blocks: cleanBlocks(r.blocks) });
      setRow((cur) => (cur && (cur.id === r.id || (!cur.id && !r.id)) ? { ...cur, id: saved.id, publish_at: cur.publish_at || saved.publish_at } : cur));
      if (rowRef.current && !rowRef.current.id && !r.id) rowRef.current = { ...rowRef.current, id: saved.id };
      if (verRef.current === ver) setDirty(false);
      setAuto({ st: 'saved', at: new Date() });
      if (!r.id) reload().catch(() => {});
      else setList((l) => (l || []).map((x) => (x.id === saved.id ? { ...x, title: saved.title, no: saved.no, layout: saved.layout, color: saved.color, status: saved.status } : x)));
    })();
    savingRef.current = job;
    try { await job; } catch (e) { setAuto({ st: 'err', at: null, e: magError(e) }); } finally { if (savingRef.current === job) savingRef.current = null; }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload]);
  flushRef.current = async () => { if (dirty) await autoSave(); else if (savingRef.current) { try { await savingRef.current; } catch {} } };
  useEffect(() => {
    if (!dirty || !row || busy) return undefined;
    setAuto((a) => (a.st === 'saving' ? a : { ...a, st: 'wait' }));
    const t = setTimeout(() => { autoSave(); }, 1200);
    return () => clearTimeout(t);
  }, [row, dirty, busy, autoSave]);
  // Đóng tab / tải lại trang khi còn chữ chưa kịp lưu → trình duyệt hỏi lại
  useEffect(() => {
    const h = (e) => { if (dirty || savingRef.current) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
  // Lưu ngay khi chuyển sang tab khác / thu nhỏ trình duyệt
  useEffect(() => {
    const h = () => { if (document.visibilityState === 'hidden' && dirty) autoSave(); };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  }, [dirty, autoSave]);
  // Xem trước: Esc để quay lại, khoá cuộn trang phía sau
  useEffect(() => {
    if (!preview) return undefined;
    const k = (e) => { if (e.key === 'Escape') setPreview(false); };
    window.addEventListener('keydown', k);
    const ov = document.body.style.overflow; document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ov; };
  }, [preview]);

  const save = async (status) => {
    if (savingRef.current) { try { await savingRef.current; } catch {} }
    if (!row.title.trim()) { setMsg({ t: 'Nhập tiêu đề bìa trước đã.', err: true }); return; }
    if (status === 'scheduled' && !row.publish_at) { setMsg({ t: 'Chọn ngày giờ phát hành.', err: true }); return; }
    setBusy(true); setMsg({ t: '' });
    try {
      const cur = rowRef.current || row;
      const saved = await adminSave({ ...cur, status: status || cur.status, blocks: cleanBlocks(cur.blocks) });
      setRow({ ...saved, color: saved.color || '', cover_path: saved.cover_path || '', blocks: withKeys(cur.blocks.length === (saved.blocks || []).length ? cur.blocks : saved.blocks) });
      setDirty(false); verRef.current += 1; setAuto({ st: 'saved', at: new Date() });
      await reload();
      sceneRef.current?.fire((status || row.status) === 'published' ? 'publish' : 'saved');
      setMsg({ t: (status || row.status) === 'published' ? 'Đã phát hành. Số này đã lên sạp báo.' : (status || row.status) === 'scheduled' ? 'Đã hẹn giờ phát hành.' : 'Đã lưu bản nháp.' });
    } catch (e) { setMsg({ t: magError(e), err: true }); } finally { setBusy(false); }
  };
  const remove = async () => {
    if (!row.id) { setRow(null); return; }
    setBusy(true);
    try { await adminDelete(row.id); const r = await reload(); if (r.length) open(r[0].id); else setRow(blank(1)); setMsg({ t: 'Đã xoá số báo.' }); } catch (e) { setMsg({ t: magError(e), err: true }); } finally { setBusy(false); setConfirmDel(false); }
  };
  const doPaste = (replace) => {
    const hasLede = !replace && row.blocks.some((b) => b.t === 'lede' && b.x);
    const parsed = withKeys(parsePaste(paste, { hasLede }));
    if (!parsed.length) { setMsg({ t: 'Chưa có nội dung để dán.', err: true }); return; }
    const keep = replace ? [] : row.blocks.filter((b) => !((b.t === 'p' || b.t === 'lede') && !b.x) && !(b.t === 'chap' && !b.title) && !(['take', 'refs'].includes(b.t) && !(b.items || []).length));
    set({ blocks: [...keep, ...parsed] }); setPaste('');
    setMsg({ t: `Đã tách thành ${parsed.length} khối. Kiểm tra lại rồi bấm Lưu.` });
  };
  const mins = useMemo(() => (row ? readMinutes(row.blocks) : 0), [row]);

  if (loading) return <main className="mge" style={{ '--mg-top': '76px' }}><p className="mge-gate">Đang kiểm tra tài khoản…</p></main>;
  if (!admin) {
    return (
      <main className="mge" style={{ '--mg-top': '76px' }}>
        <div className="mge-gate"><h1>Tòa soạn</h1><p>Chỉ tài khoản admin mới soạn được tạp chí.</p><Link className="mge-btn gold" href="/login">Đăng nhập</Link><Link className="mge-btn" href="/magazine">Về sạp báo</Link></div>
      </main>
    );
  }
  return (
    <main className="mge" style={{ '--mg-top': '76px' }}>
      <MagFonts />
      <div className="mg-wrap">
        <div className="mge-head">
          <div><span className="mg-eyebrow">{MAG_NAME} · chỉ admin</span><h1>Tòa soạn</h1><p>Thầy biên soạn nội dung; layout lo phần dàn trang. Cần layout mới thì soạn nội dung rồi nhờ thiết kế thêm.</p></div>
          <span className="sp" />
          <Link className="mge-btn" href="/magazine"><span className="material-symbols-outlined">storefront</span>Sạp báo</Link>
          <button type="button" className="mge-btn gold" onClick={newIssue}><span className="material-symbols-outlined">add</span>Số mới</button>
        </div>
        <div className="mge-ticker" aria-live="polite"><b>Tin nóng</b><div className="run"><span>
          {row ? `Đang soạn số ${String(row.no).padStart(2, '0')}${row.title ? ` "${row.title.replace(/\*/g, '')}"` : ''} · ${row.blocks.length} khối · khoảng ${mins} phút đọc` : 'Tòa soạn sẵn sàng'}
          <i>/</i>{stats.pub} số đã lên sạp<i>/</i>{stats.sched} số hẹn giờ<i>/</i>{stats.draft} bản nháp<i>/</i>{keeps.length} câu trên tường Mang về
        </span></div></div>
        <LiveScene ref={sceneRef} id="toasoan" name="tòa soạn" data={{ issues: sceneIssues }} onRoom={goRoom} activeRoom={roomOn} minWidth={720} />
        <div className="mge-grid">
          <aside className="mge-panel" id="mge-issues">
            <h2>Các số</h2>
            <div className="mge-list">
              {list === null ? <span className="mge-hint">Đang tải…</span> : list.length === 0 ? <span className="mge-hint">Chưa có số nào.</span> : list.map((it) => (
                <button type="button" key={it.id} className={`mge-item${row?.id === it.id ? ' on' : ''}`} onClick={() => open(it.id)}>
                  <span className="no" style={{ background: it.color || MAG_LAYOUTS[(it.layout || 1) - 1]?.color || '#ff4f8b' }}>{String(it.no).padStart(2, '0')}</span>
                  <span style={{ minWidth: 0 }}><b>{(it.title || '').replace(/\*/g, '')}</b><small><span className={`mge-st ${it.status}`}>{it.status === 'published' ? 'Đã phát hành' : it.status === 'scheduled' ? 'Hẹn giờ' : 'Nháp'}</span>L{it.layout}</small></span>
                </button>
              ))}
            </div>
            <details id="mge-need">
              <summary className="mge-hint" style={{ cursor: 'pointer' }}>Nội dung cần chuẩn bị cho một số</summary>
              <div className="mge-guide" style={{ marginTop: 8 }}>{NEED.map(([t, k]) => <div key={t}><span>{t}</span><em className={k}>{k === 'req' ? 'Cần' : 'Nên có'}</em></div>)}</div>
            </details>
          </aside>

          {row && (
            <div style={{ display: 'grid', gap: 14, minWidth: 0 }}>
              <section className="mge-panel" aria-labelledby="mge-cover">
                <h2 id="mge-cover">Bìa</h2>
                <div className="mge-cols c3">
                  <label className="mge-f"><span>Số</span><input type="number" min={1} value={row.no} onChange={(e) => set({ no: Number(e.target.value) || 1 })} /></label>
                  <label className="mge-f"><span>Tiêu đề bìa <i>(*chữ* để nhấn)</i></span><input value={row.title} onChange={(e) => set({ title: e.target.value })} placeholder="Nhìn *lạ*, nghĩ khác." /></label>
                  <label className="mge-f"><span>Bài học</span><input value={row.lesson || ''} onChange={(e) => set({ lesson: e.target.value })} placeholder="Sáng tạo từ góc nhìn khác" /></label>
                </div>
                <label className="mge-f"><span>Câu dẫn</span><textarea rows={2} value={row.dek || ''} onChange={(e) => set({ dek: e.target.value })} /></label>
                <div className="mge-cols">
                  <label className="mge-f"><span>Câu hỏi bìa <i>(layout Hỏi – Đáp)</i></span><input value={row.question || ''} onChange={(e) => set({ question: e.target.value })} /></label>
                  <label className="mge-f"><span>Tác giả</span><input value={row.author || ''} onChange={(e) => set({ author: e.target.value })} /></label>
                </div>
                <div className="mge-f"><span>Ảnh bìa <i>(dùng ở layout 1, 2, 4, 6, 8, 9 — không có thì dùng hình khối mặc định)</i></span>
                  <div className="mge-cover"><div style={{ width: 160 }}><ImgSlot path={row.cover_path} onPath={(p) => set({ cover_path: p })} label="Tải ảnh bìa" /></div></div>
                </div>
              </section>

              <section className="mge-panel" aria-labelledby="mge-lay">
                <h2 id="mge-lay">Layout và màu</h2>
                <div className="mge-lay">
                  {MAG_LAYOUTS.map((L) => (
                    <button type="button" key={L.n} className={Number(row.layout) === L.n ? 'on' : ''} onClick={() => set({ layout: L.n })} title={L.fit}>
                      <small>{String(L.n).padStart(2, '0')}</small>{L.name}
                    </button>
                  ))}
                </div>
                <p className="mge-hint">{MAG_LAYOUTS[(row.layout || 1) - 1]?.d} Hợp với: {MAG_LAYOUTS[(row.layout || 1) - 1]?.fit}</p>
                <div className="mge-sw" role="group" aria-label="Màu nhấn">
                  <button type="button" className={!row.color ? 'on' : ''} onClick={() => set({ color: '' })} style={{ background: `conic-gradient(${MAG_LAYOUTS[(row.layout || 1) - 1]?.color} 0 50%, #fff 0)` }} title="Màu mặc định của layout" aria-label="Màu mặc định của layout" />
                  {MAG_COLORS.map((c) => <button type="button" key={c} className={row.color === c ? 'on' : ''} onClick={() => set({ color: c })} style={{ background: c }} aria-label={`Màu ${c}`} />)}
                  <input type="color" value={row.color || '#ff4f8b'} onChange={(e) => set({ color: e.target.value })} aria-label="Chọn màu khác" />
                </div>
              </section>

              <section className="mge-panel" aria-labelledby="mge-body">
                <div className="mge-row"><h2 id="mge-body" style={{ flex: 1 }}>Nội dung</h2><span className="mge-hint">{row.blocks.length} khối · khoảng {mins} phút đọc</span></div>
                <details className="mge-pastebox">
                  <summary className="mge-btn sm" style={{ width: 'fit-content', listStyle: 'none' }}><span className="material-symbols-outlined">content_paste</span>Dán cả bài từ Word / Google Docs</summary>
                  <pre>{PASTE_HELP}</pre>
                  <textarea rows={8} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Dán bài vào đây…" aria-label="Dán bài" />
                  <div className="mge-row">
                    <button type="button" className="mge-btn gold sm" onClick={() => doPaste(false)} disabled={!paste.trim()}>Thêm vào cuối bài</button>
                    <button type="button" className="mge-btn sm" onClick={() => doPaste(true)} disabled={!paste.trim()}>Thay toàn bộ nội dung</button>
                  </div>
                </details>
                <div className="mge-dock" aria-label="Thêm khối">
                  <span className="mge-dock-t"><span className="material-symbols-outlined">pan_tool_alt</span>Kéo vào bài</span>
                  <div className="mge-add">
                    {MAG_BLOCKS.map((m) => (
                      <button type="button" key={m.t} className={['chart', 'diag', 'draw'].includes(m.t) ? 'viz' : ''}
                        onPointerDown={(e) => startDrag(e, { mode: 'new', t: m.t, label: m.label, icon: m.icon })}
                        onClick={() => clickPalette(m.t)} title={`${m.hint ? `${m.hint} ` : ''}Kéo thả vào đúng chỗ, hoặc bấm để thêm vào cuối bài.`}>
                        <span className="material-symbols-outlined">{m.icon}</span>{m.label}
                      </button>
                    ))}
                  </div>
                  <button type="button" className="mge-btn sm mge-foldall" onClick={toggleAll}><span className="material-symbols-outlined">{allFolded ? 'unfold_more' : 'unfold_less'}</span>{allFolded ? 'Mở hết' : 'Thu gọn hết'}</button>
                </div>
                <div className={`mge-blocks${drag ? ' dragging' : ''}${drag && drag.over === row.blocks.length ? ' drop-end' : ''}`} ref={listRef}>
                  {row.blocks.map((b, i) => {
                    const m = blockMeta(b.t);
                    const folded = !!fold[b._k] || !!drag;
                    const sum = blockSummary(b);
                    return [
                      !drag && (
                        <div className={`mge-ins${insAt === i ? ' open' : ''}`} key={`ins-${b._k}`}>
                          {insAt === i ? (
                            <div className="mge-add inline">
                              {MAG_BLOCKS.map((mm) => <button type="button" key={mm.t} className={['chart', 'diag', 'draw'].includes(mm.t) ? 'viz' : ''} onClick={() => insert(mm.t, i)}><span className="material-symbols-outlined">{mm.icon}</span>{mm.label}</button>)}
                              <button type="button" className="x" onClick={() => setInsAt(null)} aria-label="Đóng">×</button>
                            </div>
                          ) : <button type="button" className="mge-ins-b" onClick={() => setInsAt(i)} aria-label={`Chèn khối trước khối ${i + 1}`}><span className="material-symbols-outlined">add</span><span>Chèn vào đây</span></button>}
                        </div>
                      ),
                      <div key={b._k} data-k={b._k} className={`mge-b${b.t === 'chap' ? ' chap' : ''}${['chart', 'diag', 'draw'].includes(b.t) ? ' viz' : ''}${folded ? ' folded' : ''}${drag?.k === b._k ? ' is-drag' : ''}${drag && drag.over === i ? ' drop-before' : ''}`}>
                        <div className="mge-bh">
                          <button type="button" className="mge-grip" onPointerDown={(e) => startDrag(e, { mode: 'move', k: b._k, label: m.label, icon: m.icon })}
                            onKeyDown={(e) => { if (e.key === 'ArrowUp') { e.preventDefault(); move(i, -1); } if (e.key === 'ArrowDown') { e.preventDefault(); move(i, 1); } }}
                            aria-label={`Kéo để di chuyển khối ${m.label} (hoặc dùng phím mũi tên lên/xuống)`} title="Giữ và kéo để di chuyển"><span className="material-symbols-outlined">drag_indicator</span></button>
                          <span className="material-symbols-outlined" aria-hidden="true">{m.icon}</span>
                          <b onClick={() => setFold((f) => ({ ...f, [b._k]: !f[b._k] }))}>{m.label}{folded && sum ? <small> · {sum}</small> : b.t === 'chap' && b.title ? ` · ${b.title}` : ''}</b>
                          <button type="button" onClick={() => setFold((f) => ({ ...f, [b._k]: !f[b._k] }))} aria-label={folded ? 'Mở khối' : 'Thu gọn khối'} aria-expanded={!folded}><span className="material-symbols-outlined">{folded ? 'expand_more' : 'expand_less'}</span></button>
                          <button type="button" className="hide-sm" onClick={() => dup(i)} aria-label="Nhân đôi khối" title="Nhân đôi"><span className="material-symbols-outlined">content_copy</span></button>
                          <button type="button" className="hide-sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Lên"><span className="material-symbols-outlined">arrow_upward</span></button>
                          <button type="button" className="hide-sm" onClick={() => move(i, 1)} disabled={i === row.blocks.length - 1} aria-label="Xuống"><span className="material-symbols-outlined">arrow_downward</span></button>
                          <button type="button" onClick={() => del(i)} aria-label="Xoá khối" title="Xoá"><span className="material-symbols-outlined">delete</span></button>
                        </div>
                        {!folded && <div className="mge-bb"><BlockEditor b={b} set={(nb) => setBlock(i, nb)} layout={Number(row.layout) || 1} color={row.color} /></div>}
                      </div>,
                    ];
                  })}
                  {row.blocks.length === 0 && <p className="mge-hint mge-empty">Chưa có khối nào — kéo một khối từ thanh phía trên thả vào đây.</p>}
                </div>
                <p className="mge-hint">Mẹo: giữ biểu tượng <span className="material-symbols-outlined" style={{ fontSize: 15, verticalAlign: -3 }}>drag_indicator</span> để kéo khối lên xuống; kéo khối từ thanh "Kéo vào bài" thả vào đúng chỗ cần thêm. Bấm tên khối để thu gọn / mở.</p>
              </section>

              <section className="mge-panel" aria-labelledby="mge-pub">
                <h2 id="mge-pub">Phát hành</h2>
                <div className="mge-row">
                  <label className="mge-row"><input type="checkbox" checked={!!row.in_knoworld} onChange={(e) => set({ in_knoworld: e.target.checked })} />Hiện ở Knoworld City</label>
                  <label className="mge-row"><input type="checkbox" checked={!!row.in_creative} onChange={(e) => set({ in_creative: e.target.checked })} />Hiện ở Creative City</label>
                </div>
                <div className="mge-cols">
                  <label className="mge-f"><span>Trạng thái</span>
                    <select value={row.status} onChange={(e) => set({ status: e.target.value })}>
                      <option value="draft">Bản nháp (chỉ thầy thấy)</option><option value="scheduled">Hẹn giờ phát hành</option><option value="published">Đã phát hành</option>
                    </select>
                  </label>
                  {row.status === 'scheduled' && (
                    <label className="mge-f"><span>Ngày giờ phát hành</span><input type="datetime-local" value={toLocal(row.publish_at)} onChange={(e) => set({ publish_at: e.target.value ? new Date(e.target.value).toISOString() : null })} /></label>
                  )}
                </div>
                {row.status === 'scheduled' && <p className="mge-hint">Trước giờ phát hành, sạp báo hiện bìa mờ với chữ "Sắp phát hành".</p>}
                {row.id && (
                  <div className="mge-f"><span>Tường Mang về ({keeps.length})</span>
                    {keeps.length ? <div className="mge-keeps">{keeps.map((k) => <span key={k.id}>{k.body}<button type="button" aria-label="Xoá câu này" onClick={async () => { await adminDeleteKeep(k.id); setKeeps(await fetchKeeps(row.id)); }}>×</button></span>)}</div> : <p className="mge-hint">Chưa có câu nào.</p>}
                  </div>
                )}
              </section>

              <div className="mge-bar">
                <span className={`mge-auto ${auto.st}`} aria-live="polite" title="Tự lưu: gõ tới đâu lưu tới đó">
                  <span className="material-symbols-outlined">{auto.st === 'saving' ? 'sync' : auto.st === 'err' ? 'cloud_off' : auto.st === 'wait' ? 'edit' : auto.st === 'hold' ? 'schedule' : 'cloud_done'}</span>
                  {auto.st === 'saving' ? 'Đang tự lưu…' : auto.st === 'wait' ? 'Đang gõ…' : auto.st === 'err' ? `Chưa lưu được — ${auto.e || 'kiểm tra mạng'}` : auto.st === 'hold' ? 'Chọn ngày giờ phát hành để tự lưu' : auto.at ? `Đã tự lưu lúc ${auto.at.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'Tự lưu đang bật'}
                </span>
                {msg.t && <p className={`mge-msg${msg.err ? ' err' : ''}`}>{msg.t}</p>}
                <span className="sp" />
                {confirmDel ? (
                  <>
                    <span className="mge-hint">Xoá hẳn số này?</span>
                    <button type="button" className="mge-btn sm danger" onClick={remove} disabled={busy}>Xoá</button>
                    <button type="button" className="mge-btn sm" onClick={() => setConfirmDel(false)}>Không</button>
                  </>
                ) : <button type="button" className="mge-btn danger" onClick={() => setConfirmDel(true)} disabled={busy}><span className="material-symbols-outlined">delete</span>Xoá số</button>}
                <button type="button" className="mge-btn" onClick={() => { setPLayout(Number(row.layout) || 1); setPreview(true); }}><span className="material-symbols-outlined">visibility</span>Xem trước</button>
                <button type="button" className="mge-btn" onClick={() => save()} disabled={busy}><span className="material-symbols-outlined">save</span>{busy ? 'Đang lưu…' : dirty ? 'Lưu ngay' : 'Đã lưu'}</button>
                {row.status !== 'published' && <button type="button" className="mge-btn mint" onClick={() => save('published')} disabled={busy}><span className="material-symbols-outlined">rocket_launch</span>Phát hành ngay</button>}
                {row.id && row.status === 'published' && <Link className="mge-btn gold" href={`/magazine?so=${row.id}`}><span className="material-symbols-outlined">menu_book</span>Mở trên sạp</Link>}
              </div>
            </div>
          )}
        </div>
      </div>

      {drag && mounted && createPortal(
        <div className="mge mge-ghost" style={{ left: drag.x + 14, top: drag.y + 10 }} aria-hidden="true">
          <span className="material-symbols-outlined">{drag.icon}</span>{drag.mode === 'new' ? `Thêm: ${drag.label}` : drag.label}
        </div>,
        document.body,
      )}
      {preview && row && mounted && createPortal(
        <div className="mge-modal mge" role="dialog" aria-modal="true" aria-label="Xem trước số báo" onClick={(e) => { if (e.target === e.currentTarget) setPreview(false); }}>
          <div className="mge-modal-in">
            <div className="mgr-top" style={{ '--mg-top': '0px' }}>
              <div className="mg-wrap">
                <button type="button" className="mge-back" onClick={() => setPreview(false)}><span className="material-symbols-outlined">arrow_back</span>Về tòa soạn</button>
                <span className="t">Xem trước · Layout {pLayout}: {MAG_LAYOUTS[pLayout - 1]?.name}</span>
                {pLayout !== Number(row.layout) && <button type="button" onClick={() => { set({ layout: pLayout }); }}>Dùng layout này</button>}
              </div>
              <div className="mgr-lpick">{MAG_LAYOUTS.map((L) => <button type="button" key={L.n} className={pLayout === L.n ? 'on' : ''} onClick={() => setPLayout(L.n)}>{L.n} · {L.name}</button>)}</div>
            </div>
            <MagReader issue={{ ...row, blocks: cleanBlocks(row.blocks), read_min: mins }} layout={pLayout} heart={{ on: false, count: row.hearts || 0, onToggle: () => {} }} />
            <div className="mge-prev-end"><button type="button" className="mge-btn gold" onClick={() => setPreview(false)}><span className="material-symbols-outlined">edit_note</span>Quay lại tòa soạn để sửa tiếp</button></div>
          </div>
          <button type="button" className="mge-fab" onClick={() => setPreview(false)} aria-label="Về tòa soạn"><span className="material-symbols-outlined">arrow_back</span><span>Tòa soạn</span></button>
        </div>,
        document.body,
      )}
    </main>
  );
}

export default function ToaSoanPage() {
  return <Suspense fallback={<div style={{ paddingTop: 120, textAlign: 'center', color: '#a6a0ba' }}>Đang mở tòa soạn…</div>}><Editor /></Suspense>;
}
