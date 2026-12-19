// v88: WorkStation — phiếu trả lời, tạo mã đề, máy chấm OMR, phiếu mô phỏng, dàn trang đề thi.
// Chạy hoàn toàn trên trình duyệt (canvas), không cần server.
/* ===== Phiếu trả lời: bố cục (mm) dùng chung cho in phiếu và máy chấm ===== */
export const SHEET = {
  W: 210, H: 297,
  fids: [[12, 12], [198, 12], [12, 285], [198, 285]], // tâm 4 ô định vị: TL, TR, BL, BR
  fidS: 7,
  orient: [25, 12], orientS: 4, // ô nhỏ cạnh góc trên-trái để biết phiếu có bị lộn ngược
  maxQ: 60,
};
export const LETTERS = ['A', 'B', 'C', 'D'];

export function sheetLayout(n) {
  n = Math.max(1, Math.min(SHEET.maxQ, n | 0));
  const L = { n, id: [], code: [], q: [] };
  for (let c = 0; c < 7; c++) for (let d = 0; d < 10; d++) L.id.push({ c, d, x: 22 + c * 6.2, y: 72 + d * 4.6, r: 1.9 });
  for (let c = 0; c < 3; c++) for (let d = 0; d < 10; d++) L.code.push({ c, d, x: 77 + c * 6.2, y: 72 + d * 4.6, r: 1.9 });
  const per = Math.ceil(n / 4);
  const dy = per <= 10 ? 10.4 : per <= 13 ? 8.8 : 8.1;
  L.per = per; L.dy = dy;
  for (let i = 0; i < n; i++) {
    const b = Math.floor(i / per), r = i % per;
    const bx = 16 + b * 45.5, y = 142 + r * dy;
    L.q.push({ i, b, r, bx, y, opts: LETTERS.map((_, k) => ({ k, x: bx + 14 + k * 7.6, y, r: 2.3 })) });
  }
  return L;
}

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* SVG phiếu, đơn vị mm. meta: {course, title, className, date} — chỉ in sẵn tiêu đề (v91: không in tên trường nào), phần tên SV để trống */
export function sheetSVG(n, meta = {}) {
  const L = sheetLayout(n);
  const F = 'Inter, "Be Vietnam Pro", Arial, sans-serif';
  const ink = '#1d1d1f', mid = '#4a4a4f', soft = '#8b8b92';
  const o = [];
  o.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 297" width="210mm" height="297mm" font-family='${F}'>`);
  o.push('<rect width="210" height="297" fill="#ffffff"/>');
  // 4 ô định vị + ô hướng
  for (const [x, y] of SHEET.fids) o.push(`<rect x="${x - SHEET.fidS / 2}" y="${y - SHEET.fidS / 2}" width="${SHEET.fidS}" height="${SHEET.fidS}" fill="#000"/>`);
  o.push(`<rect x="${SHEET.orient[0] - 2}" y="${SHEET.orient[1] - 2}" width="4" height="4" fill="#000"/>`);
  // tiêu đề
  o.push(`<text x="105" y="14.5" text-anchor="middle" font-size="5.2" font-weight="800" fill="${ink}" letter-spacing="0.2">PHIẾU TRẢ LỜI TRẮC NGHIỆM</text>`);
  o.push(`<text x="105" y="20.5" text-anchor="middle" font-size="2.9" fill="${mid}">${[meta.course, meta.title].filter(Boolean).map(esc).join(' · ')}</text>`);
  // dòng thông tin
  const line = (x1, x2, y) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${soft}" stroke-width="0.25" stroke-dasharray="0.6 0.8"/>`;
  const lab = (x, y, t) => `<text x="${x}" y="${y}" font-size="3" fill="${ink}" font-weight="600">${t}</text>`;
  const stt = meta.idMode === 'stt', IDC = stt ? 3 : 7; // v115: chế độ STT — SV ghi tay MSSV, chỉ tô STT 3 số do GV đánh theo danh sách
  if (stt) {
    o.push(lab(16, 33, 'Họ và tên:'), line(33, 120, 33.6), lab(124, 33, 'MSSV:'), line(134, 194, 33.6));
    o.push(lab(16, 41, 'Môn thi:'), line(30, 92, 41.6), lab(95, 41, 'Lớp:'), line(103, 140, 41.6), lab(143, 41, 'Ngày thi:'), line(158, 194, 41.6));
    if (meta.className) o.push(`<text x="105" y="40.6" font-size="3" fill="${mid}">${esc(meta.className)}</text>`);
  } else {
    o.push(lab(16, 33, 'Họ và tên:'), line(33, 120, 33.6), lab(124, 33, 'Lớp:'), line(132, 194, 33.6));
    o.push(lab(16, 41, 'Môn thi:'), line(30, 120, 41.6), lab(124, 41, 'Ngày thi:'), line(139, 194, 41.6));
  }
  if (meta.className && !stt) o.push(`<text x="134" y="32.6" font-size="3" fill="${mid}">${esc(meta.className)}</text>`);
  if (meta.course) o.push(`<text x="32" y="40.6" font-size="3" fill="${mid}">${esc(meta.course)}</text>`);
  if (meta.date) o.push(`<text x="${stt ? 160 : 141}" y="40.6" font-size="3" fill="${mid}">${esc(meta.date.split('-').reverse().join('/'))}</text>`);
  // khung MSSV
  const box = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.2" fill="none" stroke="${ink}" stroke-width="0.35"/>`;
  o.push(box(15, 47, 51, 72), `<text x="40.5" y="52.4" text-anchor="middle" font-size="2.9" font-weight="700" fill="${ink}">${stt ? 'SỐ THỨ TỰ (STT)' : 'MÃ SỐ SINH VIÊN'}</text>`);
  if (stt) ['STT do giảng', 'viên ghi cho', 'từng bạn theo', 'danh sách lớp.', '', 'Ví dụ STT 7', 'ghi 0 0 7'].forEach((t, i) => o.push(`<text x="41" y="${72 + i * 4.6 + 0.9}" font-size="2.5" fill="${mid}">${t}</text>`));
  o.push(box(70, 47, 26, 72), `<text x="83" y="52.4" text-anchor="middle" font-size="2.9" font-weight="700" fill="${ink}">MÃ ĐỀ</text>`);
  const writeBoxes = (arr, cols) => { for (let c = 0; c < cols; c++) { const b = arr[c * 10]; o.push(`<rect x="${b.x - 2.7}" y="${57}" width="5.4" height="6.6" fill="none" stroke="${mid}" stroke-width="0.25"/>`); } };
  writeBoxes(L.id, IDC); writeBoxes(L.code, 3);
  const bub = (b, label, fs) => `<circle cx="${b.x}" cy="${b.y}" r="${b.r}" fill="#fff" stroke="#3b3b40" stroke-width="0.26"/><text x="${b.x}" y="${b.y + fs * 0.36}" text-anchor="middle" font-size="${fs}" fill="${soft}">${label}</text>`;
  for (const b of L.id) if (b.c < IDC) o.push(bub(b, b.d, 2.1));
  for (const b of L.code) o.push(bub(b, b.d, 2.1));
  // hướng dẫn
  o.push(box(100, 47, 95, 72));
  o.push(`<text x="104" y="53" font-size="3" font-weight="700" fill="${ink}">CÁCH TÔ</text>`);
  const ex = (x, y, kind) => {
    let s = `<circle cx="${x}" cy="${y}" r="2.3" fill="#fff" stroke="#3b3b40" stroke-width="0.26"/>`;
    if (kind === 'ok') s += `<circle cx="${x}" cy="${y}" r="2.05" fill="#111"/>`;
    if (kind === 'tick') s += `<path d="M${x - 1.6} ${y} l1.1 1.3 l2.2 -2.8" fill="none" stroke="#111" stroke-width="0.5"/>`;
    if (kind === 'x') s += `<path d="M${x - 1.4} ${y - 1.4} l2.8 2.8 M${x + 1.4} ${y - 1.4} l-2.8 2.8" stroke="#111" stroke-width="0.5"/>`;
    if (kind === 'half') s += `<path d="M${x} ${y - 2.05} A2.05 2.05 0 0 1 ${x} ${y + 2.05} Z" fill="#111"/>`;
    if (kind === 'dot') s += `<circle cx="${x}" cy="${y}" r="0.6" fill="#111"/>`;
    return s;
  };
  o.push(ex(108, 61, 'ok'), `<text x="112.5" y="62" font-size="2.8" fill="${ink}">Đúng: tô kín, đậm, trong ô</text>`);
  o.push(ex(108, 70, 'tick'), ex(115, 70, 'x'), ex(122, 70, 'half'), ex(129, 70, 'dot'), `<text x="133.5" y="71" font-size="2.8" fill="${ink}">Sai: đánh dấu, gạch, tô nửa</text>`);
  const tips = [
    'Dùng bút chì 2B hoặc bút bi mực đen/xanh đậm.',
    stt ? 'Ghi số vào ô trống rồi tô ô tương ứng ở STT và MÃ ĐỀ.' : 'Ghi số vào ô trống rồi tô ô tương ứng ở MSSV và MÃ ĐỀ.',
    'Mỗi câu chỉ tô một ô. Tô hai ô, câu đó tính sai.',
    'Đổi đáp án: tẩy thật sạch (bút chì) hoặc báo giám thị.',
    'Không gấp phiếu, không viết vào 4 ô đen ở góc.',
  ];
  tips.forEach((t, i) => o.push(`<text x="104" y="${81 + i * 6.4}" font-size="2.75" fill="${mid}">• ${esc(t)}</text>`));
  o.push(`<text x="104" y="${81 + 5 * 6.4 + 1}" font-size="2.6" fill="${soft}">Chữ ký giám thị 1: ............  Giám thị 2: ............</text>`);
  // phần trả lời
  o.push(`<text x="16" y="131" font-size="3.2" font-weight="800" fill="${ink}">PHẦN TRẢ LỜI</text>`);
  o.push(`<text x="194" y="131" text-anchor="end" font-size="2.7" fill="${soft}">${L.n} câu · A B C D</text>`);
  o.push(`<line x1="15" y1="133.2" x2="195" y2="133.2" stroke="${ink}" stroke-width="0.35"/>`);
  const blocks = Math.ceil(L.n / L.per);
  for (let b = 0; b < blocks; b++) {
    const bx = 16 + b * 45.5;
    LETTERS.forEach((t, k) => o.push(`<text x="${bx + 14 + k * 7.6}" y="137.6" text-anchor="middle" font-size="2.7" font-weight="700" fill="${mid}">${t}</text>`));
    if (b > 0) o.push(`<line x1="${bx - 2.6}" y1="135" x2="${bx - 2.6}" y2="${142 + (L.per - 1) * L.dy + 4}" stroke="#c9c9ce" stroke-width="0.25"/>`);
  }
  for (const q of L.q) {
    if (q.r > 0 && q.r % 5 === 0) o.push(`<line x1="${q.bx}" y1="${q.y - L.dy / 2}" x2="${q.bx + 40}" y2="${q.y - L.dy / 2}" stroke="#d9d9de" stroke-width="0.25"/>`);
    o.push(`<text x="${q.bx + 7}" y="${q.y + 1.05}" text-anchor="end" font-size="3" font-weight="700" fill="${ink}">${q.i + 1}</text>`);
    for (const b of q.opts) o.push(bub(b, LETTERS[b.k], 2.3));
  }
  o.push(`<text x="105" y="276" text-anchor="middle" font-size="2.5" fill="${soft}">WorkStation · Phòng Chấm Thi · Mẫu WS-${L.n} · Không viết, không gấp vào 4 ô đen ở góc</text>`);
  o.push('</svg>');
  return o.join('');
}

/* ===== Tạo mã đề: xáo câu + xáo đáp án theo seed ===== */
export function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function shuffled(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* v110: opts.count = số câu in mỗi đề (≤ ngân hàng, ≤ SHEET.maxQ); opts.pickEach = mỗi mã đề bốc bộ câu riêng
   (mặc định: mọi mã đề cùng một bộ câu được bốc ngẫu nhiên, chỉ khác thứ tự) */
export function makeVersions(bank, codes, seed, opts = { shuffleQ: true, shuffleO: true }) {
  const all = bank.map((_, i) => i);
  const N = Math.max(1, Math.min(all.length, SHEET.maxQ, opts.count > 0 ? opts.count | 0 : all.length));
  const sub = N < all.length, each = sub && !!opts.pickEach;
  const common = sub && !each ? shuffled(all, mulberry32((seed * 31 + 7) | 0)).slice(0, N).sort((a, b) => a - b) : all;
  return codes.map((code, vi) => {
    const rnd = mulberry32((seed * 1000 + code * 7 + vi) | 0);
    let pool = common;
    if (each) pool = shuffled(all, mulberry32((seed * 977 + code * 13 + vi) | 0)).slice(0, N).sort((a, b) => a - b);
    const order = opts.shuffleQ ? shuffled(pool, rnd) : pool.slice();
    const items = order.map((qi) => {
      const perm = opts.shuffleO ? shuffled([0, 1, 2, 3], rnd) : [0, 1, 2, 3];
      return { qi, perm, key: perm.indexOf(0) }; // perm[vị trí hiển thị] = chỉ số đáp án trong ngân hàng
    });
    return { code, items, pick: each ? 'each' : 'same' };
  });
}

/* ===== Máy chấm OMR (chạy hoàn toàn trong trình duyệt) =====
   1) tìm 4 ô định vị → 2) tính phép chiếu (homography) → 3) nắn phẳng phiếu → 4) đo độ đậm từng ô tô */
export const OMR = (() => {
  const K = 5; // px/mm của ảnh đã nắn
  const T_FILL = 0.55, T_LOW = 0.30; // v124: ngưỡng tính trên điểm đã chuẩn hoá theo từng phiếu (0 = ô trống, 1 = ô tô điển hình)

  function toGray(src) {
    const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data, g = new Uint8ClampedArray(c.width * c.height);
    // v124: lấy kênh tối nhất thay vì độ sáng — mực xanh, bút bi xanh, bút chì ánh màu vẫn ra đậm
    for (let i = 0, j = 0; j < g.length; i += 4, j++) { const l = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8, m = Math.min(d[i], d[i + 1], d[i + 2]); g[j] = (l + m) >> 1; }
    return { w: c.width, h: c.height, g };
  }
  function downscale(G, maxDim) {
    const s = Math.min(1, maxDim / Math.max(G.w, G.h)); if (s === 1) return { ...G, s: 1 };
    const w = Math.round(G.w * s), h = Math.round(G.h * s), g = new Uint8ClampedArray(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.floor(x / s), y0 = Math.floor(y / s), x1 = Math.min(G.w - 1, Math.floor((x + 1) / s)), y1 = Math.min(G.h - 1, Math.floor((y + 1) / s));
      let sum = 0, n = 0; for (let yy = y0; yy <= y1; yy += 1) for (let xx = x0; xx <= x1; xx += 1) { sum += G.g[yy * G.w + xx]; n++; }
      g[y * w + x] = sum / n;
    }
    return { w, h, g, s };
  }
  function otsu(g) {
    const hist = new Float64Array(256); for (let i = 0; i < g.length; i++) hist[g[i]]++;
    let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sB = 0, wB = 0, best = 0, thr = 128;
    for (let t = 0; t < 256; t++) { wB += hist[t]; if (!wB) continue; const wF = g.length - wB; if (!wF) break; sB += t * hist[t]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) ** 2; if (v > best) { best = v; thr = t; } }
    return thr;
  }
  // v124: ngưỡng thích nghi cục bộ (ảnh chụp điện thoại sáng không đều) + đóng lỗ (ô định vị in ra bị lấm tấm)
  function binarize(S) {
    const { w, h, g } = S, I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
    const R = Math.max(8, Math.round(Math.min(w, h) / 22)), gl = Math.min(otsu(g) + 25, 200), m = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - R), y0 = Math.max(0, y - R), x1 = Math.min(w, x + R + 1), y1 = Math.min(h, y + R + 1);
      const mean = (I[y1 * (w + 1) + x1] - I[y0 * (w + 1) + x1] - I[y1 * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / ((x1 - x0) * (y1 - y0));
      const v = g[y * w + x]; m[y * w + x] = v < mean - 18 && v < gl ? 1 : 0;
    }
    const dil = new Uint8Array(w * h), out = new Uint8Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; dil[p] = m[p] | m[p - 1] | m[p + 1] | m[p - w] | m[p + w]; }
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const p = y * w + x; out[p] = dil[p] & dil[p - 1] & dil[p + 1] & dil[p - w] & dil[p + w]; }
    return out;
  }
  function blobs(S, M) {
    const { w, h } = S, lab = new Int32Array(w * h), out = []; let id = 0; const st = [];
    for (let p = 0; p < w * h; p++) {
      if (lab[p] || !M[p]) continue;
      id++; lab[p] = id; st.push(p);
      let n = 0, sx = 0, sy = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
      while (st.length) {
        const q = st.pop(), x = q % w, y = (q / w) | 0; n++; sx += x; sy += y;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        if (x > 0 && !lab[q - 1] && M[q - 1]) { lab[q - 1] = id; st.push(q - 1); }
        if (x < w - 1 && !lab[q + 1] && M[q + 1]) { lab[q + 1] = id; st.push(q + 1); }
        if (y > 0 && !lab[q - w] && M[q - w]) { lab[q - w] = id; st.push(q - w); }
        if (y < h - 1 && !lab[q + w] && M[q + w]) { lab[q + w] = id; st.push(q + w); }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      out.push({ n, cx: sx / n, cy: sy / n, bw, bh, fill: n / (bw * bh) });
    }
    return out;
  }
  function solve(A, b) { // Gauss
    const n = b.length; const M = A.map((r, i) => [...r, b[i]]);
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      [M[c], M[p]] = [M[p], M[c]]; if (Math.abs(M[c][c]) < 1e-12) return null;
      for (let r = 0; r < n; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
    }
    return M.map((r, i) => r[n] / r[i]);
  }
  function homography(src, dst) { // src (mm) -> dst (px)
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    const h = solve(A, b); return h && [...h, 1];
  }
  const proj = (H, x, y) => { const z = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z]; };

  function findFiducials(G) {
    const S = downscale(G, 1100), M = binarize(S);
    const md = Math.min(S.w, S.h);
    const all = blobs(S, M);
    let c = all.filter((b) => b.n > 12 && b.fill > 0.6 && b.bw / b.bh > 0.55 && b.bw / b.bh < 1.8 && Math.max(b.bw, b.bh) < md * 0.09 && Math.max(b.bw, b.bh) > md * 0.012);
    if (c.length < 3) return null;
    // ô định vị là khối vuông đặc lớn nhất gần 4 góc; loại ô tô tròn (nhỏ hơn ~3 lần)
    // v124: 4 ô định vị cùng cỡ; ô hướng nhỏ cạnh góc và ô tô tròn chỉ bằng ~1/3 → loại theo cỡ của 3 khối lớn nhất
    const big = c.map((b) => b.n).sort((a, b) => b - a);
    const m3 = big[Math.min(1, big.length - 1)];
    c = c.filter((b) => b.n >= m3 * 0.55 && b.n <= m3 * 1.9 && b.fill > 0.68);
    if (c.length < 3) return null;
    const pick = (f) => c.reduce((a, b) => (f(b) > f(a) ? b : a));
    let tl = pick((b) => -(b.cx + b.cy)), tr = pick((b) => b.cx - b.cy), bl = pick((b) => b.cy - b.cx), br = pick((b) => b.cx + b.cy);
    let P = [tl, tr, bl, br].map((b) => [b.cx / S.s, b.cy / S.s]);
    const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const okShape = (P) => {
      const top = d(P[0], P[1]), bot = d(P[2], P[3]), lef = d(P[0], P[2]), rig = d(P[1], P[3]);
      if (Math.min(top, bot) / Math.max(top, bot) < 0.7 || Math.min(lef, rig) / Math.max(lef, rig) < 0.7) return null;
      const ratio = ((lef + rig) / 2) / ((top + bot) / 2), want = (285 - 12) / (198 - 12);
      const portrait = Math.abs(ratio - want) < 0.35, landscape = Math.abs(ratio - 1 / want) < 0.25;
      return portrait || landscape ? { landscape: !portrait } : null;
    };
    let shape = new Set([tl, tr, bl, br]).size === 4 ? okShape(P) : null;
    if (!shape) {
      // v124: một góc bị che/gạch bút → suy ra từ 3 góc còn lại (hình bình hành) rồi dò lại quanh đó
      const best = [];
      for (let miss = 0; miss < 4; miss++) {
        const Q = P.slice(), [a, b2, c2, d2] = Q;
        if (miss === 0) Q[0] = [b2[0] + c2[0] - d2[0], b2[1] + c2[1] - d2[1]];
        if (miss === 1) Q[1] = [a[0] + d2[0] - c2[0], a[1] + d2[1] - c2[1]];
        if (miss === 2) Q[2] = [a[0] + d2[0] - b2[0], a[1] + d2[1] - b2[1]];
        if (miss === 3) Q[3] = [b2[0] + c2[0] - a[0], b2[1] + c2[1] - a[1]];
        const s2 = okShape(Q); if (s2) best.push({ Q, s2, miss });
      }
      if (!best.length) return null;
      // chọn phương án mà góc suy ra gần một khối tối nhất
      const near = (q) => { let m = Infinity; for (const b of all) { if (b.n < 6) continue; const dd = Math.hypot(b.cx / S.s - q[0], b.cy / S.s - q[1]); if (dd < m) m = dd; } return m; };
      best.sort((x, y) => near(x.Q[x.miss]) - near(y.Q[y.miss]));
      P = best[0].Q; shape = best[0].s2;
    }
    return { P, landscape: shape.landscape };
  }
  // tinh chỉnh tâm ô định vị trên ảnh gốc: trọng tâm vùng tối quanh điểm đoán
  function refineFid(G, p, rad, er) {
    const x0 = Math.max(0, Math.round(p[0] - rad)), x1 = Math.min(G.w - 1, Math.round(p[0] + rad)), y0 = Math.max(0, Math.round(p[1] - rad)), y1 = Math.min(G.h - 1, Math.round(p[1] + rad));
    if (x1 <= x0 || y1 <= y0) return p;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, vals = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) vals.push(G.g[y * G.w + x]);
    const sorted = vals.slice().sort((a, b) => a - b);
    const lo = sorted[Math.floor(sorted.length * 0.05)], hi = sorted[Math.floor(sorted.length * 0.9)];
    if (hi - lo < 40) return p;
    const thr = (lo + hi) / 2;
    // mặt nạ tối → làm mịn (lấp lấm tấm) → bào mòn (bỏ nét bút/gạch mảnh chạm vào ô) → trọng tâm
    let m = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) m[i] = vals[i] < thr ? 1 : 0;
    const box = (src, r, need) => { const o = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let c = 0, t = 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; t++; c += src[yy * w + xx]; } o[y * w + x] = c >= need * t ? 1 : 0; } return o; };
    const r1 = Math.max(1, Math.round(er / 2));
    m = box(m, r1, 0.5); m = box(m, Math.max(1, Math.round(er)), 0.97);
    let sx = 0, sy = 0, n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (m[y * w + x]) { sx += x; sy += y; n++; }
    return n > 6 ? [x0 + sx / n, y0 + sy / n] : p;
  }
  function sampleMean(G, H, x, y, r) { // trung bình xám trong vòng tròn bán kính r (mm) quanh (x,y) mm, trên ảnh gốc
    let s = 0, n = 0; const st = r / 4;
    for (let dy = -r; dy <= r; dy += st) for (let dx = -r; dx <= r; dx += st) {
      if (dx * dx + dy * dy > r * r) continue;
      const [u, v] = proj(H, x + dx, y + dy), xi = Math.round(u), yi = Math.round(v);
      if (xi < 0 || yi < 0 || xi >= G.w || yi >= G.h) continue; s += G.g[yi * G.w + xi]; n++;
    }
    return n ? s / n : 255;
  }
  function warp(G, H) {
    const W = SHEET.W * K, Hh = SHEET.H * K, c = document.createElement('canvas'); c.width = W; c.height = Hh;
    const x = c.getContext('2d'), im = x.createImageData(W, Hh), d = im.data, g = new Uint8ClampedArray(W * Hh);
    for (let y = 0; y < Hh; y++) for (let xx = 0; xx < W; xx++) {
      const [u, v] = proj(H, (xx + 0.5) / K, (y + 0.5) / K);
      const x0 = Math.floor(u), y0 = Math.floor(v);
      let val = 255;
      if (x0 >= 0 && y0 >= 0 && x0 < G.w - 1 && y0 < G.h - 1) {
        const fx = u - x0, fy = v - y0, i = y0 * G.w + x0;
        val = (G.g[i] * (1 - fx) + G.g[i + 1] * fx) * (1 - fy) + (G.g[i + G.w] * (1 - fx) + G.g[i + G.w + 1] * fx) * fy;
      }
      const j = y * W + xx; g[j] = val; d[j * 4] = d[j * 4 + 1] = d[j * 4 + 2] = val; d[j * 4 + 3] = 255;
    }
    x.putImageData(im, 0, 0);
    return { canvas: c, R: { w: W, h: Hh, g } };
  }
  const at = (R, x, y) => { // x,y mm → xám (nội suy)
    const u = x * K - 0.5, v = y * K - 0.5, x0 = Math.floor(u), y0 = Math.floor(v);
    if (x0 < 0 || y0 < 0 || x0 >= R.w - 1 || y0 >= R.h - 1) return 255;
    const fx = u - x0, fy = v - y0, i = y0 * R.w + x0;
    return (R.g[i] * (1 - fx) + R.g[i + 1] * fx) * (1 - fy) + (R.g[i + R.w] * (1 - fx) + R.g[i + R.w + 1] * fx) * fy;
  };
  const RING = Array.from({ length: 20 }, (_, i) => [Math.cos(i * Math.PI / 10), Math.sin(i * Math.PI / 10)]);
  // v124: dò lệch theo từng vùng — viền tròn in sẵn của các ô phải trùng khung lý thuyết (sửa lệch do ảnh chụp cong, ô góc bị lem)
  function alignGroup(R, bubbles, span = 1.6, step = 0.2) {
    let best = [0, 0], bv = -Infinity;
    const ringAt = (dx, dy) => {
      let s = 0;
      for (const b of bubbles) {
        let on = 0, inn = 0;
        for (const [cx, cy] of RING) { on += at(R, b.x + dx + cx * b.r, b.y + dy + cy * b.r); inn += at(R, b.x + dx + cx * b.r * 0.72, b.y + dy + cy * b.r * 0.72); }
        s += Math.min(60 * RING.length, inn - on); // viền tối hơn phía trong; ô đã tô thì gần như không đóng góp
      }
      return s;
    };
    for (let dy = -span; dy <= span + 1e-9; dy += step) for (let dx = -span; dx <= span + 1e-9; dx += step) {
      const v = ringAt(dx, dy) - 0.02 * bubbles.length * (dx * dx + dy * dy); if (v > bv) { bv = v; best = [dx, dy]; }
    }
    // tinh lại mịn hơn quanh điểm tốt nhất
    const [bx, by] = best;
    for (let dy = by - step; dy <= by + step + 1e-9; dy += step / 4) for (let dx = bx - step; dx <= bx + step + 1e-9; dx += step / 4) {
      const v = ringAt(dx, dy) - 0.02 * bubbles.length * (dx * dx + dy * dy); if (v > bv) { bv = v; best = [dx, dy]; }
    }
    return best;
  }
  // độ đậm thô (mức xám giấy − mức xám lõi ô), dò thêm ±0.4 mm quanh tâm
  function rawDark(R, b) {
    // v124: dùng trung vị (không phải trung bình) độ xám lõi ô — chữ A/B/C/D in mảnh trong ô trống
    // và các vệt sáng của bút chì trong ô đã tô đều không kéo lệch kết quả
    const ri = b.r * 0.62, j = b.r * 0.15;
    let bestInner = 255;
    for (const [ox, oy] of [[0, 0], [j, 0], [-j, 0], [0, j], [0, -j]]) {
      const v = [];
      for (let yy = -ri; yy <= ri + 1e-9; yy += 0.2) for (let xx = -ri; xx <= ri + 1e-9; xx += 0.2) { if (xx * xx + yy * yy > ri * ri) continue; v.push(at(R, b.x + ox + xx, b.y + oy + yy)); }
      v.sort((a, c) => a - c);
      const m = v[Math.floor(v.length * 0.45)]; if (m < bestInner) bestInner = m;
    }
    const ring = [];
    for (const rr of [1.32, 1.5, 1.68]) for (const [cx, cy] of RING) ring.push(at(R, b.x + cx * b.r * rr, b.y + cy * b.r * rr));
    ring.sort((a, c) => a - c);
    const paper = ring[Math.floor(ring.length * 0.8)];
    return { d: paper - bestInner, paper };
  }
  const med = (a) => { if (!a.length) return 0; const s = a.slice().sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };
  function decide(z) {
    const idx = z.map((s, k) => [s, k]).sort((a, b) => b[0] - a[0]);
    const [s1, k1] = idx[0], s2 = idx[1][0];
    if (s1 < T_LOW) return s1 >= 0.18 && s1 - s2 >= 0.13 ? { pick: k1, state: 'unsure' } : { pick: null, state: 'blank' }; // vết rất nhạt nhưng nổi hẳn so với 3 ô kia → nhờ thầy xem
    if (s2 >= 0.42) return { pick: null, state: 'multi', marks: idx.filter((v) => v[0] >= 0.42).map((v) => v[1]) };
    if (s1 >= 0.42 && s2 <= 0.5 * s1 && s1 - s2 >= 0.25) return { pick: k1, state: s2 >= 0.28 ? 'erased' : (s1 < T_FILL ? 'light' : 'ok') };
    return { pick: k1, state: 'unsure' };
  }

  async function grade(source, n, gopt = {}) {
    const G = toGray(source);
    const F = findFiducials(G);
    if (!F) return { ok: false, error: 'Không tìm thấy đủ 4 ô đen định vị. Kiểm tra ảnh có đủ 4 góc phiếu, không bị cắt hay quá mờ.' };
    let [tl, tr, bl, br] = F.P;
    if (F.landscape) { [tl, tr, bl, br] = [bl, tl, br, tr]; } // phiếu bị xoay 90°: thử chiều kim đồng hồ
    let H = homography(SHEET.fids, [tl, tr, bl, br]);
    if (!H) return { ok: false, error: 'Ảnh phiếu bị méo quá nhiều, không nắn phẳng được.' };
    const darkAt = (H, p) => 255 - sampleMean(G, H, p[0], p[1], 1.4);
    const o1 = darkAt(H, SHEET.orient), o2 = darkAt(H, [SHEET.W - SHEET.orient[0], SHEET.H - SHEET.orient[1]]);
    let rotated = false, fids = SHEET.fids;
    if (o2 > o1 + 40) { H = homography(SHEET.fids, [br, bl, tr, tl]); rotated = true; }
    if (!H) return { ok: false, error: 'Ảnh phiếu bị méo quá nhiều, không nắn phẳng được.' };
    // v124: tinh chỉnh 4 tâm ô định vị trên ảnh gốc rồi tính lại phép chiếu
    {
      const pxPerMm = Math.hypot(proj(H, 1, 0)[0] - proj(H, 0, 0)[0], proj(H, 1, 0)[1] - proj(H, 0, 0)[1]);
      const ref = fids.map(([x, y]) => refineFid(G, proj(H, x, y), SHEET.fidS * 0.95 * pxPerMm, 0.6 * pxPerMm));
      // chỉ nhận khi các tâm tinh chỉnh không lệch quá 4 mm so với ước lượng
      ref.forEach((q, i) => { const e = proj(H, fids[i][0], fids[i][1]); if (Math.hypot(q[0] - e[0], q[1] - e[1]) > 4 * pxPerMm) ref[i] = e; });
      const H2 = homography(fids, ref);
      if (H2) H = H2;
    }
    const { canvas, R } = warp(G, H);
    const L = sheetLayout(n), idCols = gopt.idCols || 7;
    // dò lệch: khung MSSV/STT, khung mã đề, mỗi cột câu hỏi chia nửa trên / nửa dưới
    const shift = (arr, [dx, dy]) => arr.map((b) => ({ ...b, x: b.x + dx, y: b.y + dy }));
    const idB = L.id.filter((b) => b.c < idCols);
    const id = shift(idB, alignGroup(R, idB)), code = shift(L.code, alignGroup(R, L.code));
    const blocks = Math.ceil(L.n / L.per), qPos = [];
    for (let b = 0; b < blocks; b++) {
      const qs = L.q.filter((q) => q.b === b);
      const halves = qs.length > 6 ? [qs.slice(0, Math.ceil(qs.length / 2)), qs.slice(Math.ceil(qs.length / 2))] : [qs];
      for (const h of halves) {
        const off = alignGroup(R, h.flatMap((q) => q.opts));
        h.forEach((q) => { qPos[q.i] = shift(q.opts, off); });
      }
    }
    // v124: chuẩn hoá độ đậm theo chính phiếu này — mỗi phiếu/bút/máy scan có độ đậm khác nhau
    const rawQ = qPos.map((opts) => opts.map((b) => rawDark(R, b).d));
    const rawId = id.map((b) => rawDark(R, b).d), rawCode = code.map((b) => rawDark(R, b).d);
    // nền riêng cho từng chữ cái A/B/C/D và từng chữ số 0-9 (chữ in trong ô đậm nhạt khác nhau)
    const q30 = (a) => { if (!a.length) return 0; const t = a.slice().sort((x, y) => x - y); return t[Math.floor(t.length * 0.3)]; };
    const baseL = [0, 1, 2, 3].map((k) => q30(rawQ.map((r) => r[k])));
    const flatQ = rawQ.flatMap((r) => r.map((v, k) => v - baseL[k])), baseQ = med(baseL);
    const madQ = med(flatQ.map((v) => Math.abs(v))) || 2;
    const dig = [...id, ...code], rawD = [...rawId, ...rawCode];
    const baseDg = q30(rawD);
    const relD = rawD.map((v) => v - baseDg);
    const cand = [...flatQ, ...relD].filter((v) => v > Math.max(8 * madQ, 22));
    cand.sort((a, b) => a - b);
    let contrast = cand.length >= 3 ? cand[Math.floor(cand.length * 0.6)] : 90;
    contrast = Math.max(35, contrast);
    // bù sáng/tối cục bộ: trừ trung bình 2 ô nhạt nhất của cùng câu / cùng cột số
    const local = (z) => { const s = z.slice().sort((a, b) => a - b); const m = (s[0] + s[1]) / 2; return z.map((v) => v - Math.max(-0.25, Math.min(0.25, m))); };
    const zQ = rawQ.map((r) => local(r.map((v, k) => (v - baseL[k]) / contrast)));
    const zD = relD.map((v) => v / contrast);
    const zId = zD.slice(0, id.length), zCode = zD.slice(id.length);
    const readDigits = (arr, z, cols) => {
      let s = '', bad = [];
      for (let c = 0; c < cols; c++) {
        const sc = local(arr.map((b, i) => [b, z[i]]).filter(([b]) => b.c === c).sort((a, b) => a[0].d - b[0].d).map((v) => v[1]));
        const d = decide(sc);
        if (d.pick == null || d.state === 'unsure') { s += '?'; bad.push(c); } else s += String(d.pick);
      }
      return { value: s, bad };
    };
    const mssv = readDigits(id, zId, idCols), codeR = readDigits(code, zCode, 3);
    const answers = zQ.map((sc) => { const d = decide(sc); return { ...d, scores: sc.map((v) => Math.round(v * 100) / 100) }; });
    const adj = { id: id.map(({ c, d, x, y, r }) => ({ c, d, x, y, r })), code: code.map(({ c, d, x, y, r }) => ({ c, d, x, y, r })), q: qPos.map((o) => o.map(({ k, x, y, r }) => ({ k, x, y, r }))) };
    return { ok: true, rotated, mssv, code: codeR, answers, canvas, n, adj, calib: { baseQ: Math.round(baseQ), contrast: Math.round(contrast), noise: Math.round(madQ * 10) / 10 } };
  }
  return { grade, K, T_FILL, T_LOW };
})();

/* ===== Vẽ phiếu ra canvas + mô phỏng phiếu đã tô và scan (chỉ dùng cho demo) ===== */
export function svgToCanvas(svg, pxPerMm) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = Math.round(210 * pxPerMm); c.height = Math.round(297 * pxPerMm);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); res(c);
    };
    img.onerror = rej;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/* answersLetters: mảng chỉ số 0-3 | null | {multi:[..]} | {erased:from, to}; quirks: {light, upside, skew, blankCol} */
export function drawFilledSheet(base, s, rnd) {
  const k = base.width / 210, c = document.createElement('canvas'); c.width = base.width; c.height = base.height;
  const x = c.getContext('2d'); x.drawImage(base, 0, 0);
  const L = sheetLayout(s.n);
  const ink = s.quirks.light ? 'rgba(70,70,90,0.55)' : (s.pen ? 'rgba(20,30,110,0.93)' : 'rgba(28,28,34,0.9)');
  const blob = (b, color) => {
    x.save(); x.fillStyle = color || ink; x.beginPath();
    const jx = (rnd() - 0.5) * 0.5, jy = (rnd() - 0.5) * 0.5, rr = b.r * (0.86 + rnd() * 0.12);
    x.ellipse((b.x + jx) * k, (b.y + jy) * k, rr * k, rr * k * (0.9 + rnd() * 0.12), (rnd() - 0.5), 0, Math.PI * 2); x.fill(); x.restore();
  };
  // chữ viết tay
  x.save(); x.fillStyle = 'rgba(25,35,120,0.9)'; x.font = `${Math.round(4.4 * k)}px "Segoe Print", "Comic Sans MS", cursive`;
  x.fillText(s.name, 35 * k, 32.6 * k); x.font = `${Math.round(4 * k)}px "Segoe Print", "Comic Sans MS", cursive`;
  s.mssv.split('').forEach((d, i) => x.fillText(d, (22 + i * 6.2 - 1.3) * k, 62.4 * k));
  String(s.code).split('').forEach((d, i) => x.fillText(d, (77 + i * 6.2 - 1.3) * k, 62.4 * k));
  x.restore();
  s.mssv.split('').forEach((d, c2) => { if (s.quirks.blankCol === c2) return; blob(L.id.find((b) => b.c === c2 && b.d === +d)); });
  String(s.code).split('').forEach((d, c2) => blob(L.code.find((b) => b.c === c2 && b.d === +d)));
  s.marks.forEach((m, i) => {
    const q = L.q[i]; if (!q || m == null) return;
    if (typeof m === 'number') return blob(q.opts[m]);
    if (m.multi) return m.multi.forEach((kk) => blob(q.opts[kk]));
    if (m.erased != null) { blob(q.opts[m.erased], 'rgba(120,120,130,0.22)'); blob(q.opts[m.to]); }
  });
  return c;
}

export function fakeScan(sheet, s, rnd) {
  // giả lập máy scan 150 dpi: lệch, xoay nhẹ, nền nắp máy, nhiễu, độ sáng không đều
  const W = 1240, H = 1754, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#d9d9d4'; x.fillRect(0, 0, W, H);
  x.save();
  x.translate(W / 2 + (rnd() - 0.5) * 30, H / 2 + (rnd() - 0.5) * 30);
  let ang = (rnd() - 0.5) * 4 * Math.PI / 180; if (s.quirks.upside) ang += Math.PI;
  x.rotate(ang);
  if (s.quirks.skew) x.transform(1, 0.035, -0.03, 1, 0, 0);
  const sc = 0.95 + rnd() * 0.03;
  x.drawImage(sheet, -W * sc / 2, -H * sc / 2, W * sc, H * sc);
  x.restore();
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(60,50,30,${0.08 + rnd() * 0.1})`);
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const im = x.getImageData(0, 0, W, H), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const n = (rnd() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  x.putImageData(im, 0, 0);
  return c;
}

/* Tạo một lớp học mô phỏng: trả về [{student, truth, canvas}] */
export async function simulateClass(versions, bank, roster, EXAM, onProgress) {
  const n = EXAM.sheetN || versions[0]?.items.length || bank.length, rnd = mulberry32(77); // v111: n = số câu trên phiếu (có thể là phiếu chung 60 câu)
  const base = await svgToCanvas(sheetSVG(n, { course: EXAM.course, title: EXAM.title, className: EXAM.className, date: EXAM.date, idMode: EXAM.idMode }), 5.2);
  const hard = bank.map((_, i) => [3, 11, 17, 24, 38].includes(i) ? -0.35 : [0, 2, 26].includes(i) ? 0.15 : 0);
  const out = [];
  for (let si = 0; si < roster.length; si++) {
    const [mssv, name] = roster[si];
    const v = versions[si % versions.length];
    const ability = 0.42 + 0.5 * ((si * 37) % 24) / 23;
    const quirks = {};
    if (si === 4) quirks.light = true;
    if (si === 2) quirks.upside = true;
    if (si === 10) quirks.skew = true;
    if (si === 20) quirks.blankCol = 5;
    const marks = v.items.map((it, pos) => {
      const p = Math.max(0.05, Math.min(0.98, ability + hard[it.qi]));
      if (rnd() < p) return it.key;
      let w; do { w = Math.floor(rnd() * 4); } while (w === it.key); return w;
    });
    if (si === 8) { marks[6] = { multi: [0, 2] }; marks[19] = { multi: [1, 3] }; }
    if (si === 12) { marks[3] = { erased: (v.items[3].key + 1) % 4, to: v.items[3].key }; }
    if (si === 16) { marks[37] = null; marks[38] = null; marks[39] = null; }
    const s = { n, mssv: EXAM.idMode === 'stt' ? String(si + 1).padStart(3, '0') : mssv, realId: mssv, name, code: v.code, marks, quirks, pen: si % 3 === 0 };
    const sheet = drawFilledSheet(base, s, rnd);
    out.push({ s, canvas: fakeScan(sheet, s, rnd) });
    onProgress && onProgress(si + 1, roster.length);
    await new Promise((r) => setTimeout(r, 0));
  }
  return out;
}

/* ===== Dàn trang đề thi A4 (dùng cho xem trước, xuất PDF) ===== */
export const EXAM_CSS = `
.xp{width:210mm;height:297mm;background:#fff;color:#16161a;box-sizing:border-box;padding:14mm 16mm 12mm;display:flex;flex-direction:column;font-family:"Be Vietnam Pro",Inter,Arial,sans-serif;font-size:10pt;line-height:1.36;position:relative;overflow:hidden}
.xp *{box-sizing:border-box}
.xp-head{display:grid;grid-template-columns:1fr auto;gap:6mm;align-items:start;border-bottom:.5mm solid #16161a;padding-bottom:3mm;margin-bottom:3mm}
.xp-school{font-size:9pt;text-transform:uppercase;letter-spacing:.04em;color:#45454d}
.xp-title{font-size:14pt;font-weight:800;margin:1mm 0 .5mm;line-height:1.2}
.xp-sub{font-size:9.5pt;color:#45454d}
.xp-code{border:.45mm solid #16161a;border-radius:2mm;padding:2mm 4mm;text-align:center;min-width:30mm}
.xp-code small{display:block;font-size:8pt;letter-spacing:.08em;text-transform:uppercase;color:#45454d}
.xp-code b{font-size:20pt;font-family:"JetBrains Mono",ui-monospace,monospace;letter-spacing:.06em}
.xp-fill{display:flex;gap:8mm;font-size:9.5pt;margin-bottom:3mm}
.xp-fill span{flex:1;border-bottom:.25mm dotted #888;padding-bottom:1mm}
.xp-note{font-size:9pt;background:#f3f3f5;border-radius:1.5mm;padding:2mm 3mm;margin-bottom:3mm;color:#33333a}
.xp-body{flex:1;min-height:0;overflow:hidden}
.xp-q{break-inside:avoid;margin:0 0 2.6mm}
.xp-q p{margin:0 0 1mm;font-weight:600}
.xp-q p b{display:inline-block;min-width:11mm;margin-right:1mm}
.xp-o{display:grid;grid-template-columns:1fr 1fr;gap:.6mm 5mm;padding-left:9mm;font-weight:400}
.xp-o.long{grid-template-columns:1fr}
.xp-o.c4{grid-template-columns:repeat(4,1fr)}
.xp-o span b{font-weight:700;margin-right:1.5mm}
.xp-alt{display:block;font-style:italic;font-weight:400;color:#4a4a55}
.xp-q p.xp-alt{margin:-.6mm 0 1.2mm 12mm;font-weight:400}
.xp-o span .xp-alt{font-size:.9em;padding-left:5.2mm}
.xp-bi .xp-q{margin-bottom:3.2mm}
.xp-body.cols2{display:flex;gap:7mm}
.xp-col{flex:1 1 0;min-width:0;height:100%;overflow:hidden}
.xp-col+.xp-col{border-left:.25mm solid #d4d4da;padding-left:7mm;margin-left:-0mm}
.xp-body.cols2 .xp-o{padding-left:6mm}
.xp-body.cols2 .xp-q p.xp-alt{margin-left:10mm}
.xp-foot{display:flex;justify-content:space-between;font-size:8.5pt;color:#6a6a72;border-top:.25mm solid #ccc;padding-top:2mm;margin-top:2mm}
`;
export function ensureExamCss() {
  if (document.getElementById('exam-css')) return;
  const s = document.createElement('style'); s.id = 'exam-css'; s.textContent = EXAM_CSS; document.head.appendChild(s);
}
/* v108: ngôn ngữ đề — 'vi' | 'en' | 'en-vi' (Anh trên, Việt dưới) | 'vi-en'. Câu nào thiếu bản TA thì in tiếng Việt. */
export const EXAM_LANGS = [
  { k: 'vi', name: 'Tiếng Việt' }, { k: 'en-vi', name: 'Anh – Việt' }, { k: 'vi-en', name: 'Việt – Anh' }, { k: 'en', name: 'English' },
];
const has = (t) => !!(t && String(t).trim());
const hasEn = (q) => !!q && has(q.qe) && Array.isArray(q.oe) && q.oe.filter(has).length === 4;
const hasViQ = (q) => !!q && has(q.q) && Array.isArray(q.o) && q.o.filter(has).length === 4;
export function bankEnCount(bank) { return (bank || []).filter(hasEn).length; }
/* trả về [chính, phụ]; thiếu một bên thì chỉ in bên còn lại */
function pair(lang, vi, en) {
  vi = String(vi || '').trim(); en = String(en || '').trim();
  if (!en) return [vi, '']; if (!vi) return [en, ''];
  if (lang === 'vi') return [vi, '']; if (lang === 'en') return [en, ''];
  return lang === 'en-vi' ? [en, vi] : [vi, en];
}
/* Dựng các trang A4 của một mã đề vào container; trả về mảng phần tử .xp */
/* v114: trình bày đề — exam.print = { cols: 1|2, fs: cỡ chữ pt, ff: 'be'|'times'|'arial', margin: 'normal'|'narrow' } */
export const EXAM_FONTS = [
  { k: 'be', name: 'Be Vietnam Pro', css: '"Be Vietnam Pro",Inter,Arial,sans-serif' },
  { k: 'times', name: 'Times New Roman', css: '"Times New Roman",Times,serif' },
  { k: 'arial', name: 'Arial', css: 'Arial,Helvetica,sans-serif' },
];
export const EXAM_SIZES = [8, 8.5, 9, 9.5, 10, 11];
export function printOpts(exam) {
  const p = (exam && exam.print) || {};
  return { cols: p.cols === 2 ? 2 : 1, fs: EXAM_SIZES.includes(+p.fs) ? +p.fs : 10, ff: EXAM_FONTS.some((f) => f.k === p.ff) ? p.ff : 'be', margin: p.margin === 'narrow' ? 'narrow' : 'normal' };
}
/* v115: ghi chú đầu đề — GV tự sửa; {mã đề} được thay bằng mã đề, **chữ** in đậm. Để trống = không in khung ghi chú. */
export function defaultNote(lang, idMode) {
  const stt = idMode === 'stt';
  return lang === 'en'
    ? (stt ? 'Mark your answers on the **answer sheet**. Write your student ID, and fill in your number (STT) and test code {mã đề}. Hand in both the test and the answer sheet.'
      : 'Mark your answers on the **answer sheet**, filling in your student ID and test code {mã đề}. Hand in both the test and the answer sheet.')
    : (stt ? 'Tô đáp án vào **phiếu trả lời**. Ghi MSSV, tô đủ STT và mã đề {mã đề}. Nộp lại cả đề và phiếu.'
      : 'Tô đáp án vào **phiếu trả lời**, nhớ tô đủ MSSV và mã đề {mã đề}. Nộp lại cả đề và phiếu.');
}
export function buildExamPages(version, bank, exam, container) {
  ensureExamCss();
  container.innerHTML = '';
  const PO = printOpts(exam), two2 = PO.cols === 2;
  const fontCss = EXAM_FONTS.find((f) => f.k === PO.ff).css;
  const lang = exam.lang || 'vi', bi = lang === 'en-vi' || lang === 'vi-en', enFirst = lang === 'en' || lang === 'en-vi';
  const T = (vi, en) => (lang === 'vi' ? vi : lang === 'en' ? en : enFirst ? `${en} / ${vi}` : `${vi} / ${en}`);
  const P = (vi, en) => (enFirst ? en : vi); // dòng phụ đề: chỉ ngôn ngữ chính cho gọn
  const pages = [];
  const d = esc((exam.date || '').split('-').reverse().join('/'));
  const noteVi0 = exam.note != null ? exam.note : defaultNote('vi', exam.idMode), noteEn0 = exam.noteEn != null ? exam.noteEn : defaultNote('en', exam.idMode);
  const fmtNote = (t) => esc(String(t || '').trim()).replace(/\{\s*(mã đề|ma de|code)\s*\}/gi, `<b>${version.code}</b>`).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  const noteVi = fmtNote(noteVi0), noteEn = fmtNote(noteEn0) || noteVi;
  const note = lang === 'vi' ? noteVi : lang === 'en' ? noteEn : enFirst ? `${noteEn}${noteVi ? `<span class="xp-alt" style="margin-top:1mm">${noteVi}</span>` : ''}` : `${noteVi}${noteEn && noteEn !== noteVi ? `<span class="xp-alt" style="margin-top:1mm">${noteEn}</span>` : ''}`;
  const newPage = (first) => {
    const p = document.createElement('div'); p.className = 'xp' + (bi ? ' xp-bi' : '');
    p.style.fontSize = PO.fs + 'pt'; p.style.fontFamily = fontCss; p.style.lineHeight = PO.fs <= 9 ? '1.3' : '1.36';
    if (PO.margin === 'narrow') p.style.padding = '9mm 10mm 8mm';
    if (first) {
      p.innerHTML = `<div class="xp-head"><div>
        <div class="xp-title">${esc(exam.title)} · ${esc(exam.course)}</div>
        <div class="xp-sub">${P('Lớp', 'Class')} ${esc(exam.className)} · ${P('Thời gian', 'Time')} ${exam.minutes} ${P('phút', 'min')} · ${version.items.length} ${P('câu', 'questions')} · ${P('Ngày', 'Date')} ${d}</div></div>
        <div class="xp-code"><small>${lang === 'vi' ? 'Mã đề' : lang === 'en' ? 'Test code' : enFirst ? 'Test code · Mã đề' : 'Mã đề · Test code'}</small><b>${version.code}</b></div></div>
        <div class="xp-fill"><span>${T('Họ và tên', 'Full name')}:</span><span>${T('MSSV', 'Student ID')}:</span></div>
        ${note ? `<div class="xp-note">${note}</div>` : ''}`;
    }
    p.insertAdjacentHTML('beforeend', '<div class="xp-body"></div><div class="xp-foot"><span>' + T('Mã đề', 'Test code') + ' ' + version.code + '</span><span class="pg"></span></div>');
    container.appendChild(p); pages.push(p);
    const b = p.querySelector('.xp-body');
    if (!two2) return b;
    b.classList.add('cols2'); b.innerHTML = '<div class="xp-col"></div><div class="xp-col"></div>';
    return b;
  };
  // v114: 2 cột — điền cột trái đến đầy rồi sang cột phải, rồi sang trang mới
  let colIdx = 0;
  const target = (b) => (two2 ? b.children[colIdx] : b);
  const qWord = lang === 'vi' ? 'Câu' : enFirst ? 'Q' : 'Câu';
  let body = newPage(true);
  version.items.forEach((it, i) => {
    const q = bank[it.qi];
    const useEn = hasEn(q), useVi = hasViQ(q) || !useEn;
    const [qa, qb] = pair(lang, useVi ? q.q : '', useEn ? q.qe : '');
    const opts = it.perm.map((oi) => pair(lang, useVi ? q.o[oi] : '', useEn ? q.oe[oi] : ''));
    const mx = Math.max(...opts.map(([x, y]) => Math.max(String(x).length, String(y).length))), two = opts.some(([, y]) => y);
    const cls = two2 ? (mx > 24 ? ' long' : (!two && mx <= 6) ? ' c4' : '') : (mx > 40 ? ' long' : (!two && mx <= 16) ? ' c4' : '');
    const el = document.createElement('div'); el.className = 'xp-q';
    el.innerHTML = `<p><b>${qWord} ${i + 1}.</b>${esc(qa)}</p>${qb ? `<p class="xp-alt">${esc(qb)}</p>` : ''}<div class="xp-o${cls}">${opts.map(([x, y], k) => `<span><b>${LETTERS[k]}.</b>${esc(x)}${y ? `<span class="xp-alt">${esc(y)}</span>` : ''}</span>`).join('')}</div>`;
    let t = target(body); t.appendChild(el);
    if (t.scrollHeight > t.clientHeight + 1 && t.children.length > 1) {
      t.removeChild(el);
      if (two2 && colIdx === 0) colIdx = 1; else { body = newPage(false); colIdx = 0; }
      t = target(body); t.appendChild(el);
    }
  });
  pages.forEach((p, i) => { p.querySelector('.pg').textContent = `${T('Trang', 'Page')} ${i + 1}/${pages.length}`; });
  return pages;
}
