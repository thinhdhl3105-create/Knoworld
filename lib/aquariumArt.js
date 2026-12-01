// ---------------------------------------------------------------------------
// v84: AQUARIUM ISLAND — khung vẽ các loài, tách nền hình vẽ thành "sprite", tranh mẫu.
// Toạ độ khung vẽ 600×400, đầu con vật quay sang phải. Chỉ chạy trên trình duyệt.
// ---------------------------------------------------------------------------
export const AQ_W = 600;
export const AQ_H = 400;
const TAU = Math.PI * 2;
const E = (c, x, y, rx, ry, a) => { c.beginPath(); c.ellipse(x, y, rx, ry, a || 0, 0, TAU); };
export const mkCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };

export const AQ_MOVES = {
  fish: 'Bơi vẫy đuôi', jelly: 'Trôi bồng bềnh', turtle: 'Lượn chậm', crab: 'Bò dưới đáy', octopus: 'Phập phồng',
};

export const AQ_SPECIES = {
  fish: { label: 'Cá', base: 130, speed: 70, eyes: [[455, 180]], shapes: [
    (c) => { c.beginPath(); c.moveTo(215, 200); c.lineTo(70, 98); c.quadraticCurveTo(122, 200, 70, 302); c.closePath(); },
    (c) => { c.beginPath(); c.moveTo(262, 122); c.quadraticCurveTo(318, 22, 408, 112); c.closePath(); },
    (c) => { c.beginPath(); c.moveTo(292, 286); c.quadraticCurveTo(318, 352, 375, 290); c.closePath(); },
    (c) => { c.beginPath(); c.moveTo(512, 200); c.bezierCurveTo(482, 88, 300, 76, 192, 168); c.lineTo(192, 232); c.bezierCurveTo(300, 324, 482, 312, 512, 200); c.closePath(); },
  ] },
  jelly: { label: 'Sứa', base: 92, speed: 24, eyes: [[255, 150], [345, 150]], shapes: [] },
  turtle: { label: 'Rùa biển', base: 125, speed: 32, eyes: [[497, 184]], shapes: [
    (c) => E(c, 398, 108, 72, 27, -0.6), (c) => E(c, 398, 292, 72, 27, 0.6),
    (c) => E(c, 196, 122, 50, 21, 0.6), (c) => E(c, 196, 278, 50, 21, -0.6),
    (c) => { c.beginPath(); c.moveTo(165, 188); c.lineTo(102, 200); c.lineTo(165, 214); c.closePath(); },
    (c) => E(c, 478, 196, 56, 42, 0), (c) => E(c, 300, 200, 155, 108, 0),
  ] },
  crab: { label: 'Cua', base: 105, speed: 45, eyes: [[255, 112], [345, 112]], shapes: [
    (c) => E(c, 165, 178, 62, 15, -0.8), (c) => E(c, 435, 178, 62, 15, 0.8),
    (c) => E(c, 110, 110, 62, 48, -0.5), (c) => E(c, 490, 110, 62, 48, 0.5),
    (c) => E(c, 255, 150, 9, 36, 0), (c) => E(c, 345, 150, 9, 36, 0),
    (c) => E(c, 255, 112, 21, 21, 0), (c) => E(c, 345, 112, 21, 21, 0),
    (c) => E(c, 300, 242, 150, 88, 0),
  ] },
  octopus: { label: 'Bạch tuộc', base: 100, speed: 36, eyes: [[250, 165], [350, 165]], shapes: [] },
  free: { label: 'Tự do', base: 118, speed: 50, eyes: [], shapes: [] },
};
for (let i = 0; i < 6; i++) {
  const x = 165 + i * 54;
  AQ_SPECIES.jelly.shapes.push((c) => { c.beginPath(); c.moveTo(x - 12, 205); c.bezierCurveTo(x - 32, 280, x + 12, 320, x - 8, 388); c.lineTo(x + 9, 388); c.bezierCurveTo(x + 28, 320, x - 14, 280, x + 13, 205); c.closePath(); });
}
AQ_SPECIES.jelly.shapes.push((c) => {
  c.beginPath(); c.moveTo(118, 212); c.bezierCurveTo(118, 28, 482, 28, 482, 212);
  const st = (482 - 118) / 6; for (let k = 482; k > 118 + 1; k -= st) c.quadraticCurveTo(k - st / 2, 244, k - st, 212); c.closePath();
});
for (let i = 0; i < 6; i++) { const x = 185 + i * 46; AQ_SPECIES.octopus.shapes.push((c) => E(c, x, 298, 22, 90, (i - 2.5) * 0.2)); }
AQ_SPECIES.crab.shapes.unshift(...[0, 1, 2].flatMap((i) => [(c) => E(c, 152, 262 + i * 34, 70, 12, 0.35 + i * 0.18), (c) => E(c, 448, 262 + i * 34, 70, 12, -(0.35 + i * 0.18))]));
AQ_SPECIES.octopus.shapes.push((c) => E(c, 300, 160, 135, 118, 0));
export const AQ_SPECIES_ORDER = ['fish', 'jelly', 'turtle', 'crab', 'octopus', 'free'];
export const speciesLabel = (sp, move) => (sp === 'free' ? `Tự do · ${(AQ_MOVES[move] || '').toLowerCase()}` : AQ_SPECIES[sp]?.label || 'Sinh vật');

let masks = null;
function getMask(sp) {
  if (!masks) masks = {};
  if (masks[sp]) return masks[sp];
  const m = mkCanvas(AQ_W, AQ_H), c = m.getContext('2d'); c.fillStyle = '#000';
  for (const s of AQ_SPECIES[sp].shapes) { s(c); c.fill(); }
  const d = c.getImageData(0, 0, AQ_W, AQ_H).data; let x0 = AQ_W, y0 = AQ_H, x1 = 0, y1 = 0;
  for (let y = 0; y < AQ_H; y++) for (let x = 0; x < AQ_W; x++) if (d[(y * AQ_W + x) * 4 + 3] > 10) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  masks[sp] = { canvas: m, bbox: { x0, y0, x1, y1 } };
  return masks[sp];
}

// Khung gợi ý trên bảng vẽ (scale = 1) hoặc hình thu nhỏ ở ô chọn loài (scale < 1)
export function drawGuide(c, sp, scale = 1) {
  c.save(); c.scale(scale, scale);
  if (sp === 'free') {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, AQ_W, AQ_H);
    if (scale < 1) {
      c.strokeStyle = '#ff8a5c'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
      c.moveTo(150, 250); c.bezierCurveTo(200, 120, 300, 300, 360, 170); c.bezierCurveTo(390, 110, 440, 140, 450, 190); c.stroke();
      c.fillStyle = '#3a86ff'; [[200, 140, 10], [420, 260, 14], [260, 290, 8]].forEach(([x, y, r]) => { E(c, x, y, r, r); c.fill(); });
    } else {
      c.fillStyle = '#b7c7d6'; c.textAlign = 'center';
      c.font = '600 17px "Be Vietnam Pro", system-ui, sans-serif'; c.fillText('Vẽ bất cứ sinh vật nào bạn tưởng tượng', 300, 190);
      c.font = '15px "Be Vietnam Pro", system-ui, sans-serif'; c.fillText('Nếu con vật có đầu, cho đầu quay sang phải', 300, 216);
    }
    c.restore(); return;
  }
  c.fillStyle = '#ffffff'; for (const s of AQ_SPECIES[sp].shapes) { s(c); c.fill(); }
  c.setLineDash([10, 8]); c.strokeStyle = '#7f9bb5'; c.lineWidth = 3; for (const s of AQ_SPECIES[sp].shapes) { s(c); c.stroke(); }
  c.restore();
}

// Tách hình: loài có khung -> cắt theo khung + nền giấy trắng; tự do -> cắt theo nét vẽ. Trả về canvas hoặc null.
export function makeSprite(sp, art) {
  if (sp === 'free') {
    const d = art.getContext('2d').getImageData(0, 0, AQ_W, AQ_H).data; let x0 = AQ_W, y0 = AQ_H, x1 = -1, y1 = -1;
    for (let y = 0; y < AQ_H; y++) for (let x = 0; x < AQ_W; x++) if (d[(y * AQ_W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0 || (x1 - x0) * (y1 - y0) < 400) return null;
    const pad = 8, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2, out = mkCanvas(w, h), o = out.getContext('2d');
    const sil = mkCanvas(w, h), s = sil.getContext('2d'); s.drawImage(art, -x0 + pad, -y0 + pad); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#14324f'; s.fillRect(0, 0, w, h);
    for (let a = 0; a < 16; a++) o.drawImage(sil, Math.cos(a / 16 * TAU) * 3.5, Math.sin(a / 16 * TAU) * 3.5);
    o.drawImage(art, -x0 + pad, -y0 + pad); return out;
  }
  const { canvas: mask, bbox } = getMask(sp), pad = 8, w = bbox.x1 - bbox.x0 + pad * 2, h = bbox.y1 - bbox.y0 + pad * 2, ox = -bbox.x0 + pad, oy = -bbox.y0 + pad;
  const out = mkCanvas(w, h), o = out.getContext('2d');
  const sil = mkCanvas(w, h), s = sil.getContext('2d'); s.drawImage(mask, ox, oy); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#14324f'; s.fillRect(0, 0, w, h);
  for (let a = 0; a < 16; a++) o.drawImage(sil, Math.cos(a / 16 * TAU) * 4.5, Math.sin(a / 16 * TAU) * 4.5);
  const f = mkCanvas(w, h), g = f.getContext('2d'); g.drawImage(mask, ox, oy); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fbfdff'; g.fillRect(0, 0, w, h);
  g.globalCompositeOperation = 'source-atop'; g.drawImage(art, ox, oy);
  o.drawImage(f, 0, 0); return out;
}

const rnd = (a, b) => a + Math.random() * (b - a);
function sampleArt(sp, pal) {
  const a = mkCanvas(AQ_W, AQ_H), c = a.getContext('2d'); c.fillStyle = pal[0]; c.fillRect(0, 0, AQ_W, AQ_H);
  c.strokeStyle = pal[1]; c.lineWidth = 20; c.lineCap = 'round';
  if (sp === 'jelly' || sp === 'octopus') { for (let y = 60; y < 400; y += 62) { c.beginPath(); c.moveTo(0, y); c.quadraticCurveTo(300, y + 30, 600, y); c.stroke(); } }
  else for (let x = -60; x < 660; x += 74) { c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 40, 200, x, 400); c.stroke(); }
  c.fillStyle = pal[2]; for (let i = 0; i < 18; i++) { E(c, rnd(120, 480), rnd(60, 360), rnd(6, 15), rnd(6, 15)); c.fill(); }
  for (const [x, y] of AQ_SPECIES[sp].eyes) { c.fillStyle = '#fff'; E(c, x, y, 19, 19); c.fill(); c.fillStyle = '#14202c'; E(c, x + 4, y + 2, 9, 9); c.fill(); }
  c.strokeStyle = '#14202c'; c.lineWidth = 5;
  if (sp === 'fish') { c.beginPath(); c.arc(490, 214, 14, 0.2, 1.4); c.stroke(); }
  else if (sp === 'turtle') { c.beginPath(); c.arc(500, 206, 12, 0.2, 1.4); c.stroke(); }
  else { c.beginPath(); c.arc(300, AQ_SPECIES[sp].eyes[0][1] + 40, 16, 0.3, Math.PI - 0.3); c.stroke(); }
  return a;
}
function dragonArt() {
  const a = mkCanvas(AQ_W, AQ_H), c = a.getContext('2d'); c.lineCap = 'round'; c.lineJoin = 'round';
  c.fillStyle = '#3ddc97'; c.beginPath(); c.moveTo(470, 190); c.bezierCurveTo(430, 120, 330, 150, 280, 190); c.bezierCurveTo(230, 230, 170, 170, 110, 210); c.bezierCurveTo(170, 250, 240, 280, 300, 250); c.bezierCurveTo(360, 225, 430, 260, 470, 190); c.fill();
  c.fillStyle = '#ffd166'; c.beginPath(); c.moveTo(330, 165); c.lineTo(300, 90); c.lineTo(360, 160); c.fill(); c.beginPath(); c.moveTo(390, 160); c.lineTo(400, 80); c.lineTo(420, 165); c.fill();
  c.fillStyle = '#8e6cff'; c.beginPath(); c.moveTo(320, 215); c.quadraticCurveTo(300, 320, 250, 330); c.quadraticCurveTo(330, 300, 360, 225); c.fill();
  c.fillStyle = '#fff'; E(c, 440, 180, 13, 13); c.fill(); c.fillStyle = '#14202c'; E(c, 443, 182, 6, 6); c.fill();
  c.strokeStyle = '#ff6b4a'; c.lineWidth = 6; c.beginPath(); c.moveTo(470, 192); c.quadraticCurveTo(520, 180, 540, 150); c.stroke();
  return a;
}
// Sinh vật mẫu cho bể trưng bày (khi chưa vào lớp nào)
export function sampleCreatures() {
  const list = [
    { sp: 'fish', n: 'Cam Cam', p: ['#ff8a3d', '#fff1d6', '#ffd166'] }, { sp: 'fish', n: 'Mây Xanh', p: ['#4fb3ff', '#1d4e89', '#bde0ff'] },
    { sp: 'jelly', n: 'Bông Hồng', p: ['#ff9ecf', '#ffd1ea', '#ffffff'] }, { sp: 'turtle', n: 'Cụ Rùa', p: ['#5cbf7a', '#2f6f4f', '#c8f2a8'] },
    { sp: 'crab', n: 'Càng Đỏ', p: ['#ff5a4a', '#c2302a', '#ffb3a0'] }, { sp: 'octopus', n: 'Tím Lịm', p: ['#9b7bff', '#5a3fd1', '#e3d9ff'] },
    { sp: 'fish', n: 'Sọc Vàng', p: ['#ffe066', '#2b2d42', '#ffffff'] },
  ].map((s, i) => ({ id: `sample-${i}`, species: s.sp, move: s.sp, name: s.n, owner: 'Mẫu', sprite: makeSprite(s.sp, sampleArt(s.sp, s.p)) }));
  list.push({ id: 'sample-dragon', species: 'free', move: 'fish', name: 'Rồng Biển', owner: 'Mẫu · vẽ tự do', sprite: makeSprite('free', dragonArt()) });
  return list;
}
