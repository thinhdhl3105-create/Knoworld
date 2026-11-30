'use client';

// v80: MÀN CHIẾU cho 3 khu mới — Đảo Chơi Chữ, Tầng Thí Nghiệm (basement), Đảo Phỏng Vấn.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ccChannel, ccError, CC_ANON } from '@/lib/creative';
import {
  WP_CADAO, WP_STARTS, WP_DSET, normWord, lastSyl, wpState, labState,
  adminWpLines, adminWpDelLine, adminWpChainAll, adminWpNewChain,
  LAB_TESTS, LAB_CATS, LAB_RUBRIC, LAB_TIMES, adminLabAnswers, adminLabStart, adminLabScore,
  SV_TYPES, SV_TEMPLATES, svBlank, svId, svCell, adminFormResponses, adminFormClear, adminFormDel,
} from '@/lib/creativeIslands';
import { Av } from '../ui';

const ms = (iso) => (iso ? Date.parse(iso) : 0);
const fmtClock = (s) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const safeName = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
  .replace(/[^A-Za-z0-9 _-]+/g, '').trim().replace(/\s+/g, '-').slice(0, 40) || 'x';
const stamp = () => { const d = new Date(); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`; };
function useNow(active, every = 250) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { if (!active) return undefined; const id = setInterval(() => setNow(Date.now()), every); return () => clearInterval(id); }, [active, every]);
  return now;
}
function usePoll(fn, code, kind, every = 1800) {
  const [data, setData] = useState(null);
  const [offset, setOffset] = useState(0);
  const load = useCallback(async () => { try { const d = await fn(); if (d?.now) setOffset(ms(d.now) - Date.now()); setData(d); } catch { /* ignore */ } }, [fn]);
  useEffect(() => {
    load(); const id = setInterval(load, every);
    const ch = ccChannel(code, (m) => { if (!m?.kind || m.kind === kind) load(); });
    return () => { clearInterval(id); ch.close(); };
  }, [load, code, kind, every]);
  return [data, load, offset];
}
function HH({ title, sub, children }) {
  return <div className="cc-hh"><div><span className="cc-label">{sub}</span><h2>{title}</h2></div><div className="ctrl">{children}</div></div>;
}
function DlBtn({ run, label, icon = 'download', className = 'cc-btn ghost sm' }) {
  const [st, setSt] = useState('');
  const go = async () => {
    if (st && !st.startsWith('!')) return;
    setSt('Đang chuẩn bị…');
    try { await run(); setSt('Đã tải ✓'); setTimeout(() => setSt(''), 2500); } catch (e) { setSt(`!${ccError(e)}`); setTimeout(() => setSt(''), 4000); }
  };
  return (
    <button type="button" className={className} onClick={go} disabled={!!st && !st.startsWith('!')} title={st.startsWith('!') ? st.slice(1) : label}>
      <span className="material-symbols-outlined" style={{ fontSize: 17 }}>{icon}</span>{st ? (st.startsWith('!') ? st.slice(1) : st) : label}
    </button>
  );
}
async function writeXlsx(sheets, file) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  sheets.forEach(({ name, rows, cols }) => {
    const ws = XLSX.utils.json_to_sheet(rows.length ? rows : [{ 'Ghi chú': 'Chưa có dữ liệu' }]);
    if (cols) ws['!cols'] = cols.map((w) => ({ wch: w }));
    XLSX.utils.book_append_sheet(wb, ws, name);
  });
  XLSX.writeFile(wb, file);
}

/* ============================== tải về (dùng cả ở tab Phòng) ============================== */
export async function downloadWordsXlsx(code, title) {
  const [lines, chain] = await Promise.all([adminWpLines(code), adminWpChainAll(code)]);
  if (!lines.length && !chain.length) throw new Error('Lớp này chưa có câu nối hay từ nối nào.');
  const idx = {};
  await writeXlsx([
    { name: 'Noi ca dao', cols: [5, 7, 34, 40, 22, 6, 18], rows: lines.map((l, i) => ({ STT: i + 1, 'Câu số': l.round, 'Vế đầu': l.first, 'Vế sau (học sinh)': l.body, 'Người nối': l.author, Tim: l.hearts || 0, 'Gửi lúc': fmtTime(l.created_at) })) },
    { name: 'Noi tu', cols: [6, 6, 18, 22, 18], rows: chain.map((c) => { idx[c.round] = (idx[c.round] || 0) + 1; return { 'Ván': c.round, 'Thứ tự': idx[c.round], 'Từ': c.word, 'Người nối': c.author, 'Lúc': fmtTime(c.created_at) }; }) },
  ], `ChoiChu_${code}_${safeName(title)}_${stamp()}.xlsx`);
}
export async function downloadLabXlsx(code, title) {
  const rows = await adminLabAnswers(code);
  if (!rows.length) throw new Error('Chưa có bài nào.');
  const sc = (a, i) => (Array.isArray(a.scores) ? a.scores[i] ?? '' : '');
  const tot = (a) => (Array.isArray(a.scores) ? a.scores.reduce((x, y) => x + (Number(y) || 0), 0) : '');
  const byWho = {};
  rows.forEach((a) => { const k = a.author || 'Ứng viên'; byWho[k] = byWho[k] || { n: 0, s: 0, c: 0 }; byWho[k].n += 1; if (Array.isArray(a.scores)) { byWho[k].s += tot(a); byWho[k].c += 1; } });
  await writeXlsx([
    { name: 'Bai lam', cols: [5, 22, 6, 50, 60, 9, 9, 9, 9, 7, 30, 8, 18], rows: rows.map((a, i) => ({
      STT: i + 1, 'Ứng viên': a.author, 'Đề số': a.round, 'Đề': a.prompt, 'Câu trả lời': a.body,
      [LAB_RUBRIC[0][0]]: sc(a, 0), [LAB_RUBRIC[1][0]]: sc(a, 1), [LAB_RUBRIC[2][0]]: sc(a, 2), [LAB_RUBRIC[3][0]]: sc(a, 3),
      'Tổng /20': tot(a), 'Ghi chú': a.note || '', 'Nộp muộn': a.late ? 'Có' : '', 'Nộp lúc': fmtTime(a.updated_at || a.created_at) })) },
    { name: 'Tong hop ung vien', cols: [24, 10, 10, 14], rows: Object.entries(byWho).sort((a, b) => (b[1].c ? b[1].s / b[1].c : 0) - (a[1].c ? a[1].s / a[1].c : 0)).map(([k, v]) => ({
      'Ứng viên': k, 'Số đề làm': v.n, 'Số đề đã chấm': v.c, 'Điểm TB /20': v.c ? Math.round((v.s / v.c) * 10) / 10 : '' })) },
  ], `ThiNghiem_${code}_${safeName(title)}_${stamp()}.xlsx`);
}
export async function downloadSurveyXlsx(code, title, form) {
  const rows = await adminFormResponses(code);
  if (!rows.length) throw new Error('Chưa có câu trả lời nào.');
  const qs = form?.qs || [];
  await writeXlsx([
    { name: 'Cau tra loi', cols: [5, 18, ...qs.map(() => 30)], rows: rows.map((r, i) => {
      const o = { STT: i + 1, 'Gửi lúc': fmtTime(r.created_at) };
      qs.forEach((q, j) => { o[`${j + 1}. ${q.t}`.slice(0, 120)] = svCell(q, r.answers?.[q.id]); });
      return o;
    }) },
    { name: 'Tom tat', cols: [50, 30, 10, 10], rows: summarize(qs, rows).flatMap((s) => (s.kind === 'count'
      ? s.items.map((it) => ({ 'Câu hỏi': s.q.t, 'Lựa chọn': it.o, 'Số người': it.n, '%': it.p }))
      : s.kind === 'scale' ? [{ 'Câu hỏi': s.q.t, 'Lựa chọn': 'Điểm trung bình /5', 'Số người': s.n, '%': s.avg }]
        : [{ 'Câu hỏi': s.q.t, 'Lựa chọn': `${s.n} câu trả lời chữ (xem sheet Cau tra loi)`, 'Số người': s.n, '%': '' }])) },
  ], `KhaoSat_${code}_${safeName(form?.title || title)}_${stamp()}.xlsx`);
}
function summarize(qs, rows) {
  return qs.map((q) => {
    const vals = rows.map((r) => r.answers?.[q.id]).filter((v) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length));
    if (q.type === 'choice' || q.type === 'multi') {
      const n = vals.length;
      const items = (q.opts || []).map((o) => { const c = vals.filter((v) => (Array.isArray(v) ? v.includes(o) : v === o)).length; return { o, n: c, p: n ? Math.round((c / n) * 100) : 0 }; });
      return { q, kind: 'count', n, items };
    }
    if (q.type === 'scale') {
      const nums = vals.map(Number).filter((x) => x >= 1 && x <= 5);
      const avg = nums.length ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10 : 0;
      return { q, kind: 'scale', n: nums.length, avg, items: [5, 4, 3, 2, 1].map((s) => ({ o: `${s} điểm`, n: nums.filter((x) => x === s).length, p: nums.length ? Math.round((nums.filter((x) => x === s).length / nums.length) * 100) : 0 })) };
    }
    return { q, kind: 'text', n: vals.length, vals: vals.map(String) };
  });
}

/* =================================================================== Đảo Chơi Chữ */
export function HostWords({ room, code, title, patchRoom, ping }) {
  const fetcher = useCallback(() => wpState(code, null), [code]);
  const [st, reload, offset] = usePoll(fetcher, code, 'wp');
  const mode = room.wp_mode === 'chain' ? 'chain' : 'cadao';
  const act = async (fn) => { try { await fn(); ping(); reload(); } catch { /* lỗi hiện ở patchRoom */ } };
  return (
    <>
      <HH title="Đảo Chơi Chữ" sub="Nối ca dao theo ý mình · nối từ cả lớp">
        <div className="cc-sortseg" role="tablist" aria-label="Trò chơi">
          <button type="button" className={mode === 'cadao' ? 'on' : ''} onClick={() => act(() => patchRoom({ wp_mode: 'cadao', station: 'words' }))}>Nối ca dao</button>
          <button type="button" className={mode === 'chain' ? 'on' : ''} onClick={() => act(() => patchRoom({ wp_mode: 'chain', station: 'words' }))}>Nối từ cả lớp</button>
        </div>
        <DlBtn label="Tải kết quả (.xlsx)" run={() => downloadWordsXlsx(code, title)} />
      </HH>
      {mode === 'cadao'
        ? <HostCadao room={room} st={st} code={code} patchRoom={patchRoom} reload={reload} ping={ping} />
        : <HostChain room={room} st={st} code={code} patchRoom={patchRoom} reload={reload} offset={offset} ping={ping} />}
    </>
  );
}

function HostCadao({ room, st, patchRoom, reload, ping }) {
  const [custom, setCustom] = useState({ a: '', b: '' });
  const [del, setDel] = useState('');
  const use = async (a, b) => { await patchRoom({ wp_mode: 'cadao', wp_first: a.trim(), wp_full: (b || '').trim() || null, wp_round: (room.wp_round || 0) + 1, wp_reveal: false, station: 'words' }); reload(); };
  const pickRandom = () => { const pool = WP_CADAO.filter((c) => c.a !== room.wp_first); const c = pool[Math.floor(Math.random() * pool.length)]; use(c.a, c.b); };
  const lines = st?.lines || [];
  return (
    <div className="cc-wp-host">
      <div style={{ display: 'grid', gap: 14, alignContent: 'start', minWidth: 0 }}>
        <div className="cc-wp-card big">
          {room.wp_first ? <>
            <span className="cc-label" style={{ color: '#3b2a00' }}>Câu {room.wp_round} · cả lớp viết vế sau, đúng sai không quan trọng</span>
            <div className="cc-wp-first">{room.wp_first}<span className="blank" aria-hidden="true" /></div>
            {room.wp_reveal && room.wp_full && <div className="cc-wp-orig"><b>Câu gốc:</b> {room.wp_first} {room.wp_full}</div>}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {room.wp_full && <button type="button" className="cc-btn sm" onClick={() => patchRoom({ wp_reveal: !room.wp_reveal })}>{room.wp_reveal ? 'Ẩn câu gốc' : 'Hiện câu gốc'}</button>}
              <button type="button" className="cc-btn ghost sm cc-wp-dark" onClick={pickRandom}>Câu ngẫu nhiên tiếp ›</button>
            </div>
          </> : <>
            <span className="cc-label" style={{ color: '#3b2a00' }}>Chưa ra câu</span>
            <div className="cc-wp-first">Chọn một câu bên phải hoặc bấm câu ngẫu nhiên</div>
            <button type="button" className="cc-btn sm" style={{ justifySelf: 'start' }} onClick={pickRandom}>🎲 Câu ngẫu nhiên</button>
          </>}
        </div>
        <div className="cc-wallbar"><span className="cc-label">Tường nối câu · {lines.length} câu</span><span className="cc-hint">Câu nhiều tim nổi lên đầu</span></div>
        {lines.length ? (
          <div className="cc-wp-wall big">
            {lines.map((l, i) => (
              <article key={l.id} className={`cc-wp-note n${i % 4}${i < 3 && l.hearts > 0 ? ' top' : ''}`}>
                {i < 3 && l.hearts > 0 && <span className="cc-wp-medal">{['🥇', '🥈', '🥉'][i]}</span>}
                <p><span>{room.wp_first} </span><b>{l.body}</b></p>
                <div className="cc-wp-note-f">
                  <span>{l.author}</span><span>♥ {l.hearts}</span>
                  {del === l.id
                    ? <button type="button" className="cc-wp-x" onClick={async () => { setDel(''); await adminWpDelLine(l.id); ping(); reload(); }}>Xoá?</button>
                    : <button type="button" className="cc-wp-x" onClick={() => setDel(l.id)} aria-label="Xoá câu này">✕</button>}
                </div>
              </article>
            ))}
          </div>
        ) : <div className="cc-empty">{room.wp_first ? 'Chờ học sinh nối câu…' : 'Ra câu đầu tiên để bắt đầu.'}</div>}
      </div>
      <div className="cc-glass cc-card" style={{ alignContent: 'start' }}>
        <span className="cc-label">Tự ra vế đầu</span>
        <input className="cc-input" value={custom.a} onChange={(e) => setCustom((c) => ({ ...c, a: e.target.value }))} placeholder="VD: Đi học về muộn," aria-label="Vế đầu" maxLength={120} />
        <input className="cc-input" value={custom.b} onChange={(e) => setCustom((c) => ({ ...c, b: e.target.value }))} placeholder="Vế gốc (không bắt buộc)" aria-label="Vế gốc" maxLength={160} />
        <button type="button" className="cc-btn sm" disabled={!custom.a.trim()} onClick={() => { use(custom.a, custom.b); setCustom({ a: '', b: '' }); }}>Dùng câu này</button>
        <span className="cc-label" style={{ marginTop: 6 }}>Kho ca dao tục ngữ ({WP_CADAO.length})</span>
        <div className="cc-wp-bank">
          {WP_CADAO.map((c) => (
            <button key={c.a} type="button" className={room.wp_first === c.a ? 'on' : ''} onClick={() => use(c.a, c.b)}>
              <small>{c.k}</small><b>{c.a}</b><span>{c.b}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function HostChain({ room, st, code, patchRoom, reload, offset, ping }) {
  const [start, setStart] = useState('');
  const [err, setErr] = useState('');
  const chain = st?.chain || [];
  const last = chain[chain.length - 1];
  const now = useNow(!!last);
  const secs = st?.chain_seconds || room.wp_chain_seconds || 20;
  const left = last ? secs - (now + offset - ms(last.at)) / 1000 : 0;
  const over = !!last && left <= 0;
  const newRound = async (w) => {
    const word = normWord(w || WP_STARTS[Math.floor(Math.random() * WP_STARTS.length)]);
    if (word.split(' ').length !== 2) { setErr('Từ mở màn phải có đúng 2 tiếng.'); return; }
    setErr('');
    try { await adminWpNewChain(code, (room.wp_chain_round || 0) + 1, word); await patchRoom({ station: 'words' }); setStart(''); ping(); reload(); } catch (e) { setErr(ccError(e)); }
  };
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="cc-wp-chainstage">
        <div className="cc-wp-chainhead">
          <div><span className="cc-label">{last ? `Ván ${room.wp_chain_round} · ${chain.length} từ` : 'Chưa mở ván'}</span>
            <span className="cc-hint" style={{ display: 'block' }}>Kỷ lục của lớp: {Math.max(st?.best || 0, chain.length)} từ · mỗi lượt {secs} giây</span></div>
          <span className={`cc-bigclock${!over && last && left <= 5 ? ' hot' : ''}`} style={{ fontSize: 54 }}>{!last ? '—' : over ? 'Đứt!' : Math.ceil(left)}</span>
        </div>
        {last ? (
          <div className="cc-wp-chain big">
            {chain.map((c, i) => (
              <span key={`${c.w}-${i}`} className="cc-wp-link">
                {i > 0 && <span className="arr" aria-hidden="true">→</span>}
                <span className={`cc-wp-w${i === chain.length - 1 ? ' last' : ''}${i > 0 && !WP_DSET.has(c.w) ? ' odd' : ''}`}>{c.w}<small>{c.author}</small></span>
              </span>
            ))}
          </div>
        ) : <div className="cc-empty">Mở ván để cả lớp bắt đầu nối từ.</div>}
        {last && !over && <div className="cc-wp-next">Từ tiếp theo bắt đầu bằng <b>“{lastSyl(last.w)}”</b></div>}
        {over && <div className="cc-result bad"><span>Chuỗi đứt ở {chain.length} từ. Mở ván mới nhé!</span></div>}
      </div>
      <div className="cc-glass cc-card">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input className="cc-input" style={{ flex: '1 1 200px', width: 'auto' }} value={start} onChange={(e) => setStart(e.target.value)} placeholder="Từ mở màn (để trống = ngẫu nhiên)" aria-label="Từ mở màn" maxLength={30} />
          <button type="button" className="cc-btn gold" onClick={() => newRound(start)}>{last ? 'Mở ván mới' : 'Mở ván đầu tiên'}</button>
          <label className="cc-hint" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Giây mỗi lượt
            <select className="cc-input" style={{ width: 'auto', height: 34 }} value={secs} onChange={(e) => patchRoom({ wp_chain_seconds: Number(e.target.value) })}>
              {[10, 15, 20, 30, 45, 60].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
        </div>
        {err && <span className="cc-err">{err}</span>}
        <span className="cc-hint">Ai cũng nối được, không cần theo lượt; một bạn không được nối 2 lần liền. Từ không có trong từ điển hiện màu vàng để cả lớp cùng xem có hợp lý không.</span>
      </div>
    </div>
  );
}

/* =================================================================== Tầng Thí Nghiệm */
export function HostLab({ room, code, title, players, patchRoom, ping, reloadRooms }) {
  const fetcher = useCallback(() => labState(code, null), [code]);
  const [st, reload, offset] = usePoll(fetcher, code, 'lab');
  const [answers, setAnswers] = useState([]);
  const loadAns = useCallback(async () => { try { setAnswers(await adminLabAnswers(code)); } catch { /* ignore */ } }, [code]);
  useEffect(() => {
    loadAns(); const id = setInterval(loadAns, 2500);
    const ch = ccChannel(code, (m) => { if (m?.kind === 'lab') loadAns(); });
    return () => { clearInterval(id); ch.close(); };
  }, [loadAns, code]);
  const [cat, setCat] = useState('Tất cả');
  const [custom, setCustom] = useState({ p: '', t: '' });
  const [secs, setSecs] = useState(room.lab_seconds || 90);
  useEffect(() => { setSecs(room.lab_seconds || 90); }, [room.lab_seconds]);
  const started = ms(st?.started_at);
  const now = useNow(!!started);
  const left = started ? st.seconds - (now + offset - started) / 1000 : null;
  const setPrompt = async (c, p, t) => { await patchRoom({ lab_cat: c, lab_prompt: p, lab_twist: t || null, lab_round: (room.lab_round || 0) + 1, lab_started_at: null, station: 'lab' }); reload(); };
  const drawRandom = () => {
    const pool = LAB_TESTS.filter((x) => (cat === 'Tất cả' || x[0] === cat) && x[1] !== room.lab_prompt);
    const x = pool[Math.floor(Math.random() * pool.length)]; if (x) setPrompt(...x);
  };
  const go = async () => { try { await adminLabStart(code, secs); ping(); reload(); reloadRooms?.(); } catch { /* ignore */ } };
  const stop = async () => { await patchRoom({ lab_started_at: null }); reload(); };
  const cands = players.filter((p) => p.name !== CC_ANON);
  const cur = answers.filter((a) => a.round === room.lab_round);
  const bank = LAB_TESTS.filter((x) => cat === 'Tất cả' || x[0] === cat);
  // bảng tổng hợp ứng viên (điểm TB các đề đã chấm)
  const board = useMemo(() => {
    const m = {};
    answers.forEach((a) => { if (!Array.isArray(a.scores)) return; const k = a.author || '?'; m[k] = m[k] || { s: 0, c: 0 }; m[k].s += a.scores.reduce((x, y) => x + (Number(y) || 0), 0); m[k].c += 1; });
    return Object.entries(m).map(([k, v]) => ({ k, avg: v.s / v.c, c: v.c })).sort((a, b) => b.avg - a.avg);
  }, [answers]);
  return (
    <div className="cc-labhost">
      <HH title="Tầng Thí Nghiệm · B3" sub="Phỏng vấn nhân sự creative · đề có giờ · chấm 4 tiêu chí">
        <DlBtn label="Tải bài + điểm (.xlsx)" run={() => downloadLabXlsx(code, title)} />
      </HH>
      <div className="cc-lab-card big">
        {room.lab_prompt ? <>
          <div className="cc-lab-top"><span className="cc-lab-cat">Đề {room.lab_round} · {room.lab_cat || 'Đề tự do'}</span>
            <span className={`cc-lab-clock big${left != null && left > 0 && left <= 10 ? ' hot' : ''}`}>{left == null ? fmtClock(secs) : left > 0 ? fmtClock(left) : 'Hết giờ'}</span></div>
          <div className="cc-lab-prompt">{room.lab_prompt}</div>
          {room.lab_twist && <div className="cc-lab-twist"><b>Ràng buộc:</b> {room.lab_twist}</div>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <select className="cc-input" style={{ width: 'auto', height: 36 }} value={secs} onChange={(e) => setSecs(Number(e.target.value))} aria-label="Thời gian">
              {LAB_TIMES.map(([s, l]) => <option key={s} value={s}>{l}</option>)}
            </select>
            {left != null && left > 0
              ? <button type="button" className="cc-btn ghost sm" onClick={stop}>Dừng giờ</button>
              : <button type="button" className="cc-btn cc-lab-btn" onClick={go}>{left != null ? 'Bấm giờ lại' : 'Bắt đầu tính giờ'}</button>}
            <button type="button" className="cc-btn ghost sm" onClick={drawRandom}>Rút đề khác</button>
            <span className="cc-hint" style={{ marginLeft: 'auto' }}>{cur.filter((a) => a.body).length}/{cands.length} ứng viên đã nộp</span>
          </div>
        </> : <>
          <span className="cc-lab-cat">Chưa ra đề</span>
          <div className="cc-lab-prompt" style={{ opacity: 0.7 }}>Chọn một đề trong ngân hàng bên dưới hoặc tự ghi đề.</div>
          <button type="button" className="cc-btn cc-lab-btn" style={{ justifySelf: 'start' }} onClick={drawRandom}>🎲 Rút đề ngẫu nhiên</button>
        </>}
      </div>

      <div className="cc-lab-cols">
        <div style={{ display: 'grid', gap: 10, alignContent: 'start', minWidth: 0 }}>
          <span className="cc-label">Bài của ứng viên · đề {room.lab_round || '—'}</span>
          {cands.length ? cands.map((p) => <Candidate key={`${p.id}-${room.lab_round}`} p={p} room={room} ans={cur.find((a) => a.player_id === p.id)} onSaved={loadAns} />)
            : <div className="cc-empty">Chưa có ứng viên. Mời ứng viên quét QR bên phải và nhập tên.</div>}
          {board.length > 0 && (
            <div className="cc-glass cc-card">
              <span className="cc-label">Tổng hợp ứng viên (điểm TB các đề đã chấm)</span>
              <table className="cc-table"><tbody>{board.map((b, i) => <tr key={b.k}><td>{i + 1}</td><td><b>{b.k}</b></td><td>{b.c} đề</td><td style={{ textAlign: 'right', fontFamily: 'var(--display)' }}>{Math.round(b.avg * 10) / 10}/20</td></tr>)}</tbody></table>
            </div>
          )}
        </div>
        <div className="cc-glass cc-card" style={{ alignContent: 'start' }}>
          <span className="cc-label">Tự ghi đề</span>
          <textarea className="cc-input" style={{ height: 'auto', padding: 10 }} rows={2} value={custom.p} onChange={(e) => setCustom((c) => ({ ...c, p: e.target.value }))} placeholder="VD: Bạn là chiếc bút bi cuối cùng của văn phòng…" aria-label="Đề" maxLength={300} />
          <input className="cc-input" value={custom.t} onChange={(e) => setCustom((c) => ({ ...c, t: e.target.value }))} placeholder="Ràng buộc (không bắt buộc)" aria-label="Ràng buộc" maxLength={160} />
          <button type="button" className="cc-btn sm" disabled={!custom.p.trim()} onClick={() => { setPrompt('Đề của thầy', custom.p.trim(), custom.t.trim()); setCustom({ p: '', t: '' }); }}>Dùng đề này</button>
          <span className="cc-label" style={{ marginTop: 6 }}>Ngân hàng đề ({bank.length})</span>
          <div className="cc-lab-chips">
            {['Tất cả', ...LAB_CATS].map((c) => <button key={c} type="button" className={cat === c ? 'on' : ''} onClick={() => setCat(c)}>{c}</button>)}
          </div>
          <div className="cc-lab-bank">
            {bank.map((x) => (
              <button key={x[1]} type="button" className={room.lab_prompt === x[1] ? 'on' : ''} onClick={() => setPrompt(...x)}>
                <small>{x[0]}</small><span>{x[1]}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Candidate({ p, room, ans, onSaved }) {
  const [sc, setSc] = useState(ans?.scores || [3, 3, 3, 3]);
  const [note, setNote] = useState(ans?.note || '');
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState('');
  useEffect(() => { if (ans?.scores) setSc(ans.scores); if (ans?.note != null) setNote(ans.note); }, [ans?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = sc.reduce((a, b) => a + b, 0);
  const save = async () => {
    setSaved('Đang lưu…');
    try { await adminLabScore({ id: ans?.id, room: room.code, round: room.lab_round, player_id: p.id, author: p.name, prompt: room.lab_prompt || '', scores: sc, note }); setSaved('Đã lưu ✓'); onSaved(); setTimeout(() => setSaved(''), 2000); } catch (e) { setSaved(ccError(e)); }
  };
  const ideas = (ans?.body || '').split('\n').filter((x) => x.trim()).length;
  return (
    <div className={`cc-lab-cand${ans?.body ? ' has' : ''}`}>
      <div className="cc-lab-cand-h">
        <Av name={p.name} color={p.color} /><b>{p.name}</b>
        {ans?.body ? <span className="cc-tag">{ideas} ý{ans.late ? ' · nộp muộn' : ''}</span> : <span className="cc-hint">chưa nộp</span>}
        {Array.isArray(ans?.scores) && <span className="cc-lab-total">{ans.scores.reduce((a, b) => a + b, 0)}/20</span>}
        <button type="button" className="cc-btn ghost sm" style={{ marginLeft: 'auto' }} onClick={() => setOpen((o) => !o)}>{open ? 'Thu gọn' : 'Chấm điểm'}</button>
      </div>
      {ans?.body && <p className="cc-lab-ans">{ans.body}</p>}
      {open && (
        <div className="cc-lab-rub">
          {LAB_RUBRIC.map(([l, h], i) => (
            <label key={l} className="cc-lab-rubrow">
              <span><b>{l}</b><small>{h}</small></span>
              <span className="cc-lab-dots" role="radiogroup" aria-label={l}>
                {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={sc[i] === n} className={sc[i] === n ? 'on' : ''} onClick={() => setSc((s) => s.map((x, j) => (j === i ? n : x)))}>{n}</button>)}
              </span>
            </label>
          ))}
          <input className="cc-input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ghi chú của người phỏng vấn (VD: trả lời miệng, ý số 3 rất hay)" aria-label="Ghi chú" maxLength={1000} />
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <span className="cc-lab-total">Tổng {total}/20</span>
            <button type="button" className="cc-btn cc-lab-btn sm" style={{ marginLeft: 'auto' }} onClick={save}>Lưu điểm</button>
            {saved && <span className="cc-hint">{saved}</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/* =================================================================== Đảo Phỏng Vấn */
export function HostSurvey({ room, code, title, patchRoom, ping }) {
  const [view, setView] = useState(room.form ? 'res' : 'edit');
  const [draft, setDraft] = useState(() => room.form || SV_TEMPLATES[0].make());
  const [dirty, setDirty] = useState(!room.form);
  useEffect(() => { if (room.form && !dirty) setDraft(room.form); }, [room.form]); // eslint-disable-line react-hooks/exhaustive-deps
  const [rows, setRows] = useState(null);
  const load = useCallback(async () => { try { setRows(await adminFormResponses(code)); } catch { /* ignore */ } }, [code]);
  useEffect(() => {
    load(); const id = setInterval(load, 3000);
    const ch = ccChannel(code, (m) => { if (m?.kind === 'form') load(); });
    return () => { clearInterval(id); ch.close(); };
  }, [load, code]);
  const [msg, setMsg] = useState('');
  const save = async () => {
    const clean = { title: draft.title.trim() || 'Phiếu khảo sát', desc: draft.desc.trim(), qs: draft.qs.filter((q) => q.t.trim()).map((q) => ({ ...q, t: q.t.trim(), ...(q.opts ? { opts: q.opts.map((o) => o.trim()).filter(Boolean) } : {}) })) };
    await patchRoom({ form: clean, station: 'survey' }); setDirty(false); setMsg('Đã lưu phiếu. Khách quét QR là thấy phiếu mới.'); ping(); setTimeout(() => setMsg(''), 3000);
  };
  const upd = (fn) => { setDraft((d) => fn(JSON.parse(JSON.stringify(d)))); setDirty(true); };
  return (
    <>
      <HH title="Đảo Phỏng Vấn" sub={`Phiếu khảo sát khách hàng · ${rows?.length ?? 0} câu trả lời`}>
        <div className="cc-sortseg" role="tablist">
          <button type="button" className={view === 'edit' ? 'on' : ''} onClick={() => setView('edit')}>Soạn phiếu{dirty ? ' •' : ''}</button>
          <button type="button" className={view === 'res' ? 'on' : ''} onClick={() => setView('res')}>Kết quả</button>
        </div>
        {room.form && <button type="button" className="cc-btn ghost sm" onClick={() => patchRoom({ form_open: !room.form_open })}>{room.form_open ? 'Tạm đóng phiếu' : 'Mở lại phiếu'}</button>}
        <DlBtn label="Tải Excel" run={() => downloadSurveyXlsx(code, title, room.form)} />
      </HH>
      {room.form && !room.form_open && <span className="cc-err">Phiếu đang tạm đóng: khách quét QR sẽ thấy thông báo, chưa gửi được câu trả lời.</span>}
      {!room.form && <div className="cc-result wait"><span>Phiếu chưa lưu. Chọn mẫu hoặc soạn câu hỏi rồi bấm <b style={{ margin: 0, fontSize: 'inherit' }}>Lưu phiếu</b> để khách quét QR là điền được.</span></div>}
      {view === 'edit'
        ? <SurveyEditor draft={draft} upd={upd} setDraft={(d) => { setDraft(d); setDirty(true); }} save={save} dirty={dirty} msg={msg} hasRows={!!rows?.length} />
        : <SurveyResults form={room.form} rows={rows} code={code} reload={load} />}
    </>
  );
}

function SurveyEditor({ draft, upd, setDraft, save, dirty, msg, hasRows }) {
  const move = (i, d) => upd((x) => { const j = i + d; if (j < 0 || j >= x.qs.length) return x; [x.qs[i], x.qs[j]] = [x.qs[j], x.qs[i]]; return x; });
  return (
    <div className="cc-sv-edit">
      <div className="cc-sv-tpls">
        <span className="cc-label">Mẫu phiếu</span>
        {SV_TEMPLATES.map((t) => <button key={t.id} type="button" onClick={() => setDraft(t.make())}><b>{t.name}</b><small>{t.sub}</small></button>)}
        <button type="button" onClick={() => setDraft(svBlank())}><b>+ Phiếu trống</b><small>Tự soạn từ đầu</small></button>
        {hasRows && <span className="cc-hint">Phiếu đã có câu trả lời: sửa chữ thì giữ kết quả; xoá câu hỏi thì cột đó không hiện trong kết quả nữa.</span>}
      </div>
      <div style={{ display: 'grid', gap: 12, minWidth: 0 }}>
        <div className="cc-glass cc-card">
          <input className="cc-input" style={{ fontFamily: 'var(--display)', fontSize: 20, height: 50 }} value={draft.title} onChange={(e) => upd((d) => { d.title = e.target.value; return d; })} aria-label="Tiêu đề phiếu" maxLength={140} />
          <input className="cc-input" value={draft.desc} onChange={(e) => upd((d) => { d.desc = e.target.value; return d; })} placeholder="Lời chào / mô tả ngắn cho khách" aria-label="Mô tả" maxLength={300} />
        </div>
        {draft.qs.map((q, i) => (
          <div key={q.id} className="cc-glass cc-card cc-sv-qedit">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <span className="cc-sv-n">{i + 1}</span>
              <input className="cc-input" style={{ flex: '1 1 240px', width: 'auto' }} value={q.t} onChange={(e) => upd((d) => { d.qs[i].t = e.target.value; return d; })} aria-label={`Câu hỏi ${i + 1}`} maxLength={240} />
              <select className="cc-input" style={{ width: 'auto' }} value={q.type} onChange={(e) => upd((d) => { const t = e.target.value; d.qs[i].type = t; if ((t === 'choice' || t === 'multi') && !d.qs[i].opts) d.qs[i].opts = ['Lựa chọn 1', 'Lựa chọn 2']; return d; })} aria-label="Loại câu hỏi">
                {Object.entries(SV_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            {(q.type === 'choice' || q.type === 'multi') && (
              <div className="cc-field"><label htmlFor={`opt-${q.id}`}>Lựa chọn (mỗi dòng một lựa chọn)</label>
                <textarea id={`opt-${q.id}`} className="cc-input" style={{ height: 'auto', padding: 10 }} rows={Math.max(3, (q.opts || []).length)} value={(q.opts || []).join('\n')} onChange={(e) => upd((d) => { d.qs[i].opts = e.target.value.split('\n'); return d; })} /></div>
            )}
            <div style={{ display: 'flex', gap: 6 }}>
              <button type="button" className="cc-btn ghost sm" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Lên">↑</button>
              <button type="button" className="cc-btn ghost sm" onClick={() => move(i, 1)} disabled={i === draft.qs.length - 1} aria-label="Xuống">↓</button>
              <button type="button" className="cc-btn ghost sm" onClick={() => upd((d) => { d.qs.splice(i + 1, 0, { ...JSON.parse(JSON.stringify(d.qs[i])), id: svId() }); return d; })}>Nhân bản</button>
              <button type="button" className="cc-btn danger sm" style={{ marginLeft: 'auto' }} onClick={() => upd((d) => { d.qs.splice(i, 1); return d; })}>Xoá</button>
            </div>
          </div>
        ))}
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="cc-btn ghost" onClick={() => upd((d) => { d.qs.push({ id: svId(), t: 'Câu hỏi mới', type: 'text' }); return d; })}>+ Thêm câu hỏi</button>
          <button type="button" className="cc-btn gold" onClick={save} disabled={!dirty || !draft.qs.length}>Lưu phiếu</button>
          {msg && <span className="cc-ok">{msg}</span>}
        </div>
      </div>
    </div>
  );
}

function SurveyResults({ form, rows, code, reload }) {
  const [confirm, setConfirm] = useState(false);
  const [del, setDel] = useState('');
  if (!form) return <div className="cc-empty">Lưu phiếu trước, kết quả sẽ hiện ở đây.</div>;
  if (rows == null) return <span className="cc-hint">Đang tải…</span>;
  const sum = summarize(form.qs || [], rows);
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="cc-sv-kpis">
        <div><b>{rows.length}</b><span>câu trả lời</span></div>
        {rows.length > 0 && <div><b>{new Date(rows[rows.length - 1].created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</b><span>phiếu mới nhất</span></div>}
        {sum.filter((s) => s.kind === 'scale' && s.n).slice(0, 2).map((s) => <div key={s.q.id}><b>{s.avg}</b><span>{s.q.t.length > 38 ? `${s.q.t.slice(0, 38)}…` : s.q.t}</span></div>)}
      </div>
      {!rows.length ? <div className="cc-empty">Chưa có ai trả lời. Đưa QR bên phải cho khách quét nhé.</div> : (
        <div className="cc-sv-sum">
          {sum.map((s, i) => (
            <div key={s.q.id} className="cc-glass cc-card">
              <span className="cc-label">{i + 1} · {SV_TYPES[s.q.type]} · {s.n} trả lời</span>
              <b style={{ fontFamily: 'var(--display)', fontSize: 16 }}>{s.q.t}</b>
              {s.kind === 'scale' && <div className="cc-sv-avg"><b>{s.avg}</b><span>/ 5 trung bình</span></div>}
              {(s.kind === 'count' || s.kind === 'scale') && s.items.map((it) => (
                <div key={it.o} className="cc-sv-bar"><span>{it.o}</span><i><em style={{ width: `${it.p}%` }} /></i><b>{s.kind === 'scale' ? it.n : `${it.p}%`}</b></div>
              ))}
              {s.kind === 'text' && <div className="cc-sv-quotes">{s.vals.slice(-12).reverse().map((v, j) => <p key={j}>“{v}”</p>)}{s.vals.length > 12 && <span className="cc-hint">+{s.vals.length - 12} câu nữa trong file Excel</span>}</div>}
            </div>
          ))}
        </div>
      )}
      {rows.length > 0 && (
        <div className="cc-glass cc-card" style={{ overflowX: 'auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span className="cc-label">Bảng dữ liệu</span>
            <span style={{ marginLeft: 'auto' }} />
            {confirm
              ? <><span className="cc-hint">Xoá toàn bộ {rows.length} câu trả lời?</span><button type="button" className="cc-btn danger sm" onClick={async () => { setConfirm(false); await adminFormClear(code); reload(); }}>Xoá hết</button><button type="button" className="cc-btn ghost sm" onClick={() => setConfirm(false)}>Giữ lại</button></>
              : <button type="button" className="cc-btn ghost sm" onClick={() => setConfirm(true)}>Xoá tất cả câu trả lời</button>}
          </div>
          <table className="cc-table cc-sv-table">
            <thead><tr><th>#</th><th>Lúc</th>{form.qs.map((q, i) => <th key={q.id} title={q.t}>{i + 1}. {q.t.length > 26 ? `${q.t.slice(0, 26)}…` : q.t}</th>)}<th /></tr></thead>
            <tbody>{[...rows].reverse().map((r, i) => (
              <tr key={r.id}>
                <td>{rows.length - i}</td><td style={{ whiteSpace: 'nowrap' }}>{new Date(r.created_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}</td>
                {form.qs.map((q) => <td key={q.id}>{svCell(q, r.answers?.[q.id])}</td>)}
                <td>{del === r.id
                  ? <button type="button" className="cc-btn danger sm" onClick={async () => { setDel(''); await adminFormDel(r.id); reload(); }}>Xoá</button>
                  : <button type="button" className="cc-btn ghost sm" onClick={() => setDel(r.id)} aria-label="Xoá phiếu này">✕</button>}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </div>
  );
}
