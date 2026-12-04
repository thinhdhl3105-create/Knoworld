// v93: Party Islands — bản đồ isometric kiểu Knoworld City / Creative City (khối lavender nổi trên trời đêm,
// nhà khối hiện đại, nhãn dạng viên thuốc kính). Thay bản đồ hoạt hình cũ (v92).
// Trả về chuỗi SVG; các vùng có class "zone" + data-zone để partyGames.js gắn sự kiện.

const C = 0.866;
const OX = 500, OY = 70;
const P = (x, y, z = 0) => [OX + (x - y) * C, OY + (x + y) * 0.5 - z];
const pt = (a) => `${a[0].toFixed(1)},${a[1].toFixed(1)}`;
const poly = (pts, fill, extra = '') => `<polygon points="${pts.map(pt).join(' ')}" fill="${fill}" ${extra}/>`;

// khối hộp: mặt trên, mặt phải (x+w), mặt trái (y+d)
function box(x, y, z, w, d, h, top, side1, side2, extra = '') {
  return `<g ${extra}>${poly([P(x + w, y, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x + w, y, z + h)], side1)}${poly([P(x, y + d, z), P(x + w, y + d, z), P(x + w, y + d, z + h), P(x, y + d, z + h)], side2)}${poly([P(x, y, z + h), P(x + w, y, z + h), P(x + w, y + d, z + h), P(x, y + d, z + h)], top)}</g>`;
}
// toà nhà: thân xám tím + mái màu + cửa sổ sáng
function tower(x, y, w, d, h, roof, opts = {}) {
  const { body = ['#5a5884', '#46446c', '#3a385c'], win = '#ffe9a6', z = 0, rows } = opts;
  let s = box(x, y, z, w, d, h, body[0], body[1], body[2]);
  const n = rows || Math.max(2, Math.floor(h / 12));
  // cửa sổ mặt phải
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < Math.max(1, Math.floor(d / 8)); c++) {
      const zz = z + 6 + r * ((h - 10) / n); const yy = y + 3 + c * 8;
      if ((r * 7 + c * 3 + Math.round(x)) % 5 === 0) continue;
      s += poly([P(x + w, yy, zz), P(x + w, yy + 4, zz), P(x + w, yy + 4, zz + 4), P(x + w, yy, zz + 4)], win, `opacity=".85" class="${(r + c) % 4 === 0 ? 'twk' : ''}"`);
    }
    for (let c = 0; c < Math.max(1, Math.floor(w / 8)); c++) {
      const zz = z + 6 + r * ((h - 10) / n); const xx = x + 3 + c * 8;
      if ((r * 5 + c * 7 + Math.round(y)) % 4 === 0) continue;
      s += poly([P(xx, y + d, zz), P(xx + 4, y + d, zz), P(xx + 4, y + d, zz + 4), P(xx, y + d, zz + 4)], win, 'opacity=".6"');
    }
  }
  s += box(x, y, z + h, w, d, 3, roof, shade(roof, -0.18), shade(roof, -0.3));
  return s;
}
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = (v) => Math.max(0, Math.min(255, Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)));
  r = f(r); g = f(g); b = f(b);
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}
// đĩa tròn phẳng trên mặt đất (iso: elip rx=1.2247r, ry=.7071r)
const disc = (cx, cy, r, fill, extra = '') => { const [x, y] = P(cx, cy); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(r * 1.2247).toFixed(1)}" ry="${(r * 0.7071).toFixed(1)}" fill="${fill}" ${extra}/>`; };
const ring = (cx, cy, r, stroke, sw, extra = '') => { const [x, y] = P(cx, cy); return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(r * 1.2247).toFixed(1)}" ry="${(r * 0.7071).toFixed(1)}" fill="none" stroke="${stroke}" stroke-width="${sw}" ${extra}/>`; };
// cây tròn nhỏ như trong thành phố
const tree = (x, y) => { const [a, b] = P(x, y); return `<g><rect x="${(a - 1).toFixed(1)}" y="${(b - 9).toFixed(1)}" width="2" height="9" fill="#3a385c"/><ellipse cx="${a.toFixed(1)}" cy="${(b - 12).toFixed(1)}" rx="5" ry="6" fill="#4fb38a"/><ellipse cx="${(a - 1.5).toFixed(1)}" cy="${(b - 14).toFixed(1)}" rx="2" ry="2.4" fill="#7fdcb0"/></g>`; };
// nhãn kính kiểu city (.ccx-lbl)
function label(x, y, z, text, color, w) {
  const [a, b] = P(x, y, z);
  const ww = w || Math.round(text.length * 8.4 + 40);
  return `<g class="zl" transform="translate(${a.toFixed(1)} ${b.toFixed(1)})"><line x1="0" y1="0" x2="0" y2="14" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/><g transform="translate(${-ww / 2} -26)"><rect width="${ww}" height="28" rx="14" fill="rgba(22,20,34,.88)" stroke="rgba(255,255,255,.18)"/><circle cx="16" cy="14" r="4.5" fill="${color}"/><text x="28" y="18.5" font-family="Inter, 'Be Vietnam Pro', system-ui, sans-serif" font-weight="600" font-size="13" fill="#efedf7">${text}</text></g></g>`;
}
// bệ đảo nổi (mặt lavender + 2 vách)
function slab(x, y, w, d, top = '#bdb8ea', h = 16) {
  return box(x, y, -h, w, d, h, top, '#8e87c8', '#726bae') + poly([P(x + 4, y + 4, 0.2), P(x + w - 4, y + 4, 0.2), P(x + w - 4, y + d - 4, 0.2), P(x + 4, y + d - 4, 0.2)], 'none', 'stroke="rgba(255,255,255,.35)" stroke-width="1"');
}
function bridge(x1, y1, x2, y2) {
  // cầu thẳng theo trục x hoặc y
  if (y1 === y2) return box(Math.min(x1, x2), y1 - 5, -4, Math.abs(x2 - x1), 10, 4, '#d6d2f5', '#9c96d2', '#7f78b8') + `<path d="M${pt(P(Math.min(x1, x2), y1 - 5, 6))} L${pt(P(Math.max(x1, x2), y1 - 5, 6))}" stroke="#7ee8ff" stroke-width="1.2" opacity=".7"/>`;
  return box(x1 - 5, Math.min(y1, y2), -4, 10, Math.abs(y2 - y1), 4, '#d6d2f5', '#9c96d2', '#7f78b8') + `<path d="M${pt(P(x1 + 5, Math.min(y1, y2), 6))} L${pt(P(x1 + 5, Math.max(y1, y2), 6))}" stroke="#7ee8ff" stroke-width="1.2" opacity=".7"/>`;
}
const cloud = (x, y, z, k = 1) => `<g class="pcl" opacity=".9">${box(x, y, z, 22 * k, 14 * k, 9 * k, '#ffffff', '#dcdaf0', '#c9c6e6')}${box(x + 10 * k, y + 8 * k, z, 18 * k, 12 * k, 13 * k, '#ffffff', '#dcdaf0', '#c9c6e6')}</g>`;

export function partyMapSVG() {
  let s = '';
  /* ---- nền: trời đêm, sao, lưới mờ ---- */
  s += `<defs>
<radialGradient id="pmSky" cx=".5" cy=".35" r=".8"><stop offset="0" stop-color="#262257"/><stop offset=".55" stop-color="#15132e"/><stop offset="1" stop-color="#0b0a18"/></radialGradient>
<radialGradient id="pmGlowL" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ff8fb1" stop-opacity=".55"/><stop offset="1" stop-color="#ff8fb1" stop-opacity="0"/></radialGradient>
<radialGradient id="pmGlowS" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#5ee0a0" stop-opacity=".5"/><stop offset="1" stop-color="#5ee0a0" stop-opacity="0"/></radialGradient>
<radialGradient id="pmGlowT" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#a48bff" stop-opacity=".6"/><stop offset="1" stop-color="#a48bff" stop-opacity="0"/></radialGradient>
<linearGradient id="pmGlass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9a6ff"/><stop offset="1" stop-color="#5a3fd6"/></linearGradient>
<linearGradient id="pmGlass2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8f78f0"/><stop offset="1" stop-color="#3d2a9e"/></linearGradient>
<linearGradient id="pmBeam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c6bfff" stop-opacity=".55"/><stop offset="1" stop-color="#c6bfff" stop-opacity="0"/></linearGradient>
</defs>
<rect width="1000" height="620" fill="url(#pmSky)"/>`;
  for (let i = 0; i < 60; i++) {
    const x = (i * 197) % 1000, y = (i * 113) % 300, r = i % 7 === 0 ? 1.6 : 0.9;
    s += `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${0.25 + (i % 5) * 0.12}" class="${i % 6 === 0 ? 'star' : ''}"/>`;
  }
  s += '<g opacity=".08" stroke="#c6bfff" stroke-width="1">';
  for (let i = -6; i <= 14; i++) s += `<path d="M${pt(P(i * 50, -100))} L${pt(P(i * 50, 700))}"/><path d="M${pt(P(-100, i * 50))} L${pt(P(700, i * 50))}"/>`;
  s += '</g>';
  // quầng sáng dưới mỗi đảo
  s += `<ellipse cx="${P(120, 330)[0]}" cy="${P(120, 330)[1] + 20}" rx="230" ry="110" fill="url(#pmGlowL)"/>`;
  s += `<ellipse cx="${P(330, 110)[0]}" cy="${P(330, 110)[1] + 20}" rx="230" ry="110" fill="url(#pmGlowS)"/>`;
  s += `<ellipse cx="${P(420, 380)[0]}" cy="${P(420, 380)[1] + 20}" rx="230" ry="110" fill="url(#pmGlowT)"/>`;

  s += cloud(-60, 120, 150, 1.2) + cloud(520, -40, 120) + cloud(600, 560, 40, 1.1) + cloud(10, 560, 20, 0.9);

  /* ---- cầu nối về quảng trường trung tâm ---- */
  s += bridge(270, 200, 270, 236) + bridge(200, 270, 236, 270) + bridge(304, 322, 292, 292);

  /* ---- Sân Kỹ Năng (phía sau) ---- */
  let sk = slab(200, 30, 240, 170, '#c4c0ee');
  sk += disc(320, 115, 76, '#a9a3e0');
  sk += ring(320, 115, 66, '#ff8f6b', 12);
  sk += ring(320, 115, 66, '#ffffff', 1.4, 'stroke-dasharray="6 7" opacity=".9"');
  sk += disc(320, 115, 54, '#5bc48d');
  sk += disc(320, 115, 54, 'none', 'stroke="rgba(255,255,255,.5)" stroke-width="1"');
  // vạch giữa sân + vòng tròn
  sk += `<path d="M${pt(P(320, 61))} L${pt(P(320, 169))}" stroke="rgba(255,255,255,.55)" stroke-width="1.2"/>` + ring(320, 115, 14, 'rgba(255,255,255,.55)', 1.2);
  // khán đài hai bên
  sk += box(212, 44, 0, 16, 140, 12, '#e5e2fb', '#a69fdc', '#8c85c6') + box(424, 44, 0, 10, 140, 8, '#e5e2fb', '#a69fdc', '#8c85c6');
  for (let i = 0; i < 9; i++) sk += poly([P(212, 50 + i * 15, 12.2), P(228, 50 + i * 15, 12.2), P(228, 56 + i * 15, 12.2), P(212, 56 + i * 15, 12.2)], ['#ff8fb1', '#7ee8ff', '#ffd27a'][i % 3], 'opacity=".9"');
  // bảng điểm
  sk += box(246, 36, 0, 54, 8, 34, '#4a4870', '#3c3a62', '#2f2d50');
  sk += poly([P(250, 44, 8), P(296, 44, 8), P(296, 44, 30), P(250, 44, 30)], '#0e1a2e');
  sk += poly([P(254, 44, 12), P(292, 44, 12), P(292, 44, 26), P(254, 44, 26)], '#5ee0a0', 'class="scr" opacity=".9"');
  // trụ đèn sân
  [[214, 36], [430, 36], [214, 192], [430, 192]].forEach(([x, y]) => { sk += box(x - 2, y - 2, 0, 4, 4, 58, '#9b95cf', '#6e68a6', '#5c5690'); const [a, b] = P(x, y, 62); sk += `<rect x="${a - 7}" y="${b - 3}" width="14" height="6" rx="2" fill="#fffbe0" class="flood"/>`; });
  // vịt đua chạy quanh đường
  const track = (() => { const [cx, cy] = P(320, 115); const rx = 66 * 1.2247, ry = 66 * 0.7071; return `M${(cx - rx).toFixed(1)} ${cy.toFixed(1)} a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(2 * rx).toFixed(1)} 0 a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-2 * rx).toFixed(1)} 0`; })();
  ['#ffe14a', '#ff8fb1', '#7ee8ff'].forEach((c, i) => { sk += `<g><ellipse cx="0" cy="0" rx="5" ry="3.4" fill="${c}" stroke="#1d1b33" stroke-width=".8"/><circle cx="3.6" cy="-3" r="2.4" fill="${c}" stroke="#1d1b33" stroke-width=".8"/><animateMotion dur="${9 + i * 1.7}s" begin="${-i * 2.3}s" repeatCount="indefinite" path="${track}"/></g>`; });
  sk += tree(206, 200) + tree(436, 22) + tree(440, 196);
  s += `<g class="zone" data-zone="skill" tabindex="0" role="button" aria-label="Sân Kỹ Năng">${sk}</g>`;

  /* ---- Bến May Mắn (bên trái) ---- */
  let lk = slab(20, 200, 180, 250, '#c9c3ef');
  // bến tàu gỗ nhô ra ngoài
  lk += box(-34, 300, -10, 56, 30, 4, '#d8b98a', '#a88a5c', '#8c7148');
  for (let i = 0; i < 6; i++) lk += `<path d="M${pt(P(-30 + i * 9, 300, -6))} L${pt(P(-30 + i * 9, 330, -6))}" stroke="#8c7148" stroke-width=".8"/>`;
  // thuyền buồm nhỏ
  { const [a, b] = P(-70, 330, -16); lk += `<g transform="translate(${a} ${b})" class="boat"><path d="M-22 0h44l-8 9h-28z" fill="#ece9f5"/><path d="M0 0v-32l18 24z" fill="#ffd27a"/><path d="M-2 0v-26l-13 20z" fill="#ff8fb1"/></g>`; }
  // dãy kiosk mái màu
  [[40, 220, '#ff7fa3'], [80, 220, '#ffd27a'], [120, 220, '#7ee8ff'], [40, 408, '#ffd27a'], [150, 404, '#ff7fa3']].forEach(([x, y, c]) => { lk += tower(x, y, 26, 22, 22, c, { rows: 1 }); });
  // tháp gacha: thân tròn + vòm kính
  lk += disc(110, 320, 40, '#d9d5f6') + ring(110, 320, 40, 'rgba(255,143,177,.7)', 2, 'class="pulse"');
  lk += box(96, 306, 0, 28, 28, 40, '#ff6b8a', '#e04a6c', '#c13859');
  lk += box(98, 308, 40, 24, 24, 4, '#ffd27a', '#d7a94a', '#b98c35');
  { const [a, b] = P(110, 320, 62); lk += `<circle cx="${a}" cy="${b}" r="23" fill="rgba(220,240,255,.55)" stroke="#ffffff" stroke-width="1.6"/>` + [['#ffd27a', -8, 6], ['#7ee8ff', 7, 9], ['#ff8fb1', 0, -4], ['#5ee0a0', -10, -6], ['#c6bfff', 10, -2]].map(([c, dx, dy]) => `<circle cx="${a + dx}" cy="${b + dy}" r="5.5" fill="${c}" class="capb"/>`).join('') + `<path d="M${a - 14} ${b - 10} q8 -10 18 -9" stroke="#fff" stroke-width="2.5" fill="none" opacity=".8" stroke-linecap="round"/>`; }
  { const [a, b] = P(124, 320, 18); lk += `<rect x="${a - 2}" y="${b - 8}" width="12" height="9" rx="2" fill="#2f2d50"/>`; }
  // dây đèn lồng
  { const A = P(40, 280, 26), B = P(180, 280, 26); lk += `<path d="M${pt(A)} Q${(A[0] + B[0]) / 2} ${(A[1] + B[1]) / 2 + 18} ${pt(B)}" stroke="rgba(255,255,255,.35)" fill="none"/>`; for (let i = 1; i < 8; i++) { const t = i / 8; const x = A[0] + (B[0] - A[0]) * t, y = A[1] + (B[1] - A[1]) * t + Math.sin(t * Math.PI) * 9; lk += `<circle cx="${x.toFixed(1)}" cy="${(y + 3).toFixed(1)}" r="3.2" fill="${i % 2 ? '#ff6b6b' : '#ffd27a'}" class="lamp"/>`; } }
  // biển lì xì neon
  lk += box(160, 300, 0, 6, 34, 46, '#4a4870', '#3c3a62', '#2f2d50');
  lk += poly([P(166, 302, 22), P(166, 332, 22), P(166, 332, 44), P(166, 302, 44)], '#ff4d5e', 'class="neon"');
  { const [a, b] = P(166, 317, 33); lk += `<text x="${a}" y="${b + 4}" text-anchor="middle" font-family="'Space Grotesk', Inter, sans-serif" font-weight="700" font-size="10" fill="#fff" transform="skewY(-30 ${a} ${b})">LUCKY</text>`; }
  lk += tree(30, 440) + tree(190, 260) + tree(30, 210) + tree(190, 440);
  s += `<g class="zone" data-zone="luck" tabindex="0" role="button" aria-label="Bến May Mắn">${lk}</g>`;

  /* ---- Quảng trường trung tâm ---- */
  let hub = slab(236, 236, 68, 68, '#d6d2f5', 12);
  hub += disc(270, 270, 22, '#e9e6ff') + ring(270, 270, 22, '#ffd27a', 1.5) + disc(270, 270, 10, '#7ee8ff', 'opacity=".85"');
  hub += box(266, 266, 0, 8, 8, 16, '#ffffff', '#d8d4f2', '#bdb8e6');
  { const [a, b] = P(270, 270, 20); hub += `<circle cx="${a}" cy="${b}" r="5" fill="#ffd27a" class="beacon"/>`; }
  s += `<g aria-hidden="true">${hub}</g>`;

  /* ---- Lâu Đài Chiến Thuật → Tháp Chiến Thuật (bên phải, phía trước) ---- */
  let st = slab(322, 280, 210, 200, '#c0bbec');
  st += tower(336, 296, 24, 24, 36, '#ff7fa3');
  st += disc(440, 370, 66, '#ada7e2');
  st += box(396, 326, 0, 96, 96, 6, '#dcd8f8', '#a7a0dc', '#8d86c7');
  // tháp kính chính
  st += box(414, 344, 6, 44, 44, 104, 'url(#pmGlass)', '#6c50e6', '#4e35c4');
  for (let r = 0; r < 9; r++) { st += `<path d="M${pt(P(458, 344, 16 + r * 10.5))} L${pt(P(458, 388, 16 + r * 10.5))} L${pt(P(414, 388, 16 + r * 10.5))}" stroke="rgba(255,255,255,.28)" fill="none" stroke-width=".8"/>`; }
  st += box(420, 350, 110, 32, 32, 9, '#d9ceff', '#a48bff', '#8a6ff0');
  st += box(432, 362, 119, 8, 8, 20, '#f2efff', '#c6bfff', '#a99ff5');
  { const [a, b] = P(436, 366, 141); st += `<rect x="${a - 9}" y="${b - 120}" width="18" height="120" fill="url(#pmBeam)" class="beam"/><circle cx="${a}" cy="${b}" r="5" fill="#ffd27a" class="beacon"/>`; }
  // tháp phụ + cầu trên không
  st += box(466, 352, 6, 28, 28, 64, 'url(#pmGlass2)', '#5a40d0', '#3f2aa8');
  st += box(458, 362, 50, 8, 8, 5, '#e6e1ff', '#b3a6ff', '#9585f0');
  st += tower(500, 296, 24, 26, 48, '#7ee8ff');
  // quân cờ khối trước sân
  [[360, 420, '#ffd27a'], [382, 440, '#ece9f5'], [404, 452, '#ffd27a']].forEach(([x, y, c]) => { st += box(x, y, 0, 10, 10, 4, c, shade(c, -0.2), shade(c, -0.35)) + box(x + 2.5, y + 2.5, 4, 5, 5, 10, c, shade(c, -0.2), shade(c, -0.35)); const [a, b] = P(x + 5, y + 5, 17); st += `<circle cx="${a}" cy="${b}" r="3.6" fill="${c}"/>`; });
  st += tower(336, 360, 22, 26, 28, '#5ee0a0') + tower(494, 432, 24, 24, 26, '#ffd27a');
  st += tree(330, 452) + tree(524, 390) + tree(470, 470) + tree(430, 470);
  s += `<g class="zone" data-zone="strat" tabindex="0" role="button" aria-label="Lâu Đài Chiến Thuật">${st}</g>`;

  s += `<g class="zone" data-zone="skill" tabindex="-1">${label(320, 115, 84, 'Sân Kỹ Năng', '#5ee0a0')}</g><g class="zone" data-zone="luck" tabindex="-1">${label(110, 320, 100, 'Bến May Mắn', '#ff6b6b')}</g><g class="zone" data-zone="strat" tabindex="-1">${label(500, 470, 40, 'Lâu Đài Chiến Thuật', '#a48bff')}</g>`;
  return `<svg viewBox="0 96 1000 524" role="img" aria-label="Bản đồ Party Islands: ba đảo nổi nối với quảng trường trung tâm">${s}</svg>`;
}
