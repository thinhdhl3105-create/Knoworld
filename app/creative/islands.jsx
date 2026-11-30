'use client';

// v80: 3 KHU MỚI — giao diện điện thoại (khách không cần tài khoản)
//   WordsIsland  · Đảo Chơi Chữ: nối ca dao tục ngữ theo ý mình, nối từ cả lớp, luyện riêng với Lumi
//   LabRoom      · Tầng Thí Nghiệm (basement B3): nhận đề creative, đếm giờ, nộp bài
//   SurveyIsland · Đảo Phỏng Vấn: điền phiếu khảo sát của thầy, gửi xong có thể điền phiếu khác
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ccChannel, ccAnnounce, ccError, ccStation } from '@/lib/creative';
import {
  wpState, wpLine, wpHeart, wpWord, labState, labAnswer, formGet, formSubmit,
  WP_DSET, WP_BY_FIRST, WP_STARTS, normWord, lastSyl, SV_TYPES,
} from '@/lib/creativeIslands';

const ms = (iso) => (iso ? Date.parse(iso) : 0);
const fmtClock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
function useNow(active, every = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return undefined; const id = setInterval(() => setNow(Date.now()), every); return () => clearInterval(id); }, [active, every]);
  return now;
}
// hỏi trạng thái mỗi 2 giây + nghe "ping" của lớp
function usePoll(fn, room, kind, every = 2000) {
  const [data, setData] = useState(null);
  const [offset, setOffset] = useState(0);
  const load = useCallback(async () => {
    try { const d = await fn(); if (d?.now) setOffset(ms(d.now) - Date.now()); setData(d); } catch { /* giữ dữ liệu cũ */ }
  }, [fn]);
  useEffect(() => {
    load(); const id = setInterval(load, every);
    const ch = ccChannel(room, (m) => { if (!m?.kind || m.kind === kind) load(); });
    return () => { clearInterval(id); ch.close(); };
  }, [load, room, kind, every]);
  return [data, load, offset];
}
function Head({ id, sub }) {
  const s = ccStation(id);
  return (
    <div className="cc-sec-head">
      <div className="cc-ico" style={{ background: `${s.color}1f`, color: s.color }}><span className="material-symbols-outlined">{s.icon}</span></div>
      <div><h2>{s.full}</h2><small>{sub}</small></div>
    </div>
  );
}

/* =================================================================== Đảo Chơi Chữ */
export function WordsIsland({ room, token }) {
  const fetcher = useCallback(() => wpState(room, token), [room, token]);
  const [st, reload, offset] = usePoll(fetcher, room, 'wp');
  const [tab, setTab] = useState('cadao');
  const lastMode = useRef(null);
  useEffect(() => {
    if (!st || lastMode.current === st.mode) return;
    lastMode.current = st.mode; setTab(st.mode === 'chain' ? 'chain' : 'cadao');
  }, [st]);
  return (
    <section className="cc-sec">
      <Head id="words" sub="Nối câu ca dao theo ý em, đúng sai không quan trọng. Hoặc cùng cả lớp nối từ thật dài." />
      <div className="cc-seg" role="tablist" aria-label="Trò chơi chữ">
        <button type="button" className={tab === 'cadao' ? 'on' : ''} onClick={() => setTab('cadao')}>Nối ca dao</button>
        <button type="button" className={tab === 'chain' ? 'on' : ''} onClick={() => setTab('chain')}>Nối từ cả lớp</button>
        <button type="button" className={tab === 'lumi' ? 'on' : ''} onClick={() => setTab('lumi')}>Đấu Lumi</button>
      </div>
      {!st ? <p className="cc-hint">Đang tải…</p>
        : tab === 'cadao' ? <Cadao st={st} room={room} token={token} reload={reload} />
          : tab === 'chain' ? <Chain st={st} room={room} token={token} reload={reload} offset={offset} />
            : <LumiChain />}
    </section>
  );
}

function Cadao({ st, room, token, reload }) {
  const [v, setV] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ t: '', ok: false });
  const [lines, setLines] = useState(st.lines || []);
  useEffect(() => { setLines(st.lines || []); }, [st.lines]);
  useEffect(() => { setMsg({ t: '', ok: false }); }, [st.round]);
  if (!st.first) {
    return <div className="cc-wait"><span className="cc-pulse" style={{ background: 'var(--wp)' }} /><span className="big">Chờ thầy ra vế đầu…</span><span className="cc-hint">Thầy chọn một câu ca dao, tục ngữ. Em viết vế sau theo ý mình, càng bất ngờ càng vui.</span></div>;
  }
  const send = async (e) => {
    e.preventDefault(); const b = v.trim(); if (!b) return;
    setBusy(true); setMsg({ t: '', ok: false });
    try { await wpLine(room, token, b); setV(''); setMsg({ t: 'Đã dán lên tường!', ok: true }); ccAnnounce(room, { kind: 'wp' }); reload(); } catch (ex) { setMsg({ t: ccError(ex), ok: false }); } finally { setBusy(false); }
  };
  const heart = async (l) => {
    if (l.mine) { setMsg({ t: ccError('own_line'), ok: false }); return; }
    setLines((xs) => xs.map((x) => (x.id === l.id ? { ...x, hearted: !x.hearted, hearts: x.hearts + (x.hearted ? -1 : 1) } : x)));
    try { await wpHeart(room, token, l.id); ccAnnounce(room, { kind: 'wp' }); } catch { reload(); }
  };
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <form className="cc-wp-card" onSubmit={send}>
        <span className="cc-label" style={{ color: '#3b2a00' }}>Câu {st.round} · viết vế sau</span>
        <div className="cc-wp-first">{st.first}<span className="blank" aria-hidden="true" /></div>
        {st.reveal && st.full && <div className="cc-wp-orig"><b>Câu gốc:</b> {st.first} {st.full}</div>}
        <div className="cc-wp-row">
          <input className="cc-input" value={v} onChange={(e) => setV(e.target.value)} maxLength={120} disabled={st.left <= 0} placeholder={st.left > 0 ? 'Vế sau theo ý em…' : 'Em đã nối đủ 3 câu'} aria-label="Vế sau" />
          <button className="cc-btn" type="submit" disabled={busy || st.left <= 0 || !v.trim()}>Dán</button>
        </div>
        <span className="cc-hint" style={{ color: '#5a4710' }}>Còn {st.left} lượt cho câu này.</span>
        {msg.t && <span className={msg.ok ? 'cc-ok' : 'cc-err'} style={{ color: msg.ok ? '#0f5132' : '#8a1c1c' }}>{msg.t}</span>}
      </form>
      <div className="cc-wallbar"><span className="cc-label">Tường nối câu · {lines.length}</span><span className="cc-hint">Thả tim câu em thích nhất</span></div>
      {lines.length ? (
        <div className="cc-wp-wall">
          {lines.map((l, i) => (
            <article key={l.id} className={`cc-wp-note n${i % 4}${l.mine ? ' mine' : ''}`}>
              <p><span>{st.first} </span><b>{l.body}</b></p>
              <div className="cc-wp-note-f">
                <span>{l.mine ? 'Câu của em' : l.author}</span>
                <button type="button" className={`cc-wp-heart${l.hearted ? ' on' : ''}`} onClick={() => heart(l)} aria-pressed={!!l.hearted} aria-label="Thả tim">{l.hearted ? '♥' : '♡'} {l.hearts}</button>
              </div>
            </article>
          ))}
        </div>
      ) : <div className="cc-empty">Chưa có câu nào. Em nối câu đầu tiên đi!</div>}
    </div>
  );
}

function ChainView({ chain, oddCheck = true }) {
  const end = useRef(null);
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }, [chain.length]);
  return (
    <div className="cc-wp-chain" aria-live="polite">
      {chain.map((c, i) => (
        <span key={`${c.w}-${i}`} className="cc-wp-link">
          {i > 0 && <span className="arr" aria-hidden="true">→</span>}
          <span className={`cc-wp-w${c.mine ? ' me' : ''}${c.bot ? ' bot' : ''}${oddCheck && i > 0 && !WP_DSET.has(normWord(c.w)) ? ' odd' : ''}`}>{c.w}<small>{c.mine ? 'em' : c.author}</small></span>
        </span>
      ))}
      <span ref={end} />
    </div>
  );
}

function Chain({ st, room, token, reload, offset }) {
  const [v, setV] = useState('');
  const [msg, setMsg] = useState({ t: '', ok: false });
  const [busy, setBusy] = useState(false);
  const chain = st.chain || [];
  const last = chain[chain.length - 1];
  const now = useNow(!!last);
  const left = last ? st.chain_seconds - (now + offset - ms(last.at)) / 1000 : 0;
  const over = !!last && left <= 0;
  useEffect(() => { setMsg({ t: '', ok: false }); }, [st.chain_round]);
  if (!last) return <div className="cc-wait"><span className="cc-pulse" style={{ background: 'var(--wp)' }} /><span className="big">Chờ thầy mở ván nối từ…</span><span className="cc-hint">Trong lúc chờ, em vào tab “Đấu Lumi” luyện trước nhé.</span></div>;
  const need = lastSyl(last.w);
  const send = async (e) => {
    e.preventDefault(); const w = normWord(v); if (!w) return;
    if (w.split(' ').length !== 2) { setMsg({ t: ccError('two_syllables'), ok: false }); return; }
    if (w.split(' ')[0] !== need) { setMsg({ t: `Phải bắt đầu bằng “${need}”.`, ok: false }); return; }
    setBusy(true); setMsg({ t: '', ok: false });
    try { await wpWord(room, token, w); setV(''); setMsg({ t: WP_DSET.has(w) ? 'Nối chuẩn!' : 'Từ lạ, vẫn được tính. Cả lớp xem có hợp lý không nhé.', ok: true }); ccAnnounce(room, { kind: 'wp' }); reload(); } catch (ex) { setMsg({ t: ccError(ex), ok: false }); reload(); } finally { setBusy(false); }
  };
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="cc-wp-chainhead">
        <div><span className="cc-label">Ván {st.chain_round} · chuỗi dài {chain.length} từ</span><span className="cc-hint" style={{ display: 'block' }}>Kỷ lục của lớp: {Math.max(st.best || 0, chain.length)} từ</span></div>
        <span className={`cc-clock${!over && left <= 5 ? ' hot' : ''}`}>{over ? 'Đứt chuỗi' : `${Math.ceil(left)}s`}</span>
      </div>
      <ChainView chain={chain} />
      {over ? (
        <div className="cc-result bad"><span>Hết {st.chain_seconds} giây không ai nối được. Chuỗi dừng ở {chain.length} từ, chờ thầy mở ván mới.</span></div>
      ) : (
        <form className="cc-wp-row" onSubmit={send}>
          <input className="cc-input" value={v} onChange={(e) => setV(e.target.value)} maxLength={30} placeholder={`Bắt đầu bằng “${need}…”`} aria-label="Từ nối tiếp" autoComplete="off" autoCapitalize="none" />
          <button className="cc-btn gold" type="submit" disabled={busy || !v.trim()}>Nối</button>
        </form>
      )}
      {msg.t && <span className={msg.ok ? 'cc-ok' : 'cc-err'}>{msg.t}</span>}
      <p className="cc-hint" style={{ margin: 0 }}>Luật: từ 2 tiếng, tiếng đầu trùng tiếng cuối của từ trước, không lặp từ, không tự nối 2 lần liền. Ai cũng nối được, nhanh tay nhé!</p>
    </div>
  );
}

// luyện riêng với Lumi (chạy trên máy, không lưu)
const LUMI_S = 15;
function LumiChain() {
  const [chain, setChain] = useState([]);
  const [v, setV] = useState('');
  const [msg, setMsg] = useState({ t: '', ok: false });
  const [startAt, setStartAt] = useState(null);
  const [over, setOver] = useState(false);
  const [best, setBest] = useState(0);
  const now = useNow(!!startAt && !over);
  const left = startAt ? Math.max(0, LUMI_S - (now - startAt) / 1000) : LUMI_S;
  const start = useCallback(() => {
    const w = WP_STARTS[Math.floor(Math.random() * WP_STARTS.length)];
    setChain([{ w, author: 'Lumi', bot: true }]); setOver(false); setV(''); setMsg({ t: 'Lumi mở màn. Tới lượt em!', ok: true }); setStartAt(Date.now());
  }, []);
  useEffect(() => { start(); }, [start]);
  useEffect(() => {
    if (startAt && !over && left <= 0) { setOver(true); setBest((b) => Math.max(b, chain.length)); setMsg({ t: 'Hết giờ! Lumi thắng ván này.', ok: false }); }
  }, [left, startAt, over, chain.length]);
  const used = useMemo(() => new Set(chain.map((c) => c.w)), [chain]);
  const send = (e) => {
    e.preventDefault(); if (over) { start(); return; }
    const w = normWord(v); if (!w) return; const p = w.split(' ');
    const need = lastSyl(chain[chain.length - 1].w);
    if (p.length !== 2) { setMsg({ t: ccError('two_syllables'), ok: false }); return; }
    if (p[0] !== need) { setMsg({ t: `Phải bắt đầu bằng “${need}”.`, ok: false }); return; }
    if (used.has(w)) { setMsg({ t: 'Từ này dùng rồi.', ok: false }); return; }
    const next = [...chain, { w, author: 'em', mine: true }]; setChain(next); setV(''); setStartAt(null);
    setMsg({ t: WP_DSET.has(w) ? 'Chuẩn! Lumi đang nghĩ…' : 'Từ lạ, tạm chấp nhận. Lumi đang nghĩ…', ok: true });
    setTimeout(() => {
      const opts = (WP_BY_FIRST[p[1]] || []).filter((x) => !used.has(x) && x !== w);
      if (!opts.length) { setOver(true); setBest((b) => Math.max(b, next.length)); setMsg({ t: `Lumi bí từ bắt đầu bằng “${p[1]}”. Em thắng! Chuỗi dài ${next.length} từ.`, ok: true }); return; }
      const bw = opts[Math.floor(Math.random() * opts.length)];
      setChain((c) => [...c, { w: bw, author: 'Lumi', bot: true }]); setMsg({ t: 'Tới lượt em!', ok: true }); setStartAt(Date.now());
    }, 650);
  };
  const need = chain.length ? lastSyl(chain[chain.length - 1].w) : '';
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="cc-wp-chainhead">
        <div><span className="cc-label">Luyện với Lumi · {LUMI_S} giây mỗi lượt</span><span className="cc-hint" style={{ display: 'block' }}>Kỷ lục của em: {best} từ</span></div>
        <span className={`cc-clock${!over && startAt && left <= 5 ? ' hot' : ''}`}>{over ? 'Hết ván' : startAt ? `${Math.ceil(left)}s` : '…'}</span>
      </div>
      <ChainView chain={chain} />
      <form className="cc-wp-row" onSubmit={send}>
        <input className="cc-input" value={v} onChange={(e) => setV(e.target.value)} maxLength={30} disabled={over || !startAt} placeholder={need ? `Bắt đầu bằng “${need}…”` : ''} aria-label="Từ nối tiếp" autoComplete="off" autoCapitalize="none" />
        <button className="cc-btn gold" type="submit" disabled={!over && (!startAt || !v.trim())}>{over ? 'Ván mới' : 'Nối'}</button>
      </form>
      {msg.t && <span className={msg.ok ? 'cc-ok' : 'cc-err'}>{msg.t}</span>}
    </div>
  );
}

/* =================================================================== Tầng Thí Nghiệm */
export function LabRoom({ room, token }) {
  const fetcher = useCallback(() => labState(room, token), [room, token]);
  const [st, reload, offset] = usePoll(fetcher, room, 'lab');
  const draftKey = st ? `cc_lab_${room}_${st.round}` : '';
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState({ t: '', ok: false });
  const sentRef = useRef('');
  useEffect(() => {
    if (!draftKey) return;
    let d = ''; try { d = localStorage.getItem(draftKey) || ''; } catch { /* ignore */ }
    setBody(d || st?.mine?.body || ''); sentRef.current = st?.mine?.body || ''; setMsg({ t: '', ok: false });
  }, [draftKey]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (draftKey) { try { localStorage.setItem(draftKey, body); } catch { /* ignore */ } } }, [draftKey, body]);
  const started = ms(st?.started_at);
  const now = useNow(!!started);
  const left = started ? st.seconds - (now + offset - started) / 1000 : null;
  const submit = useCallback(async (auto) => {
    const b = body.trim(); if (!b || busy) return;
    if (auto && b === sentRef.current) return;
    setBusy(true); setMsg({ t: '', ok: false });
    try {
      const r = await labAnswer(room, token, b); sentRef.current = b;
      setMsg({ t: auto ? 'Hết giờ, bài đã tự nộp.' : r?.late ? 'Đã nộp (sau giờ).' : 'Đã nộp! Em vẫn sửa và nộp lại được tới khi có đề mới.', ok: true });
      ccAnnounce(room, { kind: 'lab' }); reload();
    } catch (ex) { setMsg({ t: ccError(ex), ok: false }); } finally { setBusy(false); }
  }, [body, busy, room, token, reload]);
  // hết giờ -> tự nộp
  const fired = useRef('');
  useEffect(() => {
    if (left != null && left <= 0 && fired.current !== st?.started_at) { fired.current = st?.started_at; submit(true); }
  }, [left, st?.started_at, submit]);

  return (
    <section className="cc-sec cc-lab">
      <Head id="lab" sub="Tầng hầm B3 dưới Trung tâm Sáng tạo. Không có đáp án đúng, chỉ có ý tưởng lạ." />
      {!st ? <p className="cc-hint">Đang xuống tầng hầm…</p> : !st.prompt ? (
        <div className="cc-wait cc-lab-wait"><span className="cc-pulse" style={{ background: 'var(--neon)' }} /><span className="big">Chờ người phỏng vấn ra đề…</span><span className="cc-hint">Khi đề hiện lên, em có thời gian giới hạn để viết càng nhiều ý càng tốt.</span></div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          <div className="cc-lab-card">
            <div className="cc-lab-top"><span className="cc-lab-cat">{st.cat || 'Đề tự do'}</span>
              <span className={`cc-lab-clock${left != null && left > 0 && left <= 10 ? ' hot' : ''}`}>{left == null ? 'Chờ bấm giờ' : left > 0 ? fmtClock(left) : 'Hết giờ'}</span></div>
            <div className="cc-lab-prompt">{st.prompt}</div>
            {st.twist && <div className="cc-lab-twist"><b>Ràng buộc:</b> {st.twist}</div>}
          </div>
          <textarea className="cc-input cc-lab-area" rows={7} maxLength={3000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Viết thật nhiều ý, mỗi ý một dòng. Ý điên rồ cũng được!" aria-label="Câu trả lời" />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="cc-hint">{body.split('\n').filter((x) => x.trim()).length} ý · {body.length}/3000</span>
            <button type="button" className="cc-btn cc-lab-btn" style={{ marginLeft: 'auto' }} disabled={busy || !body.trim()} onClick={() => submit(false)}>{busy ? 'Đang nộp…' : st.mine ? 'Nộp lại' : 'Nộp bài'}</button>
          </div>
          {st.mine && !msg.t && <span className="cc-ok">Đã nhận bài lúc {new Date(st.mine.at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}{st.mine.late ? ' (sau giờ)' : ''}.</span>}
          {msg.t && <span className={msg.ok ? 'cc-ok' : 'cc-err'}>{msg.t}</span>}
        </div>
      )}
    </section>
  );
}

/* =================================================================== Đảo Phỏng Vấn */
export function SurveyIsland({ room, token }) {
  const [d, setD] = useState(null);
  const [ans, setAns] = useState({});
  const [sent, setSent] = useState(0);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(async () => { try { setD(await formGet(room)); } catch { /* giữ phiếu cũ */ } }, [room]);
  useEffect(() => { load(); const id = setInterval(load, 15000); return () => clearInterval(id); }, [load]);
  const form = d?.form;
  const set = (id, v) => setAns((a) => ({ ...a, [id]: v }));
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    const clean = Object.fromEntries(Object.entries(ans).filter(([, v]) => (Array.isArray(v) ? v.length : v !== '' && v != null)));
    if (!Object.keys(clean).length) { setErr('Em chưa trả lời câu nào.'); return; }
    setBusy(true);
    try { await formSubmit(room, token, clean); ccAnnounce(room, { kind: 'form' }); setSent((n) => n + 1); setDone(true); setAns({}); window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (ex) { setErr(ccError(ex)); } finally { setBusy(false); }
  };
  if (!d) return <section className="cc-sec"><p className="cc-hint">Đang mở phiếu…</p></section>;
  if (!form || !(form.qs || []).length) return <section className="cc-sec"><Head id="survey" sub="Phiếu khảo sát" /><div className="cc-wait"><span className="cc-pulse" /><span className="big">Phiếu đang được soạn…</span><span className="cc-hint">Đợi một chút rồi mở lại nhé.</span></div></section>;
  if (!d.open) return <section className="cc-sec"><Head id="survey" sub={d.title} /><div className="cc-wait"><span className="big">Phiếu đang tạm đóng</span><span className="cc-hint">Cảm ơn bạn đã ghé Đảo Phỏng Vấn.</span></div></section>;
  if (done) {
    return (
      <section className="cc-sec">
        <div className="cc-sv-thanks">
          <span className="material-symbols-outlined" aria-hidden="true">task_alt</span>
          <h2>Cảm ơn bạn!</h2>
          <p>Câu trả lời đã được lưu{sent > 1 ? ` (${sent} phiếu từ máy này)` : ''}.</p>
          <button type="button" className="cc-btn" onClick={() => setDone(false)}>Điền phiếu khác</button>
          <span className="cc-hint">Đang phỏng vấn nhiều người trên cùng một máy? Bấm “Điền phiếu khác” cho người tiếp theo.</span>
        </div>
      </section>
    );
  }
  return (
    <section className="cc-sec">
      <form className="cc-sv-paper" onSubmit={submit}>
        <div className="cc-sv-cover"><span className="cc-label" style={{ color: '#0b3a52' }}>Đảo Phỏng Vấn · Creative City</span><h2>{form.title || d.title}</h2>{form.desc && <p>{form.desc}</p>}</div>
        {form.qs.map((q, i) => (
          <fieldset key={q.id || i} className="cc-sv-q">
            <legend><span className="n">{i + 1}</span>{q.t}</legend>
            {q.type === 'text' && <input className="cc-input" value={ans[q.id] || ''} onChange={(e) => set(q.id, e.target.value)} maxLength={300} placeholder="Câu trả lời" aria-label={q.t} />}
            {q.type === 'long' && <textarea className="cc-input" rows={3} value={ans[q.id] || ''} onChange={(e) => set(q.id, e.target.value)} maxLength={1500} placeholder="Câu trả lời" aria-label={q.t} />}
            {q.type === 'choice' && <div className="cc-sv-opts">{(q.opts || []).map((o) => (
              <label key={o} className={ans[q.id] === o ? 'on' : ''}><input type="radio" name={`q-${q.id}`} checked={ans[q.id] === o} onChange={() => set(q.id, o)} />{o}</label>))}</div>}
            {q.type === 'multi' && <div className="cc-sv-opts">{(q.opts || []).map((o) => {
              const cur = Array.isArray(ans[q.id]) ? ans[q.id] : []; const on = cur.includes(o);
              return <label key={o} className={on ? 'on' : ''}><input type="checkbox" checked={on} onChange={() => set(q.id, on ? cur.filter((x) => x !== o) : [...cur, o])} />{o}</label>;
            })}</div>}
            {q.type === 'scale' && <div className="cc-sv-scale">{[1, 2, 3, 4, 5].map((n) => (
              <label key={n} className={ans[q.id] === n ? 'on' : ''}><input type="radio" name={`q-${q.id}`} checked={ans[q.id] === n} onChange={() => set(q.id, n)} /><span>{n}</span></label>))}
              <small><span>Thấp</span><span>Cao</span></small></div>}
            {!SV_TYPES[q.type] && <span className="cc-hint">Loại câu hỏi chưa hỗ trợ.</span>}
          </fieldset>
        ))}
        {err && <span className="cc-err" style={{ color: '#8a1c1c' }}>{err}</span>}
        <button className="cc-btn cc-sv-send" type="submit" disabled={busy}>{busy ? 'Đang gửi…' : 'Gửi câu trả lời'}</button>
      </form>
    </section>
  );
}
