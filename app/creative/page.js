'use client';

// v64: CREATIVE CITY — giao diện điện thoại của học sinh (không cần tài khoản).
// Vào bằng link /creative?r=MÃ-PHÒNG (quét QR trên màn chiếu) + biệt danh.
// Điện thoại tự đi theo trạm giáo viên đang mở; vẫn xem lại được các trạm khác.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/app/components/AuthProvider';
import {
  CC_ADMIN_EMAIL, CC_COLORS, CC_STATIONS, ccError, ccJoin, ccState, ccAnswer, ccDrawBrand, ccWall, ccHeart, ccWord,
  ccSubmitArt, ccChannel, normRoom, savedToken, forgetToken, lastRoom, publicUrl, ccScan, ccAnnounce, visitorId,
  ccZone, ccStation, savedZone, saveZone, CC_ZONE_VIEWS, CC_ANON, ccAsk, ccAsks, ccAskVote, CC_CITY_VIEWS, CC_ANON_ZONES,
} from '@/lib/creative';
import { WordsIsland, LabRoom, SurveyIsland } from './islands';
import { HALF_DRAWINGS, halfSvgUrl } from './halves';
import { Av, Board, Cloud, Pin, QuizPhoto, Ring, Shape, Skyline } from './ui';
import LiveScene from '@/app/components/scenes/LiveScene';
import { CC_SCENE } from '@/app/components/scenes/sceneArt';

const ms = (iso) => (iso ? Date.parse(iso) : 0);
const fmtClock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;

export default function CreativeCityPage() {
  const [room, setRoom] = useState('');
  const [token, setToken] = useState(null);
  const [st, setSt] = useState(null);
  const [view, setView] = useState('gate');
  const [offset, setOffset] = useState(0);
  const [booting, setBooting] = useState(true);
  const [initRoom, setInitRoom] = useState('');
  const [kicked, setKicked] = useState('');
  const [carry, setCarry] = useState(null); // { img, brand } tranh vẽ trên điện thoại mang sang Phòng Tranh
  const [linkZone, setLinkZone] = useState(null); // v68: khu trên link QR (?s=guess)
  const lastStation = useRef(null);

  // Khởi động: đọc mã phòng trên link, thử vào lại bằng vé đã lưu.
  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const r = normRoom(sp.get('r') || lastRoom());
    setInitRoom(r);
    if (r) {
      const z = sp.get('r') ? ccZone(sp.get('s')) : savedZone(r);
      if (sp.get('r')) saveZone(r, z);
      setLinkZone(z);
    }
    // v67: quét QR (link có ?r=) -> màn chiếu đếm "đã quét" ngay
    if (sp.get('r')) { const v = visitorId(); ccScan(r, v); ccAnnounce(r, { kind: 'scan', v }); }
    const t = r ? savedToken(r) : null;
    // v73: Đảo Câu Hỏi — quét QR là vào luôn, ẩn danh, không cần biệt danh
    const zAsk = sp.get('r') ? ccZone(sp.get('s')) : savedZone(r);
    if (!t && r && CC_ANON_ZONES.includes(zAsk)) { // v80: Đảo Phỏng Vấn cũng vào luôn
      ccJoin(r, CC_ANON, CC_COLORS[Math.floor(Math.random() * CC_COLORS.length)])
        .then((d) => { setRoom(d.room); setToken(d.token); })
        .catch(() => {})
        .finally(() => setBooting(false));
      return;
    }
    if (!t) { setBooting(false); return; }
    ccJoin(r, '', '', t)
      .then((d) => { setRoom(d.room); setToken(d.token); })
      .catch(() => forgetToken(r))
      .finally(() => setBooting(false));
  }, []);

  const refresh = useCallback(async () => {
    if (!room) return;
    try {
      const d = await ccState(room, token);
      setOffset(ms(d.now) - Date.now());
      if (token && !d.me) { // phòng vừa được làm mới
        forgetToken(room); setToken(null); setRoom(''); setSt(null);
        setKicked('Giáo viên vừa làm mới phòng. Em vào lại nhé.');
        return;
      }
      setSt(d);
    } catch (e) {
      if (String(e?.message || '').includes('room_not_found')) { forgetToken(room); setRoom(''); setToken(null); setSt(null); setKicked('Phòng này đã đóng.'); }
    }
  }, [room, token]);

  useEffect(() => {
    if (!room) return undefined;
    refresh();
    const id = setInterval(refresh, 2000);
    const ch = ccChannel(room, () => refresh());
    const onVis = () => { if (document.visibilityState === 'visible') refresh(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(id); ch.close(); document.removeEventListener('visibilitychange', onVis); };
  }, [room, refresh]);

  // v68: lớp theo khu -> chỉ ở trong khu đó (không đi theo trạm khác).
  const zone = ccZone(st?.zone) || linkZone;
  const views = zone ? CC_ZONE_VIEWS[zone] : CC_CITY_VIEWS;
  useEffect(() => { if (zone && !CC_ZONE_VIEWS[zone].includes(view)) setView(zone); }, [zone, view]);

  // Tự đi theo trạm giáo viên vừa mở (v73: cả lớp theo khu, nếu trạm đó thuộc khu — VD Xưởng Vẽ -> Phòng Tranh để bình chọn).
  useEffect(() => {
    if (!st) return;
    if (lastStation.current !== st.station) {
      lastStation.current = st.station;
      if (!zone || CC_ZONE_VIEWS[zone].includes(st.station)) {
        setView(st.station);
        if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, [st, zone]);
  // v73: giáo viên bấm giờ vẽ -> mọi điện thoại tự sang Xưởng Vẽ (khung vẽ tự mở toàn màn hình, xoay ngang)
  const drawKey = st?.draw?.started_at || '';
  const lastDraw = useRef(null);
  useEffect(() => {
    if (!st) return;
    if (lastDraw.current === null) { lastDraw.current = drawKey; return; }
    if (drawKey && drawKey !== lastDraw.current && views.includes('draw')) setView('draw');
    lastDraw.current = drawKey;
  }, [drawKey, st, views]);

  if (booting) return <main className="cc"><div className="cc-wrap" style={{ paddingTop: 80 }}><span className="cc-hint">Đang mở Creative City…</span></div></main>;
  if (!room || !token) {
    return <GateJoin initRoom={initRoom} zone={linkZone} notice={kicked} onJoined={(d) => { setKicked(''); setRoom(d.room); setToken(d.token); }} />;
  }

  const me = st?.me;
  return (
    <main className="cc">
      <header className="cc-head">
        <div className="cc-wrap">
          <div className="cc-head-row">
            <Link href="/?city=creative" className="cc-pill cc-brand" title="Về Creative City"><span className="material-symbols-outlined" style={{ fontSize: 16 }}>arrow_back</span><span className="cc-logo" />Creative City</Link>
            {me && (me.name === CC_ANON
              ? <span className="cc-me"><span className="material-symbols-outlined" style={{ fontSize: 18 }} aria-hidden="true">visibility_off</span>Ẩn danh</span>
              : <span className="cc-me"><Av name={me.name} color={me.color} /><span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 110 }}>{me.name}</span><b>{me.score}</b></span>)}
          </div>
          {zone && views.length === 1 && <div className="cc-zonebar" style={{ '--c': ccStation(zone).color }}><span className="material-symbols-outlined" aria-hidden="true">{ccStation(zone).icon}</span>{ccStation(zone).full}</div>}
          {views.length > 1 && <nav className="cc-rail" aria-label="Các trạm">
            {CC_STATIONS.filter((x) => views.includes(x.id)).map((s) => (
              <button key={s.id} type="button" className={`cc-chip${view === s.id ? ' on' : ''}`} onClick={() => { setView(s.id); window.scrollTo({ top: 0 }); }}>
                <span className="cc-dot" style={{ background: s.color }} />{s.name}{st?.station === s.id && <span className="live" title="Giáo viên đang mở trạm này" />}
              </button>
            ))}
          </nav>}
        </div>
      </header>
      <div className="cc-wrap">
        {!st ? <p className="cc-hint" style={{ paddingTop: 30 }}>Đang kết nối…</p> : (
          <>
            {CC_SCENE[view] && !(view === 'guess' && ['run', 'reveal'].includes(st.quiz?.phase)) && (
              <div style={{ paddingTop: 14 }}>
                <LiveScene key={view} id={CC_SCENE[view]} name={ccStation(view)?.full || ''}
                  data={view === 'gate' ? { pin: st.room, players: st.players } : view === 'plaza' ? { words: (st.words || []).slice(0, 15) } : undefined} />
              </div>
            )}
            {view === 'gate' && !zone && <GateHome st={st} />}
            {view === 'guess' && <Guess st={st} room={room} token={token} offset={offset} refresh={refresh} />}
            {view === 'draw' && <Draw st={st} room={room} token={token} offset={offset} refresh={refresh} onCarry={(c) => { setCarry(c); setView('wall'); window.scrollTo({ top: 0 }); }} onSubmitted={() => { if (views.includes('wall')) { setView('wall'); window.scrollTo({ top: 0 }); } }} />}
            {view === 'wall' && <Wall st={st} room={room} token={token} refresh={refresh} carry={carry} clearCarry={() => setCarry(null)} goDraw={() => setView('draw')} canDraw={views.includes('draw')} />}
            {view === 'plaza' && <Plaza st={st} room={room} token={token} refresh={refresh} />}
            {view === 'ask' && <Ask room={room} token={token} />}
            {view === 'words' && <WordsIsland room={room} token={token} />}
            {view === 'lab' && <LabRoom room={room} token={token} />}
            {view === 'survey' && <SurveyIsland room={room} token={token} />}
          </>
        )}
      </div>
    </main>
  );
}

function SecHead({ id, sub }) {
  const s = CC_STATIONS.find((x) => x.id === id);
  return (
    <div className="cc-sec-head">
      <div className="cc-ico" style={{ background: `${s.color}1f`, color: s.color }}><span className="material-symbols-outlined">{s.icon}</span></div>
      <div><h2>{s.full}</h2><small>{sub}</small></div>
    </div>
  );
}

/* ------------------------------------------------------------------ vào phòng */
function GateJoin({ initRoom, zone, notice, onJoined }) {
  const { user } = useAuth();
  const isAdmin = (user?.email || '').toLowerCase() === CC_ADMIN_EMAIL;
  const [code, setCode] = useState(initRoom || '');
  const [name, setName] = useState('');
  const [color, setColor] = useState(CC_COLORS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const anon = CC_ANON_ZONES.includes(zone) && !!initRoom;
  const submit = async (e) => {
    e.preventDefault();
    if (!normRoom(code)) { setErr('Nhập mã PIN trên màn chiếu nhé.'); return; }
    if (!anon && !name.trim()) { setErr('Nhập biệt danh để vào thành phố.'); return; }
    setBusy(true); setErr('');
    const nm = anon ? CC_ANON : name.trim();
    try { const d = await ccJoin(normRoom(code), nm, color); if (!anon) ccAnnounce(d.room, { kind: 'join', name: nm, color }); onJoined(d); } catch (ex) { setErr(ccError(ex)); } finally { setBusy(false); }
  };
  return (
    <main className="cc">
      <section className="cc-hero">
        <div className="cc-stars" />
        <div className="cc-wrap cc-hero-in">
          <Link href="/?city=creative" className="cc-pill cc-backlink" style={{ marginBottom: 12 }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>arrow_back</span>Creative City</Link>
          <div className="cc-title">
            <span className="cc-label">Knoworld · Thành phố sáng tạo</span>
            <h1>Creative <em>City</em></h1>
            <p>Cùng một vật, mỗi người một góc nhìn. Nhập mã phòng và biệt danh là vào được, không cần tài khoản.</p>
          </div>
        </div>
        <Skyline />
      </section>
      <div className="cc-wrap" style={{ paddingTop: 18 }}>
        <form className="cc-glass cc-card" onSubmit={submit}>
          {notice && <div className="cc-result wait">{notice}</div>}
          {zone && initRoom && <div className="cc-zonebar" style={{ '--c': ccStation(zone).color }}><span className="material-symbols-outlined" aria-hidden="true">{ccStation(zone).icon}</span>Em đang vào {ccStation(zone).full}</div>}
          <div className="cc-field"><label htmlFor="cc-room">Mã PIN của lớp</label><input id="cc-room" className="cc-input" style={{ fontFamily: 'var(--display)', fontSize: 18, letterSpacing: '.08em' }} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" placeholder="VD: 482915" /></div>
          {anon && zone === 'survey' ? <p className="cc-hint" style={{ margin: 0 }}>Không cần tên hay tài khoản. Bấm nút dưới để mở phiếu khảo sát.</p> : anon ? <p className="cc-hint" style={{ margin: 0 }}>Đảo Câu Hỏi không cần biệt danh. Màn chiếu không hiện tên; em tự chọn ghi họ tên hay gửi ẩn danh khi đặt câu hỏi.</p> : <>
          <div className="cc-field"><label htmlFor="cc-nick">Biệt danh</label><input id="cc-nick" className="cc-input" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} autoComplete="off" placeholder="VD: Minh Anh 11A2" /></div>
          <div className="cc-field">
            <label>Màu cư dân</label>
            <div className="cc-avs">
              {CC_COLORS.map((c) => (
                <button key={c} type="button" className={`cc-avbtn${color === c ? ' on' : ''}`} onClick={() => setColor(c)} aria-label={`Chọn màu ${c}`} aria-pressed={color === c}>
                  <span style={{ background: c }}>{name.trim() ? name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase() : '?'}</span>
                </button>
              ))}
            </div>
          </div></>}
          <button className="cc-btn" type="submit" disabled={busy}>{busy ? 'Đang vào…' : anon ? (zone === 'survey' ? 'Mở phiếu khảo sát' : 'Vào Đảo Câu Hỏi') : zone === 'lab' ? 'Xuống Tầng Thí Nghiệm' : 'Vào thành phố'}</button>
          {err && <span className="cc-err">{err}</span>}
        </form>
        {isAdmin && (
          <div className="cc-glass cc-card" style={{ marginTop: 14, borderStyle: 'dashed', borderColor: 'rgba(255,210,122,.45)' }}>
            <span className="cc-label" style={{ color: 'var(--gold)' }}>Giáo viên</span>
            <p style={{ margin: 0, color: 'var(--soft)' }}>Tạo lớp mới để nhận mã PIN và mã QR cho học sinh, giống Kahoot.</p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Link className="cc-btn gold" href="/creative/host?new=1">Tạo lớp mới</Link>
              <Link className="cc-btn ghost" href="/creative/host">Mở màn chiếu</Link>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

function GateHome({ st }) {
  return (
    <section className="cc-sec">
      <SecHead id="gate" sub={`${st.title} · ${st.players} cư dân đang trong phòng`} />
      <div className="cc-glass cc-card">
        <span className="cc-label">Em đã vào lớp {st.room}</span>
        <p style={{ margin: 0, color: 'var(--soft)' }}>Điện thoại sẽ tự chuyển tới trạm giáo viên đang mở. Chấm đỏ trên thanh trạm cho biết trạm đang diễn ra.</p>
      </div>
      {st.menti_code && (
        <div className="cc-menti" style={{ marginTop: 14 }}>
          <span className="cc-label" style={{ color: 'var(--cyan)' }}>Khởi động · Mentimeter</span>
          <span className="cc-hint">Vào menti.com và nhập mã</span>
          <span className="code">{st.menti_code}</span>
          <a className="cc-btn ghost" href={`https://www.menti.com/${String(st.menti_code).replace(/\s+/g, '')}`} target="_blank" rel="noopener noreferrer" style={{ textDecoration: 'none' }}>Mở Mentimeter ↗</a>
        </div>
      )}
      <div style={{ display: 'grid', gap: 8, marginTop: 14 }}>
        {CC_STATIONS.slice(1).filter((s) => !s.zoneOnly).map((s, i) => (
          <div key={s.id} className="cc-glass" style={{ padding: 12, display: 'flex', gap: 10, alignItems: 'center' }}>
            <span className="cc-dot" style={{ background: s.color }} /><b style={{ fontFamily: 'var(--display)' }}>{i + 1}. {s.full}</b>
          </div>
        ))}
      </div>
      <Link href="/?city=creative" className="cc-btn ghost cc-backlink" style={{ marginTop: 14 }}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>arrow_back</span>Về Creative City</Link>
    </section>
  );
}

/* ------------------------------------------------------------------ Ảnh Lạ */
function useNow(active) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return undefined;
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, [active]);
  return now;
}

function Guess({ st, room, token, offset, refresh }) {
  const q = st.quiz;
  const [picked, setPicked] = useState(null); // { index, choice }
  const [err, setErr] = useState('');
  const running = q?.phase === 'run';
  const now = useNow(running);
  useEffect(() => { setErr(''); }, [q?.index, q?.phase]);

  if (!q) return <section className="cc-sec"><SecHead id="guess" sub="Xem ảnh, chọn 1 trong 4 đáp án." /><div className="cc-empty">Chưa có câu hỏi nào.</div></section>;

  const mineChoice = q.mine?.choice ?? (picked && picked.index === q.index ? picked.choice : null);
  const left = running ? q.seconds - (now + offset - ms(q.started_at)) / 1000 : 0;
  const answer = async (i) => {
    if (mineChoice != null || left <= 0) return;
    setPicked({ index: q.index, choice: i }); setErr('');
    try { await ccAnswer(room, token, i); refresh(); } catch (e) { setErr(ccError(e)); }
  };
  const head = <SecHead id="guess" sub="Xem ảnh, chọn 1 trong 4 đáp án. Đúng và nhanh thì nhiều điểm." />;

  if (q.phase === 'idle') {
    return (
      <section className="cc-sec">{head}
        <div className="cc-wait"><span className="cc-pulse" /><span className="big">Câu {q.index + 1}/{q.total} sắp bắt đầu</span><span className="cc-hint">Nhìn lên màn chiếu và chuẩn bị nhé.</span></div>
      </section>
    );
  }
  if (q.phase === 'board') {
    return (
      <section className="cc-sec">{head}
        <div className="cc-glass cc-card">
          <span className="cc-label">Bảng điểm sau câu {q.index + 1}</span>
          <Board rows={st.top} meName={st.me?.name} />
          {st.me && <span className="cc-hint">Em đang hạng <b style={{ color: 'var(--gold)' }}>{st.me.rank}</b> với {st.me.score} điểm.</span>}
        </div>
      </section>
    );
  }
  const reveal = q.phase === 'reveal';
  const total = (q.dist || []).reduce((a, b) => a + b, 0);
  return (
    <section className="cc-sec">{head}
      <div className="cc-hint" style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>Câu {q.index + 1}/{q.total}</span><span>{q.answered}/{st.players} đã trả lời</span></div>
      <QuizPhoto q={q} uid={`p${q.index}`} full={reveal}>{running && <Ring left={left} total={q.seconds} />}</QuizPhoto>
      <p className="cc-q">{q.question}</p>
      <div className="cc-tiles">
        {(q.opts || []).map((o, i) => {
          const cls = ['cc-tile', `cc-t${i}`];
          if (reveal && i !== q.ok) cls.push('dim');
          if (!reveal && mineChoice != null && i !== mineChoice) cls.push('dim');
          if (mineChoice === i) cls.push('chosen');
          return (
            <button key={i} type="button" className={cls.join(' ')} disabled={reveal || mineChoice != null || left <= 0} onClick={() => answer(i)}>
              <Shape i={i} /><span>{o}</span>
              {reveal && i === q.ok && <span className="tick">✓</span>}
              {reveal && i !== q.ok && total > 0 && <span className="cnt">{q.dist[i]}</span>}
            </button>
          );
        })}
      </div>
      {running && mineChoice != null && <div className="cc-result wait"><span>Đã chọn. Hết giờ sẽ hiện đáp án…</span></div>}
      {running && mineChoice == null && left <= 0 && <div className="cc-result bad"><span>Hết giờ!</span></div>}
      {reveal && (
        q.mine
          ? <div className={`cc-result ${q.mine.correct ? 'ok' : 'bad'}`}><span>{q.mine.correct ? 'Chính xác!' : 'Chưa đúng rồi'}</span><b>+{q.mine.points}</b></div>
          : <div className="cc-result bad"><span>Em chưa trả lời câu này</span><b>+0</b></div>
      )}
      {err && <p className="cc-err">{err}</p>}
    </section>
  );
}

/* ------------------------------------------------------------------ Xưởng Vẽ */
// v73: GIÁO VIÊN BỐC ĐỀ CHUNG — cả lớp cùng một đề. Giáo viên bấm giờ -> khung vẽ tự mở toàn màn hình, xoay ngang;
// có đồng hồ + nút Nộp bài; hết giờ tranh tự nộp sang Phòng Tranh rồi cả lớp vào bình chọn.
// v87: nộp là lên Phòng Tranh ngay (không chờ duyệt, thầy vẫn ẩn được). Xưởng Vẽ có kệ "Tranh của lớp" để xem lại.
function Draw({ st, room, token, offset, refresh, onCarry, onSubmitted }) {
  const [mode, setMode] = useState('main');
  return (
    <section className="cc-sec">
      <SecHead id="draw" sub="Cả lớp vẽ cùng một đề do giáo viên bốc. Hết giờ tranh tự nộp." />
      <div className="cc-seg" role="tablist" aria-label="Trò vẽ">
        <button type="button" className={mode === 'main' ? 'on' : ''} onClick={() => setMode('main')}>🎨 Đề chung của lớp</button>
        <button type="button" className={mode === 'half' ? 'on' : ''} onClick={() => setMode('half')}>⚡ Vẽ tiếp 30s</button>
      </div>
      {mode === 'half'
        ? <HalfDraw onDone={onCarry} />
        : <SharedDraw st={st} room={room} token={token} offset={offset} refresh={refresh} onSubmitted={onSubmitted} />}
      <DrawShelf room={room} token={token} onWall={onSubmitted} />
    </section>
  );
}

const subKey = (room, at) => `cc_sub_${room}_${at}`;
function SharedDraw({ st, room, token, offset, refresh, onSubmitted }) {
  const d0 = st.draw || {};
  const d = { ...d0, item: d0.item || d0.brand || null }; // v79: đề thầy tự ghi (không có trong danh sách đề)
  const started = ms(d.started_at);
  const deadlineLocal = started ? started + d.minutes * 60000 - offset : null; // giờ máy chủ -> giờ máy em
  const now = useNow(!!started);
  const leftS = started ? (deadlineLocal - now) / 1000 : null;
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [blank, setBlank] = useState(false);
  useEffect(() => {
    setErr(''); setBlank(false);
    try { setSent(!!(d.started_at && localStorage.getItem(subKey(room, d.started_at)))); } catch { setSent(false); }
  }, [room, d.started_at]);

  const submit = async (img, auto) => {
    if (sent || busy) return;
    if (!img) { if (auto) setBlank(true); return; }
    setBusy(true); setErr('');
    try {
      await ccSubmitArt(room, token, img, { title: '', caption: auto ? 'Tự nộp khi hết giờ' : '', brand: d.brand || 'Đề chung' });
      try { localStorage.setItem(subKey(room, d.started_at), '1'); } catch { /* ignore */ }
      setSent(true); refresh();
      setTimeout(() => onSubmitted && onSubmitted(), 1600);
    } catch (e) { setErr(ccError(e)); } finally { setBusy(false); }
  };

  if (!d.item) {
    return (
      <div className="cc-wait">
        <span className="cc-pulse" /><span className="big">Chờ giáo viên bốc đề…</span>
        <span className="cc-hint">Cả lớp sẽ vẽ chung một đề. Chuẩn bị xoay ngang điện thoại nhé!</span>
      </div>
    );
  }
  const brief = (
    <div className="cc-brief">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span className="cc-label" style={{ color: 'var(--pink)' }}>Đề chung của cả lớp</span>
        <span className={`cc-clock${leftS != null && leftS > 0 && leftS <= 15 ? ' hot' : ''}`}>{leftS == null ? 'Chờ bấm giờ' : leftS > 0 ? fmtClock(leftS) : 'Hết giờ'}</span>
      </div>
      <div className="cc-brief-main">{d.item}</div>
      <div className="cc-rule"><b>Luật:</b> không cần vẽ đẹp, cần vẽ lạ! Thêm một chi tiết bất ngờ mà chỉ em nghĩ ra. Chụm 2 ngón để phóng to khung vẽ.</div>
    </div>
  );
  if (sent) {
    return (
      <div style={{ display: 'grid', gap: 12 }}>
        {brief}
        <div className="cc-result ok"><span>Đã nộp tranh! Tranh của em đã lên Phòng Tranh, cả lớp xem và thả tim được ngay.</span></div>
        <button type="button" className="cc-btn" onClick={() => onSubmitted && onSubmitted()}>Tới Phòng Tranh</button>
      </div>
    );
  }
  if (!started) {
    return (
      <div style={{ display: 'grid', gap: 12 }}>
        {brief}
        <div className="cc-wait"><span className="cc-rotate-ico big" aria-hidden="true">📱</span><span className="big">Xoay ngang điện thoại</span><span className="cc-hint">Giáo viên bấm giờ là khung vẽ tự mở toàn màn hình.</span></div>
      </div>
    );
  }
  const over = leftS <= 0;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {brief}
      {over && blank && <div className="cc-result bad"><span>Hết giờ — khung vẽ còn trống nên chưa nộp.</span></div>}
      {err && <p className="cc-err">{err}</p>}
      <DrawPad key={d.started_at} fluid autoFull={!over} deadline={deadlineLocal} disabled={over || busy}
        blockMsg={over ? 'Hết giờ rồi!' : ''}
        doneLabel={busy ? 'Đang nộp…' : 'Nộp bài'} onDone={(img) => submit(img, false)} onTimeUp={(img) => submit(img, true)}
        head={<><span className="cc-label" style={{ color: 'var(--pink)' }}>Đề</span><b>{d.item}</b><span className={`cc-clock${!over && leftS <= 15 ? ' hot' : ''}`}>{over ? 'Hết giờ' : fmtClock(leftS)}</span></>} />
    </div>
  );
}

// v87: KỆ TRANH TRONG XƯỞNG VẼ — tranh đã nộp vẫn xem được ngay trong Xưởng Vẽ (tranh của em đứng đầu).
function DrawShelf({ room, token, onWall }) {
  const [list, setList] = useState(null);
  const [open, setOpen] = useState(null);
  const load = useCallback(async () => { try { setList(await ccWall(room, token)); } catch { /* giữ danh sách cũ */ } }, [room, token]);
  useEffect(() => { load(); const id = setInterval(load, 6000); return () => clearInterval(id); }, [load]);
  const heart = async (a) => {
    setList((xs) => xs.map((x) => (x.id === a.id ? { ...x, liked: !x.liked, hearts: x.hearts + (x.liked ? -1 : 1) } : x)));
    try { const r = await ccHeart(room, token, a.id); setList((xs) => xs.map((x) => (x.id === a.id ? { ...x, liked: r.liked, hearts: r.hearts } : x))); } catch { load(); }
  };
  if (!list || !list.length) return null;
  const mine = list.filter((a) => a.mine), rest = list.filter((a) => !a.mine);
  const shown = [...mine, ...rest].slice(0, 12);
  return (
    <div style={{ display: 'grid', gap: 10, marginTop: 18 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span className="cc-label">Tranh của lớp · {list.length}{mine.length ? ` · em đã nộp ${mine.length}` : ''}</span>
        {onWall && <button type="button" className="cc-btn ghost sm" style={{ marginLeft: 'auto' }} onClick={onWall}>Mở Phòng Tranh ›</button>}
      </div>
      <div className="cc-masonry">{shown.map((a) => <Pin key={a.id} a={a} onOpen={setOpen} onHeart={heart} />)}</div>
      {open && <Zoom a={list.find((x) => x.id === open.id) || open} onClose={() => setOpen(null)} onHeart={open.pending ? null : heart} />}
    </div>
  );
}

// v68: VẼ TIẾP 30 GIÂY — khung vẽ có sẵn nửa bức tranh (nửa con ngựa, nửa ấm trà…),
// em vẽ nốt nửa còn lại thành một thứ thật lạ (nửa ngựa nửa cọp?). Hết 30 giây là khoá bút.
const HALF_SECONDS = 30;
function HalfDraw({ onDone }) {
  const [idx, setIdx] = useState(() => Math.floor(Math.random() * HALF_DRAWINGS.length));
  const [startAt, setStartAt] = useState(null);
  const [round, setRound] = useState(0);
  const now = useNow(startAt != null);
  const left = startAt == null ? HALF_SECONDS : Math.max(0, HALF_SECONDS - (now - startAt) / 1000);
  const running = startAt != null && left > 0;
  const over = startAt != null && left <= 0;
  const h = HALF_DRAWINGS[idx];
  const bg = useMemo(() => halfSvgUrl(h), [h]);
  const next = () => { setIdx((i) => (i + 1 + Math.floor(Math.random() * (HALF_DRAWINGS.length - 1))) % HALF_DRAWINGS.length); setStartAt(null); setRound((r) => r + 1); };
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="cc-brief cc-half-brief">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="cc-label" style={{ color: 'var(--pink)' }}>⚡ Vẽ tiếp · {HALF_SECONDS} giây</span>
          <span className={`cc-clock${running && left <= 10 ? ' hot' : ''}`}>{over ? 'Hết giờ!' : `0:${String(Math.ceil(left)).padStart(2, '0')}`}</span>
        </div>
        {running && <div className="cc-half-bar"><i style={{ width: `${(left / HALF_SECONDS) * 100}%` }} /></div>}
      </div>
      <DrawPad key={`${idx}-${round}`} bg={bg} disabled={!running} blockMsg={over ? 'Hết 30 giây rồi! Mang tranh sang Phòng Tranh hoặc thử hình khác.' : 'Bấm Bắt đầu 30 giây rồi vẽ nhé.'}
        head={<><span className="cc-label" style={{ color: 'var(--pink)' }}>⚡ Vẽ tiếp</span><span className={`cc-clock${running && left <= 10 ? ' hot' : ''}`}>{over ? 'Hết giờ!' : `0:${String(Math.ceil(left)).padStart(2, '0')}`}</span></>}
        doneLabel="Mang sang Phòng Tranh" onDone={(img) => onDone({ img, brand: 'Vẽ tiếp 30s' })}
        top={startAt == null && (
          <div className="cc-half-start">
            <button type="button" className="cc-btn" onClick={() => setStartAt(Date.now())}>▶ Bắt đầu 30 giây</button>
            <button type="button" className="cc-btn ghost sm" onClick={next}>🔀 Hình khác</button>
          </div>
        )} />
      {over && <button type="button" className="cc-btn ghost" onClick={next}>Chơi lượt mới với hình khác</button>}
    </div>
  );
}


const PEN = ['#1b1540', '#e3262f', '#ffb020', '#2fbf8f', '#1f6fd6', '#8d7fff', '#8b5a3c', '#ffffff'];
// v69: khung vẽ có độ phân giải cố định (xoay máy không mất nét).
// v73: chế độ toàn màn hình NGANG: khung vẽ chiếm trọn màn hình, công cụ nằm một hàng ở dưới;
// chụm 2 ngón (hoặc lăn chuột) để phóng to / thu nhỏ và kéo khung vẽ; khung "fluid" tự theo tỉ lệ màn hình
// trước khi bắt đầu vẽ. Có hạn giờ (deadline): hết giờ tự gọi onTimeUp với tranh hiện tại.
const PAD_W = 960, PAD_H = 720;
const FLUID_W = 1600;
function useLandscape() {
  const [land, setLand] = useState(true);
  useEffect(() => {
    const q = () => setLand(window.innerWidth >= window.innerHeight);
    q(); window.addEventListener('resize', q); window.addEventListener('orientationchange', q);
    return () => { window.removeEventListener('resize', q); window.removeEventListener('orientationchange', q); };
  }, []);
  return land;
}
const ZMAX = 4;
function DrawPad({ disabled, blockMsg, onDone, onTimeUp, bg = null, top = null, head = null, doneLabel = 'Xong, mang sang Phòng Tranh', autoFull = false, deadline = null, fluid = false }) {
  const ref = useRef(null);
  const boxRef = useRef(null);
  const padRef = useRef(null);
  const s = useRef({ color: PEN[0], size: 7, erase: false, down: false, last: null, hist: [], drew: false, bgImg: null, w: PAD_W, h: PAD_H });
  const ptrs = useRef(new Map());
  const pinch = useRef(null);
  const z = useRef({ k: 1, x: 0, y: 0 });
  const [zk, setZk] = useState(1);
  const [, force] = useState(0);
  const [msg, setMsg] = useState('');
  const [full, setFull] = useState(autoFull);
  const land = useLandscape();
  // v70: điện thoại đang dọc (thường do bật khoá xoay) -> tự quay khung vẽ 90°, học sinh cầm ngang là vẽ được
  const rot = full && !land;
  const rotRef = useRef(false); rotRef.current = rot;
  const disRef = useRef(disabled); disRef.current = disabled;
  const [touchDev, setTouchDev] = useState(false);
  useEffect(() => { setTouchDev(matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 || 'ontouchstart' in window); }, []);

  const paintBg = useCallback(() => {
    const c = ref.current; if (!c) return;
    const x = c.getContext('2d');
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#fbfaff'; x.fillRect(0, 0, c.width, c.height);
    if (s.current.bgImg) x.drawImage(s.current.bgImg, 0, 0, c.width, c.height);
    x.restore();
  }, []);
  const initCanvas = useCallback((w, h) => {
    const c = ref.current; c.width = w; c.height = h; s.current.w = w; s.current.h = h; s.current.hist = [];
    const x = c.getContext('2d'); x.lineCap = 'round'; x.lineJoin = 'round';
    paintBg();
  }, [paintBg]);
  useEffect(() => {
    initCanvas(fluid ? FLUID_W : PAD_W, fluid ? Math.round(FLUID_W * 3 / 4) : PAD_H);
    if (bg) { const im = new Image(); im.onload = () => { s.current.bgImg = im; paintBg(); }; im.src = bg; }
  }, [bg, fluid, initCanvas, paintBg]);

  const applyZoom = useCallback(() => {
    const p = padRef.current; if (!p) return;
    const { k, x, y } = z.current;
    p.style.transform = k === 1 ? '' : `translate(${x}px, ${y}px) scale(${k})`;
    setZk(Math.round(k * 10) / 10);
  }, []);
  const resetZoom = useCallback(() => { z.current = { k: 1, x: 0, y: 0 }; applyZoom(); }, [applyZoom]);

  // canvas luôn vừa khung chứa; khung "fluid" chưa vẽ gì thì đổi tỉ lệ theo màn hình (4:3 … 2.8:1)
  useEffect(() => {
    const box = boxRef.current; if (!box) return undefined;
    const fit = () => {
      if (!ref.current || !boxRef.current) return;
      const bw = box.clientWidth, bh = full ? box.clientHeight : 0;
      if (fluid && !s.current.drew && full && bw > 0 && bh > 0) {
        const want = Math.min(3.2, Math.max(1, bw / bh)); // v74: khung trắng tràn đúng tỉ lệ màn hình
        const cur = s.current.w / s.current.h;
        if (Math.abs(want - cur) / cur > 0.03) initCanvas(FLUID_W, Math.round(FLUID_W / want));
      }
      const ar = s.current.w / s.current.h;
      const cw = Math.min(bw, bh ? bh * ar : Infinity);
      ref.current.style.width = `${Math.floor(cw)}px`; ref.current.style.height = `${Math.floor(cw / ar)}px`;
      resetZoom();
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(box);
    return () => ro.disconnect();
  }, [full, fluid, initCanvas, resetZoom]);
  useEffect(() => { if (!disabled) setMsg(''); }, [disabled]);
  useEffect(() => {
    if (!full) return undefined;
    const k = (e) => { if (e.key === 'Escape') exitFull(); };
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [full]); // eslint-disable-line react-hooks/exhaustive-deps

  const goNative = async () => {
    try { if (touchDev && document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen(); } catch { /* iPhone không hỗ trợ */ }
    try { await screen.orientation?.lock?.('landscape'); } catch { /* không khoá được thì khung tự quay 90° */ }
  };
  const enterFull = async () => { setFull(true); goNative(); };
  const exitFull = () => {
    setFull(false);
    try { screen.orientation?.unlock?.(); } catch { /* ignore */ }
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch { /* ignore */ }
  };

  // hạn giờ: hết giờ -> tự nộp tranh hiện tại (khung trống thì báo null)
  const timeUpRef = useRef(onTimeUp); timeUpRef.current = onTimeUp;
  const firedRef = useRef(false);
  useEffect(() => {
    if (!deadline) return undefined;
    firedRef.current = false;
    const id = setInterval(() => {
      if (firedRef.current || Date.now() < deadline) return;
      firedRef.current = true; s.current.down = false;
      const img = s.current.drew ? ref.current.toDataURL('image/png') : null;
      exitFull();
      timeUpRef.current && timeUpRef.current(img);
    }, 250);
    return () => clearInterval(id);
  }, [deadline]); // eslint-disable-line react-hooks/exhaustive-deps

  const ctx = () => ref.current.getContext('2d');
  // điểm ảnh canvas / px màn hình (khi khung đang quay 90° thì cạnh ngang của canvas nằm dọc màn hình)
  const scale = () => { const r = ref.current.getBoundingClientRect(); return s.current.w / (rotRef.current ? r.height : r.width); };
  const pos = (e) => {
    const r = ref.current.getBoundingClientRect();
    if (rotRef.current) { const k = s.current.w / r.height; return [(e.clientY - r.top) * k, (r.right - e.clientX) * k]; }
    const k = s.current.w / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k];
  };
  // toạ độ trong khung chứa (chưa phóng), tính cả khi khung đang quay 90°
  const loc = (cx, cy) => {
    const r = boxRef.current.getBoundingClientRect();
    return rotRef.current ? [cy - r.top, r.right - cx] : [cx - r.left, cy - r.top];
  };
  const padOff = () => { const p = padRef.current; return [p.offsetLeft, p.offsetTop, p.offsetWidth, p.offsetHeight]; };
  const zoomAt = (k, mx, my, from = z.current, m0 = [mx, my]) => {
    const [ox, oy, pw, ph] = padOff();
    k = Math.min(ZMAX, Math.max(1, k));
    const cx = (m0[0] - ox - from.x) / from.k, cy = (m0[1] - oy - from.y) / from.k;
    let x = mx - ox - k * cx, y = my - oy - k * cy;
    x = Math.min(0, Math.max(pw * (1 - k), x)); y = Math.min(0, Math.max(ph * (1 - k), y));
    z.current = { k, x, y }; applyZoom();
  };
  const zoomBtn = (f) => { const [ox, oy, pw, ph] = padOff(); zoomAt(z.current.k * f, ox + pw / 2, oy + ph / 2); };

  const ink = () => (s.current.erase ? '#fbfaff' : s.current.color);
  const wid = () => (s.current.erase ? s.current.size * 2.5 : s.current.size) * scale();
  const snap = () => { try { s.current.hist.push(ctx().getImageData(0, 0, s.current.w, s.current.h)); if (s.current.hist.length > 12) s.current.hist.shift(); } catch { /* ignore */ } };
  const startPinch = () => {
    const [a, b] = [...ptrs.current.values()];
    const la = loc(a[0], a[1]), lb = loc(b[0], b[1]);
    pinch.current = { d0: Math.hypot(la[0] - lb[0], la[1] - lb[1]) || 1, m0: [(la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2], from: { ...z.current } };
  };
  const down = (e) => {
    ref.current.setPointerCapture?.(e.pointerId);
    ptrs.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (full && touchDev && !document.fullscreenElement) goNative();
    if (ptrs.current.size === 2) {
      // ngón thứ hai chạm -> huỷ nét vừa bắt đầu, chuyển sang phóng to / kéo
      if (s.current.down) { s.current.down = false; s.current.drew = s.current.drewBefore; const h = s.current.hist.pop(); if (h) ctx().putImageData(h, 0, 0); }
      startPinch(); return;
    }
    if (ptrs.current.size > 2) return;
    if (disRef.current) { setMsg(blockMsg || ''); return; }
    if (ref.current.width !== s.current.w || ref.current.height !== s.current.h) initCanvas(s.current.w, s.current.h);
    s.current.down = true; snap(); s.current.drewBefore = s.current.drew; s.current.drew = true;
    const p = pos(e); s.current.last = p; const x = ctx(); x.fillStyle = ink(); x.beginPath(); x.arc(p[0], p[1], wid() / 2, 0, 7); x.fill();
  };
  const move = (e) => {
    if (ptrs.current.has(e.pointerId)) ptrs.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch.current && ptrs.current.size >= 2) {
      const [a, b] = [...ptrs.current.values()];
      const la = loc(a[0], a[1]), lb = loc(b[0], b[1]);
      const d = Math.hypot(la[0] - lb[0], la[1] - lb[1]);
      const pc = pinch.current;
      zoomAt(pc.from.k * (d / pc.d0), (la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2, pc.from, pc.m0);
      return;
    }
    if (!s.current.down) return;
    if (disRef.current) { s.current.down = false; return; }
    const p = pos(e); const x = ctx(); x.strokeStyle = ink(); x.lineWidth = wid(); x.beginPath(); x.moveTo(...s.current.last); x.lineTo(...p); x.stroke(); s.current.last = p;
  };
  const up = (e) => {
    ptrs.current.delete(e.pointerId);
    if (ptrs.current.size < 2) pinch.current = null;
    if (ptrs.current.size === 0) s.current.down = false;
  };
  const wheel = (e) => {
    if (!full) return;
    e.preventDefault();
    const [mx, my] = loc(e.clientX, e.clientY);
    zoomAt(z.current.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15), mx, my);
  };
  useEffect(() => {
    const c = ref.current; if (!c) return undefined;
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }); // gắn lại mỗi lần vẽ để dùng đúng trạng thái full

  const set = (k, v) => { s.current[k] = v; if (k === 'color') s.current.erase = false; force((n) => n + 1); };
  const done = () => { if (!s.current.drew) { setMsg('Khung vẽ còn trống.'); return; } exitFull(); onDone(ref.current.toDataURL('image/png')); };
  const tools = (
    <>
      <div className="cc-tools cc-colors">
        {PEN.map((c) => <button key={c} type="button" className={`cc-sw${s.current.color === c && !s.current.erase ? ' on' : ''}`} style={{ background: c }} onClick={() => set('color', c)} aria-label={`Màu ${c}`} />)}
      </div>
      <div className="cc-tools">
        {[[3, 'Mảnh'], [7, 'Vừa'], [16, 'Đậm']].map(([v, l]) => <button key={v} type="button" className={`cc-tool${s.current.size === v && !s.current.erase ? ' on' : ''}`} onClick={() => { set('size', v); set('erase', false); }}>{l}</button>)}
        <button type="button" className={`cc-tool${s.current.erase ? ' on' : ''}`} onClick={() => set('erase', !s.current.erase)}>Tẩy</button>
        <button type="button" className="cc-tool" disabled={disabled && !!bg} onClick={() => { const h = s.current.hist.pop(); if (h) ctx().putImageData(h, 0, 0); }}>Hoàn tác</button>
        <button type="button" className="cc-tool" disabled={disabled && !!bg} onClick={() => { snap(); paintBg(); }}>Xoá</button>
      </div>
    </>
  );
  // v74: toàn màn hình kiểu app vẽ — khung trắng tràn hết màn hình, công cụ nổi đè lên (thanh dọc bên trái + nút góc trên)
  const undo = () => { const h = s.current.hist.pop(); if (h) ctx().putImageData(h, 0, 0); };
  const sideTools = (
    <div className="cc-fs-side" onPointerDown={(e) => e.stopPropagation()}>
      <div className="cc-fs-colors">
        {PEN.map((c) => <button key={c} type="button" className={`cc-sw${s.current.color === c && !s.current.erase ? ' on' : ''}`} style={{ background: c }} onClick={() => set('color', c)} aria-label={`Màu ${c}`} />)}
      </div>
      <i className="cc-fs-sep" />
      <div className="cc-fs-grid">
        {[[3, 6], [7, 10], [16, 16]].map(([v, d]) => (
          <button key={v} type="button" className={`cc-fs-btn${s.current.size === v && !s.current.erase ? ' on' : ''}`} onClick={() => { set('size', v); set('erase', false); }} aria-label={`Nét ${v}`}>
            <span className="dot" style={{ width: d, height: d, background: s.current.erase ? '#fff' : s.current.color }} />
          </button>
        ))}
        <button type="button" className={`cc-fs-btn${s.current.erase ? ' on' : ''}`} onClick={() => set('erase', !s.current.erase)} aria-label="Tẩy" title="Tẩy"><span className="material-symbols-outlined">ink_eraser</span></button>
        <button type="button" className="cc-fs-btn" disabled={disabled && !!bg} onClick={undo} aria-label="Hoàn tác" title="Hoàn tác"><span className="material-symbols-outlined">undo</span></button>
        <button type="button" className="cc-fs-btn" disabled={disabled && !!bg} onClick={() => { snap(); paintBg(); }} aria-label="Xoá hết" title="Xoá hết"><span className="material-symbols-outlined">delete</span></button>
      </div>
      <i className="cc-fs-sep" />
      <div className="cc-fs-grid">
        <button type="button" className="cc-fs-btn" onClick={() => zoomBtn(1.4)} disabled={zk >= ZMAX} aria-label="Phóng to"><span className="material-symbols-outlined">zoom_in</span></button>
        <button type="button" className="cc-fs-btn" onClick={() => zoomBtn(1 / 1.4)} disabled={zk <= 1} aria-label="Thu nhỏ"><span className="material-symbols-outlined">zoom_out</span></button>
      </div>
      {zk > 1 && <button type="button" className="cc-fs-zk" onClick={resetZoom} title="Về 100%">{Math.round(zk * 100)}%</button>}
    </div>
  );
  const box = (
    <div className="cc-padbox" ref={boxRef}>
      <div className="cc-pad" ref={padRef} style={{ position: 'relative', transformOrigin: '0 0' }}>
        <canvas ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Khung vẽ" />
        {top && <div className="cc-pad-over">{top}</div>}
      </div>
    </div>
  );
  // v75: MỘT cây DOM duy nhất cho cả 2 chế độ — khung vẽ (canvas) giữ nguyên khi bật/tắt toàn màn hình.
  // (Trước đây đổi chế độ là React tạo canvas mới 300×150 chưa khởi tạo -> bấm vẽ không ra nét, phải thoát ra vào lại.)
  return (
    <div className={full ? `cc-padfull fs${rot ? ' rot' : ''}` : 'cc-padinline'}>
      {!full && touchDev && !land ? (
        <button type="button" className="cc-rotate" onClick={enterFull}>
          <span className="cc-rotate-ico" aria-hidden="true">📱</span>
          <span><b>Bấm để vẽ toàn màn hình</b> rồi cầm ngang điện thoại: khung vẽ tự xoay theo, không cần mở khoá xoay màn hình.</span>
        </button>
      ) : null}
      {box}
      {full ? sideTools : null}
      {full ? (
        <div className="cc-fs-top" onPointerDown={(e) => e.stopPropagation()}>
          <div className="cc-fs-title">{head}</div>
          <button type="button" className="cc-btn cc-padfull-done" onClick={done} disabled={disabled && !!onTimeUp}>{doneLabel}</button>
          <button type="button" className="cc-padfull-x" onClick={exitFull} aria-label="Thu nhỏ khung vẽ"><span className="material-symbols-outlined">close_fullscreen</span></button>
        </div>
      ) : (
        <div className="cc-padtools">
          {tools}
          <div className="cc-padactions">
            <button type="button" className="cc-btn ghost" onClick={enterFull}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>open_in_full</span>Toàn màn hình</button>
            <button type="button" className="cc-btn" onClick={done} disabled={disabled && !!onTimeUp}>{doneLabel}</button>
          </div>
          {msg && <p className="cc-err">{msg}</p>}
        </div>
      )}
      {full && rot ? <span className="cc-fs-rot"><span className="cc-rotate-ico" aria-hidden="true">📱</span>Cầm ngang máy</span> : null}
      {full && msg ? <p className="cc-fs-msg">{msg}</p> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ Phòng Tranh */
// v73: trưng bày kiểu Pinterest — lưới so le, tim nổi trên ảnh, huy hiệu top 3; form đăng ảnh tranh giấy gọn lại.
function Wall({ st, room, token, refresh, carry, clearCarry }) {
  const [list, setList] = useState(null);
  const [filter, setFilter] = useState('Tất cả');
  const [sort, setSort] = useState('new');
  const [showUp, setShowUp] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ t: '', ok: false });
  const [open, setOpen] = useState(null);
  const me = st.me;

  const load = useCallback(async () => { try { setList(await ccWall(room, token)); } catch { /* giữ danh sách cũ */ } }, [room, token]);
  useEffect(() => { load(); const id = setInterval(load, 5000); return () => clearInterval(id); }, [load]);
  useEffect(() => { if (carry?.img) { setFile(null); setPreview(carry.img); setShowUp(true); } }, [carry]);
  const artBrand = (!file && carry?.img && carry.brand) || st.draw?.brand || me?.brand || 'Tranh tự do';
  useEffect(() => () => { if (preview && preview.startsWith('blob:')) URL.revokeObjectURL(preview); }, [preview]);

  const pickFile = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    if (!f.type.startsWith('image/')) { setMsg({ t: 'Chọn một file ảnh nhé.', ok: false }); return; }
    clearCarry(); setFile(f); setPreview(URL.createObjectURL(f)); setMsg({ t: '', ok: false });
  };
  const submit = async (e) => {
    e.preventDefault();
    const src = file || carry?.img;
    if (!src) { setMsg({ t: 'Chọn ảnh tranh trước đã.', ok: false }); return; }
    setBusy(true); setMsg({ t: '', ok: false });
    try {
      await ccSubmitArt(room, token, src, { title, caption, brand: artBrand });
      setFile(null); setPreview(''); clearCarry(); setTitle(''); setCaption(''); setShowUp(false);
      setMsg({ t: 'Đã đăng! Tranh đã lên Phòng Tranh cho cả lớp xem.', ok: true });
      load(); refresh();
    } catch (ex) { setMsg({ t: ccError(ex), ok: false }); } finally { setBusy(false); }
  };
  const heart = async (a) => {
    setList((xs) => xs.map((x) => (x.id === a.id ? { ...x, liked: !x.liked, hearts: x.hearts + (x.liked ? -1 : 1) } : x)));
    try { const r = await ccHeart(room, token, a.id); setList((xs) => xs.map((x) => (x.id === a.id ? { ...x, liked: r.liked, hearts: r.hearts } : x))); } catch { load(); }
  };

  const brands = useMemo(() => ['Tất cả', ...Array.from(new Set((list || []).map((a) => a.brand).filter(Boolean)))], [list]);
  const ranks = useMemo(() => {
    const top = (list || []).filter((a) => !a.pending && a.hearts > 0).sort((a, b) => b.hearts - a.hearts).slice(0, 3);
    return new Map(top.map((a, i) => [a.id, i + 1]));
  }, [list]);
  let shown = (list || []).filter((a) => filter === 'Tất cả' || a.brand === filter);
  if (sort === 'hot') shown = [...shown].sort((a, b) => b.hearts - a.hearts);
  const total = (list || []).filter((a) => !a.pending).length;

  return (
    <section className="cc-sec">
      <SecHead id="wall" sub="Chạm để xem lớn, thả ♥ cho bức em thích nhất. Tranh nhiều tim nhất lên bảng vàng." />
      <div className="cc-wallbar">
        <div className="cc-sortseg" role="tablist" aria-label="Sắp xếp">
          <button type="button" className={sort === 'new' ? 'on' : ''} onClick={() => setSort('new')}>Mới nhất</button>
          <button type="button" className={sort === 'hot' ? 'on' : ''} onClick={() => setSort('hot')}>♥ Nhiều tim</button>
        </div>
        <span className="cc-hint">{total} tác phẩm</span>
        <button type="button" className={`cc-btn sm ${showUp ? 'ghost' : ''}`} style={{ marginLeft: 'auto' }} onClick={() => setShowUp((v) => !v)} disabled={me && me.arts_left <= 0 && !showUp}>
          <span className="material-symbols-outlined" style={{ fontSize: 17 }}>{showUp ? 'close' : 'add_photo_alternate'}</span>{showUp ? 'Đóng' : 'Đăng ảnh tranh'}
        </button>
      </div>
      {showUp && (
        <form className="cc-upload" onSubmit={submit}>
          <span className="cc-label">Tải tranh lên{me ? ` · còn ${me.arts_left} lượt` : ''} · đề: {artBrand}</span>
          <label className="cc-drop" htmlFor="cc-file">
            {preview ? <img src={preview} alt="Ảnh tranh sẽ đăng" /> : <span><b>Chọn ảnh tranh của em</b><br /><span className="cc-hint">Chụp tranh vẽ trên giấy</span></span>}
          </label>
          <input id="cc-file" type="file" accept="image/*" className="cc-sr" onChange={pickFile} />
          <div className="cc-field"><label htmlFor="cc-title">Tên tác phẩm</label><input id="cc-title" className="cc-input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={60} placeholder="VD: Giọt đỏ trên bàn ăn" /></div>
          <div className="cc-field"><label htmlFor="cc-cap">Một dòng mô tả</label><input id="cc-cap" className="cc-input" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={140} placeholder="Chi tiết nào giúp người xem nhận ra?" /></div>
          <button className="cc-btn" type="submit" disabled={busy || (me && me.arts_left <= 0)}>{busy ? 'Đang tải lên…' : 'Đăng lên Phòng Tranh'}</button>
        </form>
      )}
      {msg.t && <p className={msg.ok ? 'cc-ok' : 'cc-err'}>{msg.t}</p>}
      {brands.length > 2 && (
        <div className="cc-chips">
          {brands.map((b) => <button key={b} type="button" className={`cc-chip${filter === b ? ' on' : ''}`} onClick={() => setFilter(b)}>{b}</button>)}
        </div>
      )}
      {list == null ? <p className="cc-hint">Đang tải tường tranh…</p>
        : shown.length ? <div className="cc-masonry">{shown.map((a) => <Pin key={a.id} a={a} rank={ranks.get(a.id)} onOpen={setOpen} onHeart={heart} />)}</div>
          : <div className="cc-empty">Chưa có tranh nào. Tranh đầu tiên có thể là của em!</div>}
      {open && <Zoom a={(list || []).find((x) => x.id === open.id) || open} onClose={() => setOpen(null)} onHeart={open.pending ? null : heart} />}
    </section>
  );
}

function Zoom({ a, onClose, onHeart }) {
  useEffect(() => { const k = (e) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  return (
    <div className="cc-lightbox" role="dialog" aria-modal="true" aria-label={a.title || 'Tranh'} onClick={onClose}>
      <div className="cc-lightbox-in" onClick={(e) => e.stopPropagation()}>
        <img src={publicUrl(a.image_path)} alt={a.title || 'Tranh của học sinh'} />
        <div className="cc-lightbox-meta">
          {a.brand && <span className="cc-label">{a.brand}</span>}
          <h3>{a.title || `Tranh của ${a.author}`}</h3>
          {a.caption && <p>{a.caption}</p>}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Av name={a.author} />
            <span className="cc-hint" style={{ flex: 1 }}>bởi {a.author}</span>
            {onHeart
              ? <button type="button" className={`cc-btn sm ${a.liked ? '' : 'ghost'}`} onClick={() => onHeart(a)} aria-pressed={!!a.liked}>{a.liked ? '♥' : '♡'} {a.hearts}</button>
              : <span className="cc-hint">♥ {a.hearts}</span>}
          </div>
          <button type="button" className="cc-btn ghost" onClick={onClose}>Đóng</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ Quảng trường Ngôn Từ */
function Plaza({ st, room, token, refresh }) {
  const [word, setWord] = useState('');
  const [last, setLast] = useState('');
  const [err, setErr] = useState('');
  const left = st.me?.words_left ?? 0;
  const send = async (e) => {
    e.preventDefault(); const w = word.trim(); if (!w) return; setErr('');
    try { await ccWord(room, token, w); setLast(w.toLowerCase()); setWord(''); refresh(); } catch (ex) { setErr(ccError(ex)); }
  };
  return (
    <section className="cc-sec">
      <SecHead id="plaza" sub="Kết bài: sáng tạo với em là… Từ nào nhiều bạn viết sẽ to, đậm và phát sáng." />
      <Cloud words={st.words} highlight={last} />
      <form onSubmit={send} style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <input className="cc-input" value={word} onChange={(e) => setWord(e.target.value)} maxLength={24} placeholder={left > 0 ? 'Một hai chữ thôi' : 'Em đã gửi đủ 3 từ'} disabled={left <= 0} aria-label="Từ khoá" />
        <button className="cc-btn" type="submit" disabled={left <= 0}>Gửi</button>
      </form>
      <p className="cc-hint">Còn {left} lượt gửi.</p>
      {err && <p className="cc-err">{err}</p>}
    </section>
  );
}

/* ------------------------------------------------------------------ v73: Đảo Câu Hỏi */
// v79: màn chiếu và các bạn KHÔNG thấy tên; em tự chọn ghi họ tên (chỉ admin tải file thấy) hoặc ẩn danh. Câu hỏi hiện lên màn chiếu như đang hỏi trực tiếp;
// cả lớp bấm "Mình cũng muốn hỏi" để đẩy câu hay lên đầu.
const agoText = (iso) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 50) return 'vừa xong';
  if (s < 3600) return `${Math.round(s / 60)} phút trước`;
  return `${Math.round(s / 3600)} giờ trước`;
};
function Ask({ room, token }) {
  const [list, setList] = useState(null);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ t: '', ok: false });
  const [sort, setSort] = useState('hot');
  // v79: em tự chọn ghi họ tên (chỉ thầy cô thấy khi tải file) hoặc gửi ẩn danh
  const nameKey = `cc_ask_name_${room}`;
  const [who, setWho] = useState(() => { try { return localStorage.getItem(nameKey) || ''; } catch { return ''; } });
  const [anon, setAnon] = useState(() => { try { return localStorage.getItem(`${nameKey}_anon`) === '1'; } catch { return false; } });
  useEffect(() => { try { localStorage.setItem(nameKey, who); localStorage.setItem(`${nameKey}_anon`, anon ? '1' : '0'); } catch { /* ignore */ } }, [nameKey, who, anon]);
  const named = !anon && who.trim().length > 0;
  const load = useCallback(async () => { try { setList(await ccAsks(room, token)); } catch { /* giữ danh sách cũ */ } }, [room, token]);
  useEffect(() => {
    load(); const id = setInterval(load, 3000);
    const ch = ccChannel(room, (m) => { if (m?.kind === 'ask') load(); });
    return () => { clearInterval(id); ch.close(); };
  }, [load, room]);
  const send = async (e) => {
    e.preventDefault();
    const b = body.trim(); if (!b) return;
    setBusy(true); setMsg({ t: '', ok: false });
    try {
      await ccAsk(room, token, b, named ? who.trim() : null);
      setBody(''); setMsg({ t: named ? 'Đã gửi! Màn chiếu không hiện tên em, chỉ thầy cô thấy tên trong file tổng hợp.' : 'Đã gửi ẩn danh! Câu hỏi đang hiện trên màn chiếu.', ok: true });
      ccAnnounce(room, { kind: 'ask' }); load();
      setTimeout(() => setMsg((m) => (m.ok ? { t: '', ok: false } : m)), 4000);
    } catch (ex) { setMsg({ t: ccError(ex), ok: false }); } finally { setBusy(false); }
  };
  const vote = async (a) => {
    setList((xs) => xs.map((x) => (x.id === a.id ? { ...x, voted: !x.voted, votes: x.votes + (x.voted ? -1 : 1) } : x)));
    try { const r = await ccAskVote(room, token, a.id); setList((xs) => xs.map((x) => (x.id === a.id ? { ...x, voted: r.voted, votes: r.votes } : x))); ccAnnounce(room, { kind: 'ask' }); } catch { load(); }
  };
  let shown = list || [];
  if (sort === 'new') shown = [...shown].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  return (
    <section className="cc-sec">
      <SecHead id="ask" sub="Hỏi gì cũng được. Màn chiếu không bao giờ hiện tên. Em tự chọn ghi họ tên (chỉ thầy cô thấy) hoặc gửi ẩn danh hoàn toàn." />
      <form className="cc-askbox" onSubmit={send}>
        <div className="cc-askbox-h"><span className="cc-anon" aria-hidden="true"><span className="material-symbols-outlined">visibility_off</span></span><span>{named ? `${who.trim()} muốn hỏi… (lớp không thấy tên)` : 'Một bạn ẩn danh muốn hỏi…'}</span></div>
        <div className="cc-askwho">
          <input className="cc-input" value={anon ? '' : who} disabled={anon} onChange={(e) => setWho(e.target.value)} maxLength={60} autoComplete="name" placeholder="Họ tên của em (không bắt buộc)" aria-label="Họ tên (không bắt buộc)" />
          <label className="cc-askwho-anon"><input type="checkbox" checked={anon} onChange={(e) => setAnon(e.target.checked)} />Gửi ẩn danh</label>
        </div>
        <textarea className="cc-input" rows={3} maxLength={300} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Gõ câu hỏi của em ở đây" aria-label="Câu hỏi" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="cc-hint">{body.length}/300</span>
          <button className="cc-btn" type="submit" style={{ marginLeft: 'auto' }} disabled={busy || !body.trim()}><span className="material-symbols-outlined" style={{ fontSize: 18 }}>send</span>{busy ? 'Đang gửi…' : named ? 'Gửi câu hỏi' : 'Gửi ẩn danh'}</button>
        </div>
        {msg.t && <span className={msg.ok ? 'cc-ok' : 'cc-err'}>{msg.t}</span>}
      </form>
      <div className="cc-wallbar" style={{ marginTop: 16 }}>
        <div className="cc-sortseg" role="tablist" aria-label="Sắp xếp câu hỏi">
          <button type="button" className={sort === 'hot' ? 'on' : ''} onClick={() => setSort('hot')}>Nổi bật</button>
          <button type="button" className={sort === 'new' ? 'on' : ''} onClick={() => setSort('new')}>Mới nhất</button>
        </div>
        <span className="cc-hint">{(list || []).length} câu hỏi</span>
      </div>
      {list == null ? <p className="cc-hint">Đang tải câu hỏi…</p> : shown.length ? (
        <div className="cc-asklist">
          {shown.map((a) => (
            <article key={a.id} className={`cc-askitem${a.pinned ? ' live' : ''}${a.status === 'answered' ? ' done' : ''}`}>
              <div className="cc-askitem-tags">
                {a.pinned && <span className="cc-livetag">● Đang chiếu</span>}
                {a.status === 'answered' && <span className="cc-tag">✓ Đã trả lời</span>}
                {a.mine && <span className="cc-tag">Câu của em</span>}
                <span className="cc-hint" style={{ marginLeft: 'auto' }}>{agoText(a.at)}</span>
              </div>
              <p>{a.body}</p>
              <button type="button" className={`cc-metoo${a.voted ? ' on' : ''}`} onClick={() => vote(a)} aria-pressed={!!a.voted}>
                <span className="material-symbols-outlined" aria-hidden="true">{a.voted ? 'thumb_up' : 'thumb_up_off_alt'}</span>Mình cũng muốn hỏi<b>{a.votes}</b>
              </button>
            </article>
          ))}
        </div>
      ) : <div className="cc-empty">Chưa có câu hỏi nào. Mạnh dạn hỏi đầu tiên đi, không ai biết đâu!</div>}
    </section>
  );
}
