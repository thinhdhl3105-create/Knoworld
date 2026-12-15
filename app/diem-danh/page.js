'use client';

// v122: Trang điểm danh của sinh viên — một link chung cho mọi lớp.
// Sinh viên nhập MSSV + họ tên → hệ thống tự tìm các lớp có tên mình (dd_me). Phiên này KHÔNG phải tài khoản Knoworld.
// ?l=<id lớp>&m=<mã 4 số> (từ QR màn chiếu) → mở đúng lớp và tự điểm danh.
import { useCallback, useEffect, useRef, useState } from 'react';
import * as dd from '@/lib/workstation/diemdanh';

const LS = 'kw-dd-me';
const FONTS = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@500;700&display=swap';
const CK_ERR = { code: 'Mã chưa đúng hoặc đã đổi, nhìn lại màn chiếu nhé.', late: 'Đã hết giờ điểm danh đầu giờ, nhớ điểm danh cuối giờ nhé.', closed: 'Giảng viên đã đóng điểm danh.', denied: 'Không xác nhận được bạn trong lớp này, thử đăng nhập lại.' };
const LV_ERR = { max: 'Bạn đã dùng hết lượt xin nghỉ của học kỳ.', dup: 'Bạn đã gửi phiếu cho buổi này rồi, chờ thầy xem nhé.', off: 'Lớp này không nhận phiếu xin nghỉ.', reason: 'Bạn cần ghi lý do.', k: 'Buổi học không hợp lệ.', denied: 'Không xác nhận được bạn trong lớp này.' };

function readLS() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
function writeLS(v) { try { if (v) localStorage.setItem(LS, JSON.stringify(v)); else localStorage.removeItem(LS); } catch (e) { /* ignore */ } }

export default function DiemDanhPage() {
  const [ready, setReady] = useState(false);
  const [me, setMe] = useState(null); // {mssv, name, classes}
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [gid, setGid] = useState(null);
  const [v, setV] = useState(null); // dd_view
  const [vErr, setVErr] = useState('');
  const [ckMsg, setCkMsg] = useState(null); // {ok, text}
  const [lvMsg, setLvMsg] = useState(null);
  const [openLeave, setOpenLeave] = useState(false);
  const counted = useRef(new Set());
  const param = useRef({ l: null, m: null, used: false });

  useEffect(() => {
    if (!document.querySelector('link[data-ws-fonts]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; l.dataset.wsFonts = '1'; document.head.appendChild(l); }
    const q = new URLSearchParams(location.search); param.current = { l: q.get('l'), m: (q.get('m') || '').replace(/\D/g, '').slice(0, 4) || null, used: false };
    const saved = readLS();
    if (saved && saved.mssv && saved.name && dd.ddReady()) login(saved.mssv, saved.name, true).finally(() => setReady(true));
    else setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(mssv, name, silent) {
    setBusy(true); setErr('');
    try {
      const r = await dd.me(mssv.trim(), name.trim());
      if (r.error) { if (!silent) setErr(r.error === 'name' ? 'MSSV và họ tên chưa khớp với danh sách lớp. Kiểm tra lại dấu và chính tả.' : 'Không tìm thấy MSSV này trong lớp nào đang mở điểm danh. Kiểm tra lại, hoặc nhắn giảng viên.'); if (silent) writeLS(null); return; }
      const m = { mssv: r.mssv, name: r.name, typed: name.trim(), classes: r.classes || [] };
      setMe(m); writeLS({ mssv: m.mssv, name: m.typed });
      const pl = param.current.l;
      const pick = m.classes.find((c) => c.gid === pl) || m.classes.find((c) => c.live) || m.classes[0];
      setGid(pick ? pick.gid : null);
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }
  const load = useCallback(async (g, count) => {
    if (!me || !g) return;
    try {
      const r = await dd.view(g, me.mssv, me.typed, count);
      if (r.error) { setVErr('Không mở được lớp này. Có thể giảng viên vừa khoá bảng điểm danh.'); setV(null); return; }
      setVErr(''); setV(r);
    } catch (e) { setVErr(e.message); }
  }, [me]);

  useEffect(() => {
    if (!me || !gid) return;
    const first = !counted.current.has(gid); counted.current.add(gid);
    setV(null); setCkMsg(null); setLvMsg(null); load(gid, first);
  }, [me, gid, load]);

  // làm mới: 10s khi lớp đang mở QR, 60s khi không
  useEffect(() => {
    if (!me || !gid) return undefined;
    const t = setInterval(() => { if (!document.hidden) load(gid, false); }, v && v.live ? 10000 : 60000);
    return () => clearInterval(t);
  }, [me, gid, v && v.live, load]); // eslint-disable-line react-hooks/exhaustive-deps

  // vào từ QR màn chiếu → tự điểm danh một lần
  useEffect(() => {
    const P = param.current;
    if (!v || !v.live || P.used || !P.m || (P.l && P.l !== gid)) return;
    P.used = true; doCheckin(P.m);
    try { history.replaceState(null, '', location.pathname + (gid ? `?l=${encodeURIComponent(gid)}` : '')); } catch (e) { /* ignore */ }
  }, [v, gid]); // eslint-disable-line react-hooks/exhaustive-deps

  async function doCheckin(code) {
    if (!me || !gid) return;
    setCkMsg({ ok: null, text: 'Đang gửi…' });
    try {
      const r = await dd.checkin(gid, me.mssv, me.typed, String(code).trim());
      if (!r.ok) { setCkMsg({ ok: false, text: CK_ERR[r.err] || 'Không điểm danh được, thử lại nhé.' }); return; }
      setCkMsg({ ok: true, text: r.v === 'E' ? '★ Đã điểm danh đầu giờ. Nhớ điểm danh cuối giờ nữa nhé.' : r.v === 'T' ? 'Đã ghi nhận: Trễ.' : r.v === 'P' ? 'Buổi này bạn đã được cho phép nghỉ.' : '✓ Điểm danh thành công.' });
      load(gid, false);
    } catch (e) { setCkMsg({ ok: false, text: e.message }); }
  }
  async function sendLeave(e) {
    e.preventDefault(); const F = new FormData(e.target);
    setLvMsg({ ok: null, text: 'Đang gửi…' });
    try {
      const r = await dd.leave(gid, me.mssv, me.typed, +F.get('k'), String(F.get('reason') || ''), String(F.get('proof') || ''));
      if (!r.ok) { setLvMsg({ ok: false, text: LV_ERR[r.err] || 'Không gửi được, thử lại nhé.' }); return; }
      setLvMsg({ ok: true, text: 'Đã gửi phiếu. Thầy sẽ xem và đánh dấu.' }); e.target.reset(); load(gid, false);
    } catch (er) { setLvMsg({ ok: false, text: er.message }); }
  }
  function logout() { writeLS(null); setMe(null); setV(null); setGid(null); counted.current = new Set(); }

  return (
    <div className="ddp">
      <div className="ddp-wrap">
        <header className="ddp-head">
          <div className="ddp-logo">KNOWORLD · ĐIỂM DANH</div>
          {!me ? <><h1>Xem điểm danh</h1><p>Nhập MSSV và họ tên, hệ thống tự tìm các lớp của bạn.</p></>
            : <><h1>Chào {me.name}</h1><p><span className="mono">{me.mssv}</span> · {me.classes.length} lớp · <button type="button" className="ddp-link" onClick={logout}>Thoát</button></p></>}
        </header>
        {!ready ? <p className="ddp-hint" style={{ textAlign: 'center' }}>Đang mở…</p>
          : !dd.ddReady() ? <p className="ddp-err">Trang điểm danh chưa kết nối máy chủ.</p>
          : !me ? <Gate busy={busy} err={err} onSubmit={login} />
          : (
            <>
              <div className="ddp-sess">🔒 Phiên này chỉ dùng để xem điểm danh. Bạn <b>chưa</b> đăng nhập Knoworld. Muốn vào Knoworld thì đăng ký/đăng nhập riêng.</div>
              {me.classes.length > 1 && (
                <nav className="ddp-ctabs" aria-label="Lớp của bạn">
                  {me.classes.map((c) => (
                    <button key={c.gid} type="button" className={c.gid === gid ? 'on' : ''} onClick={() => setGid(c.gid)}>
                      <b>{c.name}{c.live ? <span className="ddp-dot" title="Đang mở điểm danh" /> : null}</b><small>{[c.course, c.school].filter(Boolean).join(' · ')}</small>
                    </button>
                  ))}
                </nav>
              )}
              {vErr ? <p className="ddp-err">{vErr}</p> : !v ? <p className="ddp-hint" style={{ textAlign: 'center' }}>Đang tải bảng điểm danh…</p>
                : <ClassView v={v} ckMsg={ckMsg} onCheckin={doCheckin} lvMsg={lvMsg} onLeave={sendLeave} openLeave={openLeave} setOpenLeave={setOpenLeave} initCode={param.current.m} />}
            </>
          )}
      </div>
    </div>
  );
}

function Gate({ busy, err, onSubmit }) {
  return (
    <form className="ddp-gate" onSubmit={(e) => { e.preventDefault(); const F = new FormData(e.currentTarget); onSubmit(String(F.get('mssv') || ''), String(F.get('name') || '')); }}>
      <label className="ddp-lab">MSSV<input className="ddp-in mono" name="mssv" inputMode="numeric" autoComplete="off" required /></label>
      <label className="ddp-lab">Họ và tên<input className="ddp-in" name="name" autoComplete="name" required /></label>
      {err ? <div className="ddp-err">{err}</div> : null}
      <button className="ddp-btn pri" type="submit" disabled={busy}>{busy ? 'Đang tìm lớp…' : 'Xem điểm danh'}</button>
      <div className="ddp-sess">Chỉ để xem điểm danh, không phải tài khoản Knoworld. Gõ có dấu hay không dấu đều được.</div>
    </form>
  );
}

function ClassView({ v, ckMsg, onCheckin, lvMsg, onLeave, openLeave, setOpenLeave, initCode }) {
  const o = dd.optOf(v), ss = v.sessions || [], mm = dd.markMap(v.marks), meSid = v.me, today = dd.todayISO();
  const st = dd.stats(o, mm[meSid]);
  const L = v.live, mine = L ? (mm[meSid] || {})[L.k] || {} : {};
  const pend = (v.leaves || []).filter((l) => l.status === 'new').length;
  const left = Math.max(0, o.leaveMax - st.P - pend);
  const future = ss.map((d, i) => i).filter((i) => ss[i] >= today && !['C', 'T', 'P'].includes(((mm[meSid] || {})[i] || {}).cg) && !(v.leaves || []).some((l) => l.k === i && l.status === 'new'));
  const done = L ? (L.phase === 'dau' ? mine.dg || mine.cg === 'P' : ['C', 'T', 'P'].includes(mine.cg)) : false;
  const [code, setCode] = useState(initCode || '');
  const tableRef = useRef(null);
  useEffect(() => { // cuộn bảng tới buổi hôm nay
    const el = tableRef.current; if (!el) return; const th = el.querySelector('th.cur'); if (th) el.scrollLeft = Math.max(0, th.offsetLeft - 260);
  }, [v.cls.gid]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="ddp-ctitle"><h2>{v.cls.name}</h2><p>{[v.cls.course, v.cls.school, v.cls.term].filter(Boolean).join(' · ')}</p></div>

      {L ? (
        <section className="ddp-live">
          <b>📍 Buổi {L.k + 1} đang điểm danh {L.phase === 'dau' ? 'đầu giờ ★' : L.phase === 'cuoi' ? 'cuối giờ' : ''}</b>
          {done ? <div className="ddp-ok">{mine.cg === 'P' ? 'Buổi này bạn đã được cho phép nghỉ (P).' : L.phase === 'dau' ? '★ Đã điểm danh đầu giờ. Nhớ điểm danh cuối giờ nữa nhé.' : mine.cg === 'T' ? 'Đã ghi nhận: Trễ.' : '✓ Đã điểm danh.'}</div>
            : (
              <>
                <div className="ddp-hint">Nhập mã 4 số trên màn chiếu (mã đổi mỗi 20 giây), hoặc quét QR để tự điền.</div>
                <form className="ddp-ckrow" onSubmit={(e) => { e.preventDefault(); onCheckin(code); }}>
                  <input className="ddp-in mono ddp-code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" autoComplete="one-time-code" placeholder="····" aria-label="Mã 4 số" required />
                  <button className="ddp-btn pri" type="submit">Điểm danh</button>
                </form>
              </>
            )}
          {ckMsg && !done ? <div className={ckMsg.ok ? 'ddp-ok' : ckMsg.ok === false ? 'ddp-err' : 'ddp-hint'}>{ckMsg.text}</div> : null}
        </section>
      ) : null}

      <div className="ddp-kpis">
        <div className="ddp-kpi"><small>Chuyên cần của bạn</small><b>{st.present}/{st.rec} buổi</b></div>
        {o.late ? <div className="ddp-kpi"><small>Trễ</small><b style={{ color: 'var(--warn)' }}>{st.T}</b></div> : null}
        <div className="ddp-kpi"><small>Vắng</small><b style={{ color: st.V ? 'var(--bad)' : undefined }}>{st.V}</b></div>
        {o.leave ? <div className="ddp-kpi"><small>Lượt phép còn</small><b style={{ color: 'var(--pink)' }}>{left}/{o.leaveMax}</b></div> : null}
        {o.early ? <div className="ddp-kpi"><small>Đầu giờ ★</small><b style={{ color: 'var(--lamp)' }}>{st.E}/{st.rec}</b></div> : null}
        {o.early ? <div className="ddp-kpi"><small>Điểm cộng dự kiến</small><b className={st.bonus === 0 ? 'ddp-zero' : 'ddp-bonus'}>+{dd.fx(st.bonus)}</b></div> : null}
      </div>

      {o.leave ? (
        <details className="ddp-box" open={openLeave} onToggle={(e) => setOpenLeave(e.currentTarget.open)}>
          <summary>📝 Gửi phiếu xin nghỉ <span className="ddp-hint">· còn {left} lượt</span></summary>
          <div className="ddp-lv">
            {(v.leaves || []).length ? (
              <div className="ddp-lvlist">{v.leaves.map((l, i) => <div key={i} className="ddp-hint">Buổi {l.k + 1}{ss[l.k] ? ` (${dd.fmtD(ss[l.k])})` : ''}: <span className={`ddp-pill ${l.status === 'new' ? 'warn' : l.status === 'done' ? 'pk' : 'bad'}`}>{l.status === 'new' ? 'Thầy đang xem' : l.status === 'done' ? 'Đã cho phép' : 'Không được duyệt'}</span></div>)}</div>
            ) : null}
            {left > 0 && future.length ? (
              <form className="ddp-lvform" onSubmit={onLeave}>
                <label className="ddp-lab">Buổi xin nghỉ<select className="ddp-in" name="k">{future.map((i) => <option key={i} value={i}>Buổi {i + 1} · {dd.wday(ss[i])} {dd.fmtD(ss[i])}{ss[i] === today ? ' (hôm nay)' : ''}</option>)}</select></label>
                <label className="ddp-lab">Lý do<textarea className="ddp-in" name="reason" rows={3} maxLength={1000} required /></label>
                <label className="ddp-lab">Link minh chứng (không bắt buộc)<input className="ddp-in" name="proof" maxLength={500} placeholder="Ảnh giấy khám, lịch thực tập…" /></label>
                <button className="ddp-btn pri" type="submit">Gửi phiếu</button>
                <p className="ddp-hint" style={{ margin: 0 }}>Gửi phiếu chưa có nghĩa là được phép. Thầy xem rồi mới đánh dấu P, và P được tính là có mặt.</p>
              </form>
            ) : <p className="ddp-hint" style={{ margin: 0 }}>{left > 0 ? 'Không còn buổi nào để xin nghỉ.' : `Bạn đã dùng hết ${o.leaveMax} lượt xin nghỉ (tính cả phiếu đang chờ).`}</p>}
            {lvMsg ? <div className={lvMsg.ok ? 'ddp-ok' : lvMsg.ok === false ? 'ddp-err' : 'ddp-hint'}>{lvMsg.text}</div> : null}
          </div>
        </details>
      ) : null}

      <section className="ddp-box">
        <h3>Bảng điểm danh cả lớp <small>dòng của bạn được tô sáng</small></h3>
        <div className="ddp-legend">
          <span><i className="ddp-cell C sm">✓</i>Có mặt</span>{o.late ? <span><i className="ddp-cell T sm">T</i>Trễ</span> : null}<span><i className="ddp-cell V sm">✗</i>Vắng</span>
          {o.leave ? <span><i className="ddp-cell P sm">P</i>Có phép (tính có mặt)</span> : null}{o.early ? <span><i className="ddp-eg on sm">★</i>Đầu giờ</span> : null}
        </div>
        {!ss.length ? <p className="ddp-hint">Lớp chưa có lịch buổi học.</p> : (
          <div className="ddp-gwrap" ref={tableRef}>
            <table className="ddp-g">
              <thead><tr><th className="sl">#</th><th className="sl2">Sinh viên</th>{ss.map((d, i) => <th key={i} className={d === today ? 'cur' : ''}><b>B{i + 1}</b>{dd.fmtD(d)}</th>)}<th>Có mặt</th>{o.early ? <th>Điểm cộng</th> : null}</tr></thead>
              <tbody>
                {(v.roster || []).map((x, i) => {
                  const t = dd.stats(o, mm[x.sid]);
                  return (
                    <tr key={x.sid} className={x.sid === meSid ? 'me' : ''}>
                      <td className="sl mono">{i + 1}</td>
                      <td className="sl2 nm"><b>{x.name}</b><small>{x.mssv}</small></td>
                      {ss.map((d, j) => { const c = (mm[x.sid] || {})[j] || {}; return <td key={j} className={d === today ? 'cur' : ''}>{o.early ? <i className={`ddp-eg${c.dg ? ' on' : ''}`}>{c.dg ? '★' : '☆'}</i> : null}<i className={`ddp-cell ${c.cg || ''}`}>{dd.SYM[c.cg] || '·'}</i></td>; })}
                      <td className="sum">{t.present}/{t.rec}</td>{o.early ? <td className={`sum ${t.bonus === 0 ? 'ddp-zero' : 'ddp-bonus'}`}>+{dd.fx(t.bonus)}</td> : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="ddp-hint" style={{ margin: '10px 0 0' }}>{o.early ? `Điểm cộng: đủ đầu giờ mọi buổi được +${dd.fx(o.bonusMax)}, mỗi buổi thiếu đầu giờ (hoặc vắng) trừ ${dd.fx(o.perAbs)}. Buổi có phép không bị trừ. ` : ''}Thấy sai? Nhắn giảng viên kèm buổi và lý do. Lý do xin nghỉ của bạn chỉ giảng viên xem được.</p>
      </section>
    </>
  );
}
