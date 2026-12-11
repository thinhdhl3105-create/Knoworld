'use client';

// v76: TRANG ĐỌC TẠP CHÍ GÓC NHÌN — một bộ dựng chung, 10 layout chỉ đổi bìa + cách trình bày.
// Nhận một số báo (issue) gồm thông tin bìa + danh sách khối; tự gom khối thành mở bài và các chương.
import { Fragment, useEffect, useMemo, useState } from 'react';
import { MAG_NAME, magImg, magLayout, caseThumb, caseLink } from '@/lib/magazine';
import { ChartView, DiagramView, DrawView } from './MagVisuals';

// **đậm**, *nghiêng* — không dùng HTML thô để nội dung luôn an toàn.
export function rich(s) {
  const str = String(s || '');
  const out = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*/g;
  let last = 0, m, k = 0;
  while ((m = re.exec(str))) {
    if (m.index > last) out.push(str.slice(last, m.index));
    out.push(m[1] != null ? <b key={k++}>{m[1]}</b> : <em key={k++}>{m[2]}</em>);
    last = m.index + m[0].length;
  }
  if (last < str.length) out.push(str.slice(last));
  return out;
}
const plain = (s) => String(s || '').replace(/\*\*?([^*]+)\*\*?/g, '$1');

/* --------------------------------------------- hình minh hoạ mặc định khi chưa có ảnh bìa */
// v77.1: object __html cố định theo nội dung (tránh React gán lại innerHTML mỗi lần render)
const SV_CACHE = new Map();
const svHtml = (html) => { let o = SV_CACHE.get(html); if (!o) { o = { __html: html }; if (SV_CACHE.size > 200) SV_CACHE.clear(); SV_CACHE.set(html, o); } return o; };
const SV = (html, cls) => <div className={cls} aria-hidden="true" dangerouslySetInnerHTML={svHtml(html)} />;
const CUBE = '<svg viewBox="0 0 400 420" preserveAspectRatio="xMidYMax meet"><g stroke="#17141f" stroke-width="8" stroke-linejoin="round"><path d="M60 300 L200 230 L340 300 L200 370Z" fill="#fbfaf7"/><path d="M60 300 L60 160 L200 90 L200 230Z" fill="#17141f"/><path d="M200 230 L200 90 L340 160 L340 300Z" fill="#ffc43d"/></g><circle cx="330" cy="60" r="34" fill="#fbfaf7"/><circle cx="330" cy="60" r="14" fill="#17141f"/><path d="M300 82 L215 150" stroke="#17141f" stroke-width="3" stroke-dasharray="8 8"/><rect x="0" y="404" width="400" height="16" fill="#17141f"/></svg>';
const SKY = '<svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="mgsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b5876"/><stop offset="1" stop-color="#f4a261"/></linearGradient></defs><rect width="1200" height="700" fill="url(#mgsky)"/><circle cx="900" cy="210" r="90" fill="#ffd6a0" opacity=".85"/><path d="M0 560 Q300 500 600 560 T1200 540 V700 H0Z" fill="#14303d"/></svg>';
const EYE = '<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice"><circle cx="200" cy="250" r="150" fill="var(--acc)"/><circle cx="200" cy="250" r="80" fill="#fbfaf7"/><circle cx="200" cy="250" r="34" fill="#17141f"/></svg>';
const BENTO = '<svg viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice"><circle cx="90" cy="100" r="70" fill="var(--acc)"/><rect x="150" y="40" width="110" height="110" rx="20" fill="#17141f"/><circle cx="205" cy="95" r="26" fill="#ffcf5a"/></svg>';
const CLIP = '<svg viewBox="0 0 300 220"><rect width="300" height="220" fill="#cfe7ef"/><circle cx="150" cy="110" r="70" fill="#33c6e8"/><circle cx="150" cy="110" r="32" fill="#22201b"/><circle cx="150" cy="110" r="12" fill="#fff"/></svg>';
const VID = '<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice"><rect width="320" height="180" fill="#241f3d"/><circle cx="70" cy="140" r="90" fill="#ff4f8b" opacity=".55"/><circle cx="260" cy="40" r="70" fill="#33c6e8" opacity=".45"/></svg>';

function Pic({ path, alt = '', fallback, cls }) {
  const src = magImg(path);
  if (src) return <div className={cls}><img src={src} alt={alt} loading="lazy" /></div>;
  return fallback ? SV(fallback, cls) : null;
}

/* --------------------------------------------- bìa */
function Kick({ I }) {
  return (
    <div className="kick">
      <span>Số {String(I.no).padStart(2, '0')}</span>
      {I.lesson && <span>{I.lesson}</span>}
      <span>{I.read_min || 5} phút đọc</span>
    </div>
  );
}
function By({ I }) {
  return <div className="by"><span>Bài: {I.author || 'Thầy Thịnh'}</span><span>{MAG_NAME} · Ngành Truyền thông Đa phương tiện · HSU</span></div>;
}
const monthOf = (I) => { const d = new Date(I.publish_at || I.created_at || Date.now()); return `${String(d.getMonth() + 1).padStart(2, '0')} · ${d.getFullYear()}`; };

export function Cover({ I, chaps, n, thumb = false }) {
  const title = rich(I.title);
  switch (n) {
    case 2: return (
      <header className="cover">
        <Pic path={I.cover_path} fallback={SKY} cls="photo" alt="" />
        <div className="in"><Kick I={I} /><h1>{title}</h1>{I.dek && <p className="dek">{rich(I.dek)}</p>}<By I={I} /></div>
      </header>
    );
    case 3: return (
      <header className="cover"><div className="in"><Kick I={I} /><div className="num">{String(I.no).padStart(2, '0')}</div><h1>{title}</h1>{I.dek && <p className="dek">{rich(I.dek)}</p>}<By I={I} /></div></header>
    );
    case 4: return (
      <header className="cover">
        <div className="l"><Kick I={I} /><h1>{title}</h1><div className="ft">{I.dek && <p className="dek">{rich(I.dek)}</p>}<By I={I} /></div></div>
        <Pic path={I.cover_path} fallback={EYE} cls="r" />
      </header>
    );
    case 5: return (
      <header className="cover"><div className="in">
        <div className="mh"><span>{MAG_NAME}</span><span>Số {String(I.no).padStart(2, '0')} · {monthOf(I)}</span></div>
        <h1>{title}</h1><span className="orn" />{I.dek && <p className="dek">{rich(I.dek)}</p>}<By I={I} />
      </div></header>
    );
    case 6: return (
      <header className="cover"><div className="in">
        <div className="folder"><span className="stamp">Hồ sơ số {String(I.no).padStart(2, '0')}</span><h1>{title}</h1>{I.dek && <p className="dek">{rich(I.dek)}</p>}<By I={I} /></div>
        <div className="clip"><Pic path={I.cover_path} fallback={CLIP} cls="ph" /><span>{I.lesson || 'hồ sơ bài học'}</span></div>
      </div></header>
    );
    case 7: return (
      <header className="cover"><div className="in">
        <Kick I={I} /><h1>{title}</h1>{I.dek && <p className="dek">{rich(I.dek)}</p>}
        {chaps.length > 0 && <div className="track" style={{ '--k': Math.min(chaps.length, 5) }}>{chaps.slice(0, 5).map((c, i) => <div key={i}><small>BƯỚC {i + 1}</small>{plain(c.title)}</div>)}</div>}
      </div></header>
    );
    case 8: return (
      <header className="cover"><div className="in"><div className="bento">
        <div className="t-title"><Kick I={I} /><h1>{title}</h1></div>
        <div className="t-num"><span className="eyebrow">Số</span><b>{String(I.no).padStart(2, '0')}</b></div>
        <Pic path={I.cover_path} fallback={BENTO} cls="t-art" />
        {I.dek && <div className="t-dek">{rich(I.dek)}</div>}
        {chaps.slice(0, 3).map((c, i) => (thumb
          ? <div key={i} className="t-ch"><small>CHƯƠNG {i + 1}</small>{plain(c.title)}</div>
          : <a key={i} className="t-ch" href={`#${c.id}`}><small>CHƯƠNG {i + 1}</small>{plain(c.title)}</a>))}
        <div className="t-ch t-read"><small>ĐỌC</small>{I.read_min || 5} phút</div>
      </div></div></header>
    );
    case 9: {
      const words = plain(I.title).split(/\s+/).filter(Boolean).slice(0, 8);
      const st = [['#fff', '', '-3deg'], ['var(--acc)', '#fff', '2deg', 1], ['#ffd23f', '', '-1deg'], ['#17141f', '#fff', '3deg'], ['#fff', '', '1deg', 1], ['#ffd23f', '', '-2deg']];
      return (
        <header className="cover"><div className="in">
          <Kick I={I} />
          <h1 className="cut">{words.map((w, i) => { const s = st[i % st.length]; return <span key={i} className={s[3] ? 'serif' : ''} style={{ '--b': s[0], '--f': s[1] || undefined, '--r': s[2] }}>{w}</span>; })}</h1>
          <div className="scraps">
            {I.dek && <div className="scrap" style={{ '--r': '-2deg' }}>{rich(I.dek)}</div>}
            {I.cover_path ? <div className="scrap ph" style={{ '--r': '3deg' }}><img src={magImg(I.cover_path)} alt="" /></div>
              : chaps.length > 0 && <div className="scrap" style={{ '--r': '3deg', maxWidth: 240 }}><span className="hand">{chaps.length} chương trong số này →</span></div>}
          </div>
          <By I={I} />
        </div></header>
      );
    }
    case 10: return (
      <header className="cover"><div className="in"><div className="qm" aria-hidden="true">?</div>
        <div><Kick I={I} /><h1>{rich(I.question || I.title)}</h1>{I.dek && <p className="dek">{rich(I.dek)}</p>}<By I={I} /></div>
      </div></header>
    );
    default: return (
      <header className="cover"><div className="in">
        <div><Kick I={I} /><h1>{title}</h1>{I.dek && <p className="dek">{rich(I.dek)}</p>}<By I={I} /></div>
        <Pic path={I.cover_path} fallback={CUBE} cls="pic" />
      </div></header>
    );
  }
}

/* --------------------------------------------- khối */
function TryBlock({ b }) {
  const sec = Math.max(5, Number(b.s) || 60);
  const [end, setEnd] = useState(null);
  const [now, setNow] = useState(0);
  useEffect(() => { if (!end) return undefined; const id = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(id); }, [end]);
  const left = end ? Math.max(0, Math.ceil((end - now) / 1000)) : sec;
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return (
    <div className="try">
      <span className="t">Thử ngay · {sec} giây</span>
      {b.h && <h3>{rich(b.h)}</h3>}
      {b.x && <p>{rich(b.x)}</p>}
      <div className="row">
        <button type="button" className="btn" onClick={() => { setNow(Date.now()); setEnd(Date.now() + sec * 1000); }}>{end ? 'Làm lại' : `Bắt đầu ${sec} giây`}</button>
        <span className="clock" aria-live="polite">{end && left === 0 ? 'Hết giờ' : fmt(left)}</span>
      </div>
    </div>
  );
}

function CaseBlock({ b }) {
  const s = b.snap || {};
  const th = caseThumb(s);
  const imgs = (s.images || []).filter(Boolean).slice(0, 3);
  const video = b.kind !== 'image';
  return (
    <aside className="case">
      {video ? (
        <div className="media">
          {th ? <img src={th} alt="" loading="lazy" referrerPolicy="no-referrer" /> : SV(VID, 'fill')}
          <span className="play" aria-hidden="true" />
        </div>
      ) : (
        <div className={`mosaic n${Math.max(1, imgs.length || (th ? 1 : 0))}`}>
          {(imgs.length ? imgs : th ? [th] : []).map((u, i) => <div key={i}><img src={u} alt="" loading="lazy" referrerPolicy="no-referrer" /></div>)}
        </div>
      )}
      <div className="txt">
        <span className="k">{video ? 'Video case study' : 'Image case study'}{s.brand ? ` · ${s.brand}` : ''}</span>
        <h4>{s.title || 'Case study'}</h4>
        {(b.note || s.summary) && <p>{rich(b.note || s.summary)}</p>}
        {b.id && <a className="go" href={caseLink(b)}>{video ? 'Xem video case study' : 'Xem bộ ảnh case study'} →</a>}
      </div>
    </aside>
  );
}

function Gallery({ b }) {
  const items = (b.items || []).filter((x) => x && x.path);
  if (!items.length) return null;
  return (
    <>
      <div className={`gal n${Math.min(items.length, 3)}`}>
        {items.slice(0, 3).map((g, i) => (
          <figure key={i}>
            <div className="fr"><img src={magImg(g.path)} alt={plain(g.title || g.cap || '')} loading="lazy" /></div>
            {(g.title || g.cap) && <figcaption>{g.title && <b>{g.title}</b>}{g.cap}</figcaption>}
          </figure>
        ))}
      </div>
      {b.cap && <p className="cap">{rich(b.cap)}</p>}
    </>
  );
}

function Take({ b, keep }) {
  const [txt, setTxt] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    if (!keep?.onAdd || !txt.trim()) return;
    setBusy(true); setMsg('');
    try { await keep.onAdd(txt.trim()); setTxt(''); } catch (ex) { setMsg(keep.err ? keep.err(ex) : String(ex?.message || ex)); } finally { setBusy(false); }
  };
  return (
    <section className="take" aria-label="Mang về">
      <h3>Mang về từ số này</h3>
      {(b.items || []).length > 0 && <ul>{b.items.map((x, i) => <li key={i}>{rich(x)}</li>)}</ul>}
      {keep && (
        <div className="keep">
          <label htmlFor="mg-keep">Câu em mang về (hiện lên tường chung)</label>
          <form onSubmit={submit}>
            <input id="mg-keep" maxLength={100} value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Ví dụ: mình sẽ thử nhìn như bà ngoại" autoComplete="off" />
            <button className="btn" type="submit" disabled={busy || !txt.trim()}>{busy ? 'Đang ghim…' : 'Ghim lên tường'}</button>
          </form>
          {msg && <p className="kerr">{msg}</p>}
          {keep.list.length > 0 && <div className="wallm">{keep.list.map((k) => <span key={k.id} title={k.name || ''}>{k.body}</span>)}</div>}
        </div>
      )}
    </section>
  );
}

function Block({ b, keep }) {
  switch (b.t) {
    case 'lede': return <p className="lede">{rich(b.x)}</p>;
    case 'p': return <p>{rich(b.x)}</p>;
    case 'gal': return <Gallery b={b} />;
    case 'pull': return b.x ? <blockquote className="pull">{rich(b.x)}{b.c && <cite>{b.c}</cite>}</blockquote> : null;
    case 'note': return b.x ? <aside className="mnote">{rich(b.x)}</aside> : null;
    case 'lst': return <div className="lst">{(b.items || []).filter((r) => r[0] || r[1]).map((r, i) => <div key={i}><b>{r[0]}</b><span>{rich(r[1])}</span></div>)}</div>;
    case 'chips': return <div className="chips">{(b.items || []).filter(Boolean).map((x, i) => <span key={i}>{rich(x)}</span>)}</div>;
    case 'try': return <TryBlock b={b} />;
    case 'case': return (b.id || b.snap) ? <CaseBlock b={b} /> : null;
    case 'chart': return (b.rows || []).length ? <ChartView b={b} /> : null;
    case 'diag': return (b.items || []).length ? <DiagramView b={b} /> : null;
    case 'draw': return <DrawView b={b} />;
    case 'take': return <Take b={b} keep={keep} />;
    case 'refs': return (b.items || []).length ? <section className="refs"><h3>Nguồn tham khảo</h3><ol>{b.items.map((x, i) => <li key={i}>{rich(x)}</li>)}</ol></section> : null;
    default: return null;
  }
}

// gom khối: [mở bài…] + các chương (mỗi chương bắt đầu bằng khối 'chap')
export function splitIssue(blocks) {
  const intro = []; const secs = [];
  for (const b of blocks || []) {
    if (b.t === 'chap') secs.push({ chap: { ...b, id: `ch${secs.length + 1}` }, blocks: [] });
    else if (secs.length) secs[secs.length - 1].blocks.push(b);
    else intro.push(b);
  }
  return { intro, secs, chaps: secs.map((s) => s.chap) };
}

export default function MagReader({ issue, layout, keep, heart, footer }) {
  const n = Number(layout || issue.layout) || 1;
  const L = magLayout(n);
  const { intro, secs, chaps } = useMemo(() => splitIssue(issue.blocks), [issue.blocks]);
  const style = issue.color ? (n === 3 ? { '--pg': issue.color, '--acc2': issue.color } : { '--acc': issue.color }) : undefined;
  const hasTake = (issue.blocks || []).some((b) => b.t === 'take');
  return (
    <div className={`mgz L${n}`} style={style}>
      <Cover I={issue} chaps={chaps} n={n} />
      {chaps.length > 0 && (
        <nav className="toc" aria-label="Mục lục"><div className="in" style={{ '--k': Math.min(chaps.length, 4) }}>
          {chaps.map((c, i) => <a key={c.id} href={`#${c.id}`}><span className="n">{i + 1}</span><b>{plain(c.title)}</b>{c.sub && <small>{c.sub}</small>}</a>)}
        </div></nav>
      )}
      <div className="in art"><div className="col">
        {intro.map((b, i) => <Block key={`i${i}`} b={b} keep={keep} />)}
        {secs.map((s, si) => (
          <section className="sec" key={s.chap.id}>
            <header className="chap" id={s.chap.id}>
              <span className="no">Chương {si + 1} / {secs.length}</span>
              {s.chap.q && <span className="q">{rich(s.chap.q)}</span>}
              <h2>{rich(s.chap.title)}</h2>
            </header>
            <div className="flow">{s.blocks.map((b, i) => <Fragment key={i}><Block b={b} keep={keep} /></Fragment>)}</div>
          </section>
        ))}
        {!hasTake && keep && <Take b={{ items: [] }} keep={keep} />}
        {heart && (
          <div className="react">
            <button type="button" className="heart" aria-pressed={heart.on} onClick={heart.onToggle}>
              <span aria-hidden="true">♥</span> {heart.count} tim cho số này
            </button>
          </div>
        )}
      </div></div>
      <div className="in"><div className="end"><span>{MAG_NAME} · Số {String(issue.no).padStart(2, '0')} · Layout {n}: {L.name}</span><span>{monthOf(issue)}</span></div></div>
      {footer}
    </div>
  );
}
