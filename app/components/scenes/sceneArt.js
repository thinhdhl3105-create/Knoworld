// v77: CẢNH SỐNG ĐỘNG — tranh SVG có người đi lại, làm việc, nói chuyện.
// Dùng chung cho Tòa soạn, Sạp báo và 6 khu của Creative City. Mỗi cảnh = { build(data), lines(data), mount?(root, api), events? }.
// Bản "đậm nét": viền mực quanh nhân vật/biển hiệu, nhân vật to hơn, bong bóng thoại kiểu truyện tranh.

export const SKIN = ['#f2c9a0', '#e0ac7e', '#c98d5f', '#f5d3b3', '#a86f48'];
export const PAL = ['#ff4f8b', '#33c6e8', '#ffc43d', '#2fbf8f', '#8d7fff', '#ff6a3d', '#2f6bff', '#e8362f'];
export const INK = '#0d0b14';
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');

/* ------------------------------------------------------------ nhân vật */
const OL = `stroke="#0d0b14" stroke-width="2.3" paint-order="stroke" stroke-linejoin="round"`;
export function person({ shirt = '#ff4f8b', skin = SKIN[0], hair = '#2a2030', pants = '#2b2a3a', pose = '', hold = '', hairStyle = 'short', glasses = false, mask = false, c = '', s = 1.15 } = {}) {
  const hairP = hairStyle === 'bun' ? `<path d="M-10,-53 a10,10 0 0 1 20,0 q-6,-5 -10,-4 q-6,0 -10,4z" fill="${hair}"/><circle cx="-1" cy="-64" r="5" fill="${hair}"/>`
    : hairStyle === 'long' ? `<path d="M-11,-50 a11,11 0 0 1 22,0 v10 h-4 v-8 q-6,-5 -14,0 v8 h-4z" fill="${hair}"/>`
      : hairStyle === 'cap' ? `<path d="M-10,-54 a10,10 0 0 1 20,0z" fill="${hair}"/><rect x="2" y="-56" width="13" height="3" rx="1.5" fill="${hair}"/>`
        : hairStyle === 'beret' ? `<ellipse cx="0" cy="-61" rx="12" ry="5" fill="${hair}"/>`
          : `<path d="M-10,-53 a10,10 0 0 1 20,0 q-5,-4 -10,-3 q-6,0 -10,3z" fill="${hair}"/>`;
  const H = {
    paper: '<rect x="10" y="-30" width="11" height="14" rx="1" fill="#fbfaf7" transform="rotate(-8 15 -23)"/>',
    mag: '<rect x="6" y="-40" width="16" height="20" rx="1" fill="#ff4f8b"/><rect class="nk" x="9" y="-36" width="10" height="3" fill="#fff"/>',
    phone: '<rect x="8" y="-38" width="18" height="10" rx="2" fill="#17141f"/><rect class="nk" x="10" y="-36.5" width="14" height="7" rx="1" fill="#33c6e8"/>',
    phoneUp: '<rect x="12" y="-78" width="8" height="14" rx="2" fill="#17141f"/><rect class="nk" x="13.3" y="-76.5" width="5.4" height="10" fill="#7ee8ff"/>',
    cup: '<rect x="11" y="-27" width="7" height="8" rx="1.5" fill="#fff"/>',
    box: '<rect x="6" y="-36" width="18" height="14" rx="2" fill="#c99a5b"/>',
    camera: '<rect x="6" y="-48" width="14" height="10" rx="2" fill="#17141f"/><circle class="nk" cx="13" cy="-43" r="3" fill="#33c6e8"/>',
    mic: '<rect x="12" y="-44" width="4" height="12" rx="2" fill="#17141f"/><circle cx="14" cy="-46" r="4" fill="#9a97a8"/>',
    brush: '<line x1="14" y1="-24" x2="24" y2="-40" stroke="#c99a5b" stroke-width="3"/><circle cx="25" cy="-42" r="3" fill="#ff4f8b"/>',
    card: '<rect x="8" y="-46" width="22" height="16" rx="2" fill="#fbfaf7"/><text class="nk" x="19" y="-35" font-size="10" text-anchor="middle" font-weight="900" fill="#ff4f8b">?</text>',
    stamp: '<rect x="10" y="-34" width="12" height="8" rx="2" fill="#e8362f"/><rect x="14" y="-42" width="4" height="9" fill="#5a3a22"/>',
  }[hold] || '';
  return `<g class="p ${pose}" ${c ? `data-c="${c}"` : ''}><g transform="scale(${s})"><g class="bodyg">
    <rect class="leg l" x="-7" y="-22" width="5.5" height="22" rx="2.5" fill="${pants}" ${OL}/>
    <rect class="leg r" x="1.5" y="-22" width="5.5" height="22" rx="2.5" fill="${pants}" ${OL}/>
    <rect class="arm l" x="-15" y="-41" width="5" height="19" rx="2.5" fill="${shirt}" ${OL}/>
    <rect x="-11" y="-43" width="22" height="25" rx="8" fill="${shirt}" ${OL}/>
    <g class="head"><circle cx="0" cy="-53" r="10" fill="${skin}" ${OL}/><g ${OL}>${hairP}</g>
      <g class="eyes nk"><circle cx="-2" cy="-52" r="1.5" fill="#1a1626"/><circle cx="5" cy="-52" r="1.5" fill="#1a1626"/></g>
      ${glasses ? '<g class="nk" fill="none" stroke="#1a1626" stroke-width="1.3"><circle cx="-2" cy="-52" r="3.2"/><circle cx="5" cy="-52" r="3.2"/></g>' : ''}
      ${mask ? '<path d="M-9,-55 h18 v5 q-4,2 -6,0 q-3,-2 -6,0 q-2,2 -6,0z" fill="#17141f"/><g class="nk"><circle cx="-2" cy="-52.5" r="1.2" fill="#fff"/><circle cx="5" cy="-52.5" r="1.2" fill="#fff"/></g>' : ''}
      <path class="nk" d="M0,-47.5 q2.5,2 5,0" stroke="#1a1626" stroke-width="1.2" fill="none" stroke-linecap="round"/></g>
    <rect class="arm r" x="10" y="-41" width="5" height="19" rx="2.5" fill="${shirt}" ${OL}/>${H}
  </g></g></g>`;
}
const at = (x, y, inner, extra = '') => `<g transform="translate(${x},${y})" ${extra}>${inner}</g>`;
const flipAt = (x, y, inner, extra = '') => `<g transform="translate(${x},${y}) scale(-1,1)" ${extra}>${inner}</g>`;
// v77.1: vật di chuyển được tách ra lớp riêng (GPU) bởi LiveScene — xem data-mv. Thời gian tính bằng ms.
const mv = (spec) => ` data-mv='${JSON.stringify(spec)}'`;
const walker = (c, x0, x1, y, d, dl, o, t = 'pp') => `<g${mv({ t, x0, x1, y, d: parseFloat(d) * 1000, dl: parseFloat(dl) * 1000 })} data-c="${c}">${person({ ...o, pose: 'walking' })}</g>`;
const stars = (n, h) => { let s = ''; for (let i = 0; i < n; i++) s += `<circle cx="${(i * 977) % 1200}" cy="${(i * 131) % h}" r="${(i % 3) * 0.5 + 0.5}" fill="#fff" opacity="${0.3 + (i % 4) * 0.15}"/>`; return s; };
const sky = (id, a, b) => `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const sign = (x, y, text, { fill = '#17141f', color = '#ffc43d', stroke = '#ff4f8b', size = 22, padX = 18, h } = {}) => {
  const w = text.length * size * 0.62 + padX * 2; const hh = h || size + 20;
  return `<rect x="${x - w / 2 - 3}" y="${y + 5}" width="${w}" height="${hh}" rx="10" fill="${INK}"/><rect x="${x - w / 2}" y="${y}" width="${w}" height="${hh}" rx="10" fill="${fill}" stroke="${stroke}" stroke-width="3.5"/><text class="title outl" x="${x}" y="${y + hh / 2 + size * 0.36}" text-anchor="middle" font-size="${size}" fill="${color}">${esc(text)}</text>`;
};
const island = (x1, x2, top, col = '#3c8f5e') => {
  const w = x2 - x1, cx = (x1 + x2) / 2;
  return `<path class="ink" d="M${x1},${top} Q${cx},${top + 12} ${x2},${top} L${x2 - 40},${top + 40} Q${cx + w * 0.25},${top + 70} ${cx + 20},${top + 130} Q${cx - 30},${top + 80} ${x1 + 70},${top + 60} Z" fill="#4b3a5a"/><path class="ink" d="M${x1},${top} Q${cx},${top + 14} ${x2},${top} L${x2},${top + 12} Q${cx},${top + 28} ${x1},${top + 12}Z" fill="${col}"/>`;
};

/* ============================================================ TÒA SOẠN */
const ROOMS_TS = [
  { k: 'tbt', name: 'Tổng biên tập', x: 100, y: 118, c: '#ff4f8b' },
  { k: 'hop', name: 'Phòng họp dàn trang', x: 648, y: 118, c: '#33c6e8' },
  { k: 'bientap', name: 'Phòng biên tập', x: 100, y: 298, c: '#ff6a3d' },
  { k: 'anh', name: 'Phòng ảnh', x: 648, y: 298, c: '#8d7fff' },
  { k: 'kho', name: 'Kho case', x: 896, y: 298, c: '#ffc43d' },
  { k: 'in', name: 'Xưởng in', x: 100, y: 478, c: '#2fbf8f' },
  { k: 'sanh', name: 'Sảnh cà phê', x: 648, y: 478, c: '#e3a35a' },
];
export const TOASOAN_ROOMS = ROOMS_TS;
const desk = (x, floor, w = 90, { mon = true, col = '#7a5236' } = {}) => `<rect class="ink" x="${x}" y="${floor - 31}" width="${w}" height="7" rx="2" fill="${col}"/>
  <rect class="ink" x="${x + 4}" y="${floor - 24}" width="${w - 8}" height="24" fill="${col}"/>
  ${mon ? `<rect class="ink" x="${x + w - 38}" y="${floor - 58}" width="34" height="24" rx="3" fill="#17141f"/><rect class="screen" x="${x + w - 35}" y="${floor - 55}" width="28" height="18" rx="1.5" fill="#33c6e8"/><rect x="${x + w - 24}" y="${floor - 34}" width="6" height="4" fill="#17141f"/>` : ''}`;
const chair = (x, floor, c = '#3d3656') => `<rect class="ink" x="${x - 13}" y="${floor - 56}" width="26" height="32" rx="6" fill="${c}"/>`;
const lamp = (x, top, P) => `<path d="M${x - 14},${top + 34} L${x - 95},${top + 172} L${x + 95},${top + 172} L${x + 14},${top + 34}z" fill="url(#${P}lamp)"/><g class="lamp"><line x1="${x}" y1="${top}" x2="${x}" y2="${top + 22}" stroke="${INK}" stroke-width="2"/><path class="ink" d="M${x - 15},${top + 35} q15,-20 30,0z" fill="#ffc43d"/></g>`;
const plant = (x, floor) => `<path d="M${x},${floor - 18} q-14,-20 -4,-34 M${x},${floor - 18} q12,-16 8,-32 M${x},${floor - 18} q2,-22 0,-40" stroke="#2fbf8f" stroke-width="6" fill="none" stroke-linecap="round"/><rect class="ink" x="${x - 10}" y="${floor - 20}" width="20" height="20" rx="3" fill="#d4703f"/>`;

const boardSvg = (list) => {
  const issues = (list || []).slice(0, 4);
  while (issues.length < 4) issues.push({ no: (issues[issues.length - 1]?.no || 0) + 1, color: PAL[issues.length], ghost: true });
  return issues.map((it, i) => {
    const x = 122 + i * 39, r = i % 2 ? 3 : -4;
    return `<g transform="rotate(${r} ${x + 15} 180)" opacity="${it.ghost ? 0.45 : 1}"><rect class="ink" x="${x}" y="150" width="30" height="40" rx="2" fill="${esc(it.color || PAL[i])}"/><text class="title" x="${x + 15}" y="176" text-anchor="middle" font-size="13" fill="#17141f">${pad2(it.no)}</text><circle cx="${x + 15}" cy="153" r="3" fill="#e8362f"/></g>`;
  }).join('');
};
const toasoan = {
  viewBox: '0 0 1200 720',
  label: 'Mặt cắt tòa soạn Góc Nhìn: các phòng đang làm việc',
  build(data = {}) {
    const P = 'ts-';
    let s = `<defs>${sky(P + 'sky', '#1b1734', '#2a1f3d')}
      <radialGradient id="${P}lamp" cx=".5" cy="0" r="1"><stop offset="0" stop-color="#ffd98a" stop-opacity=".4"/><stop offset=".6" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>
      <clipPath id="${P}clip"><rect x="82" y="112" width="1036" height="532"/></clipPath></defs>
    <rect width="1200" height="720" fill="url(#${P}sky)"/>${stars(40, 90)}
    <circle cx="1080" cy="56" r="22" fill="#fff3c4"/><circle cx="1090" cy="50" r="20" fill="#1b1734"/>
    <rect x="0" y="200" width="60" height="460" fill="#211c38"/><rect x="1140" y="180" width="60" height="480" fill="#211c38"/>
    <g class="neon">${sign(600, 34, 'TÒA SOẠN GÓC NHÌN', { size: 28 })}</g>
    <line x1="980" y1="96" x2="980" y2="36" stroke="${INK}" stroke-width="4"/><circle class="blinkr" cx="980" cy="34" r="6" fill="#ff4f6b"/>
    <rect class="ink" x="900" y="66" width="44" height="30" rx="4" fill="#3a3352"/>
    <g${mv({ t: 'pp', x0: 160, x1: 500, y: 96, d: 22000, dl: 0, b: [-34, -34, 64, 40] })}><g><path class="tail" d="M-12,-8 q-10,-6 -8,-18" stroke="#16131f" stroke-width="3.5" fill="none" stroke-linecap="round"/><ellipse cx="0" cy="-7" rx="13" ry="7" fill="#16131f"/><circle cx="12" cy="-14" r="6" fill="#16131f"/><path d="M8,-19 l2,-6 l3,5z M13,-19 l3,-6 l2,6z" fill="#16131f"/><circle cx="14" cy="-15" r="1.3" fill="#ffc43d"/></g></g>
    <rect x="66" y="92" width="1068" height="572" rx="6" fill="#2a2440" stroke="${INK}" stroke-width="5"/>
    <g clip-path="url(#${P}clip)">`;
    const room = (k, x, y, w, h, fill, inner) => `<g class="room" data-room="${k}" tabindex="0" role="button" aria-label="${ROOMS_TS.find((r) => r.k === k).name}">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/><rect class="glass" x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" fill-opacity="0"/>${inner}
      <rect class="frame" x="${x + 2}" y="${y + 2}" width="${w - 4}" height="${h - 4}" fill="none" stroke="transparent" stroke-width="5"/></g>`;
    // Tầng 3 — Tổng biên tập
    let t = lamp(250, 112, P) + lamp(450, 112, P);
    t += `<rect class="ink" x="110" y="136" width="172" height="90" rx="6" fill="#c99a5b"/>`;
    t += `<g class="ls-board">${boardSvg(data.issues)}</g>`;
    t += `<text x="196" y="216" text-anchor="middle" font-size="11" fill="#3a2a17" font-weight="800">Kế hoạch các số</text>
      <circle class="ink" cx="340" cy="160" r="21" fill="#fbfaf7"/><line class="ls-hh" x1="340" y1="160" x2="340" y2="148" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/><line class="ls-mh" x1="340" y1="160" x2="340" y2="144" stroke="#e8362f" stroke-width="2.5" stroke-linecap="round"/>
      <rect class="ink" x="488" y="136" width="58" height="42" rx="3" fill="#fbfaf7"/><text class="title" x="517" y="164" text-anchor="middle" font-size="13" fill="#e8362f" transform="rotate(-8 517 160)">DUYỆT</text>
      ${chair(420, 284, '#7a2f50')}${at(420, 298, person({ shirt: '#fbfaf7', hair: '#1b1620', glasses: true, pose: 'writing', c: 'tbt' }))}${desk(358, 284, 134, { mon: false, col: '#8a4f2e' })}
      <rect x="384" y="247" width="26" height="6" fill="#fbfaf7"/><rect x="386" y="243" width="26" height="5" fill="#ffc43d"/>
      ${plant(532, 284)}${at(318, 284, person({ shirt: '#33c6e8', hair: '#5a3a22', hairStyle: 'long', hold: 'paper', pose: 'talking', skin: SKIN[1], c: 'tl' }))}`;
    s += room('tbt', 82, 112, 488, 172, '#5a2a52', t);
    // Tầng 3 — Phòng họp
    t = lamp(870, 112, P) + `<rect class="ink" x="700" y="128" width="300" height="104" rx="6" fill="#f3f1ea"/>`;
    PAL.concat(['#ff4f8b', '#33c6e8']).forEach((c, i) => { const x = 712 + (i % 5) * 57, y = 138 + Math.floor(i / 5) * 46; t += `<rect x="${x}" y="${y}" width="48" height="38" rx="3" fill="${c}" stroke="${INK}" stroke-width="1.5"/><text class="title" x="${x + 5}" y="${y + 13}" font-size="11" fill="#17141f">${pad2(i + 1)}</text>`; });
    t += `<circle cx="886" cy="157" r="22" fill="none" stroke="#e8362f" stroke-width="3" stroke-dasharray="4 3"/>
      ${at(800, 292, person({ shirt: '#ffc43d', pose: 'talking', skin: SKIN[2], c: 'hop1' }))}${at(950, 292, person({ shirt: '#8d7fff', hair: '#6b3b1f', hairStyle: 'bun', skin: SKIN[3], pose: 'sipping', hold: 'cup', c: 'hop2' }))}
      <rect class="ink" x="770" y="262" width="210" height="22" fill="#3b5d7d"/>
      ${flipAt(1052, 284, person({ shirt: '#2fbf8f', hair: '#1b1620', hairStyle: 'cap', pose: 'pointing' }), 'data-c="hop3"')}${plant(662, 284)}`;
    s += room('hop', 630, 112, 488, 172, '#1f4a6b', t);
    // Tầng 2 — Biên tập
    t = lamp(200, 292, P) + lamp(440, 292, P) + `<rect class="ink" x="100" y="330" width="130" height="18" rx="4" fill="#17141f"/><text x="165" y="343" text-anchor="middle" font-size="10.5" fill="#ffc43d" font-weight="800">HẠN CHÓT: THỨ SÁU</text>
      <rect class="ink" x="256" y="310" width="46" height="46" fill="#ffc43d" transform="rotate(-4 279 333)"/><rect class="ink" x="320" y="312" width="38" height="38" fill="#ff4f8b" transform="rotate(5 339 331)"/><rect class="ink" x="368" y="316" width="38" height="38" fill="#33c6e8" transform="rotate(-3 387 335)"/>`;
    [[150, '#ff6a3d', '#2a2030', 'short', SKIN[0], 'bt1'], [300, '#2f6bff', '#7a3b22', 'long', SKIN[1], 'bt2'], [450, '#2fbf8f', '#1b1620', 'bun', SKIN[4], 'bt3']].forEach(([x, sh, hr, st, sk, c]) => {
      t += chair(x, 464) + at(x, 478, person({ shirt: sh, hair: hr, hairStyle: st, skin: sk, pose: 'typing', c })) + desk(x - 48, 464, 96);
    });
    t += `<g${mv({ t: 'kf', box: [466, 420, 20, 23], origin: '50% 50%', d: 5000, kf: [{ o: 0, a: 0 }, { o: 0.6, a: 0 }, { o: 0.65, a: 1, x: 4, y: -3, r: 12 }, { o: 1, a: 0, x: 60, y: -40, r: 160 }] })}><rect class="ink" x="470" y="424" width="12" height="15" fill="#fbfaf7"/></g>`;
    s += room('bientap', 82, 292, 488, 172, '#4a3170', t);
    // Tầng 2 — Ảnh
    t = `<rect x="700" y="300" width="150" height="164" fill="#ece6f6"/>${at(780, 464, person({ shirt: '#ff4f8b', hairStyle: 'long', skin: SKIN[3], pose: 'talking', hold: 'box', c: 'anh2' }))}
      <line x1="660" y1="464" x2="668" y2="384" stroke="${INK}" stroke-width="3"/><rect class="ink" x="654" y="360" width="30" height="24" rx="3" fill="#fbfaf7"/>
      ${flipAt(722, 464, person({ shirt: '#17141f', hair: '#c9a26b', hairStyle: 'cap', hold: 'camera' }), 'data-c="anh1"')}<rect class="flash" x="630" y="292" width="240" height="172" fill="#fff"/>`;
    s += room('anh', 630, 292, 240, 172, '#3a2a55', t);
    // Tầng 2 — Kho
    t = '';
    for (let r = 0; r < 3; r++) { const y = 318 + r * 46; t += `<rect class="ink" x="890" y="${y + 34}" width="130" height="5" fill="#8a6a43"/>`; for (let b = 0; b < 9; b++) { const hgt = 22 + ((b * 7 + r * 3) % 10); t += `<rect x="${894 + b * 14}" y="${y + 34 - hgt}" width="11" height="${hgt}" rx="1.5" fill="${PAL[(b + r * 2) % 6]}" stroke="${INK}" stroke-width="1.2"/>`; } }
    t += `<line x1="1030" y1="464" x2="1046" y2="314" stroke="#c99a5b" stroke-width="4"/><line x1="1056" y1="464" x2="1072" y2="314" stroke="#c99a5b" stroke-width="4"/>`;
    for (let r = 0; r < 7; r++) t += `<line x1="${1032 + r * 2.2}" y1="${452 - r * 20}" x2="${1058 + r * 2.2}" y2="${452 - r * 20}" stroke="#c99a5b" stroke-width="3"/>`;
    t += `<g data-c="kho"${mv({ t: 'kf', box: [1010, 360, 84, 110], d: 7000, ease: 'ease-in-out', kf: [{ o: 0, y: 0 }, { o: 0.2, y: 0 }, { o: 0.45, y: -60 }, { o: 0.7, y: -60 }, { o: 0.95, y: 0 }, { o: 1, y: 0 }] })}>${at(1052, 464, person({ shirt: '#ffc43d', hair: '#3a2a1a', skin: SKIN[2], hold: 'box', glasses: true }))}</g>`;
    s += room('kho', 878, 292, 240, 172, '#4a3a20', t);
    // Tầng 1 — Xưởng in
    t = lamp(320, 472, P) + `<rect class="ink" x="110" y="534" width="150" height="110" rx="10" fill="#5a5470"/><rect class="ink" x="124" y="548" width="62" height="24" rx="4" fill="#17141f"/><text class="ls-count title" x="155" y="566" text-anchor="middle" font-size="14" fill="#2fbf8f">0128</text>`;
    [[210, 580, 22], [210, 622, 16], [150, 608, 14]].forEach(([x, y, r]) => { t += `<g class="spin"><circle cx="${x}" cy="${y}" r="${r}" fill="#3a3352" stroke="#ffc43d" stroke-width="4"/><line x1="${x - r}" y1="${y}" x2="${x + r}" y2="${y}" stroke="#ffc43d" stroke-width="3"/><line x1="${x}" y1="${y - r}" x2="${x}" y2="${y + r}" stroke="#ffc43d" stroke-width="3"/></g>`; });
    t += `<rect class="ink" x="250" y="596" width="170" height="7" rx="3" fill="#2b2a3a"/>`;
    [0, -1066, -2133].forEach((dl) => { t += `<g${mv({ t: 'kf', n: 'sheet', box: [250, 576, 28, 22], d: 3200, dl, kf: [{ o: 0, x: 0, y: 0, a: 0 }, { o: 0.08, x: 17, y: 0, a: 1 }, { o: 0.7, x: 150, y: 0, a: 1 }, { o: 0.85, x: 190, y: 18, a: 1 }, { o: 1, x: 200, y: 26, a: 0 }] })}><rect class="ink" x="252" y="580" width="22" height="15" rx="1" fill="#fbfaf7"/><rect x="255" y="584" width="12" height="3" fill="#ff4f8b"/></g>`; });
    t += [0, 1, 2, 3, 4, 5].map((i) => `<rect x="440" y="${636 - i * 5}" width="40" height="5" fill="${i % 2 ? '#fbfaf7' : '#e9e4f2'}" stroke="${INK}" stroke-width="1"/>`).join('');
    t += at(332, 644, person({ shirt: '#33c6e8', pants: '#1f3c66', hair: '#17141f', hairStyle: 'cap', skin: SKIN[4], pose: 'talking', c: 'in1' }));
    t += `<rect class="ink" x="500" y="584" width="58" height="60" rx="4" fill="#c99a5b"/><text x="529" y="610" text-anchor="middle" font-size="10" fill="#3a2a17" font-weight="900">GIAO</text><text x="529" y="624" text-anchor="middle" font-size="10" fill="#3a2a17" font-weight="900">SẠP BÁO</text>`;
    s += room('in', 82, 472, 488, 172, '#2f2b45', t);
    // Tầng 1 — Sảnh
    t = lamp(820, 472, P) + `<rect class="ink" x="660" y="570" width="44" height="74" rx="6" fill="#d9d4e6"/><rect x="668" y="580" width="28" height="16" rx="3" fill="#17141f"/><circle cx="682" cy="588" r="3" fill="#2fbf8f"/>
      <g class="steam" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" transform="translate(682,604)"><path d="M-3,0 q-4,-6 0,-12"/><path d="M2,0 q4,-6 0,-12"/><path d="M0,-2 q-3,-6 0,-12"/></g>
      <text x="682" y="562" text-anchor="middle" font-size="11" fill="#ffc43d" font-weight="900">CÀ PHÊ FREE</text>
      ${at(738, 644, person({ shirt: '#e8362f', skin: SKIN[1], pose: 'sipping', hold: 'cup', c: 'cf' }))}
      <rect class="ink" x="1000" y="494" width="90" height="110" rx="4" fill="#3a6152"/><text x="1045" y="516" text-anchor="middle" font-size="11" fill="#e6f7ee" font-weight="800">Bảng tin</text>
      ${['#ff4f8b', '#ffc43d', '#33c6e8', '#fbfaf7'].map((c, i) => `<rect class="ink" x="${1008 + (i % 2) * 40}" y="${528 + Math.floor(i / 2) * 34}" width="32" height="26" fill="${c}"/>`).join('')}
      ${at(935, 656, person({ shirt: '#8d7fff', hairStyle: 'bun', skin: SKIN[0], pose: 'typing', c: 'lt' }))}
      <rect class="ink" x="892" y="610" width="92" height="34" rx="4" fill="#5b7f6f"/><text x="938" y="632" text-anchor="middle" font-size="11" fill="#fff" font-weight="900">LỄ TÂN</text>
      <ellipse cx="860" cy="638" rx="14" ry="7" fill="#e3a35a" stroke="${INK}" stroke-width="2"/><circle cx="872" cy="634" r="6" fill="#e3a35a" stroke="${INK}" stroke-width="2"/><text x="884" y="622" font-size="11" fill="#cfc8e6" font-weight="700">z z</text>`;
    s += room('sanh', 630, 472, 488, 172, '#1f4a3c', t);
    // người đi lại + thang máy + sàn
    s += walker('w1', 620, 1080, 644, '17s', '-3s', { shirt: '#ffc43d', hold: 'paper', skin: SKIN[2] });
    s += walker('w2', 300, 540, 644, '11s', '-6s', { shirt: '#ff4f8b', hair: '#5a3a22', hairStyle: 'long', hold: 'box', skin: SKIN[3] });
    s += walker('w3', 120, 540, 464, '15s', '-1s', { shirt: '#8d7fff', hairStyle: 'cap', hold: 'paper', skin: SKIN[0] });
    s += walker('w4', 640, 740, 284, '9s', '-4s', { shirt: '#ff6a3d', hold: 'cup', skin: SKIN[1] });
    s += `<rect x="570" y="112" width="60" height="532" fill="#16131f"/><line x1="600" y1="112" x2="600" y2="644" stroke="#3a3352" stroke-width="2" stroke-dasharray="4 6"/>
      <g${mv({ t: 'kf', box: [570, 112, 60, 176], d: 16000, ease: 'ease-in-out', kf: [[0, 360], [0.14, 360], [0.24, 180], [0.38, 180], [0.48, 0], [0.62, 0], [0.72, 180], [0.86, 180], [0.96, 360], [1, 360]].map(([o, y]) => ({ o, y })) })}><rect x="574" y="116" width="52" height="166" rx="4" fill="#3a3352" stroke="#ffc43d" stroke-width="3"/>${at(600, 282, person({ shirt: '#2fbf8f', hair: '#3a2a1a', skin: SKIN[1], hold: 'paper' }))}</g>
      <rect x="82" y="284" width="1036" height="8" fill="#2a2440"/><rect x="82" y="464" width="1036" height="8" fill="#2a2440"/><rect x="870" y="292" width="8" height="172" fill="#2a2440"/></g>
      <rect x="0" y="660" width="1200" height="60" fill="#16131f"/><rect x="0" y="652" width="1200" height="10" fill="#2c2640"/>
      <rect x="40" y="590" width="7" height="64" fill="#3a3352"/><circle cx="43" cy="588" r="9" fill="#ffd98a" stroke="${INK}" stroke-width="2"/>
      <rect x="1150" y="610" width="6" height="44" fill="#3a3352"/><rect class="ink" x="1108" y="604" width="74" height="22" rx="4" fill="#ffc43d"/><text x="1145" y="619" text-anchor="middle" font-size="11" font-weight="900" fill="#17141f">Sạp báo</text>`;
    s += ROOMS_TS.map((r) => { const w = r.name.length * 7.2 + 26; return `<g class="plate" data-plate="${r.k}"><rect x="${r.x}" y="${r.y}" width="${w}" height="22" rx="11" fill="#17141f" stroke="${r.c}" stroke-width="2.5"/><circle cx="${r.x + 12}" cy="${r.y + 11}" r="4" fill="${r.c}"/><text x="${r.x + 22}" y="${r.y + 15.5}" font-size="12" font-weight="800" fill="#ece9f5">${r.name}</text></g>`; }).join('');
    s += `<g${mv({ t: 'kf', n: 'bike', box: [1018, 528, 92, 130], manual: true })}><g transform="translate(1060,652)"><g class="wheel"><circle cx="-18" cy="-12" r="11" fill="none" stroke="#ece9f5" stroke-width="3.5"/></g><g class="wheel"><circle cx="22" cy="-12" r="11" fill="none" stroke="#ece9f5" stroke-width="3.5"/></g>
      <path d="M-18,-12 L0,-12 L10,-30 L22,-12 M0,-12 L-6,-30" stroke="#ff4f8b" stroke-width="3.5" fill="none"/><rect class="ink" x="-36" y="-38" width="22" height="16" rx="2" fill="#c99a5b"/>${at(-2, -18, person({ shirt: '#ffc43d', hair: '#ff4f8b', hairStyle: 'cap', skin: SKIN[2] }))}</g></g>
      <g class="ls-fx"></g>`;
    return s;
  },
  update(root, data = {}) { const g = root.querySelector('.ls-board'); if (g) g.innerHTML = boardSvg(data.issues); },
  lines: () => ({
    tbt: ['Chương 2 hơi dài nha…', 'Ai thấy bút đỏ của thầy không?', 'Số này phải hay hơn số trước!', 'Ổn rồi, duyệt!'],
    tl: ['Thầy ơi, bản thảo đây ạ', 'Câu dẫn em sửa rồi nè'],
    hop1: ['Số này dùng Zine Cắt Dán đi!', 'Bento cho người đọc điện thoại'], hop2: ['Hồng hay vàng ta?', 'Layout 04 cho bài dài nha'], hop3: ['Ô này, ô này!', 'Bìa cần thêm khoảng thở'],
    bt1: ['Còn 300 chữ nữa…', 'Ctrl+S, Ctrl+S, Ctrl+S'], bt2: ['Trích nguồn trang mấy ta?', 'Câu mở bài này được chưa?'], bt3: ['Xong chương 3!', 'Thêm một câu trích lớn'],
    anh1: ['Cười lên nào!', 'Thêm sáng chút!'], anh2: ['Chụp lại lần nữa nha'], kho: ['Case video ở kệ giữa!', 'Kho vừa có case mới'],
    in1: ['Máy in chạy ngon lành', 'Giấy còn nóng hổi đây!'], cf: ['Cà phê sữa đá không ai?', 'Nghỉ 5 phút thôi…'], lt: ['Có thư bạn đọc gửi nè', 'Tường Mang về có câu mới'],
    w1: ['Gấp gấp gấp!', 'Đi giao bản thảo…'], w2: ['Ai đặt thùng giấy này?'], w3: ['Phòng họp ở tầng trên hả?'], w4: ['Cà phê cho phòng họp đây'],
  }),
  mount(root) {
    const clock = () => {
      const d = new Date(), m = d.getMinutes(), h = (d.getHours() % 12) + m / 60;
      root.querySelector('.ls-mh')?.setAttribute('transform', `rotate(${m * 6} 340 160)`);
      root.querySelector('.ls-hh')?.setAttribute('transform', `rotate(${h * 30} 340 160)`);
    };
    clock();
    let n = 128;
    const a = setInterval(clock, 30000);
    const b = setInterval(() => { if (root.closest('.ls.paused')) return; n += root.querySelector('svg.rush') ? 7 : 1; const el = root.querySelector('.ls-count'); if (el) el.textContent = String(n).padStart(4, '0'); }, 1100);
    return () => { clearInterval(a); clearInterval(b); };
  },
  events: {
    publish(root, say, info, api) {
      const svg = root.querySelector('svg'); if (!svg) return;
      root.classList.add('rush'); api?.rate('sheet', 3.5); say('in1', 'Chạy hết tốc lực!');
      const fx = root.querySelector('.ls-fx'); let h = '<g class="burst">';
      for (let i = 0; i < 22; i++) { const a = Math.random() * Math.PI * 2, r = 80 + Math.random() * 120; h += `<rect x="300" y="560" width="12" height="15" fill="${['#fbfaf7', '#ffc43d', '#ff4f8b', '#33c6e8'][i % 4]}" stroke="${INK}" stroke-width="1.2" style="--bx:${Math.cos(a) * r}px;--by:${Math.sin(a) * r - 60}px;--br:${Math.random() * 540}deg"/>`; }
      if (fx) fx.innerHTML = `${h}</g>`;
      api?.play('bike', [{ o: 0, x: 0 }, { o: 1, x: 300 }], { d: 4500, ease: 'ease-in' });
      setTimeout(() => say('tbt', 'Lên sạp rồi!'), 1200);
      setTimeout(() => { root.classList.remove('rush'); api?.rate('sheet', 1); if (fx) fx.innerHTML = ''; }, 4200);
    },
    newIssue(root, say, info) {
      say('tbt', info?.no ? `Mở số ${pad2(info.no)}, mọi người ơi!` : 'Mở số mới nào!');
      setTimeout(() => say('bt1', 'Lại có số mới rồi!'), 700);
      setTimeout(() => say('hop2', 'Layout nào đây ta?'), 1400);
    },
    saved(root, say) { say('tl', 'Đã lưu bản thảo!'); },
  },
};

/* ============================================================ TRUNG TÂM */
const STN = [['guess', 'Tiên Đoán', '#7ee8ff'], ['draw', 'Xưởng Vẽ', '#ff8fb1'], ['wall', 'Phòng Tranh', '#5ee0a0'], ['plaza', 'Ngôn Từ', '#c6bfff']];
const hub = {
  viewBox: '0 40 1200 520',
  label: 'Trung tâm Sáng tạo: học sinh xếp hàng nhập mã PIN',
  build(data = {}) {
    const P = 'hub-';
    const pin = String(data.pin || '').toUpperCase().split('').join(' ') || '• • • •';
    let s = `<defs>${sky(P + 'sky', '#1b1734', '#2d2245')}<radialGradient id="${P}bulb"><stop offset="0" stop-color="#fff3c4"/><stop offset=".5" stop-color="#ffd27a" stop-opacity=".5"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs>
    <rect y="40" width="1200" height="520" fill="url(#${P}sky)"/>${stars(50, 200)}
    <rect x="0" y="512" width="1200" height="60" fill="#1d1a2b"/><rect x="0" y="508" width="1200" height="8" fill="${INK}"/>
    <circle class="glow" cx="600" cy="110" r="110" fill="url(#${P}bulb)"/>
    <g class="bulbray" opacity=".5">${Array.from({ length: 12 }, (_, i) => `<rect x="596" y="20" width="8" height="34" rx="4" fill="#ffd27a" transform="rotate(${i * 30} 600 110)"/>`).join('')}</g>
    <circle class="ink" cx="600" cy="110" r="36" fill="#ffe7a3"/><rect class="ink" x="584" y="142" width="32" height="22" rx="4" fill="#9a97a8"/>
    <path d="M590,113 q10,-16 20,0" stroke="#e0a43a" stroke-width="3.5" fill="none"/>
    <path class="ink" d="M376,250 Q600,150 824,250 Z" fill="#6a56a0"/>
    <rect class="ink" x="380" y="248" width="440" height="262" fill="#4b4266"/>
    <text class="title" x="600" y="238" text-anchor="middle" font-size="24" fill="#ffd27a">TRUNG TÂM SÁNG TẠO</text>
    <rect class="ink" x="470" y="274" width="260" height="82" rx="8" fill="#2a2340"/>
    <text x="600" y="294" text-anchor="middle" font-size="11" font-weight="900" fill="#ffd27a">PHÒNG ĐIỀU KHIỂN</text>
    ${at(556, 368, person({ shirt: '#fbfaf7', hair: '#1b1620', glasses: true, pose: 'talking', c: 'gv' }))}
    <rect class="ink" x="608" y="314" width="76" height="32" rx="4" fill="#17141f"/>${[0, 1, 2, 3].map((i) => `<circle class="ls-lamp" data-i="${i}" cx="${622 + i * 16}" cy="326" r="5" fill="#3a3352"/>`).join('')}
    <rect class="ink" x="540" y="398" width="120" height="112" rx="60" fill="#17141f"/><rect x="550" y="408" width="100" height="102" rx="50" fill="#ffd27a" opacity=".22"/>
    <rect class="ink" x="676" y="392" width="118" height="66" rx="8" fill="#17141f"/><text x="735" y="412" text-anchor="middle" font-size="11" fill="#ffd27a" font-weight="900">MÃ PIN</text>
    <text class="title ls-pin" x="735" y="442" text-anchor="middle" font-size="20" fill="#2fbf8f">${esc(pin)}</text>
    <g class="ls-players-g" ${data.players != null ? '' : 'display="none"'}><rect class="ink" x="676" y="466" width="118" height="34" rx="8" fill="#2fbf8f"/><text class="title ls-players" x="735" y="489" text-anchor="middle" font-size="15" fill="#0d2a1f">${Number(data.players) ? `${Number(data.players)} cư dân` : 'Chờ cư dân'}</text></g>
    <rect x="996" y="300" width="9" height="210" fill="${INK}"/>`;
    STN.forEach(([k, n, c], i) => {
      const y = 310 + i * 46, right = i % 2 === 0;
      s += `<g class="ls-sign" data-k="${k}" opacity=".7"><path class="ink" d="${right ? `M1004,${y} h110 l16,16 l-16,16 h-110z` : `M998,${y} h-110 l-16,16 l16,16 h110z`}" fill="${c}"/><text x="${right ? 1058 : 944}" y="${y + 21}" text-anchor="middle" font-size="13" font-weight="900" fill="#17141f">${n}</text></g>`;
    });
    [['#ff4f8b', 'long'], ['#33c6e8', 'cap'], ['#2fbf8f', 'short'], ['#8d7fff', 'bun'], ['#ff6a3d', 'short']].forEach(([c, h], i) => { s += walker(`k${i}`, 30, 560, 510, '12s', `-${i * 2.4}s`, { shirt: c, hairStyle: h, skin: SKIN[i % 5], hold: i % 2 ? 'phone' : '' }, 'ow'); });
    return s;
  },
  lines: (data = {}) => ({
    gv: ['Cả lớp sẵn sàng chưa?', data.pin ? `Mã PIN hôm nay: ${String(data.pin).toUpperCase()}` : 'Nhập mã PIN để vào lớp nha', 'Thầy sắp mở trạm nha!'],
    k1: ['Em nhập PIN nè…', 'Vào được rồi!'], k0: ['Chờ tớ với!'], k2: ['Hôm nay vẽ không ta?'], k4: ['Đông vui ghê!'],
  }),
  update(root, data = {}) {
    const pin = root.querySelector('.ls-pin'); if (pin) pin.textContent = String(data.pin || '').toUpperCase().split('').join(' ') || '• • • •';
    const pg = root.querySelector('.ls-players-g'); const pl = root.querySelector('.ls-players');
    if (pg) { if (data.players != null) pg.removeAttribute('display'); else pg.setAttribute('display', 'none'); }
    if (pl) pl.textContent = Number(data.players) ? `${Number(data.players)} cư dân` : 'Chờ cư dân';
  },
  mount(root, { say, paused, spawn }) {
    let i = 0;
    const run = () => {
      if (paused()) return;
      const [k, n] = STN[i % 4]; i++;
      root.querySelectorAll('.ls-sign').forEach((g) => g.setAttribute('opacity', g.dataset.k === k ? '1' : '.45'));
      root.querySelectorAll('.ls-lamp').forEach((l) => l.setAttribute('fill', Number(l.dataset.i) === (i - 1) % 4 ? '#2fbf8f' : '#3a3352'));
      say('gv', `Lát nữa sang ${n} nha!`);
      for (let j = 0; j < 4; j++) {
        const x = 640 + j * 14;
        spawn(`<g transform="translate(${x},510)">${person({ shirt: PAL[(j + i) % 8], hairStyle: ['short', 'long', 'cap', 'bun'][j], skin: SKIN[j], pose: 'running' })}</g>`, [x - 40, 410, 80, 106],
          [{ o: 0, x: 0, a: 0 }, { o: 0.1, x: 55, a: 1 }, { o: 0.9, x: 520 - j * 14, a: 1 }, { o: 1, x: 580 - j * 14, a: 0 }], { d: 2800, delay: j * 260, ease: 'ease-in' });
      }
    };
    const t0 = setTimeout(run, 2500); const iv = setInterval(run, 11000);
    return () => { clearTimeout(t0); clearInterval(iv); };
  },
};

/* ============================================================ TIÊN ĐOÁN */
const guess = {
  viewBox: '0 20 1200 520',
  label: 'Phòng Tiên Đoán: trường quay đoán ảnh',
  build() {
    const P = 'gs-';
    const OP = [['#e8362f', 'Cái lược', 'M0,-9 L9,7 L-9,7z'], ['#2f6bff', 'Bàn chải sơn', 'M0,-10 L10,0 L0,10 L-10,0z'], ['#d99a00', 'Bàn chải đánh răng', 'M-9,0 a9,9 0 1 0 18,0 a9,9 0 1 0 -18,0'], ['#1f9e6e', 'Kẹp tóc', 'M-8,-8 h16 v16 h-16z']];
    let s = `<defs>${sky(P + 'sky', '#0e1a33', '#18305a')}<linearGradient id="${P}cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7ee8ff" stop-opacity=".4"/><stop offset="1" stop-color="#7ee8ff" stop-opacity="0"/></linearGradient><clipPath id="${P}scr"><rect x="390" y="60" width="420" height="230" rx="10"/></clipPath></defs>
    <rect y="20" width="1200" height="520" fill="url(#${P}sky)"/>
    ${[150, 350, 850, 1050].map((x, i) => `<rect class="ink" x="${x - 12}" y="20" width="24" height="14" fill="#2b3a5a"/><g${mv({ t: 'kf', box: [x - 90, 34, 180, 466], origin: '50% 0%', d: 5000, dl: i % 2 ? -2500 : 0, dir: 'alternate', ease: 'ease-in-out', kf: [{ o: 0, r: -18 }, { o: 1, r: 18 }] })}><path d="M${x - 8},34 L${x - 90},500 L${x + 90},500 L${x + 8},34z" fill="url(#${P}cone)"/></g>`).join('')}
    ${Array.from({ length: 24 }, (_, i) => `<rect x="${i * 50}" y="496" width="50" height="50" fill="${i % 2 ? '#13254a' : '#0b1426'}"/>`).join('')}<rect y="492" width="1200" height="6" fill="${INK}"/>
    <rect x="376" y="46" width="448" height="258" rx="16" fill="#17141f" stroke="#7ee8ff" stroke-width="5"/>
    <g clip-path="url(#${P}scr)"><rect x="390" y="60" width="420" height="230" fill="#f3efe6"/>
      <g class="ls-zoom" style="transform-box:view-box;transform-origin:716px 160px;transform:scale(7)">
        <rect x="440" y="168" width="260" height="20" rx="10" fill="#33c6e8" stroke="${INK}" stroke-width="1.5"/><circle cx="470" cy="178" r="5" fill="#2f6bff"/>
        <rect x="688" y="164" width="60" height="28" rx="8" fill="#fbfaf7" stroke="#6d6a7c" stroke-width="1.5"/>
        ${Array.from({ length: 10 }, (_, i) => `<rect x="${692 + i * 5.4}" y="140" width="4" height="26" rx="1.5" fill="${i % 2 ? '#7ee8ff' : '#fbfaf7'}" stroke="#6d6a7c" stroke-width=".5"/>`).join('')}
      </g></g>
    <text class="ls-q" x="600" y="86" text-anchor="middle" font-size="15" font-weight="900" fill="#17141f">Đây là gì?</text>
    <text x="600" y="40" text-anchor="middle" font-size="13" fill="#7ee8ff" font-weight="800">Phóng thật sát — đoán thật nhanh</text>
    <rect x="390" y="314" width="420" height="10" rx="5" fill="#2b3a5a"/><g${mv({ t: 'kf', box: [390, 314, 420, 10], origin: '0% 50%', d: 10000, kf: [{ o: 0, sx: 1 }, { o: 1, sx: 0 }] })}><rect x="390" y="314" width="420" height="10" rx="5" fill="#ffc43d"/></g>`;
    OP.forEach(([c, t, sh], i) => { const x = 170 + i * 230; s += `<g class="opt" data-i="${i}"><rect x="${x}" y="338" width="210" height="46" rx="10" fill="${c}" stroke="${INK}" stroke-width="3"/><g transform="translate(${x + 24},361)"><path d="${sh}" fill="#fff"/></g><text x="${x + 44}" y="367" font-size="15" font-weight="900" fill="#fff">${t}</text></g>`; });
    [['#ff4f8b', 'long'], ['#ffc43d', 'cap'], ['#8d7fff', 'short'], ['#2fbf8f', 'bun']].forEach(([c, h], i) => {
      const x = 275 + i * 230;
      s += at(x, 468, person({ shirt: c, hairStyle: h, skin: SKIN[(i + 1) % 5], pose: 'buzz', c: `p${i}` }));
      s += `<rect x="${x - 42}" y="456" width="84" height="40" rx="6" fill="#1d2c4a" stroke="${OP[i][0]}" stroke-width="4"/><circle cx="${x + 20}" cy="452" r="10" fill="${OP[i][0]}" stroke="${INK}" stroke-width="2"/><text class="title ls-sc" data-i="${i}" x="${x}" y="483" text-anchor="middle" font-size="17" fill="#fff">${[820, 940, 610, 770][i]}</text>`;
    });
    s += at(88, 494, person({ shirt: '#17141f', hair: '#c9a26b', skin: SKIN[0], pose: 'talking', hold: 'mic', c: 'host' }));
    s += `<rect x="1040" y="90" width="132" height="152" rx="10" fill="#17141f" stroke="#7ee8ff" stroke-width="3"/><text x="1106" y="116" text-anchor="middle" font-size="13" font-weight="900" fill="#7ee8ff">Bảng điểm</text>${['Mai', 'An', 'Vy', 'Khoa'].map((t, i) => `<rect x="1054" y="${128 + i * 26}" width="${100 - i * 18}" height="16" rx="8" fill="${i ? '#2b3a5a' : '#ffc43d'}"/><text x="1060" y="${140 + i * 26}" font-size="11" font-weight="800" fill="${i ? '#ece9f5' : '#17141f'}">${i + 1}. ${t}</text>`).join('')}`;
    return s;
  },
  lines: () => ({ host: ['Phóng sát thế này đoán nổi không?', 'Còn 5 giây!', 'Ai bấm nhanh nhất nào?'], p0: ['Lông bàn chải hả?', 'Chắc chắn là lược!'], p1: ['Nhìn như cỏ…', 'Bấm đại vàng!'], p2: ['Khoan, để nghĩ…'], p3: ['Đúng chắc luôn!'] }),
  mount(root, { say, paused }) {
    const z = root.querySelector('.ls-zoom'); if (!z) return undefined;
    z.style.transition = 'transform 1.4s cubic-bezier(.6,0,.2,1)';
    let t1;
    const cycle = () => {
      if (paused()) return;
      z.style.transform = 'scale(1)';
      root.querySelectorAll('.opt').forEach((o) => { o.style.opacity = o.dataset.i === '2' ? 1 : 0.25; });
      const q = root.querySelector('.ls-q'); if (q) q.textContent = 'Là bàn chải đánh răng!';
      const p = root.querySelector('[data-c="p2"]'); p?.classList.replace('buzz', 'cheer');
      say('host', 'Chính xác! Bàn chải đánh răng!'); setTimeout(() => say('p2', 'Yeahhh!'), 500);
      t1 = setTimeout(() => {
        z.style.transform = 'scale(7)'; root.querySelectorAll('.opt').forEach((o) => { o.style.opacity = 1; });
        if (q) q.textContent = 'Đây là gì?'; p?.classList.replace('cheer', 'buzz');
      }, 4500);
    };
    const iv = setInterval(cycle, 12000); const t0 = setTimeout(cycle, 6000);
    return () => { clearInterval(iv); clearTimeout(t0); clearTimeout(t1); };
  },
};

/* ============================================================ XƯỞNG VẼ */
const TOPICS = [['Vẽ chai', 'tương ớt'], ['Vẽ con mèo', 'đi học'], ['Vẽ cái ghế', 'biết bay'], ['Vẽ lon nước', 'thật thú vị'], ['Vẽ con khỉ', 'làm đầu bếp']];
const draw = {
  viewBox: '0 40 1200 520',
  label: 'Xưởng Vẽ: cả lớp vẽ cùng một đề',
  build() {
    const P = 'dr-';
    let s = `<defs>${sky(P + 'sky', '#4a2346', '#2c1a33')}</defs><rect y="40" width="1200" height="520" fill="url(#${P}sky)"/>
    ${[260, 520, 780].map((x) => `<path class="ink" d="M${x},40 l60,0 l40,50 l-140,0z" fill="#7ee8ff" opacity=".35"/><path d="M${x + 10},90 L${x - 40},516 L${x + 140},516 L${x + 90},90z" fill="#fff3c4" opacity=".06"/>`).join('')}
    ${[[90, 130, '#ff4f8b', 30], [1080, 110, '#ffc43d', 24], [1000, 210, '#33c6e8', 18], [160, 270, '#2fbf8f', 20], [640, 130, '#8d7fff', 14]].map(([x, y, c, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" opacity=".8"/><rect class="drip" x="${x - 3}" y="${y + r - 4}" width="6" height="14" rx="3" fill="${c}" opacity=".8"/>`).join('')}
    ${Array.from({ length: 12 }, (_, i) => `<rect x="${i * 100}" y="516" width="98" height="50" fill="#4a3428"/>`).join('')}<rect y="512" width="1200" height="6" fill="${INK}"/>
    ${at(110, 516, person({ shirt: '#fbfaf7', hair: '#1b1620', glasses: true, pose: 'talking', c: 'gv' }))}
    <g transform="translate(128,346) rotate(-4)"><rect x="0" y="0" width="196" height="98" rx="12" fill="#fbfaf7" stroke="${INK}" stroke-width="4"/><rect x="0" y="0" width="196" height="26" rx="12" fill="#ff8fb1"/><text x="98" y="18" text-anchor="middle" font-size="12" font-weight="900" fill="#17141f">ĐỀ VẼ CHUNG</text><text class="ls-t1 title" x="98" y="54" text-anchor="middle" font-size="18" fill="#17141f">${TOPICS[0][0]}</text><text class="ls-t2 title" x="98" y="80" text-anchor="middle" font-size="18" fill="#ff4f8b">${TOPICS[0][1]}</text></g>
    <circle cx="1080" cy="300" r="38" fill="#17141f" stroke="#ff8fb1" stroke-width="5"/><text class="ls-clk title" x="1080" y="308" text-anchor="middle" font-size="22" fill="#ffc43d">90</text><text x="1080" y="356" text-anchor="middle" font-size="12" font-weight="800" fill="#f3c6d9">giây còn lại</text>`;
    const PATHS = ['M30,130 q20,-60 60,-40 q40,20 10,60 M40,130 l-10,30 M100,130 l10,30 M50,90 q15,-50 40,-60 M70,30 l0,-15 M60,15 l20,0', 'M20,110 h110 v-30 q-55,-50 -110,0z M30,110 l-10,50 M120,110 l10,50 M75,60 l0,-30 M65,30 a10,10 0 1 0 20,0', 'M30,80 q45,-60 90,0 q-45,40 -90,0 M40,90 l-15,70 M110,90 l15,70 M75,40 q0,-25 25,-30 M20,160 h120'];
    [[380, '#ff4f8b', 'd1'], [620, '#2f6bff', 'd2'], [860, '#1f9e6e', 'd3']].forEach(([x, c, cl], i) => {
      s += `<line x1="${x}" y1="516" x2="${x + 40}" y2="230" stroke="#8a6a43" stroke-width="6"/><line x1="${x + 150}" y1="516" x2="${x + 110}" y2="230" stroke="#8a6a43" stroke-width="6"/>
        <rect x="${x}" y="240" width="150" height="170" rx="4" fill="#fbfaf7" stroke="${INK}" stroke-width="4"/><rect class="ink" x="${x - 6}" y="408" width="162" height="9" fill="#8a6a43"/>
        <g transform="translate(${x},240)"><path class="draw" data-ph="${i * 0.33}" stroke-dasharray="900" stroke-dashoffset="900" d="${PATHS[i]}" fill="none" stroke="${c}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>`;
      const o = { shirt: PAL[i + 3], hairStyle: ['long', 'beret', 'cap'][i], hair: ['#5a3a22', '#e8362f', '#17141f'][i], skin: SKIN[i + 1], pose: 'scribble', hold: i === 2 ? 'brush' : 'phone' };
      s += i === 1 ? flipAt(x + 175, 516, person(o), `data-c="s${i}"`) : at(x - 25, 516, person({ ...o, c: `s${i}` }));
    });
    s += `<rect x="1112" y="380" width="70" height="136" rx="4" fill="#2a1c30" stroke="#5ee0a0" stroke-width="4"/><text x="1147" y="372" text-anchor="middle" font-size="12" font-weight="900" fill="#5ee0a0">Phòng Tranh</text>
      <g${mv({ t: 'kf', box: [856, 318, 38, 24], origin: '50% 50%', d: 6000, ease: 'ease-in', kf: [{ o: 0, x: 0, y: 0, a: 0 }, { o: 0.3, x: 0, y: 0, a: 0 }, { o: 0.35, x: 15, y: -8, a: 1 }, { o: 1, x: 300, y: -160, r: -12, a: 0 }] })}><path transform="translate(860,322)" d="M0,0 L30,8 L0,16 L6,8z" fill="#fbfaf7" stroke="${INK}" stroke-width="2"/></g>
      <rect class="ink" x="300" y="496" width="42" height="20" rx="3" fill="#c99a5b"/>${['#ff4f8b', '#ffc43d', '#33c6e8'].map((c, i) => `<rect class="ink" x="${303 + i * 12}" y="490" width="10" height="10" rx="2" fill="${c}"/>`).join('')}`;
    return s;
  },
  lines: () => ({ gv: ['Không cần đẹp, cần lạ!', 'Còn 30 giây nha cả lớp', 'Chụm hai ngón để phóng to'], s0: ['Thêm râu được không thầy?', 'Cho nó bay luôn!'], s1: ['Vẽ thêm ăng-ten', 'Tô hồng cho nổi'], s2: ['Nộp nè!', 'Hết giờ tự nộp hả?'] }),
  tick(root, n) {
    // nét vẽ hiện dần (8 khung/giây), mỗi vòng 7 giây
    root.querySelectorAll('.draw').forEach((p) => {
      const ph = ((n / 56) + Number(p.dataset.ph || 0)) % 1;
      p.setAttribute('stroke-dashoffset', String(Math.round(900 * Math.max(0, 1 - ph / 0.6))));
      p.setAttribute('opacity', ph > 0.86 ? '0' : '1');
    });
  },
  mount(root, { say, paused }) {
    let n = 90, i = 0;
    const iv = setInterval(() => {
      if (paused()) return;
      n = n > 0 ? n - 1 : 90; const c = root.querySelector('.ls-clk'); if (c) c.textContent = n;
      if (n % 15 === 0) {
        i = (i + 1) % TOPICS.length; const a = root.querySelector('.ls-t1'), b = root.querySelector('.ls-t2');
        if (a && b) { a.textContent = TOPICS[i][0]; b.textContent = TOPICS[i][1]; }
        say('gv', `Đề mới: ${TOPICS[i][0]} ${TOPICS[i][1]}!`);
      }
    }, 1000);
    return () => clearInterval(iv);
  },
};

/* ============================================================ PHÒNG TRANH */
const FR = [[150, 40, 130, 170], [300, 60, 150, 120], [300, 196, 150, 150], [470, 30, 140, 200], [630, 70, 160, 130], [630, 216, 160, 120], [810, 40, 130, 180], [960, 60, 150, 150]];
const wall = {
  viewBox: '0 60 1200 500',
  label: 'Phòng Tranh: người xem thả tim cho tranh',
  build() {
    const P = 'wl-';
    let s = `<defs>${sky(P + 'sky', '#1d3a31', '#162a24')}</defs><rect y="60" width="1200" height="500" fill="url(#${P}sky)"/>
    <rect y="470" width="1200" height="50" fill="#22453a"/>${Array.from({ length: 30 }, (_, i) => `<rect x="${i * 40}" y="520" width="38" height="50" fill="${i % 2 ? '#3a2e22' : '#30261c'}"/>`).join('')}<rect y="516" width="1200" height="6" fill="${INK}"/>
    ${[260, 600, 940].map((x) => `<path d="M${x - 10},60 L${x - 130},470 L${x + 130},470 L${x + 10},60z" fill="#fff3c4" opacity=".07"/>`).join('')}`;
    FR.forEach(([x, y, w, h], i) => {
      const c1 = PAL[i % 8], c2 = PAL[(i + 3) % 8], c3 = PAL[(i + 5) % 8];
      const art = [`<circle cx="${x + w * 0.4}" cy="${y + h * 0.45}" r="${Math.min(w, h) * 0.25}" fill="${c1}" stroke="${INK}" stroke-width="3"/><rect x="${x + w * 0.45}" y="${y + h * 0.5}" width="${w * 0.35}" height="${h * 0.3}" fill="${c2}" stroke="${INK}" stroke-width="3"/>`,
        `<path d="M${x + 12},${y + h - 12} L${x + w / 2},${y + 14} L${x + w - 12},${y + h - 12}z" fill="${c1}" stroke="${INK}" stroke-width="3"/><circle cx="${x + w * 0.72}" cy="${y + h * 0.3}" r="10" fill="${c3}" stroke="${INK}" stroke-width="2.5"/>`,
        `<path d="M${x + 10},${y + h * 0.6} q${w * 0.25},-${h * 0.4} ${w * 0.5},0 t${w * 0.4},0" stroke="${c2}" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="${x + w * 0.3}" cy="${y + h * 0.3}" r="9" fill="${c1}" stroke="${INK}" stroke-width="2.5"/>`][i % 3];
      s += `<g><rect x="${x - 7}" y="${y + 69}" width="${w + 14}" height="${h + 14}" rx="3" fill="#7a5236" stroke="${INK}" stroke-width="3"/><rect x="${x}" y="${y + 76}" width="${w}" height="${h}" fill="#fbfaf7"/><g transform="translate(0,76)">${art}</g>
        <rect x="${x + w - 50}" y="${y + h + 62}" width="50" height="22" rx="11" fill="#17141f" stroke="#ff8fb1" stroke-width="2"/><text class="ls-hc" data-i="${i}" x="${x + w - 18}" y="${y + h + 77}" text-anchor="middle" font-size="12" font-weight="900" fill="#ff8fb1">${[12, 7, 18, 9, 24, 5, 11, 8][i]}</text>
        <path d="M${x + w - 44},${y + h + 71} a3.2,3.2 0 0 1 6.4,0 a3.2,3.2 0 0 1 6.4,0 q0,4 -6.4,8 q-6.4,-4 -6.4,-8z" fill="#ff4f8b"/>
        <g${mv({ t: 'kf', box: [x + w / 2 - 10, y + 76, 30, 26], origin: '50% 50%', d: 3000, dl: -i * 700, ease: 'ease-out', kf: [{ o: 0, y: 0, s: 0.6, a: 0 }, { o: 0.15, y: -10, s: 0.75, a: 1 }, { o: 1, y: -70, s: 1.1, a: 0 }] })}><path d="M${x + w / 2 - 7},${y + 82} a6,6 0 0 1 12,0 a6,6 0 0 1 12,0 q0,8 -12,15 q-12,-7 -12,-15z" fill="#ff4f8b" stroke="${INK}" stroke-width="2"/></g></g>`;
    });
    s += `<g class="ls-crown" style="transition:transform .6s"><path d="M0,0 l8,-15 l9,10 l9,-10 l8,15z" fill="#ffc43d" stroke="${INK}" stroke-width="2.5"/></g>`;
    s += walker('v1', 120, 560, 518, '20s', '-3s', { shirt: '#33c6e8', hairStyle: 'long', hair: '#5a3a22', skin: SKIN[3], hold: 'phone' });
    s += walker('v2', 620, 1000, 518, '24s', '-11s', { shirt: '#ff6a3d', hairStyle: 'cap', skin: SKIN[2] });
    s += at(760, 518, person({ shirt: '#8d7fff', hairStyle: 'bun', skin: SKIN[0], pose: 'phoneup', hold: 'phoneUp', c: 'v3' }));
    s += flipAt(860, 518, person({ shirt: '#2fbf8f', skin: SKIN[4], pose: 'pointing' }), 'data-c="v4"');
    s += at(1050, 518, person({ shirt: '#17141f', hair: '#9a97a8', glasses: true, pose: 'talking', hold: 'stamp', c: 'cur' }));
    s += `<rect class="ink" x="1100" y="440" width="72" height="78" rx="4" fill="#3a5a4e"/><text x="1136" y="432" text-anchor="middle" font-size="11" font-weight="900" fill="#9fe0c4">Chờ duyệt</text>${[0, 1, 2].map((i) => `<rect x="${1108 + i * 3}" y="${450 + i * 4}" width="50" height="38" fill="#fbfaf7" stroke="${INK}" stroke-width="1.5"/>`).join('')}`;
    return s;
  },
  lines: () => ({ v1: ['Bức này lạ ghê', 'Thả tim liền!'], v3: ['Chụp lại khoe mới được'], v4: ['Nhìn bức kia kìa!'], cur: ['Duyệt! Lên tường!', 'Tranh mới tới nè'] }),
  mount(root, { paused }) {
    const top = () => {
      let b = 0, v = -1; root.querySelectorAll('.ls-hc').forEach((t) => { const n = Number(t.textContent); if (n > v) { v = n; b = Number(t.dataset.i); } });
      const [x, y, w] = FR[b]; const c = root.querySelector('.ls-crown'); if (c) c.style.transform = `translate(${x + w / 2 - 17}px,${y + 60}px)`;
    };
    top();
    const iv = setInterval(() => { if (paused()) return; const all = root.querySelectorAll('.ls-hc'); const t = all[Math.floor(Math.random() * all.length)]; if (t) { t.textContent = Number(t.textContent) + 1; top(); } }, 2600);
    return () => clearInterval(iv);
  },
};

/* ============================================================ NGÔN TỪ */
const DEF_WORDS = [['tò mò', 6], ['dám thử', 5], ['khác biệt', 4], ['vui', 4], ['ý tưởng', 3], ['tự do', 3], ['kết nối', 2], ['màu sắc', 2], ['phá cách', 2], ['lắng nghe', 1]].map(([w, n]) => ({ w, n }));
const SL = [[600, 190], [440, 150], [770, 150], [430, 250], [780, 250], [600, 120], [600, 282], [330, 200], [870, 200], [520, 310], [690, 310], [350, 120], [850, 120], [330, 290], [880, 290]];
const cloudSvg = (words, max) => words.map((w, i) => { const [x, y] = SL[i]; const size = 15 + (w.n / max) * 34; const c = PAL[i % 8]; const hot = w.n / max > 0.6;
  return `${hot ? `<text class="title" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${size.toFixed(1)}" fill="none" stroke="${c}" stroke-width="7" stroke-opacity=".28" stroke-linejoin="round">${esc(w.w)}</text>` : ''}<text class="title" x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${size.toFixed(1)}" fill="${c}">${esc(w.w)}</text>`; }).join('');
const plaza = {
  viewBox: '0 0 1200 600',
  label: 'Quảng trường Ngôn Từ: từ bay lên đám mây chữ',
  build(data = {}) {
    const P = 'pz-';
    const words = (data.words && data.words.length ? data.words : DEF_WORDS).slice().sort((a, b) => b.n - a.n).slice(0, SL.length);
    const max = Math.max(...words.map((w) => w.n), 1);
    let s = `<defs>${sky(P + 'sky', '#241d48', '#34295e')}</defs><rect width="1200" height="600" fill="url(#${P}sky)"/>${stars(40, 120)}
    ${Array.from({ length: 20 }, (_, i) => `<path d="M${i * 60},500 l60,0 l-10,100 l-60,0z" fill="${i % 2 ? '#352d5c' : '#2a2548'}"/>`).join('')}<rect y="496" width="1200" height="6" fill="${INK}"/>
    <rect x="236" y="20" width="728" height="320" rx="18" fill="#141026" stroke="#c6bfff" stroke-width="5"/>
    <text x="600" y="56" text-anchor="middle" font-size="17" font-weight="900" fill="#c6bfff">Sáng tạo với em là…</text><g class="ls-wc">${cloudSvg(words, max)}</g><rect class="ink" x="590" y="340" width="20" height="60" fill="#4b4266"/>
    <ellipse cx="600" cy="490" rx="124" ry="20" fill="#3c3470" stroke="${INK}" stroke-width="3"/><ellipse cx="600" cy="484" rx="104" ry="12" fill="#4fb3e8" opacity=".7"/>
    <rect class="ink" x="586" y="430" width="28" height="54" rx="6" fill="#6d6590"/>
    <g class="fount" fill="none" stroke="#7ee8ff" stroke-width="4" stroke-linecap="round"><path d="M600,430 q-30,-40 -60,30"/><path d="M600,430 q0,-50 0,-20"/><path d="M600,430 q30,-40 60,30"/></g>
    ${[[130, 498], [1010, 498]].map(([x, y]) => `<rect class="ink" x="${x}" y="${y - 22}" width="90" height="9" rx="3" fill="#8a6a43"/><rect x="${x + 6}" y="${y - 14}" width="7" height="14" fill="#6b4f3a"/><rect x="${x + 77}" y="${y - 14}" width="7" height="14" fill="#6b4f3a"/>`).join('')}
`;
    [[160, '#ff4f8b', 'long'], [330, '#ffc43d', 'cap'], [470, '#33c6e8', 'short'], [760, '#2fbf8f', 'bun'], [900, '#ff6a3d', 'beret'], [1060, '#8d7fff', 'short']].forEach(([x, c, h], i) => { s += at(x, 498, person({ shirt: c, hairStyle: h, hair: h === 'beret' ? '#e8362f' : '#2a2030', skin: SKIN[i % 5], pose: i % 2 ? 'phoneup' : 'typing', hold: i % 2 ? 'phoneUp' : 'phone', c: `p${i}` })); });
    s += walker('w', 60, 1140, 560, '30s', '-8s', { shirt: '#fbfaf7', skin: SKIN[1], hold: 'cup' });
    return s;
  },
  lines: (data = {}) => {
    const w = (data.words && data.words[0]?.w) || 'tò mò';
    return { p0: [`Gửi "${w}" nè!`], p1: ['Từ của tớ to nhất!'], p2: ['Còn 2 lượt gửi'], p3: ['Từ nào cũng hay hết'], p4: ['Viết gì đây ta…'], p5: ['Nhìn nó phát sáng kìa!'] };
  },
  update(root, data = {}) {
    const words = (data.words && data.words.length ? data.words : DEF_WORDS).slice().sort((a, b) => b.n - a.n).slice(0, SL.length);
    const g = root.querySelector('.ls-wc'); if (g) g.innerHTML = cloudSvg(words, Math.max(...words.map((w) => w.n), 1));
  },
  mount(root, { paused, data, spawn }) {
    const iv = setInterval(() => {
      if (paused()) return;
      const words = (data()?.words && data().words.length ? data().words : DEF_WORDS).slice(0, 8);
      const w = rnd(words).w, x = rnd([160, 330, 470, 760, 900, 1060]); const hw = w.length * 4.6 + 16;
      spawn(`<g transform="translate(${x},420)"><rect x="${-hw}" y="-14" width="${hw * 2}" height="28" rx="14" fill="#fbfaf7" stroke="${INK}" stroke-width="2.5"/><text text-anchor="middle" y="5" font-size="14" font-weight="900" fill="#17141f">${esc(w)}</text></g>`,
        [x - hw - 4, 404, hw * 2 + 8, 32], [{ o: 0, x: 0, y: 0, a: 0 }, { o: 0.15, x: (600 - x) * 0.08, y: -25, a: 1 }, { o: 0.7, x: (600 - x) * 0.5, y: -140, a: 1 }, { o: 1, x: 600 - x, y: -230, s: 0.4, a: 0 }], { d: 2400, ease: 'ease-in-out', origin: '50% 50%' });
    }, 3200);
    return () => clearInterval(iv);
  },
};

/* ============================================================ ĐẢO CÂU HỎI */
const ask = {
  viewBox: '0 0 1200 600',
  label: 'Đảo Câu Hỏi: hỏi ẩn danh, thẻ câu hỏi bay lên bảng mây',
  build() {
    const P = 'ak-';
    let s = `<defs>${sky(P + 'sky', '#2f1f42', '#46293d')}</defs><rect width="1200" height="600" fill="url(#${P}sky)"/>${stars(40, 160)}
    <g class="wave" opacity=".35">${[0, 1, 2].map((i) => `<ellipse cx="${200 + i * 400}" cy="572" rx="160" ry="10" fill="#7ee8ff"/>`).join('')}</g>
    <g>
      <path d="M380,30 q-40,0 -40,40 q-40,10 -20,50 q0,40 50,40 h460 q50,0 50,-40 q20,-40 -20,-50 q0,-40 -40,-40 q-30,-30 -80,-10 q-60,-40 -140,0 q-60,-20 -100,0 q-50,-15 -120,10z" fill="#fbfaf7" stroke="${INK}" stroke-width="4"/>
      <text x="600" y="64" text-anchor="middle" font-size="15" font-weight="900" fill="#c26a1f">Câu hỏi của cả lớp</text>
      ${[0, 1, 2].map((i) => `<rect x="370" y="${78 + i * 28}" width="460" height="22" rx="11" fill="${i ? '#f3e6d6' : '#ffb876'}" stroke="${INK}" stroke-width="2"/><rect x="386" y="${86 + i * 28}" width="${300 - i * 70}" height="6" rx="3" fill="#17141f" opacity=".35"/><text x="816" y="${93 + i * 28}" text-anchor="end" font-size="12" font-weight="900" fill="#c26a1f">+${[14, 9, 7][i]}</text>`).join('')}
      ${island(250, 950, 420, '#4f9e63')}
      <g class="palm"><path d="M330,420 q-10,-90 10,-160" stroke="#8a6a43" stroke-width="12" fill="none"/>${[[-70, 20], [-50, -20], [0, -30], [50, -15], [70, 25]].map(([dx, dy]) => `<path d="M340,262 q${dx / 2},${dy - 30} ${dx},${dy}" stroke="#2fbf8f" stroke-width="10" fill="none" stroke-linecap="round"/>`).join('')}</g>
      <rect x="830" y="330" width="9" height="90" fill="#8a6a43"/><rect x="798" y="298" width="74" height="74" rx="6" fill="#fbfaf7" stroke="#ffb876" stroke-width="4"/>
      ${Array.from({ length: 25 }, (_, i) => ((i * 7) % 3 ? `<rect x="${808 + (i % 5) * 11}" y="${308 + Math.floor(i / 5) * 11}" width="10" height="10" fill="#17141f"/>` : '')).join('')}
      <text x="835" y="290" text-anchor="middle" font-size="12" font-weight="900" fill="#ffb876">Quét để hỏi</text>
      <rect x="560" y="350" width="10" height="70" fill="#5a5470"/><path class="ink" d="M530,320 h70 v34 h-70z" fill="#ffb876"/><path class="ink" d="M530,320 q35,-30 70,0" fill="#ff9a4d"/><rect x="545" y="334" width="40" height="5" rx="2" fill="#17141f"/>
      ${at(460, 420, person({ shirt: '#ff4f8b', hairStyle: 'long', skin: SKIN[1], mask: true, pose: 'pointing', hold: 'card', c: 'p0' }))}
      ${flipAt(660, 420, person({ shirt: '#33c6e8', hairStyle: 'cap', skin: SKIN[2], mask: true, pose: 'talking', hold: 'card' }), 'data-c="p1"')}
      ${at(740, 420, person({ shirt: '#8d7fff', hairStyle: 'bun', skin: SKIN[3], mask: true, pose: 'phoneup', hold: 'phoneUp', c: 'p2' }))}
      ${walker('w', 300, 880, 420, '18s', '-5s', { shirt: '#ffc43d', skin: SKIN[0], mask: true, hold: 'phone' })}
    </g>`;
    return s;
  },
  lines: () => ({ p0: ['Không ai biết mình hỏi đâu', 'Bỏ thư nè!'], p1: ['Câu này mình cũng muốn hỏi!'], p2: ['+1 cho câu đầu tiên'], w: ['Đeo mặt nạ vào đã…'] }),
  mount(root, { paused, spawn }) {
    const iv = setInterval(() => {
      if (paused()) return;
      spawn(`<g transform="translate(470,370)"><rect width="24" height="17" rx="2" fill="#fbfaf7" stroke="${INK}" stroke-width="2"/><text x="12" y="13" text-anchor="middle" font-size="11" font-weight="900" fill="#ff4f8b">?</text></g>`,
        [467, 367, 30, 23], [{ o: 0, x: 0, y: 0, a: 1 }, { o: 0.35, x: 83, y: -40, a: 1 }, { o: 0.5, x: 83, y: -40, a: 1 }, { o: 1, x: 130, y: -200, s: 0.5, a: 0 }], { d: 3000, ease: 'ease-in-out', origin: '50% 50%' });
    }, 3500);
    return () => clearInterval(iv);
  },
};

/* ============================================================ SẠP BÁO */
const rackSvg = (data = {}) => {
  if (data.covers && data.covers.length === 0) return '<text x="540" y="380" text-anchor="middle" font-size="13" font-weight="900" fill="#ffc43d">Số đầu tiên sắp về</text>';
  const covers = (data.covers && data.covers.length ? data.covers : [{ no: 1, color: '#ff4f8b' }, { no: 2, color: '#2f6bff' }, { no: 3, color: '#ffc43d' }]).slice(-3);
  return covers.map((cv, i) => `<g transform="translate(${450 + i * 62},340) rotate(${[-3, 2, -2][i]} 25 34)"><rect width="50" height="68" rx="2" fill="${esc(cv.color || PAL[i])}" stroke="${INK}" stroke-width="3"/><rect x="6" y="8" width="38" height="4" fill="#fff" opacity=".7"/><text class="title" x="25" y="46" text-anchor="middle" font-size="20" fill="#17141f">${pad2(cv.no)}</text></g>`).join('');
};
const mag = {
  viewBox: '0 200 1200 420',
  label: 'Sạp Báo Góc Nhìn: ốc đảo bay, người đọc báo',
  build(data = {}) {
    const P = 'mg-';
    let s = `<defs>${sky(P + 'sky', '#1b1734', '#2a1f3d')}</defs><rect y="200" width="1200" height="420" fill="url(#${P}sky)"/>${stars(50, 400).replace(/cy="(\d+)"/g, (m, v) => `cy="${Number(v) + 200}"`)}
    <circle cx="1080" cy="250" r="24" fill="#fff3c4"/><circle cx="1091" cy="243" r="21" fill="#1b1734"/>
    <path class="glow" d="M0,452 L170,452" stroke="#ff4f8b" stroke-width="5"/><path d="M0,470 L170,470" stroke="#ff4f8b" stroke-width="4" opacity=".6"/>
    ${[20, 60, 100, 140].map((x) => `<line x1="${x}" y1="452" x2="${x}" y2="470" stroke="#ff4f8b" stroke-width="3" opacity=".7"/>`).join('')}
    <g>${island(160, 1060, 470, '#3c8f5e')}
      <rect class="ink" x="420" y="300" width="360" height="170" fill="#4b4266"/>
      <rect class="ink" x="398" y="278" width="404" height="24" fill="#fbfaf7"/>
      ${Array.from({ length: 10 }, (_, i) => `<rect x="${400 + i * 40}" y="279" width="20" height="22" fill="#ff4f8b"/><path d="M${400 + i * 40},301 a10,10 0 0 0 20,0z M${420 + i * 40},301 a10,10 0 0 0 20,0z" fill="${i % 2 ? '#ff4f8b' : '#fbfaf7'}" stroke="${INK}" stroke-width="2"/>`).join('')}
      ${sign(600, 228, 'SẠP BÁO GÓC NHÌN', { size: 20, h: 42 })}
      <rect class="ink" x="440" y="330" width="200" height="90" rx="4" fill="#2a2340"/>
      <g class="ls-rack">${rackSvg(data)}</g>
      ${at(712, 436, person({ shirt: '#ffc43d', hair: '#5a3a22', hairStyle: 'bun', skin: SKIN[1], pose: 'talking', c: 'ven' }))}
      <rect class="ink" x="660" y="400" width="110" height="70" fill="#ff4f8b"/><rect x="660" y="400" width="110" height="8" fill="#fbfaf7"/>
      <rect class="ink" x="430" y="430" width="220" height="40" fill="#3a3352"/>
      ${at(362, 470, person({ shirt: '#33c6e8', skin: SKIN[2], pose: 'reading', hold: 'mag', c: 'r1' }))}
      <rect class="ink" x="212" y="446" width="96" height="9" rx="3" fill="#8a6a43"/>
      ${at(258, 484, person({ shirt: '#8d7fff', hairStyle: 'long', skin: SKIN[3], pose: 'reading', hold: 'mag', c: 'r2' }))}
      <rect class="ink" x="212" y="455" width="96" height="15" rx="3" fill="#6b4f3a"/>
      <rect x="848" y="318" width="174" height="134" rx="6" fill="#fbfaf7" stroke="${INK}" stroke-width="4"/><text x="935" y="340" text-anchor="middle" font-size="13" font-weight="900" fill="#ff4f8b">Tường Mang về</text>
      <g class="ls-notes">${[[862, 350, '#ffc43d', -3], [912, 352, '#7ee8ff', 2], [962, 349, '#ff8fb1', -2], [870, 396, '#c6bfff', 3], [925, 398, '#5ee0a0', -4]].map(([x, y, c, r]) => `<rect x="${x}" y="${y}" width="44" height="38" fill="${c}" stroke="${INK}" stroke-width="2" transform="rotate(${r} ${x + 22} ${y + 19})"/>`).join('')}</g>
      <rect x="928" y="452" width="10" height="20" fill="#8a6a43"/>
      ${flipAt(1002, 470, person({ shirt: '#2fbf8f', hairStyle: 'cap', skin: SKIN[4], pose: 'pointing' }), 'data-c="pin"')}
    </g>${walker('w', -30, 150, 452, '14s', '-2s', { shirt: '#ff6a3d', skin: SKIN[0] })}`;
    return s;
  },
  update(root, data = {}) { const g = root.querySelector('.ls-rack'); if (g) g.innerHTML = rackSvg(data); },
  lines: (data = {}) => {
    const last = data.covers && data.covers.length ? data.covers[data.covers.length - 1] : null;
    return {
      ven: [last ? `Số ${pad2(last.no)} nóng hổi đây!` : 'Số đầu tiên sắp về rồi!', 'Đọc không cần đăng nhập nha', 'Miễn phí hết nha các em!'],
      r1: ['Layout này đẹp ghê', 'Thử ngay 60 giây nè'], r2: ['Đọc thêm chương 2…', 'Câu này hay, mang về!'], pin: ['Ghim câu của mình lên tường!', 'Ai viết câu này dễ thương vậy'], w: ['Số mới ra chưa ta?'],
    };
  },
};

export const SCENES = { toasoan, hub, guess, draw, wall, plaza, ask, mag };
// mỗi trạm Creative City một cảnh ở đầu trang (học sinh + màn hình giáo viên)
export const CC_SCENE = { gate: 'hub', guess: 'guess', draw: 'draw', wall: 'wall', plaza: 'plaza', ask: 'ask' };
