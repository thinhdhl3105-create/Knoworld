'use client';

// v122: Trang điểm danh của sinh viên — một link chung cho mọi lớp.
// Sinh viên nhập MSSV + họ tên → hệ thống tự tìm các lớp có tên mình (dd_me). Phiên này KHÔNG phải tài khoản Knoworld.
// ?l=<id lớp>&m=<mã 4 số> (từ QR màn chiếu) → mở đúng lớp và tự điểm danh.
// v146: vừa mở trang là đổi mã lấy vé 10 phút (dd_gate) nên gõ tên lâu vẫn kịp; lớp chưa có danh sách thì tự điền tên (dd_join).
//       ?l=<id lớp>&g=1 → mở thẳng phần chọn nhóm.
import { useCallback, useEffect, useRef, useState } from 'react';
import * as dd from '@/lib/workstation/diemdanh';

const LS = 'kw-dd-me';
const FONTS = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;500;600;700;800&family=JetBrains+Mono:wght@500;700&family=Space+Grotesk:wght@500;700&display=swap';
const CK_ERR = { code: 'Mã chưa đúng hoặc đã đổi, nhìn lại màn chiếu nhé.', late: 'Đã hết giờ điểm danh đầu giờ, nhớ điểm danh cuối giờ nhé.', closed: 'Giảng viên đã đóng điểm danh.', denied: 'Không xác nhận được bạn trong lớp này, thử đăng nhập lại.' };
const JN_ERR = { taken: 'MSSV này đã có trong lớp với họ tên khác. Kiểm tra lại MSSV và họ tên, nếu vẫn không được thì báo giảng viên.', mssv: 'MSSV chưa đúng, kiểm tra lại nhé.', hoten: 'Ghi đầy đủ họ và tên, có dấu.', code: 'Mã QR đã hết hạn. Quét lại QR trên màn chiếu nhé.', closed: 'Giảng viên đã đóng điểm danh.', full: 'Lớp đã đủ người, báo giảng viên nhé.', denied: 'Lớp này chưa mở cho sinh viên xem.' };
const GR_ERR = { full: 'Nhóm này vừa đủ người, chọn nhóm khác nhé.', off: 'Giảng viên đã đóng đăng ký nhóm.', n: 'Nhóm này không còn nữa.', denied: 'Không xác nhận được bạn trong lớp này.' };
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
  const [gate, setGate] = useState(null); // v146: {name, course, self, grp, ticket}
  const [note, setNote] = useState('');
  const [grMsg, setGrMsg] = useState(null);
  const gateRef = useRef(null);
  const counted = useRef(new Set());
  const param = useRef({ l: null, m: null, used: false });

  useEffect(() => {
    if (!document.querySelector('link[data-ws-fonts]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = FONTS; l.dataset.wsFonts = '1'; document.head.appendChild(l); }
    const q = new URLSearchParams(location.search); param.current = { l: q.get('l'), m: (q.get('m') || '').replace(/\D/g, '').slice(0, 4) || null, g: q.get('g') === '1', p: q.get('p') === '1', used: false };
    if (param.current.p) setOpenLeave(true); // v147: link thẳng tới form xin nghỉ
    (async () => {
      const P = param.current;
      if (P.l && dd.ddReady()) { try { const x = await dd.gate(P.l, P.m); if (x && x.ok) { gateRef.current = x; setGate(x); } } catch (e) { /* chưa có dd_gate: chạy như cũ */ } }
      const saved = readLS();
      if (saved && saved.mssv && saved.name && dd.ddReady()) await login(saved.mssv, saved.name, true);
      setReady(true);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function login(mssv, name, silent) {
    setBusy(true); setErr('');
    try {
      const P = param.current, gt = gateRef.current;
      let r = await dd.me(mssv.trim(), name.trim());
      // v146: lớp vừa quét cho tự điền mà chưa có tên bạn → ghi tên + điểm danh luôn
      if (gt && gt.self && P.m && !P.used && !(r.classes || []).some((c) => c.gid === P.l)) {
        const j = gt.ticket ? await dd.join(P.l, mssv.trim(), name.trim(), gt.ticket) : { ok: false, err: gt.live ? 'code' : 'closed' };
        if (j.ok) { P.used = true; r = await dd.me(mssv.trim(), name.trim()); }
        else if (r.error) { if (!silent) setErr(JN_ERR[j.err] || 'Chưa ghi tên được, thử lại nhé.'); return; }
        else setNote(JN_ERR[j.err] || '');
      }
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
    setV(null); setCkMsg(null); setLvMsg(null); setGrMsg(null); load(gid, first);
  }, [me, gid, load]);

  // làm mới: 10s khi lớp đang mở QR, 60s khi không
  useEffect(() => {
    if (!me || !gid) return undefined;
    const t = setInterval(() => { if (!document.hidden) load(gid, false); }, v && (v.live || (v.opt && v.opt.grpOpen)) ? 10000 : 60000);
    return () => clearInterval(t);
  }, [me, gid, v && v.live, v && v.opt && v.opt.grpOpen, load]); // eslint-disable-line react-hooks/exhaustive-deps

  // vào từ QR màn chiếu → tự điểm danh một lần
  useEffect(() => {
    const P = param.current;
    if (!v || !v.live || P.used || !P.m || (P.l && P.l !== gid)) return;
    P.used = true; doCheckin((gateRef.current && gateRef.current.ticket) || P.m);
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
  async function pickGroup(n) {
    setGrMsg({ ok: null, text: 'Đang ghi…' });
    try {
      const r = await dd.pickGroup(gid, me.mssv, me.typed, n);
      setGrMsg(r.ok ? { ok: true, text: n ? `✓ Bạn đã vào Nhóm ${n}.` : 'Bạn đã rời nhóm.' } : { ok: false, text: GR_ERR[r.err] || 'Chưa ghi được, thử lại nhé.' });
      await load(gid, false);
    } catch (e) { setGrMsg({ ok: false, text: e.message }); }
  }
  async function sendLeave(e) {
    e.preventDefault(); const F = new FormData(e.target);
    const form = e.target, ks = F.getAll('k').map(Number); // v148: một phiếu chọn được nhiều ngày
    if (!ks.length) { setLvMsg({ ok: false, text: 'Chọn ít nhất một ngày xin nghỉ.' }); return; }
    setLvMsg({ ok: null, text: 'Đang gửi…' });
    let sent = 0, bad = '';
    try {
      for (const k of ks) { const r = await dd.leave(gid, me.mssv, me.typed, k, String(F.get('reason') || ''), String(F.get('proof') || '')); if (r.ok) sent++; else { bad = LV_ERR[r.err] || 'Không gửi được, thử lại nhé.'; break; } }
    } catch (er) { bad = er.message; }
    if (sent) { form.reset(); await load(gid, false); }
    setLvMsg(bad ? { ok: false, text: sent ? `Đã gửi ${sent}/${ks.length} ngày. ${bad}` : bad } : { ok: true, text: `Đã gửi phiếu xin nghỉ ${sent} ngày. Thầy sẽ xem và đánh dấu.` });
  }
  function logout() { writeLS(null); setMe(null); setV(null); setGid(null); counted.current = new Set(); }

  return (
    <div className="ddp">
      <div className="ddp-wrap">
        <header className="ddp-head">
          <div className="ddp-logo">KNOWORLD · ĐIỂM DANH</div>
          {!me ? (gate && (gate.self || gate.grp || gate.live || param.current.p) ? <><h1>{gate.name}</h1><p>{gate.course ? `${gate.course}. ` : ''}{gate.self && param.current.m ? 'Điền MSSV và họ tên đầy đủ có dấu để ghi tên vào lớp và điểm danh.' : param.current.p ? 'Nhập MSSV và họ tên để gửi phiếu xin nghỉ.' : param.current.g ? 'Nhập MSSV và họ tên để chọn nhóm.' : 'Nhập MSSV và họ tên để điểm danh.'}</p></>
            : <><h1>Xem điểm danh</h1><p>Nhập MSSV và họ tên, hệ thống tự tìm các lớp của bạn.</p></>)
            : <><h1>Chào {me.name}</h1><p><span className="mono">{me.mssv}</span> · {me.classes.length} lớp · <button type="button" className="ddp-link" onClick={logout}>Thoát</button></p></>}
        </header>
        {!ready ? <p className="ddp-hint" style={{ textAlign: 'center' }}>Đang mở…</p>
          : !dd.ddReady() ? <p className="ddp-err">Trang điểm danh chưa kết nối máy chủ.</p>
          : !me ? <Gate busy={busy} err={err} onSubmit={login} cta={!gate ? '' : gate.self && param.current.m ? 'Ghi tên và điểm danh' : param.current.p ? 'Mở phiếu xin nghỉ' : param.current.g ? 'Chọn nhóm' : param.current.m ? 'Điểm danh' : ''} strict={!!(gate && gate.self && param.current.m)} />
          : (
            <>
              <div className="ddp-sess">🔒 Phiên này chỉ dùng để xem điểm danh. Bạn <b>chưa</b> đăng nhập Knoworld. Muốn vào Knoworld thì đăng ký/đăng nhập riêng.</div>
              {note ? <p className="ddp-err">{note}</p> : null}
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
                : <ClassView v={v} ckMsg={ckMsg} onCheckin={doCheckin} lvMsg={lvMsg} onLeave={sendLeave} openLeave={openLeave} setOpenLeave={setOpenLeave} initCode={param.current.m} grMsg={grMsg} onGroup={pickGroup} toGroup={param.current.g} toLeave={param.current.p} />}
            </>
          )}
      </div>
    </div>
  );
}

function Gate({ busy, err, onSubmit, cta, strict }) {
  return (
    <form className="ddp-gate" onSubmit={(e) => { e.preventDefault(); const F = new FormData(e.currentTarget); onSubmit(String(F.get('mssv') || ''), String(F.get('name') || '')); }}>
      <label className="ddp-lab">MSSV<input className="ddp-in mono" name="mssv" inputMode={strict ? 'text' : 'numeric'} autoComplete="off" required /></label>
      <label className="ddp-lab">Họ và tên<input className="ddp-in" name="name" autoComplete="name" required /></label>
      {err ? <div className="ddp-err">{err}</div> : null}
      <button className="ddp-btn pri" type="submit" disabled={busy}>{busy ? (cta ? 'Đang gửi…' : 'Đang tìm lớp…') : cta || 'Xem điểm danh'}</button>
      <div className="ddp-sess">Chỉ để xem điểm danh, không phải tài khoản Knoworld. {strict ? 'Lần sau vào lại bằng đúng MSSV và họ tên này.' : 'Gõ có dấu hay không dấu đều được.'}</div>
    </form>
  );
}

function ClassView({ v, ckMsg, onCheckin, lvMsg, onLeave, openLeave, setOpenLeave, initCode, grMsg, onGroup, toGroup, toLeave }) {
  const o = dd.optOf(v), ss = v.sessions || [], mm = dd.markMap(v.marks), meSid = v.me, today = dd.todayISO();
  const st = dd.stats(o, mm[meSid]);
  const L = v.live, mine = L ? (mm[meSid] || {})[L.k] || {} : {};
  const pend = (v.leaves || []).filter((l) => l.status === 'new').length;
  const left = Math.max(0, o.leaveMax - st.P - pend);
  const future = ss.map((d, i) => i).filter((i) => ss[i] >= today && !['C', 'T', 'P'].includes(((mm[meSid] || {})[i] || {}).cg) && !(v.leaves || []).some((l) => l.k === i && l.status === 'new'));
  const done = L ? (L.phase === 'dau' ? mine.dg || mine.cg === 'P' : ['C', 'T', 'P'].includes(mine.cg)) : false;
  const [code, setCode] = useState(initCode || '');
  // v146: nhóm
  const R = v.roster || [], my = R.find((x) => x.sid === meSid) || {}, hasG = !!o.grpOpen || !!my.grp, gRef = useRef(null), jumped = useRef(false);
  const gNames = [...new Set([...(o.grpOpen ? Array.from({ length: +o.grpN || 0 }, (_, i) => `Nhóm ${i + 1}`) : []), ...R.map((x) => x.grp).filter(Boolean)])].sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));
  useEffect(() => { if (toGroup && hasG && !jumped.current && gRef.current) { jumped.current = true; gRef.current.scrollIntoView({ block: 'start' }); } }, [toGroup, hasG]);
  // v147: link xin nghỉ + ngày nghỉ, ngày bù
  const lRef = useRef(null), lJump = useRef(false), mk = (v.cal && v.cal.mk) || {}, offs = (v.cal && v.cal.off) || [], fd = (d) => `${dd.wday(d)} ${dd.fmtD(d)}`;
  useEffect(() => { if (toLeave && !lJump.current && lRef.current) { lJump.current = true; lRef.current.scrollIntoView({ block: 'start' }); } }, [toLeave, o.leave]);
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

      {hasG ? (
        <section className="ddp-box" ref={gRef}>
          <h3>{o.grpOpen ? '👥 Đăng ký nhóm' : `👥 ${my.grp}`} <small>{o.grpOpen ? (my.grp ? `Bạn đang ở ${my.grp}, đổi được tới khi thầy chốt` : `Chọn một nhóm còn chỗ, tối đa ${o.grpMax} bạn`) : 'nhóm của bạn'}</small></h3>
          {o.grpOpen ? (
            <div className="ddp-grps">
              {gNames.map((g) => {
                const mem = R.filter((x) => x.grp === g), mine = g === my.grp, n = +(g.match(/^Nhóm (\d+)$/) || [])[1], full = mem.length >= o.grpMax;
                return (
                  <div key={g} className={`ddp-grp${mine ? ' on' : ''}`}>
                    <div className="ddp-grt"><b>{g}</b><span className="mono">{mem.length}/{o.grpMax}</span></div>
                    <p>{mem.map((x) => x.name).join(', ') || 'Chưa có ai'}</p>
                    {mine ? <button type="button" className="ddp-btn sm" onClick={() => onGroup(0)}>Rời nhóm</button>
                      : <button type="button" className="ddp-btn sm pri" disabled={full || !n || n > o.grpN} onClick={() => onGroup(n)}>{full ? 'Đủ người' : my.grp ? 'Chuyển qua đây' : 'Vào nhóm'}</button>}
                  </div>
                );
              })}
            </div>
          ) : <p style={{ margin: 0 }}>{R.filter((x) => x.grp === my.grp).map((x) => x.name).join(', ')}</p>}
          {grMsg ? <div role="status" style={{ marginTop: 10 }} className={grMsg.ok ? 'ddp-ok' : grMsg.ok === false ? 'ddp-err' : 'ddp-hint'}>{grMsg.text}</div> : null}
        </section>
      ) : toGroup ? <p className="ddp-hint" style={{ textAlign: 'center' }}>Giảng viên chưa mở hoặc đã đóng đăng ký nhóm.</p> : null}

      <div className="ddp-kpis">
        <div className="ddp-kpi"><small>Chuyên cần của bạn</small><b>{st.present}/{st.rec} buổi</b></div>
        {o.late ? <div className="ddp-kpi"><small>Trễ</small><b style={{ color: 'var(--warn)' }}>{st.T}</b></div> : null}
        <div className="ddp-kpi"><small>Vắng</small><b style={{ color: st.V ? 'var(--bad)' : undefined }}>{st.V}</b></div>
        {o.leave ? <div className="ddp-kpi"><small>Lượt phép còn</small><b style={{ color: 'var(--pink)' }}>{left}/{o.leaveMax}</b></div> : null}
        {o.early ? <div className="ddp-kpi"><small>Đầu giờ ★</small><b style={{ color: 'var(--lamp)' }}>{st.E}/{st.rec}</b></div> : null}
        {o.early ? <div className="ddp-kpi"><small>Điểm cộng dự kiến</small><b className={st.bonus === 0 ? 'ddp-zero' : 'ddp-bonus'}>+{dd.fx(st.bonus)}</b></div> : null}
      </div>

      {o.leave ? (
        <details className="ddp-box" ref={lRef} open={openLeave} onToggle={(e) => setOpenLeave(e.currentTarget.open)}>
          <summary>📝 Gửi phiếu xin nghỉ <span className="ddp-hint">· còn {left} lượt</span></summary>
          <div className="ddp-lv">
            {(v.leaves || []).length ? (
              <div className="ddp-lvlist">{v.leaves.map((l, i) => <div key={i} className="ddp-hint">Buổi {l.k + 1}{ss[l.k] ? ` (${dd.fmtD(ss[l.k])})` : ''}: <span className={`ddp-pill ${l.status === 'new' ? 'warn' : l.status === 'done' ? 'pk' : 'bad'}`}>{l.status === 'new' ? 'Thầy đang xem' : l.status === 'done' ? 'Đã cho phép' : 'Không được duyệt'}</span></div>)}</div>
            ) : null}
            {left > 0 && future.length ? (
              <form className="ddp-lvform" onSubmit={onLeave}>
                <fieldset className="ddp-days"><legend>Chọn ngày xin nghỉ{left > 1 ? ` (chọn được tối đa ${left} ngày)` : ''}</legend>
                  <div>{future.map((i) => <label key={i}><input type="checkbox" name="k" value={i} onChange={(e) => { const f = e.target.form, n = f.querySelectorAll('input[name=k]:checked').length; if (n > left) { if (left === 1) f.querySelectorAll('input[name=k]').forEach((x) => { x.checked = x === e.target; }); else e.target.checked = false; } }} /><span><b>{dd.wday(ss[i])} {dd.fmtD(ss[i])}</b><small>Buổi {i + 1}{ss[i] === today ? ' · hôm nay' : ''}{mk[ss[i]] != null ? ' · học bù' : ''}</small></span></label>)}</div>
                </fieldset>
                <label className="ddp-lab">Lý do<textarea className="ddp-in" name="reason" rows={3} maxLength={1000} required /></label>
                <label className="ddp-lab">Link minh chứng (không bắt buộc)<input className="ddp-in" name="proof" maxLength={500} placeholder="Ảnh giấy khám, lịch thực tập…" /></label>
                <button className="ddp-btn pri" type="submit">Gửi phiếu</button>
                <p className="ddp-hint" style={{ margin: 0 }}>Gửi phiếu chưa có nghĩa là được phép. Thầy xem rồi mới đánh dấu P, và P được tính là có mặt.</p>
              </form>
            ) : <p className="ddp-hint" style={{ margin: 0 }}>{left > 0 ? 'Không còn buổi nào để xin nghỉ.' : `Bạn đã dùng hết ${o.leaveMax} lượt xin nghỉ (tính cả phiếu đang chờ).`}</p>}
            {lvMsg ? <div className={lvMsg.ok ? 'ddp-ok' : lvMsg.ok === false ? 'ddp-err' : 'ddp-hint'}>{lvMsg.text}</div> : null}
          </div>
        </details>
      ) : toLeave ? <p className="ddp-hint" style={{ textAlign: 'center' }}>Lớp này hiện không nhận phiếu xin nghỉ.</p> : null}

      {offs.length ? <section className="ddp-box"><h3>📅 Lịch nghỉ, học bù</h3>{offs.map((x) => <div key={x.d} className="ddp-off"><span>Nghỉ {fd(x.d)}</span><b>{x.to && x.to.length ? `Bù ${x.to.map(fd).join(', ')}` : 'Chưa có ngày bù'}</b></div>)}</section> : null}

      <section className="ddp-box">
        <h3>Bảng điểm danh cả lớp <small>dòng của bạn được tô sáng</small></h3>
        <div className="ddp-legend">
          <span><i className="ddp-cell C sm">✓</i>Có mặt</span>{o.late ? <span><i className="ddp-cell T sm">T</i>Trễ</span> : null}<span><i className="ddp-cell V sm">✗</i>Vắng</span>
          {o.leave ? <span><i className="ddp-cell P sm">P</i>Có phép (tính có mặt)</span> : null}{o.early ? <span><i className="ddp-eg on sm">★</i>Đầu giờ</span> : null}
        </div>
        {!ss.length ? <p className="ddp-hint">Lớp chưa có lịch buổi học.</p> : (
          <div className="ddp-gwrap" ref={tableRef}>
            <table className="ddp-g">
              <thead><tr><th className="sl">#</th><th className="sl2">Sinh viên</th>{ss.map((d, i) => <th key={i} className={d === today ? 'cur' : ''}><b>B{i + 1}</b>{dd.fmtD(d)}{mk[d] != null ? <em className="ddp-mk">bù</em> : null}</th>)}<th>Có mặt</th>{o.early ? <th>Điểm cộng</th> : null}</tr></thead>
              <tbody>
                {(v.roster || []).map((x, i) => {
                  const t = dd.stats(o, mm[x.sid]);
                  return (
                    <tr key={x.sid} className={x.sid === meSid ? 'me' : ''}>
                      <td className="sl mono">{i + 1}</td>
                      <td className="sl2 nm"><b>{x.name}</b><small>{x.mssv}{x.tmp ? ' · chờ đối chiếu' : ''}</small></td>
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
