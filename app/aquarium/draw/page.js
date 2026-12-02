'use client';

// v84: AQUARIUM ISLAND — điện thoại của học sinh (không cần tài khoản).
// /aquarium/draw?r=MÃ : chọn loài -> vẽ toàn màn hình -> đặt tên -> thả xuống bể -> cho ăn, gọi bé lại.
// v85: màn Bình chọn — thả tim cho những con đẹp nhất (mỗi bạn 3 tim/bể, bấm lại để rút).
// v87: thả rồi vẫn chỉnh lại được: vẽ lại / tô thêm, đổi tên, đổi kiểu bơi (chỉ máy đã vẽ mới sửa được).
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import Studio, { studioGoLandscape, studioLeaveLandscape } from '../Studio';
import { AQ_W, AQ_H, AQ_MOVES, AQ_SPECIES, AQ_SPECIES_ORDER, drawGuide, makeSprite, speciesLabel } from '@/lib/aquariumArt';
import { aqError, aqRoom, aqRelease, aqEdit, loadImage, aqChannel, aqNormRoom, aqPublicUrl, aqList, aqHeart, aqMyHearts, AQ_HEARTS } from '@/lib/aquarium';

const mineKey = (r) => `aq_mine_${r}`;
const readMine = (r) => { try { return JSON.parse(localStorage.getItem(mineKey(r)) || '[]'); } catch { return []; } };
const writeMine = (r, list) => { try { localStorage.setItem(mineKey(r), JSON.stringify(list.slice(-12))); } catch { /* ignore */ } };

function Thumb({ sp }) {
  const ref = useRef(null);
  useEffect(() => { const c = ref.current.getContext('2d'); c.clearRect(0, 0, 300, 200); drawGuide(c, sp, 0.5); }, [sp]);
  return <canvas ref={ref} width={300} height={200} aria-hidden="true" />;
}

export default function AquariumDraw() {
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [room, setRoom] = useState(null);
  const [err, setErr] = useState('');
  const [boot, setBoot] = useState(true);
  const [screen, setScreen] = useState('pick'); // pick | details | swim | vote
  const [species, setSpecies] = useState('fish');
  const [studio, setStudio] = useState(false);
  const [move, setMove] = useState('fish');
  const [name, setName] = useState('');
  const [owner, setOwner] = useState('');
  const [sending, setSending] = useState(false);
  const [mine, setMine] = useState([]);
  const [cur, setCur] = useState(null);
  const [stats, setStats] = useState({});
  const [note, setNote] = useState('');
  const [all, setAll] = useState(null);
  const [voted, setVoted] = useState(() => new Set());
  const [voteMsg, setVoteMsg] = useState('');
  const [editing, setEditing] = useState(null); // v87: con đang chỉnh (null = vẽ con mới)
  const [loadingArt, setLoadingArt] = useState(false);
  const touched = useRef(false);
  const studioRef = useRef(null), preview = useRef(null), ch = useRef(null), feedCd = useRef(0);

  useEffect(() => {
    const r = aqNormRoom(new URLSearchParams(window.location.search).get('r') || '');
    try { setOwner(localStorage.getItem('aq_owner') || ''); } catch { /* ignore */ }
    if (!r) { setBoot(false); return; }
    setCode(r);
    aqRoom(r).then((d) => {
      setRoom(d); const m = readMine(r); setMine(m);
      if (m.length) { setCur(m[m.length - 1]); setScreen('swim'); }
    }).catch((e) => setErr(aqError(e))).finally(() => setBoot(false));
  }, []);

  useEffect(() => {
    if (!room) return undefined;
    ch.current = aqChannel(room.code, (type, d) => {
      if (type === 'stat') setStats((s) => ({ ...s, [d.id]: d }));
      if (type === 'heart') setAll((a) => (a ? a.map((x) => (x.id === d.id ? { ...x, hearts: d.hearts } : x)) : a));
      if (type === 'gone') setMine((m) => { const n = m.filter((x) => x.id !== d.id); writeMine(room.code, n); return n; });
    });
    return () => ch.current?.close();
  }, [room]);
  useEffect(() => { if (cur && !mine.some((m) => m.id === cur.id)) { setCur(mine[mine.length - 1] || null); if (!mine.length) setScreen('pick'); } }, [mine, cur]);

  const paintPreview = useCallback(() => {
    const pv = preview.current?.getContext('2d'); const s = studioRef.current;
    if (pv && s) { pv.clearRect(0, 0, AQ_W, AQ_H); pv.drawImage(s.guide, 0, 0); pv.drawImage(s.art, 0, 0); }
  }, []);
  const startDraw = (sp) => { studioGoLandscape(); setEditing(null); setName(''); setSpecies(sp); studioRef.current?.reset(sp); setErr(''); setScreen('details'); setStudio(true); };
  const closeStudio = useCallback(() => { setStudio(false); studioLeaveLandscape(); paintPreview(); }, [paintPreview]);
  const openStudio = () => { studioGoLandscape(); touched.current = true; setStudio(true); };

  // v87: chỉnh lại con đã thả — mở lại hình gốc, tên, kiểu bơi
  const startEdit = async (item) => {
    if (!item?.key) { setNote('Con này được thả trước bản cập nhật nên chưa chỉnh được. Vẽ một con mới nhé!'); return; }
    setErr(''); setNote(''); setEditing(item); touched.current = false;
    setSpecies(item.species); setMove(item.move || 'fish'); setName(item.name || '');
    studioRef.current?.reset(item.species); setScreen('details');
    if (item.src) {
      setLoadingArt(true);
      try { const img = await loadImage(item.src); studioRef.current?.load(img); } catch { setErr('Không mở lại được hình cũ. Bạn có thể vẽ lại từ đầu.'); }
      finally { setLoadingArt(false); }
    }
    requestAnimationFrame(paintPreview);
  };
  const cancelEdit = () => { setEditing(null); setErr(''); setName(''); setScreen(cur ? 'swim' : 'pick'); };
  const saveEdit = async () => {
    const s = studioRef.current; const n = name.trim();
    if (!n) { setErr('Đặt tên cho con vật trước khi lưu nhé.'); return; }
    let sprite = null;
    if (touched.current) {
      if (!s?.dirty()) { setErr('Khung vẽ đang trống. Vẽ lại một chút hoặc bấm Hủy để giữ hình cũ.'); return; }
      sprite = makeSprite(species, s.art);
      if (!sprite) { setErr('Hình còn nhỏ quá, vẽ thêm một chút nhé.'); return; }
    }
    setSending(true); setErr('');
    try {
      const mv = species === 'free' ? move : species;
      const row = await aqEdit(room.code, { id: editing.id, key: editing.key, name: n, owner: owner.trim(), move: mv, sprite, src: sprite ? s.art : null });
      try { localStorage.setItem('aq_owner', owner.trim()); } catch { /* ignore */ }
      ch.current?.send('edit', row);
      const item = { ...editing, name: row.name, move: row.move, path: row.image_path, src: row.src_path || editing.src };
      const list = mine.map((m) => (m.id === item.id ? item : m)); setMine(list); writeMine(room.code, list); setCur(item);
      setEditing(null); setName(''); setScreen('swim'); setNote(`Đã lưu "${row.name}". Nhìn lên màn chiếu nhé!`);
    } catch (e) { setErr(aqError(e)); } finally { setSending(false); }
  };

  const release = async () => {
    const s = studioRef.current; const n = name.trim();
    if (!s?.dirty()) { setErr('Bạn chưa tô màu gì cả. Mở khung vẽ và vẽ thêm một chút nhé.'); return; }
    if (!n) { setErr('Đặt tên cho con vật trước khi thả nhé.'); return; }
    const sprite = makeSprite(species, s.art);
    if (!sprite) { setErr('Hình còn nhỏ quá, vẽ thêm một chút nhé.'); return; }
    setSending(true); setErr('');
    try {
      const mv = species === 'free' ? move : species;
      const row = await aqRelease(room.code, sprite, { species, move: mv, name: n, owner: owner.trim(), src: s.art });
      try { localStorage.setItem('aq_owner', owner.trim()); } catch { /* ignore */ }
      ch.current?.send('new', row);
      const item = { id: row.id, name: row.name, species: row.species, move: row.move, path: row.image_path, src: row.src_path || null, key: row.edit_key };
      const list = [...mine, item]; setMine(list); writeMine(room.code, list); setCur(item);
      setName(''); setScreen('swim'); setNote(`"${row.name}" đã xuống bể! Nhìn lên màn chiếu nhé.`);
    } catch (e) { setErr(aqError(e)); } finally { setSending(false); }
  };
  const loadAll = useCallback(async () => {
    if (!room) return;
    try { const rows = await aqList(room.code); setAll(rows); } catch (e) { setVoteMsg(aqError(e)); setAll([]); }
  }, [room]);
  useEffect(() => {
    if (screen !== 'vote' || !room) return undefined;
    loadAll(); aqMyHearts(room.code).then((ids) => setVoted(new Set(ids)));
    const iv = setInterval(loadAll, 10000); return () => clearInterval(iv);
  }, [screen, room, loadAll]);
  const vote = async (row) => {
    try {
      const r = await aqHeart(row.id);
      setAll((a) => a.map((x) => (x.id === r.id ? { ...x, hearts: r.hearts } : x)));
      setVoted((s) => { const n = new Set(s); if (r.on) n.add(r.id); else n.delete(r.id); return n; });
      ch.current?.send('heart', { id: r.id, hearts: r.hearts });
      setVoteMsg(r.on ? `Đã thả tim cho ${row.name}. Bạn còn ${r.left} tim.` : `Đã rút tim. Bạn còn ${r.left} tim.`);
    } catch (e) { setVoteMsg(aqError(e)); }
  };
  const feed = () => { if (!cur || Date.now() < feedCd.current) return; feedCd.current = Date.now() + 1500; ch.current?.send('feed', { id: cur.id }); setNote('Mồi đang rơi xuống chỗ bé…'); };
  const call = () => { if (!cur) return; ch.current?.send('call', { id: cur.id }); setNote(`${cur.name} đang bơi lên giữa bể, nhìn màn chiếu nhé!`); };

  if (boot) return <div className="aq"><div className="aq-phone"><p className="aq-sub">Đang mở bể…</p></div></div>;

  if (!room) {
    return (
      <div className="aq">
        <div className="aq-phone">
          <div className="aq-top"><Link href="/aquarium" className="aq-back">‹ Aquarium Island</Link></div>
          <div className="aq-card">
            <h2>Vào bể của lớp</h2>
            <p>Nhập mã 6 số trên màn chiếu.</p>
            <div className="aq-row"><input id="aq-pin2" inputMode="numeric" autoComplete="off" placeholder="Ví dụ: 482193" value={pin} onChange={(e) => setPin(e.target.value)} aria-label="Mã bể" /></div>
            <button type="button" className="aq-primary" onClick={() => { const p = aqNormRoom(pin); if (p) window.location.href = `/aquarium/draw?r=${p}`; }}>Vào bể</button>
            {err && <div className="aq-err" role="alert">{err}{code ? ` (mã ${code})` : ''}</div>}
          </div>
        </div>
      </div>
    );
  }

  const st = cur ? stats[cur.id] : null;
  return (
    <div className="aq">
      <div className="aq-phone">
        <div className="aq-top"><Link href="/aquarium" className="aq-back">‹ Aquarium Island</Link><span className="grow" /><a className="aq-back" href={`/aquarium?r=${room.code}`}>Xem bể ›</a></div>
        <div className="aq-tabs" role="tablist" aria-label={room.title}>
          <button type="button" role="tab" aria-selected={screen !== 'vote'} onClick={() => { setEditing(null); setScreen(mine.length && cur ? 'swim' : 'pick'); }}>{mine.length ? 'Con của bạn' : 'Vẽ'}</button>
          <button type="button" role="tab" aria-selected={screen === 'vote'} onClick={() => { setVoteMsg(''); setScreen('vote'); }}>Bình chọn ♥</button>
        </div>

        {screen === 'pick' && (
          <div className="aq-sheet">
            <h2>Bạn muốn vẽ con gì?</h2>
            <p>Mỗi loài bơi một kiểu khác nhau trong bể. Chọn Tự do để vẽ theo trí tưởng tượng.</p>
            {!room.open && <div className="aq-err">Bể đang đóng, thầy mở lại thì mới thả được.</div>}
            <div className="aq-species">
              {AQ_SPECIES_ORDER.map((sp) => <button key={sp} type="button" className="aq-sp" onClick={() => startDraw(sp)}><Thumb sp={sp} />{AQ_SPECIES[sp].label}</button>)}
            </div>
            {mine.length > 0 && <button type="button" className="aq-link" onClick={() => setScreen('swim')}>‹ Quay lại con của bạn</button>}
          </div>
        )}

        <div className="aq-sheet" hidden={screen !== 'details'}>
          <div className="aq-row" style={{ justifyContent: 'space-between' }}>
            {editing
              ? <button type="button" className="aq-link" onClick={cancelEdit}>‹ Hủy chỉnh sửa</button>
              : <button type="button" className="aq-link" onClick={() => setScreen('pick')}>‹ Đổi loài</button>}
            <span className="aq-cls">{editing ? `Chỉnh sửa · ${editing.name}` : species === 'free' ? 'Vẽ tự do' : AQ_SPECIES[species].label}</span>
          </div>
          <div className="aq-pad"><canvas ref={preview} width={AQ_W} height={AQ_H} /></div>
          {loadingArt && <p className="aq-sub">Đang mở lại hình của bạn…</p>}
          <button type="button" className="aq-light" disabled={loadingArt} onClick={openStudio}>{editing ? 'Vẽ lại / tô thêm' : 'Mở lại khung vẽ'}</button>
          {editing && !editing.src && <p className="aq-sub">Hình cũ không mở lại được, bấm Vẽ lại để vẽ hình mới. Không vẽ thì giữ nguyên hình cũ.</p>}
          {species === 'free' && (
            <div className="aq-field"><span>Con vật của bạn di chuyển thế nào?</span>
              <div className="aq-moves">{Object.entries(AQ_MOVES).map(([k, v]) => <button key={k} type="button" aria-pressed={move === k} onClick={() => setMove(k)}>{v}</button>)}</div>
            </div>
          )}
          <label className="aq-field">Tên con vật<input id="aq-name" maxLength={16} placeholder="Ví dụ: Bé Bọt Biển" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="aq-field">Tên bạn (không bắt buộc)<input id="aq-owner" maxLength={24} placeholder="Ví dụ: Minh Anh" value={owner} onChange={(e) => setOwner(e.target.value)} /></label>
          {err && <div className="aq-err" role="alert">{err}</div>}
          {editing
            ? <button type="button" className="aq-primary aq-go" disabled={sending || loadingArt || !room.open} onClick={saveEdit}>{sending ? 'Đang lưu…' : 'Lưu thay đổi'}</button>
            : <button type="button" className="aq-primary aq-go" disabled={sending || !room.open} onClick={release}>{sending ? 'Đang thả…' : 'Thả xuống biển'}</button>}
        </div>

        {screen === 'vote' && (
          <div className="aq-sheet">
            <div className="aq-cls">{room.title} · bình chọn</div>
            <h2>Con nào đẹp nhất?</h2>
            <p>Mỗi bạn có {AQ_HEARTS} tim cho bể này. Bấm lại vào tim để rút và thả cho con khác. Còn {Math.max(0, AQ_HEARTS - voted.size)} tim.</p>
            {voteMsg && <p role="status" style={{ color: '#2a8c6a', fontWeight: 600 }}>{voteMsg}</p>}
            {all === null && <p>Đang tải các con trong bể…</p>}
            {all?.length === 0 && <p>Bể chưa có con nào. Vẽ con đầu tiên nhé!</p>}
            <div className="aq-votes">
              {(all || []).slice().sort((a, b) => (b.hearts || 0) - (a.hearts || 0)).map((r) => {
                const on = voted.has(r.id); const own = mine.some((m) => m.id === r.id);
                return (
                  <div key={r.id} className="aq-vote">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={aqPublicUrl(r.image_path)} alt={r.name} loading="lazy" />
                    <b>{r.name}</b>
                    <span>{own ? 'Con của bạn' : (r.owner || 'Ẩn danh')}</span>
                    <button type="button" className={on ? 'on' : ''} aria-pressed={on} onClick={() => vote(r)}>{on ? '♥' : '♡'} {r.hearts || 0}</button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {screen === 'swim' && cur && (
          <div className="aq-sheet">
            <div className="aq-cls">Đang bơi trong bể</div>
            {mine.length > 1 && <div className="aq-mine">{mine.map((m) => <button key={m.id} type="button" aria-pressed={m.id === cur.id} onClick={() => setCur(m)}>{m.name}</button>)}</div>}
            <div className="aq-me">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={aqPublicUrl(cur.path)} alt={cur.name} />
              <h2>{cur.name}</h2>
              <div className="aq-stat">{speciesLabel(cur.species, cur.move)}{st ? ` · đã ăn ${st.eat} lần · cỡ ${Math.round(st.size * 100)}%` : ''}</div>
            </div>
            <div className="aq-big">
              <button type="button" className="aq-primary" onClick={feed}>Rắc mồi</button>
              <button type="button" onClick={call}>Gọi bé lại</button>
            </div>
            <button type="button" className="aq-light" onClick={() => startEdit(cur)}>✏️ Chỉnh sửa con này</button>
            <p role="status">{note || 'Nhìn lên màn chiếu: con của bạn sẽ phát sáng khi bạn gọi.'}</p>
            <button type="button" className="aq-link" onClick={() => { setNote(''); setScreen('pick'); }}>+ Vẽ thêm một con khác</button>
          </div>
        )}
      </div>
      <Studio ref={studioRef} open={studio} species={species} onDone={closeStudio} backLabel={editing ? '‹ Xong' : '‹ Đổi loài'}
        onBack={() => { if (editing) { closeStudio(); return; } setStudio(false); studioLeaveLandscape(); setScreen('pick'); }} />
    </div>
  );
}
