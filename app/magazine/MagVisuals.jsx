'use client';

// v98: KHỐI MINH HỌA cho tạp chí Góc Nhìn — đồ thị, sơ đồ dễ thương và hình vẽ tay.
// Dùng chung cho trang đọc (MagReader) và bản xem nhanh trong tòa soạn.
import { useMemo } from 'react';
import { magImg } from '@/lib/magazine';

export const CUTE = ['#ff8fab', '#5cc8ef', '#ffcf4d', '#6fdba5', '#b39dff', '#ff9f6b', '#6f9dff', '#ff7a8a', '#4fd1c5', '#f7a8e0'];
export const CHART_KINDS = [
  { k: 'bar', label: 'Cột', icon: 'bar_chart' },
  { k: 'hbar', label: 'Thanh ngang', icon: 'align_horizontal_left' },
  { k: 'line', label: 'Đường', icon: 'show_chart' },
  { k: 'pie', label: 'Tròn', icon: 'pie_chart' },
  { k: 'donut', label: 'Vành khuyên', icon: 'donut_large' },
];
export const DIAG_KINDS = [
  { k: 'flow', label: 'Các bước', icon: 'trending_flat', hint: 'Bước 1 → 2 → 3, hợp với quy trình.' },
  { k: 'cycle', label: 'Vòng lặp', icon: 'autorenew', hint: 'Các ý xoay vòng quanh một tâm.' },
  { k: 'mind', label: 'Tư duy', icon: 'hub', hint: 'Một ý chính ở giữa, các nhánh tỏa ra.' },
  { k: 'pyramid', label: 'Kim tự tháp', icon: 'change_history', hint: 'Ý đầu tiên ở đỉnh, rộng dần xuống đáy.' },
  { k: 'venn', label: 'Venn', icon: 'join', hint: '2–3 vòng giao nhau, chữ ở giữa là phần chung.' },
  { k: 'compare', label: 'So sánh', icon: 'compare_arrows', hint: '2–3 cột đặt cạnh nhau, mỗi dòng mô tả là một ý.' },
];
export const EMOJIS = ['💡', '🎯', '🚀', '✨', '🧠', '👀', '❤️', '⭐', '🔥', '🌱', '📣', '📱', '🛒', '💬', '🎨', '📸', '🎬', '🧩', '🔍', '📈', '💰', '🤝', '🏆', '⏰', '🙂', '😍', '🤔', '🐣', '🌈', '☕'];

const num = (v) => { const n = Number(String(v ?? '').replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const fmt = (n) => (Math.abs(n) >= 1000 ? n.toLocaleString('vi-VN') : String(Math.round(n * 100) / 100).replace('.', ','));
const niceMax = (m) => { if (m <= 0) return 1; const p = 10 ** Math.floor(Math.log10(m)); const f = m / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p; };
const cut = (s, n) => { const t = String(s || ''); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };
const col = (i, b) => (b.mono ? 'var(--acc)' : CUTE[i % CUTE.length]);

// mặt cười nhỏ đặt trên cột / điểm
function Face({ x, y, r = 9 }) {
  return (
    <g className="face" transform={`translate(${x} ${y})`} aria-hidden="true">
      <circle cx={-r * 0.38} cy={-r * 0.1} r={r * 0.13} fill="#17141f" />
      <circle cx={r * 0.38} cy={-r * 0.1} r={r * 0.13} fill="#17141f" />
      <path d={`M${-r * 0.3} ${r * 0.22} Q0 ${r * 0.55} ${r * 0.3} ${r * 0.22}`} stroke="#17141f" strokeWidth={r * 0.13} fill="none" strokeLinecap="round" />
      <circle cx={-r * 0.68} cy={r * 0.2} r={r * 0.15} fill="#ff6f91" opacity=".45" />
      <circle cx={r * 0.68} cy={r * 0.2} r={r * 0.15} fill="#ff6f91" opacity=".45" />
    </g>
  );
}

function Bars({ rows, b }) {
  const W = 640, H = 330, L = 46, R = 14, T = 34, B = 46;
  const max = niceMax(Math.max(...rows.map((r) => r.v), 0));
  const n = rows.length; const slot = (W - L - R) / n; const bw = Math.min(64, slot * 0.62);
  const y = (v) => T + (H - T - B) * (1 - Math.max(0, v) / max);
  const fs = n > 9 ? 10.5 : n > 6 ? 12 : 13.5;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img">
      {[0, 0.25, 0.5, 0.75, 1].map((k) => (
        <g key={k}><line x1={L} x2={W - R} y1={y(max * k)} y2={y(max * k)} className="gl" /><text x={L - 8} y={y(max * k) + 4} textAnchor="end" className="ax">{fmt(max * k)}</text></g>
      ))}
      {rows.map((r, i) => {
        const cx = L + slot * i + slot / 2; const top = y(r.v); const h = Math.max(2, H - B - top);
        return (
          <g key={i} className="bar" style={{ '--d': `${i * 70}ms` }}>
            <rect x={cx - bw / 2} y={top} width={bw} height={h} rx={Math.min(14, bw / 3)} fill={col(i, b)} />
            <rect x={cx - bw / 2} y={H - B - 6} width={bw} height={6} fill={col(i, b)} />
            {b.face && h > 26 && <Face x={cx} y={top + 16} r={Math.min(11, bw / 4)} />}
            <text x={cx} y={top - 8} textAnchor="middle" className="val">{fmt(r.v)}{b.unit ? ` ${b.unit}` : ''}</text>
            <text x={cx} y={H - B + 20} textAnchor="middle" className="lab" style={{ fontSize: fs }}>{cut(r.l, n > 6 ? 9 : 14)}</text>
          </g>
        );
      })}
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="base" />
    </svg>
  );
}

function HBars({ rows, b }) {
  const W = 640, LW = 150, row = 40, T = 10;
  const H = T * 2 + rows.length * row;
  const max = niceMax(Math.max(...rows.map((r) => r.v), 0));
  const span = W - LW - 90;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img">
      {rows.map((r, i) => {
        const y0 = T + i * row; const w = Math.max(4, (span * Math.max(0, r.v)) / max);
        return (
          <g key={i} className="hb" style={{ '--d': `${i * 70}ms` }}>
            <text x={LW - 10} y={y0 + row / 2 + 5} textAnchor="end" className="lab">{cut(r.l, 18)}</text>
            <rect x={LW} y={y0 + 7} width={span} height={row - 14} rx={(row - 14) / 2} className="track" />
            <rect x={LW} y={y0 + 7} width={w} height={row - 14} rx={(row - 14) / 2} fill={col(i, b)} className="fillr" />
            {b.face && w > 34 && <Face x={LW + w - 14} y={y0 + row / 2} r={8} />}
            <text x={LW + w + 8} y={y0 + row / 2 + 5} className="val">{fmt(r.v)}{b.unit ? ` ${b.unit}` : ''}</text>
          </g>
        );
      })}
    </svg>
  );
}

function Line({ rows, b }) {
  const W = 640, H = 320, L = 46, R = 22, T = 34, B = 46;
  const max = niceMax(Math.max(...rows.map((r) => r.v), 0));
  const n = rows.length;
  const x = (i) => (n === 1 ? (L + W - R) / 2 : L + 24 + ((W - L - R - 34) * i) / (n - 1));
  const y = (v) => T + (H - T - B) * (1 - Math.max(0, v) / max);
  const pts = rows.map((r, i) => [x(i), y(r.v)]);
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const p0 = pts[i - 2] || pts[i - 1], p1 = pts[i - 1], p2 = pts[i], p3 = pts[i + 1] || p2;
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  const area = `${d} L${pts[pts.length - 1][0]} ${H - B} L${pts[0][0]} ${H - B}Z`;
  const c = b.mono ? 'var(--acc)' : CUTE[0];
  const gid = useMemo(() => `mgl${Math.random().toString(36).slice(2, 8)}`, []);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img">
      <defs><linearGradient id={gid} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={b.mono ? '#ff8fab' : CUTE[0]} stopOpacity=".35" /><stop offset="1" stopColor={b.mono ? '#ff8fab' : CUTE[0]} stopOpacity="0" /></linearGradient></defs>
      {[0, 0.25, 0.5, 0.75, 1].map((k) => (
        <g key={k}><line x1={L} x2={W - R} y1={y(max * k)} y2={y(max * k)} className="gl" /><text x={L - 8} y={y(max * k) + 4} textAnchor="end" className="ax">{fmt(max * k)}</text></g>
      ))}
      {n > 1 && <path d={area} fill={`url(#${gid})`} className="area" />}
      {n > 1 && <path d={d} fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" className="ln" pathLength="1" />}
      {pts.map(([px, py], i) => (
        <g key={i} className="pt" style={{ '--d': `${300 + i * 90}ms` }}>
          <circle cx={px} cy={py} r={b.face ? 14 : 7} fill={b.face ? CUTE[(i + 2) % CUTE.length] : '#fff'} stroke={c} strokeWidth="4" />
          {b.face && <Face x={px} y={py} r={10} />}
          <text x={px} y={py - (b.face ? 22 : 15)} textAnchor="middle" className="val">{fmt(rows[i].v)}{b.unit ? ` ${b.unit}` : ''}</text>
          <text x={px} y={H - B + 20} textAnchor="middle" className="lab">{cut(rows[i].l, n > 6 ? 9 : 14)}</text>
        </g>
      ))}
      <line x1={L} x2={W - R} y1={H - B} y2={H - B} className="base" />
    </svg>
  );
}

function Pie({ rows, b, donut }) {
  const tot = rows.reduce((s, r) => s + Math.max(0, r.v), 0) || 1;
  const R = 120, cx = 150, cy = 150, ri = donut ? 66 : 0;
  let a0 = -Math.PI / 2;
  const arcs = rows.map((r, i) => {
    const frac = Math.max(0, r.v) / tot; const a1 = a0 + frac * Math.PI * 2;
    const big = a1 - a0 > Math.PI ? 1 : 0;
    const p = (a, rad) => [cx + rad * Math.cos(a), cy + rad * Math.sin(a)];
    const [x0, y0] = p(a0, R), [x1, y1] = p(a1, R);
    let d;
    if (frac >= 0.9999) d = donut ? `M${cx} ${cy - R}A${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R}Z M${cx} ${cy - ri}A${ri} ${ri} 0 1 0 ${cx + 0.01} ${cy - ri}Z` : `M${cx} ${cy - R}A${R} ${R} 0 1 1 ${cx - 0.01} ${cy - R}Z`;
    else if (donut) { const [a, bq] = p(a1, ri), [c2, d2] = p(a0, ri); d = `M${x0} ${y0}A${R} ${R} 0 ${big} 1 ${x1} ${y1}L${a} ${bq}A${ri} ${ri} 0 ${big} 0 ${c2} ${d2}Z`; }
    else d = `M${cx} ${cy}L${x0} ${y0}A${R} ${R} 0 ${big} 1 ${x1} ${y1}Z`;
    const mid = (a0 + a1) / 2; const lr = donut ? (R + ri) / 2 : R * 0.64;
    const out = { d, frac, lx: cx + lr * Math.cos(mid), ly: cy + lr * Math.sin(mid), c: col(i, { mono: false }) };
    a0 = a1; return out;
  });
  return (
    <div className="pie">
      <svg viewBox="0 0 300 300" role="img">
        {arcs.map((a, i) => <path key={i} d={a.d} fill={a.c} stroke="var(--pg)" strokeWidth="4" strokeLinejoin="round" className="sl" style={{ '--d': `${i * 80}ms` }} />)}
        {arcs.map((a, i) => a.frac >= 0.07 && <text key={`t${i}`} x={a.lx} y={a.ly + 5} textAnchor="middle" className="pct">{Math.round(a.frac * 100)}%</text>)}
        {donut && (b.face ? <g><circle cx={cx} cy={cy} r={40} fill="#ffe08a" /><Face x={cx} y={cy} r={26} /></g>
          : <text x={cx} y={cy + 8} textAnchor="middle" className="tot">{fmt(tot)}{b.unit ? ` ${b.unit}` : ''}</text>)}
        {!donut && b.face && <Face x={cx} y={cy} r={30} />}
      </svg>
      <ul className="leg">
        {rows.map((r, i) => <li key={i}><i style={{ background: arcs[i].c }} /><span>{r.l}</span><b>{fmt(r.v)}{b.unit ? ` ${b.unit}` : ''}</b></li>)}
      </ul>
    </div>
  );
}

export function ChartView({ b }) {
  const rows = (b.rows || []).map((r) => ({ l: String(r?.[0] ?? '').trim(), v: num(r?.[1]) })).filter((r) => r.l || r.v);
  if (!rows.length) return <figure className="mviz mchart empty"><p>Đồ thị chưa có số liệu.</p></figure>;
  const k = b.kind || 'bar';
  return (
    <figure className={`mviz mchart k-${k}`}>
      {b.title && <figcaption className="vt"><span className="dot" />{b.title}</figcaption>}
      {k === 'hbar' ? <HBars rows={rows} b={b} /> : k === 'line' ? <Line rows={rows} b={b} /> : k === 'pie' || k === 'donut' ? <Pie rows={rows} b={b} donut={k === 'donut'} /> : <Bars rows={rows} b={b} />}
      {b.cap && <p className="vc">{b.cap}</p>}
    </figure>
  );
}

/* ------------------------------------------------------------------ sơ đồ */
const items = (b) => (b.items || []).filter((it) => it && (it.h || it.x || it.e));

function Node({ it, i, style, cls = '' }) {
  return (
    <div className={`nd ${cls}`} style={{ '--c': CUTE[i % CUTE.length], ...style }}>
      {it.e && <span className="em" aria-hidden="true">{it.e}</span>}
      {it.h && <b>{it.h}</b>}
      {it.x && <small>{it.x}</small>}
    </div>
  );
}

function Flow({ list }) {
  return (
    <ol className="flow-d">
      {list.map((it, i) => (
        <li key={i} style={{ '--c': CUTE[i % CUTE.length], '--d': `${i * 90}ms` }}>
          <span className="st">{i + 1}</span>
          <Node it={it} i={i} />
          {i < list.length - 1 && <span className="arr" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

function Ring({ list, center, mind }) {
  const n = list.length;
  const pos = list.map((_, i) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [50 + 38 * Math.cos(a), 50 + 38 * Math.sin(a)]; });
  return (
    <div className={`mring${mind ? ' mind' : ''}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">
        {mind ? pos.map(([x, y], i) => <path key={i} d={`M50 50 Q${(50 + x) / 2 + (y - 50) * 0.18} ${(50 + y) / 2 - (x - 50) * 0.18} ${x} ${y}`} stroke={CUTE[i % CUTE.length]} strokeWidth="1.6" fill="none" strokeLinecap="round" />)
          : <>
            <defs><marker id="mgring" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--ik2)" /></marker></defs>
            {pos.map((_, i) => {
              const a0 = -Math.PI / 2 + ((i + 0.28) * 2 * Math.PI) / n, a1 = -Math.PI / 2 + ((i + 0.72) * 2 * Math.PI) / n;
              return <path key={i} d={`M${50 + 38 * Math.cos(a0)} ${50 + 38 * Math.sin(a0)} A38 38 0 0 1 ${50 + 38 * Math.cos(a1)} ${50 + 38 * Math.sin(a1)}`} stroke="var(--ik2)" strokeWidth=".8" strokeDasharray="2 1.6" fill="none" markerEnd="url(#mgring)" />;
            })}
          </>}
      </svg>
      {center && <div className="ctr"><span>{center}</span></div>}
      {list.map((it, i) => <Node key={i} it={it} i={i} cls="abs" style={{ left: `${pos[i][0]}%`, top: `${pos[i][1]}%`, '--d': `${i * 90}ms` }} />)}
    </div>
  );
}

function Pyramid({ list }) {
  const n = list.length;
  return (
    <div className="pyr">
      {list.map((it, i) => {
        const w = 34 + (66 * (i + 1)) / n; const top = 34 + (66 * i) / n;
        const inset = ((w - top) / 2 / w) * 100;
        return (
          <div key={i} className="lv" style={{ width: `${w}%`, '--c': CUTE[i % CUTE.length], clipPath: `polygon(${inset}% 0, ${100 - inset}% 0, 100% 100%, 0 100%)`, '--d': `${i * 90}ms` }}>
            {it.e && <span className="em" aria-hidden="true">{it.e}</span>}<b>{it.h}</b>{it.x && <small>{it.x}</small>}
          </div>
        );
      })}
    </div>
  );
}

function Venn({ list, center }) {
  const l = list.slice(0, 3);
  const three = l.length === 3;
  const C = three ? [[38, 40], [62, 40], [50, 62]] : [[38, 50], [62, 50]];
  const r = three ? 25 : 28;
  return (
    <div className={`venn n${l.length}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        {l.map((_, i) => <circle key={i} cx={C[i][0]} cy={C[i][1]} r={r} fill={CUTE[i % CUTE.length]} fillOpacity=".55" stroke={CUTE[i % CUTE.length]} strokeWidth=".8" className="vc" style={{ '--d': `${i * 120}ms` }} />)}
      </svg>
      {l.map((it, i) => {
        const [x, y] = C[i]; const dx = three ? (x - 50) * 1.15 : (x - 50) * 0.9; const dy = three ? (y - 50) * 1.15 : 0;
        return <div key={i} className="vl" style={{ left: `${50 + dx * 1.5}%`, top: `${(three ? 47 : 50) + dy * 1.5}%` }}>{it.e && <span className="em">{it.e}</span>}<b>{it.h}</b>{it.x && <small>{it.x}</small>}</div>;
      })}
      {center && <div className="vm" style={{ top: three ? '48%' : '50%' }}>{center}</div>}
    </div>
  );
}

function Compare({ list }) {
  const l = list.slice(0, 3);
  return (
    <div className={`cmp n${l.length}`}>
      {l.map((it, i) => (
        <Fragment2 key={i} i={i} n={l.length}>
          <div className="cc" style={{ '--c': CUTE[i % CUTE.length], '--d': `${i * 100}ms` }}>
            <div className="ch">{it.e && <span className="em">{it.e}</span>}<b>{it.h}</b></div>
            <ul>{String(it.x || '').split(/\n|;/).map((s) => s.trim()).filter(Boolean).map((s, j) => <li key={j}>{s}</li>)}</ul>
          </div>
        </Fragment2>
      ))}
    </div>
  );
}
function Fragment2({ children, i }) { return <>{i > 0 && <span className="vs" aria-hidden="true">VS</span>}{children}</>; }

export function DiagramView({ b }) {
  const list = items(b);
  if (!list.length) return <figure className="mviz mdiag empty"><p>Sơ đồ chưa có ý nào.</p></figure>;
  const k = b.kind || 'flow';
  return (
    <figure className={`mviz mdiag k-${k}`}>
      {b.title && <figcaption className="vt"><span className="dot" />{b.title}</figcaption>}
      {k === 'cycle' || k === 'mind' ? <Ring list={list.slice(0, 8)} center={b.center} mind={k === 'mind'} />
        : k === 'pyramid' ? <Pyramid list={list.slice(0, 7)} />
          : k === 'venn' ? <Venn list={list} center={b.center} />
            : k === 'compare' ? <Compare list={list} />
              : <Flow list={list.slice(0, 8)} />}
      {b.cap && <p className="vc">{b.cap}</p>}
    </figure>
  );
}

/* ------------------------------------------------------------------ hình vẽ tay */
export function DrawView({ b, i = 0 }) {
  if (!b.path) return null;
  return (
    <figure className="mviz mdraw" style={{ '--r': `${i % 2 ? 1 : -1}deg` }}>
      <div className="paper"><span className="tape" aria-hidden="true" /><img src={magImg(b.path)} alt={b.cap || 'Hình vẽ minh họa'} loading="lazy" /></div>
      {b.cap && <figcaption>{b.cap}</figcaption>}
    </figure>
  );
}
