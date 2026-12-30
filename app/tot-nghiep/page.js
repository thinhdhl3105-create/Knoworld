'use client';

// v127: Hội Trường Tốt Nghiệp — trang sinh viên. v128: hội trường theo đợt tốt nghiệp, phim nhận thêm chi tiết cá nhân (me, mates, stats). Nhập MSSV + họ tên (không phải tài khoản Knoworld) → tn_me tìm lớp tốt nghiệp đang mở
// → tn_open lấy thư, danh sách lớp, bảng lời nhắn → mountCinema dựng trải nghiệm 3D.
// ?l=<id lớp> chọn sẵn lớp · ?m=<MSSV> điền sẵn MSSV (thẻ QR in kèm thư) · ?demo=1 xem thử với dữ liệu mẫu.
import { useEffect, useRef, useState } from 'react';
import * as tn from '@/lib/workstation/totnghiep';
import DressUp3D from '../components/DressUp3D';
import { localCharacter } from '@/lib/characters';
import { DEF_CFG, looksOf, fromOldLook } from '@/lib/char3d/data';

const LS = 'kw-tn-me';
const FONTS = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;800&family=Playfair+Display:wght@600&display=swap';
function readLS() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
function writeLS(v) { try { if (v) localStorage.setItem(LS, JSON.stringify(v)); else localStorage.removeItem(LS); } catch (e) { /* ignore */ } }

export default function TotNghiepPage() {
  const [step, setStep] = useState('login'); // login | pick | dress | film
  const [mssv, setMssv] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [me, setMe] = useState(null); // {mssv, typed, name, classes}
  const [film, setFilm] = useState(null); // cfg cho mountCinema
  const [char, setChar] = useState(null); // v132: nhân vật 3D sinh viên vừa phối
  const [building, setBuilding] = useState(false);
  const host = useRef(null);
  const param = useRef({ l: null });

  useEffect(() => {
    if (!document.querySelector('link[data-tn-fonts]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; l.dataset.tnFonts = '1'; document.head.appendChild(l); }
    const prev = document.body.style.overflow; document.body.style.overflow = 'hidden';
    const q = new URLSearchParams(location.search);
    param.current.l = q.get('l');
    if (q.get('demo')) { setFilm({ ...tn.DEMO, demo: true }); setStep('dress'); return () => { document.body.style.overflow = prev; }; }
    const m = (q.get('m') || '').trim();
    const saved = readLS();
    if (m) setMssv(m);
    if (saved && saved.mssv && (!m || m === saved.mssv)) { setMssv(saved.mssv); setName(saved.name || ''); }
    return () => { document.body.style.overflow = prev; };
  }, []);

  useEffect(() => {
    if (step !== 'film' || !film || !host.current) return undefined;
    let off = null, dead = false;
    setBuilding(true);
    import('@/lib/graduation/cinema').then(async ({ mountCinema }) => {
      await new Promise((ok) => setTimeout(ok, 60)); // cho dòng "Đang dựng hội trường" kịp hiện trước khi dựng cảnh
      if (dead || !host.current) return;
      setBuilding(false);
      const who = me;
      off = mountCinema(host.current, {
        ...film,
        char,
        onNote: film.demo || !who ? null : async (body) => {
          const r = await tn.note(film.gid, who.mssv, who.typed, body);
          if (!r.ok) throw new Error(r.err === 'max' ? 'Em đã dán đủ 5 lời nhắn rồi.' : 'Chưa gửi được lời nhắn, thử lại nhé.');
          return r.notes;
        },
        onDone: film.demo || !who ? null : (look) => { tn.done(film.gid, who.mssv, who.typed, look).catch(() => {}); },
      }).destroy;
    }).catch((e) => { console.error(e); if (!dead) { setBuilding(false); setErr('Máy này chưa mở được phim 3D. Em thử bằng Chrome hoặc Safari bản mới nhé.'); setStep('login'); } });
    return () => { dead = true; off?.(); };
  }, [step, film, me, char]);

  async function login(e) {
    e?.preventDefault();
    if (!tn.tnReady()) { setErr('Trang chưa kết nối được máy chủ. Thử lại sau nhé.'); return; }
    if (!mssv.trim() || !name.trim()) { setErr('Em nhập đủ MSSV và họ tên nhé.'); return; }
    setBusy(true); setErr('');
    try {
      const r = await tn.me(mssv.trim(), name.trim());
      if (r.error) { setErr(r.error === 'name' ? 'MSSV và họ tên chưa khớp với danh sách tốt nghiệp. Kiểm tra lại dấu và chính tả nhé.' : 'Chưa tìm thấy MSSV này trong đợt tốt nghiệp nào đang mở. Kiểm tra lại, hoặc nhắn thầy.'); return; }
      const who = { mssv: r.mssv, typed: name.trim(), name: r.name, classes: r.classes || [] };
      setMe(who); writeLS({ mssv: who.mssv, name: who.typed });
      const pre = who.classes.find((c) => c.gid === param.current.l);
      if (pre || who.classes.length === 1) await enter(who, (pre || who.classes[0]).gid);
      else setStep('pick');
    } catch (er) { setErr(er.message); } finally { setBusy(false); }
  }
  async function enter(who, gid) {
    setBusy(true); setErr('');
    try {
      const r = await tn.open(gid, who.mssv, who.typed);
      if (r.error) { setErr('Hội trường này đang đóng. Nhắn thầy để mở nhé.'); setStep('login'); return; }
      setFilm({ gid, name: r.name || who.name, title: r.title, major: r.major, teacher: r.teacher, letter: r.letter, classmates: r.classmates || [], notes: r.notes || [], look: r.look || null,
        school: r.school, addr: r.addr, year: r.year, cohort: !!r.cohort, me: r.me || {}, mates: r.mates || [], stats: r.stats || null }); // v128: chi tiết cá nhân từ danh sách đợt
      setStep('dress');
    } catch (er) { setErr(er.message); } finally { setBusy(false); }
  }

  // v132: tạo nhân vật trong căn phòng ấm rồi mới vào trường. Đã từng xem thì mở lại đúng nhân vật lần trước.
  if (step === 'dress' && film) {
    // v142: giới tính trong danh sách chỉ là gợi ý ban đầu, sinh viên tự đổi được
    const gt = String(film.me?.gender || '').normalize('NFC').trim(), sex = /^n[ữu]$/i.test(gt) ? 'f' : /^nam$/i.test(gt) ? 'm' : '';
    const first = { ...DEF_CFG, ...looksOf(sex)[0][1], hair: sex === 'f' ? 'long' : 'short', hairColor: '#2a1f1d', eyeColor: '#2b2140' };
    const start = fromOldLook(film.look) || localCharacter()?.cfg || first;
    return <DressUp3D options={{ mode: 'grad', cfg: { ...start, gender: start.gender || sex }, name: film.name, keepOnSkip: true, onDone: ({ cfg }) => { setChar(cfg); setStep('film'); } }} onFail={() => setStep('film')} />;
  }
  if (step === 'film') return <><div ref={host} />{building && <div className="tnl"><p style={{ margin: 'auto', color: '#fff1d6', fontWeight: 700, fontSize: 18 }}>Đang dựng hội trường…</p></div>}</>;

  return (
    <div className="tnl">
      <div className="curtain l" aria-hidden="true" /><div className="curtain r" aria-hidden="true" />
      <div className="box">
        <span className="sign">Graduation Ceremony</span>
        {step === 'pick' && me ? (
          <>
            <h1>Chào {me.name}</h1>
            <p>Em có tên trong nhiều hội trường tốt nghiệp. Chọn hội trường em muốn vào:</p>
            <div className="list">
              {me.classes.map((c) => (
                <button key={c.gid} type="button" disabled={busy} onClick={() => enter(me, c.gid)}><b>{c.title || c.name}</b><small>{c.sub || [c.name, c.course].filter(Boolean).join(' · ')}</small></button>
              ))}
            </div>
            {err && <div className="err" role="alert">{err}</div>}
            <button className="link" type="button" onClick={() => { setStep('login'); setMe(null); }}>← Không phải em? Đăng nhập lại</button>
          </>
        ) : (
          <form onSubmit={login}>
            <h1>Hội trường tốt nghiệp</h1>
            <p>Có một chiếc ghế và một bộ phim dành riêng cho em. Nhập MSSV và họ tên đúng như danh sách tốt nghiệp để vào.</p>
            <label htmlFor="tn_mssv">MSSV</label>
            <input id="tn_mssv" inputMode="numeric" autoComplete="off" value={mssv} onChange={(e) => setMssv(e.target.value)} placeholder="VD: 2273010002" />
            <label htmlFor="tn_name">Họ và tên</label>
            <input id="tn_name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Trần Thị Mai Anh" />
            <button className="go" type="submit" disabled={busy}>{busy ? 'Đang mở cửa…' : 'Vào hội trường'}</button>
            {err && <div className="err" role="alert">{err}</div>}
            <div className="small">Không cần tài khoản Knoworld · gõ không dấu cũng được</div>
          </form>
        )}
      </div>
    </div>
  );
}
