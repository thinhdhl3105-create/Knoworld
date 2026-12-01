'use client';

// v84: AQUARIUM ISLAND
//   /aquarium          -> trang đảo: bể trưng bày, nhập mã lớp, (admin) quản lý bể các lớp
//   /aquarium?r=MÃ     -> bể của lớp (màn chiếu). Ai cũng xem được; admin có thêm nút điều khiển.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useAuth } from '@/app/components/AuthProvider';
import Tank from './Tank';
import { sampleCreatures, speciesLabel } from '@/lib/aquariumArt';
import {
  aqError, aqList, aqRoom, aqChannel, loadSprite, aqDrawLink, aqIsAdmin, aqNormRoom,
  aqAdminRooms, aqAdminCreateRoom, aqAdminDeleteRoom, aqAdminCounts, aqAdminUpdateRoom, aqAdminHide, aqAdminSaveStat,
} from '@/lib/aquarium';

export default function AquariumPage() {
  const [code, setCode] = useState(null);
  useEffect(() => {
    const read = () => setCode(aqNormRoom(new URLSearchParams(window.location.search).get('r') || ''));
    read(); window.addEventListener('popstate', read); return () => window.removeEventListener('popstate', read);
  }, []);
  if (code === null) return <div className="aq" />;
  return code ? <ClassTank code={code} /> : <IslandHome />;
}

/* ============================== trang đảo ============================== */
function IslandHome() {
  const { user } = useAuth();
  const admin = aqIsAdmin(user);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const onReady = useCallback((api) => { sampleCreatures().forEach((c) => api.add(c)); }, []);
  const go = async (to) => {
    const p = aqNormRoom(pin); if (!p) { setErr('Nhập mã bể của lớp (6 số trên màn chiếu).'); return; }
    setBusy(true); setErr('');
    try { await aqRoom(p); window.location.href = to === 'tank' ? `/aquarium?r=${p}` : `/aquarium/draw?r=${p}`; }
    catch (e) { setErr(aqError(e)); setBusy(false); }
  };
  return (
    <div className="aq">
      <div className="aq-wrap">
        <div className="aq-top"><Link href="/?b=aquarium" className="aq-back">‹ Knoworld City</Link><span className="grow" /><span className="aq-pill">Đảo riêng · không cần tài khoản</span></div>
        <header>
          <div className="aq-eyebrow">Knoworld · Aquarium Island</div>
          <h1>Aquarium Island</h1>
          <p className="aq-sub">Quét QR trên màn chiếu, vẽ một sinh vật biển trên điện thoại rồi thả xuống bể của lớp. Con vật bơi theo kiểu của loài mình, ăn mồi và lớn dần.</p>
        </header>
        <div className="aq-grid">
          <section className="aq-wrap" style={{ gap: 10 }} aria-label="Bể trưng bày">
            <div className="aq-label">Bể trưng bày</div>
            <Tank onReady={onReady}>
              <div className="aq-count">Chạm vào nước để rắc mồi</div>
            </Tank>
          </section>
          <aside className="aq-wrap" style={{ gap: 12 }}>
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
          <div className="aq-note"><b>Cho ăn và gọi bé lại</b><span>Trên điện thoại có nút rắc mồi và gọi con của mình bơi lên giữa bể. Ăn càng nhiều càng lớn.</span></div>
          <div className="aq-note"><b>Bể của mỗi lớp được giữ lại</b><span>Tuần sau mở lại, các con vật vẫn còn trong bể của lớp đó.</span></div>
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
  const load = useCallback(async () => {
    try { const r = await aqAdminRooms(); setRooms(r); setCounts(await aqAdminCounts(r.map((x) => x.code))); setErr(''); }
    catch (e) { setErr(aqError(e)); setRooms([]); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const create = async () => {
    try { const r = await aqAdminCreateRoom(title.trim() || 'Bể của lớp'); setTitle(''); window.location.href = `/aquarium?r=${r.code}`; }
    catch (e) { setErr(aqError(e)); }
  };
  const del = async (code) => { try { await aqAdminDeleteRoom(code); setConfirm(null); load(); } catch (e) { setErr(aqError(e)); } };
  return (
    <div className="aq-card">
      <h2>Bể của các lớp</h2>
      <p>Mỗi lớp một bể, có mã và QR riêng. Mở màn chiếu để cả lớp quét.</p>
      <div className="aq-row">
        <input id="aq-new-title" placeholder="Tên lớp, ví dụ: MMC-K21" value={title} onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') create(); }} aria-label="Tên lớp" />
        <button type="button" className="aq-primary" onClick={create}>Tạo bể mới</button>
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
                <button type="button" className="aq-small" style={{ background: '#c2302a', borderColor: '#c2302a' }} onClick={() => del(r.code)}>Xóa hẳn</button>
                <button type="button" className="aq-small" onClick={() => setConfirm(null)}>Thôi</button>
              </>) : (<>
                <a className="aq-btn aq-primary" style={{ padding: '5px 9px', fontSize: 12.5 }} href={`/aquarium?r=${r.code}`}>Mở màn chiếu</a>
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
  const [room, setRoom] = useState(null);
  const [err, setErr] = useState('');
  const [count, setCount] = useState(0);
  const [sel, setSel] = useState(null);
  const [, setTick] = useState(0);
  const [toast, setToast] = useState('');
  const [qr, setQr] = useState('');
  const [showQr, setShowQr] = useState(true);
  const [light, setLight] = useState(0);
  const [names, setNames] = useState(true);
  const [full, setFull] = useState(false);
  const toastT = useRef(0);
  const say = useCallback((m) => { setToast(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToast(''), 2600); }, []);
  const drawUrl = useMemo(() => (typeof window === 'undefined' ? '' : aqDrawLink(window.location.origin, code)), [code]);

  useEffect(() => { if (drawUrl) QRCode.toDataURL(drawUrl, { margin: 1, width: 240, color: { dark: '#14324f', light: '#f4f8fc' } }).then(setQr).catch(() => {}); }, [drawUrl]);

  const addRow = useCallback(async (row, fresh) => {
    const t = api.current; if (!t || !row?.id || t.has(row.id) || loading.current.has(row.id)) return;
    loading.current.add(row.id);
    try {
      const sprite = await loadSprite(row.image_path);
      t.add({ ...row, sprite }, { fresh }); setCount(t.count());
      if (fresh) say(`"${row.name}" vừa được thả xuống bể!`);
    } catch { /* ảnh lỗi: bỏ qua */ } finally { loading.current.delete(row.id); }
  }, [say]);

  const sync = useCallback(async (first) => {
    try {
      const rows = await aqList(code);
      const ids = new Set(rows.map((r) => r.id));
      const t = api.current;
      if (t) for (const c of t.list()) if (!ids.has(c.id)) t.remove(c.id);
      await Promise.all(rows.map((r) => addRow(r, false)));
      if (t) setCount(t.count());
      if (first) setErr('');
    } catch (e) { if (first) setErr(aqError(e)); }
  }, [code, addRow]);

  useEffect(() => {
    let stop = false;
    aqRoom(code).then((r) => { if (!stop) setRoom(r); }).catch((e) => { if (!stop) setErr(aqError(e)); });
    ch.current = aqChannel(code, (type, d) => {
      const t = api.current; if (!t) return;
      if (type === 'new') addRow(d, true);
      else if (type === 'feed') t.feedCreature(d.id);
      else if (type === 'call') { t.call(d.id); const c = t.get(d.id); if (c) say(`${c.name} đang bơi lại gần!`); }
      else if (type === 'gone') { t.remove(d.id); setCount(t.count()); }
      else if (type === 'fx' && !adminRef.current) { if (d.kind === 'feed') t.feedAll(); if (d.kind === 'whirl') t.whirl(); if (d.kind === 'whale') t.whale(); }
    });
    const iv = setInterval(() => sync(false), 8000);
    return () => { stop = true; clearInterval(iv); ch.current?.close(); };
  }, [code, addRow, sync, say]);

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

  const fx = (kind) => {
    const t = api.current; if (!t) return;
    if (kind === 'feed') { t.feedAll(); say('Mồi đang rơi xuống cả bể'); }
    if (kind === 'whirl') { t.whirl(); say('Cả bể bơi thành vòng xoáy!'); }
    if (kind === 'whale') { t.whale(); say('Có cá voi đang bơi ngang qua…'); }
    if (admin) ch.current?.send('fx', { kind });
  };
  const hide = async (c) => {
    try { await aqAdminHide(c.id); api.current?.remove(c.id); setSel(null); setCount(api.current?.count() || 0); ch.current?.send('gone', { id: c.id }); say(`Đã ẩn "${c.name}" khỏi bể`); }
    catch (e) { say(aqError(e)); }
  };
  const toggleOpen = async () => {
    try { const r = await aqAdminUpdateRoom(code, { open: !room?.open }); setRoom((x) => ({ ...x, open: r.open })); say(r.open ? 'Đã mở bể, cả lớp thả được' : 'Đã đóng bể, tạm ngừng thả'); }
    catch (e) { say(aqError(e)); }
  };
  const goFull = () => {
    const el = document.querySelector('.aq-classtank');
    if (!document.fullscreenElement && el?.requestFullscreen) el.requestFullscreen().then(() => setFull(true)).catch(() => setFull((f) => !f));
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else setFull((f) => !f);
  };
  useEffect(() => { const h = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', h); return () => document.removeEventListener('fullscreenchange', h); }, []);

  return (
    <div className="aq aq-classtank" style={full ? { padding: 0 } : undefined}>
      <div className="aq-wrap" style={full ? { maxWidth: 'none', gap: 0, height: '100vh' } : undefined}>
        {!full && (
          <div className="aq-top">
            <Link href="/aquarium" className="aq-back">‹ Aquarium Island</Link>
            <span className="grow" />
            <span className="aq-pill">{room?.title || 'Bể của lớp'} · mã {code}</span>
            <a className="aq-btn aq-primary" href={`/aquarium/draw?r=${code}`}>Vẽ con của bạn</a>
          </div>
        )}
        <Tank onReady={onReady} onEat={onEat} onSelect={setSel} className={full ? 'full' : ''}>
          <div className="aq-count">{count} sinh vật trong bể{room && !room.open ? ' · bể đang đóng' : ''}</div>
          {showQr && qr && (
            <div className="aq-qr">
              <img src={qr} alt={`QR vào bể lớp ${code}`} />
              <div><b>Quét để vẽ</b><span className="code">{code}</span><small>{drawUrl.replace(/^https?:\/\//, '')}</small></div>
            </div>
          )}
          {sel && (
            <div className="aq-info">
              <div className="nm">{sel.name}</div>
              <div className="meta">{speciesLabel(sel.species, sel.move)} · {sel.owner || 'Ẩn danh'} · đã ăn {sel.eat} lần · cỡ {Math.round(sel.size * 100)}%</div>
              <div className="row">
                <button type="button" className="aq-small" onClick={() => api.current?.feedCreature(sel.id)}>Cho ăn</button>
                {admin && !String(sel.id).startsWith('sample') && <button type="button" className="aq-small" onClick={() => hide(sel)}>Ẩn khỏi bể</button>}
                <button type="button" className="aq-small" onClick={() => api.current?.select(null)}>Đóng</button>
              </div>
            </div>
          )}
          {err && <div className="aq-empty"><div><b>Chưa mở được bể</b><span>{err}</span></div></div>}
          {!err && room && count === 0 && <div className="aq-empty"><div><b>Bể còn trống</b><span>Quét QR, vẽ một sinh vật rồi bấm "Thả xuống biển" để là con đầu tiên.</span></div></div>}
          {toast && <div className="aq-toast">{toast}</div>}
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
            <button type="button" aria-pressed={showQr} onClick={() => setShowQr(!showQr)}>QR</button>
            <button type="button" onClick={goFull}>Toàn màn hình</button>
          </div>
        )}
        {full && <button type="button" onClick={goFull} style={{ position: 'fixed', right: 12, bottom: 12, zIndex: 5, opacity: 0.7 }}>Thoát toàn màn hình</button>}
      </div>
    </div>
  );
}
