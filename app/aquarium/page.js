'use client';

// v84–v85: AQUARIUM ISLAND (ốc đảo của Creative City)
//   /aquarium          -> trang đảo: bể trưng bày, nhập mã lớp, (admin) quản lý bể các lớp
//   /aquarium?r=MÃ     -> bể của lớp (màn chiếu). Ai cũng xem và thả tim được; admin có thêm nút điều khiển.
import Link from 'next/link';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import QRCode from 'qrcode';
import { useAuth } from '@/app/components/AuthProvider';
import Tank from './Tank';
import { sampleCreatures, speciesLabel } from '@/lib/aquariumArt';
import {
  aqError, aqList, aqRoom, aqChannel, loadSprite, aqDrawLink, aqIsAdmin, aqNormRoom, aqPublicUrl, aqHeart, aqMyHearts, AQ_HEARTS,
  aqAdminRooms, aqAdminCreateRoom, aqAdminDeleteRoom, aqAdminCounts, aqAdminUpdateRoom, aqAdminHide, aqAdminSaveStat,
} from '@/lib/aquarium';

const CREATIVE = '/?city=creative';

// v86: đọc ?r= bằng useSearchParams -> bấm "‹ Aquarium Island" (cùng trang /aquarium, chỉ khác ?r=) là về trang đảo ngay
export default function AquariumPage() {
  return <Suspense fallback={<div className="aq" />}><AquariumRouter /></Suspense>;
}
function AquariumRouter() {
  const code = aqNormRoom(useSearchParams()?.get('r') || '');
  return code ? <ClassTank key={code} code={code} /> : <IslandHome />;
}

// bấm ra ngoài bể (hoặc Esc) thì bỏ chọn con vật
function useDismiss(apiRef) {
  useEffect(() => {
    const down = (e) => { if (!e.target.closest?.('.aq-tank')) apiRef.current?.select(null); };
    const key = (e) => { if (e.key === 'Escape') apiRef.current?.select(null); };
    document.addEventListener('pointerdown', down); document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [apiRef]);
}

/* ============================== trang đảo ============================== */
function IslandHome() {
  const { user } = useAuth();
  const admin = aqIsAdmin(user);
  const api = useRef(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(null);
  useDismiss(api);
  const onReady = useCallback((t) => { api.current = t; sampleCreatures().forEach((c) => t.add(c)); }, []);
  const go = async (to) => {
    const p = aqNormRoom(pin); if (!p) { setErr('Nhập mã bể của lớp (6 số trên màn chiếu).'); return; }
    setBusy(true); setErr('');
    try { await aqRoom(p); window.location.href = to === 'tank' ? `/aquarium?r=${p}` : `/aquarium/draw?r=${p}`; }
    catch (e) { setErr(aqError(e)); setBusy(false); }
  };
  return (
    <div className="aq">
      <div className="aq-wrap">
        <div className="aq-top"><Link href={CREATIVE} className="aq-back">‹ Creative City</Link><span className="grow" /><span className="aq-pill">Ốc đảo của Creative City · không cần tài khoản</span></div>
        <header>
          <div className="aq-eyebrow">Creative City · Aquarium Island</div>
          <h1>Aquarium Island</h1>
          <p className="aq-sub">Quét QR trên màn chiếu, vẽ một sinh vật biển trên điện thoại rồi thả xuống bể của lớp. Con vật bơi theo kiểu của loài mình, ăn mồi và lớn dần. Cả lớp thả tim chọn con đẹp nhất.</p>
        </header>
        <div className="aq-grid">
          <section className="aq-col" aria-label="Bể trưng bày">
            <div className="aq-label">Bể trưng bày</div>
            <Tank onReady={onReady} onSelect={setSel}>
              <div className="aq-count">Chạm vào nước để rắc mồi</div>
              {sel && (
                <div className="aq-info">
                  <div className="nm">{sel.name}</div>
                  <div className="meta">{speciesLabel(sel.species, sel.move)} · con mẫu</div>
                  <div className="row">
                    <button type="button" className="aq-small" onClick={() => api.current?.feedCreature(sel.id)}>Cho ăn</button>
                    <button type="button" className="aq-small" onClick={() => api.current?.select(null)}>Đóng</button>
                  </div>
                </div>
              )}
            </Tank>
          </section>
          <aside className="aq-col">
            <div className="aq-card">
              <h2>Vào bể của lớp</h2>
              <p>Nhập mã 6 số trên màn chiếu, hoặc quét QR bằng camera điện thoại.</p>
              <div className="aq-row">
                <input id="aq-pin" inputMode="numeric" autoComplete="off" placeholder="Ví dụ: 482193" value={pin} onChange={(e) => setPin(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go('draw'); }} aria-label="Mã bể" />
              </div>
              <div className="aq-row">
                <button type="button" className="aq-primary" disabled={busy} onClick={() => go('draw')}>Vẽ sinh vật</button>
                <button type="button" disabled={busy} onClick={() => go('tank')}>Xem bể</button>
              </div>
              {err && <div className="aq-err" role="alert">{err}</div>}
            </div>
            {admin && <AdminRooms />}
          </aside>
        </div>
        <div className="aq-notes">
          <div className="aq-note"><b>Vẽ theo khung hoặc tự do</b><span>Cá, sứa, rùa biển, cua, bạch tuộc có khung sẵn. Ô Tự do để vẽ bất cứ sinh vật nào, rồi chọn kiểu nó di chuyển.</span></div>
          <div className="aq-note"><b>Cho ăn, gọi bé lại, thả tim</b><span>Trên điện thoại có nút rắc mồi và gọi con của mình lên giữa bể. Mỗi bạn có {AQ_HEARTS} tim để bình chọn những con đẹp nhất.</span></div>
          <div className="aq-note"><b>Bể của mỗi lớp được giữ lại</b><span>Tuần sau mở lại, các con vật, số lần ăn và số tim vẫn còn trong bể của lớp đó.</span></div>
        </div>
      </div>
    </div>
  );
}

function AdminRooms() {
  const [rooms, setRooms] = useState(null);
  const [counts, setCounts] = useState({});
  const [title, setTitle] = useState('');
  const [err, setErr] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    try { const r = await aqAdminRooms(); setRooms(r); setCounts(await aqAdminCounts(r.map((x) => x.code))); setErr(''); }
    catch (e) { setErr(aqError(e)); setRooms([]); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const create = async () => {
    setBusy(true);
    try { const r = await aqAdminCreateRoom(title.trim() || 'Bể của lớp'); setTitle(''); window.location.href = `/aquarium?r=${r.code}`; }
    catch (e) { setErr(aqError(e)); setBusy(false); }
  };
  const del = async (code) => { try { await aqAdminDeleteRoom(code); setConfirm(null); load(); } catch (e) { setErr(aqError(e)); } };
  return (
    <div className="aq-card" id="be-cua-lop">
      <h2>Bể của các lớp</h2>
      <p>Mỗi lớp một bể, có mã và QR riêng. Mở màn chiếu để cả lớp quét.</p>
      <div className="aq-row">
        <input id="aq-new-title" placeholder="Tên lớp, ví dụ: MMC-K21" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') create(); }} aria-label="Tên lớp" />
        <button type="button" className="aq-primary" disabled={busy} onClick={create}>Tạo bể mới</button>
      </div>
      {err && <div className="aq-err" role="alert">{err}</div>}
      <div className="aq-rooms">
        {rooms === null && <p>Đang tải…</p>}
        {rooms?.length === 0 && !err && <p>Chưa có bể nào. Tạo bể đầu tiên cho lớp của thầy ở trên.</p>}
        {rooms?.map((r) => (
          <div className="aq-room" key={r.code}>
            <div><b>{r.title}</b><span>Mã {r.code} · {counts[r.code] || 0} sinh vật{r.open ? '' : ' · đang đóng'}</span></div>
            <div className="acts">
              {confirm === r.code ? (<>
                <button type="button" className="aq-small aq-danger" onClick={() => del(r.code)}>Xóa hẳn</button>
                <button type="button" className="aq-small" onClick={() => setConfirm(null)}>Thôi</button>
              </>) : (<>
                <a className="aq-btn aq-primary aq-btn-sm" href={`/aquarium?r=${r.code}`}>Mở màn chiếu</a>
                <button type="button" className="aq-small" onClick={() => setConfirm(r.code)}>Xóa</button>
              </>)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ============================== bể của lớp ============================== */
const LIGHT = ['Ánh sáng: theo giờ thật', 'Ánh sáng: ban ngày', 'Ánh sáng: ban đêm'];

function ClassTank({ code }) {
  const { user } = useAuth();
  const admin = aqIsAdmin(user);
  const adminRef = useRef(admin); adminRef.current = admin;
  const api = useRef(null);
  const ch = useRef(null);
  const loading = useRef(new Set());
  const dirty = useRef(new Map());
  const paths = useRef(new Map());
  const [room, setRoom] = useState(null);
  const [err, setErr] = useState('');
  const [count, setCount] = useState(0);
  const [sel, setSel] = useState(null);
  const [, setTick] = useState(0);
  const [toast, setToast] = useState('');
  const [qr, setQr] = useState('');
  const [showQr, setShowQr] = useState(true);
  const [showBoard, setShowBoard] = useState(true);
  const [light, setLight] = useState(0);
  const [names, setNames] = useState(true);
  const [full, setFull] = useState(false);
  const [mine, setMine] = useState(() => new Set());
  const [board, setBoard] = useState([]);
  const toastT = useRef(0);
  useDismiss(api);
  const say = useCallback((m) => { setToast(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 2600); }, []);
  const drawUrl = useMemo(() => (typeof window === 'undefined' ? '' : aqDrawLink(window.location.origin, code)), [code]);
  const refreshBoard = useCallback(() => { const t = api.current; if (t) setBoard(t.top(3).map((c) => ({ id: c.id, name: c.name, hearts: c.hearts, path: paths.current.get(c.id) }))); setTick((x) => x + 1); }, []);

  useEffect(() => { if (drawUrl) QRCode.toDataURL(drawUrl, { margin: 1, width: 240, color: { dark: '#14324f', light: '#f4f8fc' } }).then(setQr).catch(() => {}); }, [drawUrl]);
  useEffect(() => { aqMyHearts(code).then((ids) => setMine(new Set(ids))); }, [code]);

  const addRow = useCallback(async (row, fresh) => {
    const t = api.current; if (!t || !row?.id || t.has(row.id) || loading.current.has(row.id)) return;
    loading.current.add(row.id);
    try {
      const sprite = await loadSprite(row.image_path);
      paths.current.set(row.id, row.image_path);
      t.add({ ...row, sprite }, { fresh }); setCount(t.count());
      if (fresh) say(`"${row.name}" vừa được thả xuống bể!`);
    } catch { /* ảnh lỗi: bỏ qua */ } finally { loading.current.delete(row.id); }
  }, [say]);

  // v87: học sinh chỉnh lại con vật -> tải hình mới, giữ vị trí trong bể
  const editRow = useCallback(async (row, announce) => {
    const t = api.current; if (!t || !row?.id) return;
    if (!t.has(row.id)) { addRow(row, false); return; }
    if (loading.current.has(row.id)) return;
    loading.current.add(row.id);
    try {
      const changed = paths.current.get(row.id) !== row.image_path;
      const sprite = changed ? await loadSprite(row.image_path) : null;
      paths.current.set(row.id, row.image_path);
      t.update(row.id, { sprite, name: row.name, owner: row.owner, move: row.move });
      if (announce) say(`"${row.name}" vừa được chỉnh lại!`);
      refreshBoard();
    } catch { /* ảnh lỗi: bỏ qua */ } finally { loading.current.delete(row.id); }
  }, [addRow, say, refreshBoard]);

  const sync = useCallback(async (first) => {
    try {
      const rows = await aqList(code);
      const ids = new Set(rows.map((r) => r.id));
      const t = api.current;
      if (t) {
        for (const c of t.list()) if (!ids.has(c.id)) t.remove(c.id);
        for (const r of rows) {
          t.setHearts(r.id, r.hearts || 0);
          const c = t.get(r.id);
          if (c && (paths.current.get(r.id) !== r.image_path || c.name !== r.name || c.move !== r.move)) editRow(r, false);
        }
      }
      await Promise.all(rows.map((r) => addRow(r, false)));
      if (t) setCount(t.count());
      refreshBoard();
      if (first) setErr('');
    } catch (e) { if (first) setErr(aqError(e)); }
  }, [code, addRow, editRow, refreshBoard]);

  useEffect(() => {
    let stop = false;
    aqRoom(code).then((r) => { if (!stop) setRoom(r); }).catch((e) => { if (!stop) setErr(aqError(e)); });
    ch.current = aqChannel(code, (type, d) => {
      const t = api.current; if (!t) return;
      if (type === 'new') addRow(d, true);
      else if (type === 'edit') editRow(d, true);
      else if (type === 'feed') t.feedCreature(d.id);
      else if (type === 'call') { t.call(d.id); const c = t.get(d.id); if (c) say(`${c.name} đang bơi lại gần!`); }
      else if (type === 'gone') { t.remove(d.id); setCount(t.count()); refreshBoard(); }
      else if (type === 'heart') { t.setHearts(d.id, d.hearts); t.glow(d.id, 1.5); refreshBoard(); }
      else if (type === 'fx' && !adminRef.current) { if (d.kind === 'feed') t.feedAll(); if (d.kind === 'whirl') t.whirl(); if (d.kind === 'whale') t.whale(); }
    });
    const iv = setInterval(() => sync(false), 8000);
    return () => { stop = true; clearInterval(iv); ch.current?.close(); };
  }, [code, addRow, editRow, sync, say, refreshBoard]);

  // lưu số lần ăn / kích thước (chỉ màn chiếu của admin), gom lại mỗi 10 giây
  useEffect(() => {
    if (!admin) return undefined;
    const iv = setInterval(() => {
      const m = dirty.current; if (!m.size) return;
      const items = [...m.values()]; m.clear();
      items.forEach((c) => aqAdminSaveStat(c.id, c.eat, c.size).catch(() => {}));
    }, 10000);
    return () => clearInterval(iv);
  }, [admin]);

  const onReady = useCallback((t) => { api.current = t; sync(true); }, [sync]);
  const onEat = useCallback((c) => {
    setTick((x) => x + 1);
    if (!adminRef.current) return;
    dirty.current.set(c.id, c);
    ch.current?.send('stat', { id: c.id, eat: c.eat, size: c.size });
  }, []);

  const heart = async (c) => {
    try {
      const r = await aqHeart(c.id);
      api.current?.setHearts(r.id, r.hearts);
      setMine((s) => { const n = new Set(s); if (r.on) n.add(r.id); else n.delete(r.id); return n; });
      ch.current?.send('heart', { id: r.id, hearts: r.hearts });
      refreshBoard();
      say(r.on ? `Đã thả tim cho ${c.name} · còn ${r.left} tim` : `Đã rút tim · còn ${r.left} tim`);
    } catch (e) { say(aqError(e)); }
  };
  const fx = (kind) => {
    const t = api.current; if (!t) return;
    if (kind === 'feed') { t.feedAll(); say('Mồi đang rơi xuống cả bể'); }
    if (kind === 'whirl') { t.whirl(); say('Cả bể bơi thành vòng xoáy!'); }
    if (kind === 'whale') { t.whale(); say('Có cá voi đang bơi ngang qua…'); }
    if (admin) ch.current?.send('fx', { kind });
  };
  const hide = async (c) => {
    try { await aqAdminHide(c.id); api.current?.remove(c.id); setCount(api.current?.count() || 0); ch.current?.send('gone', { id: c.id }); refreshBoard(); say(`Đã ẩn "${c.name}" khỏi bể`); }
    catch (e) { say(aqError(e)); }
  };
  const toggleOpen = async () => {
    try { const r = await aqAdminUpdateRoom(code, { open: !room?.open }); setRoom((x) => ({ ...x, open: r.open })); say(r.open ? 'Đã mở bể, cả lớp thả được' : 'Đã đóng bể, tạm ngừng thả'); }
    catch (e) { say(aqError(e)); }
  };
  const goFull = () => {
    const el = document.querySelector('.aq-classtank');
    if (document.fullscreenElement) { document.exitFullscreen().catch(() => setFull(false)); return; }
    if (el?.requestFullscreen) el.requestFullscreen().catch(() => setFull((f) => !f)); else setFull((f) => !f);
  };
  useEffect(() => { const h = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h); }, []);
  useEffect(() => { const k = (e) => { if (e.key === 'Escape' && full && !document.fullscreenElement) setFull(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [full]);

  const selMine = sel && mine.has(sel.id);
  return (
    <div className={`aq aq-classtank${full ? ' is-full' : ''}`}>
      <div className="aq-wrap">
        {!full && (
          <div className="aq-top">
            <a href="/aquarium" className="aq-back">‹ Aquarium Island</a>
            <Link href={CREATIVE} className="aq-back">Creative City</Link>
            <span className="grow" />
            <span className="aq-pill">{room?.title || 'Bể của lớp'} · mã {code}</span>
            <a className="aq-btn aq-primary" href={`/aquarium/draw?r=${code}`}>Vẽ con của bạn</a>
          </div>
        )}
        <Tank onReady={onReady} onEat={onEat} onSelect={setSel} className={full ? 'full' : ''}>
          <div className="aq-count">{count} sinh vật trong bể{room && !room.open ? ' · bể đang đóng' : ''}</div>
          {showQr && qr && (
            <div className="aq-qr">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt={`QR vào bể lớp ${code}`} />
              <div><b>Quét để vẽ</b><span className="code">{code}</span><small>{drawUrl.replace(/^https?:\/\//, '')}</small></div>
            </div>
          )}
          {showBoard && board.length > 0 && (
            <div className="aq-board-top" aria-label="Đẹp nhất bể">
              <div className="aq-label">Đẹp nhất bể</div>
              {board.map((b, i) => (
                <button type="button" key={b.id} className="aq-rank" onClick={() => api.current?.select(b.id)}>
                  <span className="n">{i + 1}</span>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {b.path && <img src={aqPublicUrl(b.path)} alt="" />}
                  <span className="nm">{b.name}</span><span className="h">♥ {b.hearts}</span>
                </button>
              ))}
            </div>
          )}
          {sel && (
            <div className="aq-info">
              <div className="nm">{sel.name}</div>
              <div className="meta">{speciesLabel(sel.species, sel.move)} · {sel.owner || 'Ẩn danh'} · đã ăn {sel.eat} lần · cỡ {Math.round(sel.size * 100)}% · ♥ {sel.hearts || 0}</div>
              <div className="row">
                <button type="button" className={`aq-small${selMine ? ' aq-hearted' : ''}`} aria-pressed={selMine} onClick={() => heart(sel)}>{selMine ? '♥ Đã thả tim' : '♡ Thả tim'}</button>
                <button type="button" className="aq-small" onClick={() => api.current?.feedCreature(sel.id)}>Cho ăn</button>
                {admin && <button type="button" className="aq-small" onClick={() => hide(sel)}>Ẩn khỏi bể</button>}
                <button type="button" className="aq-small" onClick={() => api.current?.select(null)}>Đóng</button>
              </div>
            </div>
          )}
          {err && <div className="aq-empty"><div><b>Chưa mở được bể</b><span>{err}</span></div></div>}
          {!err && room && count === 0 && <div className="aq-empty"><div><b>Bể còn trống</b><span>Quét QR, vẽ một sinh vật rồi bấm "Thả xuống biển" để là con đầu tiên.</span></div></div>}
          {toast && <div className="aq-toast" role="status">{toast}</div>}
          {full && <button type="button" className="aq-exitfull" onClick={goFull}>Thoát toàn màn hình</button>}
        </Tank>
        {!full && (
          <div className="aq-host">
            {admin && <>
              <button type="button" onClick={() => fx('feed')}>Rắc mồi cả bể</button>
              <button type="button" onClick={() => fx('whirl')}>Đàn xoáy</button>
              <button type="button" onClick={() => fx('whale')}>Cá voi ghé thăm</button>
              <button type="button" onClick={toggleOpen}>{room?.open === false ? 'Mở bể' : 'Đóng bể'}</button>
            </>}
            <span className="sep" />
            <button type="button" onClick={() => { const m = (light + 1) % 3; setLight(m); api.current?.setLight(m); }}>{LIGHT[light]}</button>
            <button type="button" aria-pressed={names} onClick={() => { setNames(!names); api.current?.setNames(!names); }}>Hiện tên</button>
            <button type="button" aria-pressed={showBoard} onClick={() => setShowBoard(!showBoard)}>Bảng tim</button>
            <button type="button" aria-pressed={showQr} onClick={() => setShowQr(!showQr)}>QR</button>
            <button type="button" onClick={goFull}>Toàn màn hình</button>
          </div>
        )}
        {!full && <p className="aq-hint">Chạm vào một con vật để xem tên và thả tim · chạm vào nước để rắc mồi · bấm ra ngoài bể hoặc phím Esc để bỏ chọn.</p>}
      </div>
    </div>
  );
}
