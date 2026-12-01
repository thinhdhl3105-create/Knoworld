// ---------------------------------------------------------------------------
// v82: MY HOME 3D — nhà búp bê isometric dựng từ đúng lưới ô của homeGame.js.
//   • Tường sau cao, tường trong/tường trước thấp để nhìn thấy cả 6 phòng (kiểu nhà búp bê).
//   • Mỗi món nội thất (ghế, bàn, kệ, khung ảnh, tủ cúp…) có mẫu 3D riêng, đổi màu theo màu chủ nhà chọn.
//   • Khung ảnh / giá vẽ / dây polaroid hiện ẢNH THẬT (Supabase bucket 'home') ngay trên tường.
//   • Khi khách bị khoá cửa: hiện mái nhà che nội thất (như bản pixel).
// createHome3D(iso, M) -> { shell(rooms, canHouse), items(list, ctx), ghost(...), ducks(list, t), roofOn(bool), dispose }
// ---------------------------------------------------------------------------

const WD = { a: '#a8774a', d: '#7a4e2c', l: '#bf8f5e', k: '#5c3a20' };
const FLOOR_COL = {
  wood: ['#c8956a', '#bd8a5f'], oak: ['#e6c493', '#dcb886'], darkwood: ['#7b5236', '#6f4a30'], tile: ['#eef3f4', '#d7e0e3'],
  marble: ['#f3f0ea', '#e3ded4'], lilac: ['#d3bfe9', '#c8b2e2'], pink: ['#f7c8d5', '#f0bacb'], tatami: ['#dcd29a', '#cfc489'], concrete: ['#bdbab4', '#b2afa9'],
};
const CHECK = { tile: 1, marble: 1 };

export function createHome3D(iso, M) {
  const THREE = iso.THREE;
  const { W, H, base, roomAt, K, isFace, DOORBELL } = M;
  const at = (x, y) => iso.at(x, y);
  const shade = M.shade;

  /* ---------------- đảo + mặt nước ---------------- */
  { // nền đất chỉ phủ phần đất liền (hàng 0..27), dưới là nước + cầu
    const landH = 28, cz = landH / 2 - H / 2;
    iso.box(0, -2.2, cz, W + 0.5, 1.6, landH + 0.5, '#c08a5a', { r: 0.35, cast: false });
    iso.box(0, -0.62, cz, W + 0.2, 0.3, landH + 0.2, '#a8764c', { r: 0.12, cast: false });
    const wm = new THREE.MeshStandardMaterial({ color: '#3fb6e0', roughness: 0.5 });
    const water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), wm); water.rotation.x = -Math.PI / 2; water.position.y = -1.0; water.receiveShadow = true; iso.scene.add(water);
    water.userData.noPick = true;
    if (iso.useWater) iso.useWater(water);
  }
  // cầu gỗ về Main City (ô PLANK) kéo dài ra ngoài mép
  { const w0 = at(19, 28), w1 = at(20, H - 1), x = (w0.x + w1.x) / 2, z0 = w0.z - 0.5, len = (H - 28) + 4, zc = z0 + len / 2;
    iso.box(x, -0.22, zc, 2.1, 0.2, len, '#c79a6a', { r: 0.05, cast: false });
    for (let i = 0; i < len / 0.6; i++) iso.box(x, -0.02, z0 + 0.3 + i * 0.6, 2.0, 0.02, 0.08, '#a97b4d', { r: 0, cast: false });
    for (const s of [-1, 1]) { iso.box(x + s * 1.0, -0.2, zc, 0.1, 0.62, len, '#8c6440', { r: 0.03 }); for (let i = 0; i < 4; i++) iso.cyl(x + s * 1.0, -1.05, z0 + 0.6 + i * (len / 4), 0.1, 1.1, '#7a5236', { seg: 8 }); }
  }
  // lối sang Temple Isle (hàng 23-24 ở mép phải) -> cầu ngắn
  { const a = at(39, 23), b = at(39, 24), x0 = a.x + 0.5, zc = (a.z + b.z) / 2;
    iso.box(x0 + 2, -0.22, zc, 4, 0.2, 2.1, '#c79a6a', { r: 0.05, cast: false });
    for (let i = 0; i < 6; i++) iso.box(x0 + 0.3 + i * 0.6, -0.02, zc, 0.08, 0.02, 2.0, '#a97b4d', { r: 0, cast: false });
    for (const s of [-1, 1]) iso.box(x0 + 2, -0.2, zc + s * 1.0, 4, 0.62, 0.1, '#8c6440', { r: 0.03 });
  }
  // cây quanh đảo (ngoài lưới) cho có không khí
  { const ring = [];
    for (let i = 0; i < 26; i++) { const t = i / 26; ring.push({ x: -W / 2 - 1.2 - (i % 2) * 0.6, z: -H / 2 + t * 28, s: 0.9 + (i % 3) * 0.15, kind: i % 3 ? 'round' : 'cone' }); }
    for (let i = 0; i < 22; i++) ring.push({ x: -W / 2 + 1 + i * 1.75, z: -H / 2 - 1.3 - (i % 2) * 0.5, s: 0.95 + (i % 3) * 0.15, kind: i % 2 ? 'cone' : 'round' });
    iso.forest(ring);
  }
  iso.freeze();

  /* ---------------- vỏ nhà: sàn + tường (dựng lại khi đổi sàn/tường) ---------------- */
  const shellG = new THREE.Group(); iso.scene.add(shellG);
  const WHITE = (r) => new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: Math.min(0.85, (r || 0.88) - 0.12) }); // v83
  const UNIT = new THREE.BoxGeometry(1, 1, 1);
  const dm = new THREE.Object3D(), tc = new THREE.Color();
  function instG(geo, mat, list, cast) {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((it, i) => { dm.position.set(it.x, it.y, it.z); dm.rotation.set(0, it.ry || 0, 0); dm.scale.set(it.sx, it.sy, it.sz); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, iso.vivid ? tc.copy(iso.vivid(it.c)) : tc.set(it.c)); });
    im.castShadow = cast !== false; im.receiveShadow = true; im.frustumCulled = false; shellG.add(im); return im;
  }
  function wallH(x, y) {
    if (y >= 20 || x >= 38) return 0.55;
    if (y <= 1 || x <= 1) return 2.7;
    if (y === 9 || y === 10) return 1.3;
    return 0.9;
  }
  function faceRoom(x, y) {
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]]) { const r = roomAt[y + dy] && roomAt[y + dy][x + dx]; if (r) return r; }
    return 'yard';
  }
  const wallTop = (x, y) => 0.08 + wallH(x, y);
  function shell(rooms, canHouse) {
    while (shellG.children.length) { const c = shellG.children.pop(); c.geometry && c.geometry !== UNIT && c.geometry.dispose(); c.material && c.material.dispose && c.material.dispose(); }
    const ground = [], walls = [], caps = [], hedges = [], posts = [], rails = [], tufts = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const b = base[y][x], w = at(x, y), j = M.hash(x, y, 3);
      if (b === K.WATER || b === K.PLANK) continue;
      if (b === K.GR || b === K.HEDGE || b === K.FENCE) { ground.push({ x: w.x, y: -0.3, z: w.z, sx: 1.002, sy: 0.6, sz: 1.002, c: ['#7cbf4f', '#74b84a', '#82c455'][(j * 3) | 0] }); if (b === K.GR && j < 0.1) tufts.push({ x: w.x, y: 0.05, z: w.z, sx: 0.16, sy: 0.08, sz: 0.16, c: '#7fbf4e' }); }
      else if (b === K.PATH) ground.push({ x: w.x, y: -0.27, z: w.z, sx: 0.96, sy: 0.6, sz: 0.96, c: j < 0.5 ? '#e6dfd2' : '#ddd5c6' });
      else if (b === K.FLOOR || b === K.DOOR) {
        const rm = b === K.DOOR ? M.doorAt[y][x].room : roomAt[y][x], f = (rooms[rm] && rooms[rm].floor) || 'wood', cols = FLOOR_COL[f] || FLOOR_COL.wood;
        const alt = CHECK[f] ? (x + y) % 2 : f === 'tatami' ? (x % 2) : ((y + (x % 3 === 0 ? 1 : 0)) % 2);
        ground.push({ x: w.x, y: -0.22, z: w.z, sx: 1.002, sy: 0.6, sz: 1.002, c: cols[alt] });
        const dr = b === K.DOOR && M.doorAt[y][x];
        if (dr && dr.front) { if (canHouse) ground.push({ x: w.x, y: 0.085, z: w.z, sx: 0.96, sy: 0.02, sz: 0.7, c: '#a6352e' }); else { walls.push({ x: w.x, y: 0.08 + 0.9, z: w.z, sx: 1.0, sy: 1.8, sz: 0.25, c: '#8a5c36' }); } }
      } else if (b === K.WALL) {
        const h = wallH(x, y), rm = faceRoom(x, y), col = rm === 'yard' ? '#efe6d8' : ((rooms[rm] && rooms[rm].wall) || '#efe3c4');
        ground.push({ x: w.x, y: -0.22, z: w.z, sx: 1.002, sy: 0.6, sz: 1.002, c: '#d9cbb6' });
        walls.push({ x: w.x, y: 0.08 + h / 2, z: w.z, sx: 1.0, sy: h, sz: 1.0, c: col });
        caps.push({ x: w.x, y: 0.08 + h + 0.04, z: w.z, sx: 1.04, sy: 0.08, sz: 1.04, c: h > 2 ? '#8f6a54' : '#c9b79c' });
      }
      if (b === K.HEDGE) hedges.push({ x: w.x, y: 0.42, z: w.z, sx: 0.98, sy: 0.84, sz: 0.98, c: (x + y) % 2 ? '#3d8c43' : '#4a9a4e' });
      if (b === K.FENCE) { posts.push({ x: w.x - 0.25, y: 0.38, z: w.z, sx: 0.1, sy: 0.76, sz: 0.1, c: '#ffffff' }); posts.push({ x: w.x + 0.25, y: 0.38, z: w.z, sx: 0.1, sy: 0.76, sz: 0.1, c: '#ffffff' }); rails.push({ x: w.x, y: 0.55, z: w.z, sx: 1.0, sy: 0.07, sz: 0.06, c: '#f1ece2' }); rails.push({ x: w.x, y: 0.28, z: w.z, sx: 1.0, sy: 0.07, sz: 0.06, c: '#f1ece2' }); }
    }
    instG(UNIT, WHITE(0.95), ground, false);
    instG(iso.rgeo(1, 1, 1, 0.04), WHITE(0.9), walls);
    instG(UNIT, WHITE(0.8), caps);
    instG(iso.rgeo(1, 1, 1, 0.22), WHITE(0.95), hedges);
    instG(UNIT, WHITE(0.7), posts); instG(UNIT, WHITE(0.7), rails);
    instG(iso.SPH, WHITE(0.95), tufts, false);
    // chuông cửa
    const bw = at(DOORBELL[0], DOORBELL[1]);
    const bell = new THREE.Mesh(iso.rgeo(0.3, 0.36, 0.1, 0.04), iso.mat('#5b4a6e')); bell.position.set(bw.x, 0.08 + 0.42, bw.z + 0.52); shellG.add(bell);
    const btn = new THREE.Mesh(iso.SPH, iso.lit('#ffd27a', '#ffe9a8')); btn.scale.setScalar(0.07); btn.position.set(bw.x, 0.08 + 0.45, bw.z + 0.58); shellG.add(btn);
    // bậc cửa trước
    const d0 = at(19, 21); const step = new THREE.Mesh(iso.rgeo(2.4, 0.1, 0.7, 0.03), iso.mat('#d6cbb8')); step.position.set(d0.x + 0.5, 0.03, d0.z - 0.1); step.receiveShadow = true; shellG.add(step);
  }

  /* ---------------- mái nhà (khi khách bị khoá cửa) ---------------- */
  const roofG = new THREE.Group(); roofG.visible = false; iso.scene.add(roofG);
  { const a = at(1, 0), b = at(38, 20), cx = (a.x + b.x) / 2, cz = (a.z + b.z) / 2, w = b.x - a.x + 1, d = b.z - a.z + 1;
    const rf = new THREE.Mesh(iso.cgeo(0.18 * 0.7071, 0.7071, 1, 4), iso.matF('#b5523b')); rf.rotation.y = Math.PI / 4; rf.castShadow = true;
    const g = new THREE.Group(); g.add(rf); g.scale.set(w + 0.8, 3.2, d + 0.8); g.position.set(cx, 2.9 + 1.6, cz); roofG.add(g);
    const sk = new THREE.Mesh(iso.rgeo(w + 0.2, 2.8, d + 0.2, 0.05), iso.mat('#efe6d8')); sk.position.set(cx, 0.08 + 1.4, cz); sk.castShadow = true; roofG.add(sk);
    const ch = new THREE.Mesh(iso.rgeo(1.2, 1.6, 1.2, 0.08), iso.mat('#857266')); ch.position.set(cx + w / 4, 5.4, cz - d / 5); ch.castShadow = true; roofG.add(ch);
    const door = new THREE.Mesh(iso.rgeo(2.0, 2.0, 0.12, 0.05), iso.mat('#8a5c36')); const dw = at(19, 20); door.position.set(dw.x + 0.5, 1.08, dw.z + 0.5); roofG.add(door);
    for (let i = 0; i < 6; i++) { const wn = new THREE.Mesh(iso.rgeo(1.4, 1.0, 0.08, 0.03), iso.lit('#bfe0f0', '#ffd98a')); wn.position.set(a.x + 3 + i * 6.4 - (i > 2 ? 2 : 0), 1.6, b.z + 0.55); if (Math.abs(wn.position.x - door.position.x) > 1.5) roofG.add(wn); }
  }

  /* ---------------- nội thất 3D ---------------- */
  const B = {}; // builders: (g, it, c, w, d, x) — gốc toạ độ: tâm ô sàn, mặt sàn y=0, mặt trước hướng +z
  const P = (g) => ({ p: g });
  const box = (g, x, y, z, w, h, d, c, r) => iso.box(x, y, z, w, h, d, c, { p: g, r: r == null ? 0.05 : r });
  const cyl = (g, x, y, z, r, h, c, o) => iso.cyl(x, y, z, r, h, c, Object.assign({ p: g }, o || {}));
  const ball = (g, x, y, z, r, c, o) => iso.ball(x, y, z, r, c, Object.assign({ p: g }, o || {}));
  const legs4 = (g, w, d, h, c) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, sx * (w / 2 - 0.08), 0, sz * (d / 2 - 0.08), 0.04, h, c, { seg: 6 }); };
  B.chair = (g, it, c) => { legs4(g, 0.62, 0.6, 0.42, WD.d); box(g, 0, 0.4, 0.03, 0.66, 0.08, 0.62, WD.a); box(g, 0, 0.48, 0.05, 0.56, 0.07, 0.5, c, 0.03); box(g, 0, 0.48, -0.28, 0.66, 0.62, 0.08, WD.k); };
  B.armchair = (g, it, c) => { box(g, 0, 0, 0.02, 0.88, 0.42, 0.82, shade(c, -0.15), 0.12); box(g, 0, 0.42, 0.06, 0.62, 0.12, 0.62, c, 0.06); box(g, 0, 0.35, -0.32, 0.88, 0.62, 0.22, c, 0.1); for (const s of [-1, 1]) box(g, s * 0.38, 0.35, 0.04, 0.16, 0.25, 0.78, c, 0.07); };
  const sofa = (n) => (g, it, c, w) => { const W2 = w - 0.1; box(g, 0, 0, 0.02, W2, 0.4, 0.84, shade(c, -0.18), 0.12); box(g, 0, 0.32, -0.32, W2, 0.66, 0.22, c, 0.12); for (const s of [-1, 1]) box(g, s * (W2 / 2 - 0.09), 0.32, 0.04, 0.18, 0.3, 0.8, c, 0.08); const sw = (W2 - 0.4) / n; for (let i = 0; i < n; i++) box(g, -W2 / 2 + 0.2 + sw * (i + 0.5), 0.38, 0.08, sw - 0.04, 0.13, 0.6, shade(c, 0.12), 0.06); };
  B.sofa2 = sofa(2); B.sofa3 = sofa(3);
  B.stool = (g, it, c) => { for (const a of [0, 2.1, 4.2]) { const l = cyl(g, Math.cos(a) * 0.15, 0, Math.sin(a) * 0.15, 0.03, 0.45, WD.k, { seg: 6 }); l.rotation.z = Math.cos(a) * 0.12; } cyl(g, 0, 0.42, 0, 0.27, 0.1, c, { seg: 18 }); };
  B.office = (g, it, c) => { for (let i = 0; i < 5; i++) { const a = i * 1.256; box(g, Math.cos(a) * 0.18, 0.02, Math.sin(a) * 0.18, 0.3, 0.05, 0.06, '#22212b', 0.02).rotation.y = -a; } cyl(g, 0, 0, 0, 0.04, 0.42, '#3b3a48', { seg: 8 }); box(g, 0, 0.42, 0.04, 0.6, 0.1, 0.58, c, 0.05); box(g, 0, 0.5, -0.27, 0.56, 0.72, 0.1, shade(c, -0.1), 0.06); };
  B.beanbag = (g, it, c) => { ball(g, 0, 0.24, 0, 0.42, c, { sy: 0.62 }); ball(g, 0, 0.42, -0.2, 0.3, shade(c, -0.08), { sy: 0.8 }); };
  B.bench_out = (g, it, c, w) => { for (const s of [-1, 1]) box(g, s * (w / 2 - 0.25), 0, 0, 0.08, 0.42, 0.55, '#3b3350', 0.02); for (let i = 0; i < 3; i++) box(g, 0, 0.42, -0.18 + i * 0.18, w - 0.2, 0.05, 0.15, WD.a, 0.02); for (let i = 0; i < 2; i++) box(g, 0, 0.6 + i * 0.18, -0.28, w - 0.2, 0.12, 0.05, WD.a, 0.02); };
  B.coffee = (g, it, c, w) => { legs4(g, w - 0.4, 0.7, 0.3, WD.k); box(g, 0, 0.3, 0, w - 0.3, 0.08, 0.78, WD.a); cyl(g, -0.4, 0.38, 0.05, 0.08, 0.1, '#f1ece2', { seg: 10 }); box(g, 0.35, 0.38, 0, 0.36, 0.06, 0.26, '#c8553d', 0.02); };
  B.dining = (g, it, c, w, d) => { legs4(g, w - 0.4, d - 0.4, 0.66, WD.k); box(g, 0, 0.66, 0, w - 0.2, 0.08, d - 0.25, WD.a); box(g, 0, 0.745, 0, 0.6, 0.01, d - 0.3, c, 0); for (const [x, z] of [[-0.9, -0.45], [-0.9, 0.45], [0.9, -0.45], [0.9, 0.45]]) cyl(g, x, 0.745, z, 0.17, 0.02, '#ffffff', { seg: 16 }); cyl(g, 0, 0.745, 0, 0.07, 0.25, '#7ee8ff', { seg: 10 }); ball(g, 0, 1.05, 0, 0.12, '#f08fa8'); };
  B.desk = (g, it, c, w) => { box(g, -w / 2 + 0.25, 0, 0, 0.12, 0.72, 0.8, WD.d); box(g, w / 2 - 0.45, 0, 0, 0.6, 0.72, 0.8, WD.d); box(g, 0, 0.72, 0, w - 0.1, 0.07, 0.86, '#c9a06e', 0.03); box(g, -0.2, 0.79, 0.15, 0.6, 0.03, 0.38, '#c4c7cf', 0.01); box(g, -0.2, 0.82, -0.22, 0.7, 0.48, 0.04, '#2b2a35', 0.02); const s = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.4), iso.lit('#5aaee3', '#8fd3ff')); s.position.set(-0.2, 1.06, -0.195); g.add(s); cyl(g, 0.55, 0.79, -0.1, 0.07, 0.32, '#3b3350', { seg: 8 }); cyl(g, 0.55, 1.11, -0.1, 0.13, 0.12, '#ffd27a', { r2: 0.06, seg: 12 }); };
  B.round = (g, it, c) => { cyl(g, 0, 0, 0, 0.22, 0.04, WD.k, { seg: 14 }); cyl(g, 0, 0, 0, 0.05, 0.66, WD.k, { seg: 8 }); cyl(g, 0, 0.66, 0, 0.42, 0.06, WD.a, { seg: 20 }); cyl(g, 0, 0.72, 0, 0.06, 0.22, '#7ee8ff', { seg: 10 }); ball(g, 0, 0.98, 0, 0.1, '#f08fa8'); };
  B.nightstand = (g, it, c) => { box(g, 0, 0, 0, 0.7, 0.6, 0.62, WD.a); box(g, 0, 0.12, 0.32, 0.58, 0.18, 0.02, WD.l, 0.01); box(g, 0, 0.36, 0.32, 0.58, 0.18, 0.02, WD.l, 0.01); cyl(g, 0, 0.6, 0, 0.05, 0.25, '#3b3350', { seg: 8 }); const sh = cyl(g, 0, 0.82, 0, 0.12, 0.2, iso.lit('#ffe3a3', '#fff1c4'), { r2: 0.18, seg: 12 }); sh.castShadow = false; };
  B.counter = (g, it, c, w) => { box(g, 0, 0, 0, w - 0.05, 0.86, 0.8, '#f1ece2'); for (let i = -1; i <= 1; i++) box(g, i, 0.12, 0.41, 0.9, 0.6, 0.02, '#e6e0d4', 0.01); box(g, 0, 0.86, 0, w, 0.06, 0.86, '#d9d6cf', 0.02); box(g, -0.8, 0.86, 0.02, 0.7, 0.04, 0.5, '#9aa3ad', 0.03); cyl(g, -0.8, 0.88, -0.3, 0.03, 0.3, '#8f969c', { seg: 6 }); box(g, 0.75, 0.86, 0, 0.9, 0.03, 0.6, '#2b2a33', 0.01); cyl(g, 0.6, 0.9, 0.05, 0.16, 0.16, '#c8553d', { seg: 14 }); };
  B.fridge = (g, it, c) => { box(g, 0, 0, -0.05, 0.82, 1.9, 0.72, '#e8ecef', 0.08); box(g, 0, 1.18, 0.32, 0.8, 0.02, 0.02, '#b4bcc2', 0); box(g, 0.3, 1.35, 0.33, 0.04, 0.3, 0.04, '#8f969c', 0.01); box(g, 0.3, 0.6, 0.33, 0.04, 0.4, 0.04, '#8f969c', 0.01); box(g, -0.15, 1.5, 0.32, 0.12, 0.12, 0.02, '#c8553d', 0.01); };
  // thành tích nhỏ 3D
  function award(g, kind, x, y, z, s = 1) {
    const GD = '#f2c14e';
    const a = new THREE.Group(); a.position.set(x, y, z); a.scale.setScalar(s); g.add(a);
    if (kind === 'medal') { box(a, -0.05, 0.12, 0, 0.06, 0.16, 0.02, '#d9534f', 0); box(a, 0.05, 0.12, 0, 0.06, 0.16, 0.02, '#3d5a80', 0); const m = cyl(a, 0, 0, 0, 0.09, 0.03, GD, { seg: 16 }); m.rotation.x = Math.PI / 2; m.position.set(0, 0.07, 0.02); }
    else if (kind === 'plaque') { box(a, 0, 0, 0, 0.22, 0.28, 0.05, '#5c3a20', 0.02); box(a, 0, 0.12, 0.03, 0.15, 0.1, 0.01, GD, 0); }
    else if (kind === 'star') { cyl(a, 0, 0, 0, 0.07, 0.06, '#7a5a24', { seg: 10 }); ball(a, 0, 0.2, 0, 0.12, GD, { lumpy: true }); }
    else if (kind === 'cert') { box(a, 0, 0, 0, 0.26, 0.2, 0.03, '#fbf6ea', 0.01); cyl(a, 0, 0.06, 0.02, 0.03, 0.01, '#c8553d', { seg: 8 }).rotation.x = Math.PI / 2; }
    else if (kind === 'book') { box(a, 0, 0, 0, 0.2, 0.28, 0.06, '#3d5a80', 0.02); }
    else { cyl(a, 0, 0, 0, 0.08, 0.05, '#7a5a24', { seg: 10 }); cyl(a, 0, 0.05, 0, 0.025, 0.08, GD, { seg: 8 }); cyl(a, 0, 0.13, 0, 0.1, 0.14, GD, { r2: 0.05, seg: 14 }); for (const sd of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.012, 6, 12), iso.mat(GD)); h.position.set(sd * 0.11, 0.21, 0); h.rotation.y = Math.PI / 2; a.add(h); } }
    return a;
  }
  B.trophy = (g, it, c, w) => {
    box(g, 0, 0, -0.05, w - 0.1, 1.85, 0.62, WD.a, 0.04); box(g, 0, 0.12, 0.27, w - 0.3, 1.6, 0.02, '#2e2a3a', 0.01);
    const glass = new THREE.Mesh(iso.rgeo(w - 0.3, 1.1, 0.02, 0.005), new THREE.MeshStandardMaterial({ color: '#bfe6f7', transparent: true, opacity: 0.28, roughness: 0.1 })); glass.position.set(0, 1.1, 0.29); g.add(glass);
    for (const yy of [0.6, 1.05]) box(g, 0, yy, 0.05, w - 0.3, 0.04, 0.42, WD.l, 0.01);
    const sl = [[0, 1.1], [-0.4, 0.64], [0.4, 0.64]]; (it.c || []).slice(0, 3).forEach((a, i) => award(g, a.kind, sl[i][0], sl[i][1], 0.05, 1.3));
    box(g, 0, 0.12, 0.28, w - 0.3, 0.4, 0.02, WD.l, 0.01);
  };
  B.pedestal = (g, it) => { box(g, 0, 0, 0, 0.7, 0.1, 0.7, '#d6cdb9', 0.03); box(g, 0, 0.1, 0, 0.5, 0.75, 0.5, '#efe9dc', 0.04); box(g, 0, 0.85, 0, 0.66, 0.08, 0.66, '#f7f2e8', 0.03); const a = (it.c || [])[0]; if (a) award(g, a.kind, 0, 0.93, 0, 1.6); };
  B.bookshelf = (g, it, c, w) => {
    box(g, 0, 0, -0.1, w - 0.1, 1.9, 0.5, WD.d, 0.04); box(g, 0, 0.06, 0.13, w - 0.26, 1.76, 0.05, '#3a2a1e', 0.01);
    const cols = ['#c8553d', '#3d5a80', '#6a994e', '#e0a32e', '#7b5ea7', '#e8dcc0', '#f08fa8'];
    for (let r = 0; r < 3; r++) { box(g, 0, 0.08 + r * 0.6, 0.1, w - 0.22, 0.04, 0.36, WD.l, 0.01); let x = -w / 2 + 0.2; let k = 0; while (x < w / 2 - 0.25) { const bw = 0.08 + M.hash(k, r, it.x) * 0.06, bh = 0.32 + M.hash(r, k, 3) * 0.16; box(g, x + bw / 2, 0.12 + r * 0.6, 0.12, bw, bh, 0.28, cols[(M.hash(k, r, 7) * 7) | 0], 0.01); x += bw + 0.015; k++; } }
  };
  // khung ảnh: dán ảnh thật lên mặt phẳng
  // ảnh khác domain mà không có CORS sẽ làm hỏng WebGL -> kiểm tra trước, lỗi thì để khung trống
  function okImg(im) {
    if (im._ok3d != null) return im._ok3d;
    try { const c = document.createElement('canvas'); c.width = c.height = 1; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 1, 1); x.getImageData(0, 0, 1, 1); im._ok3d = true; } catch (e) { im._ok3d = false; }
    return im._ok3d;
  }
  function photo(g, src, x, y, z, w, h, basic) {
    const im = src && M.getImg(src); let m;
    if (im && (im.naturalWidth || im.width) && okImg(im)) {
      try {
        const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
        const tex = new THREE.Texture(im); tex.needsUpdate = true; tex.anisotropy = 4;
        const k = Math.max(w / iw, h / ih), sw = w / k / iw, sh = h / k / ih; // cắt giữa (object-fit: cover)
        tex.repeat.set(sw, sh); tex.offset.set((1 - sw) / 2, (1 - sh) / 2);
        if (src.startsWith('sample:')) { tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; }
        m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
        m.userData.tex = tex;
      } catch (e) { m = null; }
    }
    if (!m) m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), iso.mat('#d8d3c8'));
    m.position.set(x, y, z + 0.012); g.add(m); return m;
  }
  const ph = (it, i) => (it.c || [])[i] && it.c[i].img;
  B.frame_s = (g, it, c) => { box(g, 0, -0.38, 0.02, 0.78, 0.78, 0.06, c, 0.02); box(g, 0, -0.34, 0.05, 0.66, 0.7, 0.02, '#f1ece2', 0); photo(g, ph(it, 0), 0, 0.01, 0.065, 0.58, 0.58); };
  B.frame_l = (g, it, c) => { box(g, 0, -0.45, 0.02, 1.7, 0.92, 0.07, c, 0.02); box(g, 0, -0.4, 0.055, 1.56, 0.82, 0.02, '#f1ece2', 0); photo(g, ph(it, 0), 0, 0.01, 0.07, 1.4, 0.68); };
  B.photowall = (g, it) => { const ln = cyl(g, 0, 0.32, 0.04, 0.008, 2.6, '#8a7a66', { seg: 4 }); ln.rotation.z = Math.PI / 2; ln.position.y = 0.36; for (let i = 0; i < 3; i++) { const x = -0.9 + i * 0.9, r = (i - 1) * 0.08; const f = new THREE.Group(); f.position.set(x, 0.05, 0.05); f.rotation.z = r; g.add(f); box(f, 0, -0.3, 0, 0.6, 0.66, 0.02, '#fbf8f1', 0.01); photo(f, ph(it, i), 0, 0.06, 0.015, 0.5, 0.42); box(f, 0, 0.28, 0.02, 0.06, 0.08, 0.02, '#c99a3a', 0); } };
  B.easel = (g, it) => { for (const s of [-1, 1]) { const l = cyl(g, s * 0.25, 0, 0.08, 0.03, 1.5, WD.d, { seg: 6 }); l.rotation.z = -s * 0.15; } const bk = cyl(g, 0, 0, -0.25, 0.03, 1.4, WD.k, { seg: 6 }); bk.rotation.x = 0.3; box(g, 0, 0.5, 0.12, 0.8, 0.05, 0.12, WD.d, 0.01); const cv = new THREE.Group(); cv.position.set(0, 0.92, 0.1); cv.rotation.x = -0.15; g.add(cv); box(cv, 0, -0.38, 0, 0.82, 0.78, 0.05, '#fbf6ea', 0.02); photo(cv, ph(it, 0), 0, 0.01, 0.03, 0.72, 0.68); };
  B.cert = (g, it) => { box(g, 0, -0.42, 0.02, 0.66, 0.84, 0.06, WD.k, 0.02); box(g, 0, -0.38, 0.055, 0.56, 0.76, 0.01, '#fbf6ea', 0); const s = ph(it, 0); if (s) photo(g, s, 0, -0.02, 0.065, 0.5, 0.6); else { box(g, 0, 0.18, 0.06, 0.4, 0.04, 0.01, '#c8553d', 0); for (let i = 0; i < 3; i++) box(g, 0, -0.02 - i * 0.1, 0.06, 0.36, 0.025, 0.01, '#c9c1ae', 0); cyl(g, 0.12, -0.3, 0.07, 0.07, 0.01, '#e0a830', { seg: 12 }).rotation.x = Math.PI / 2; } };
  B.album = (g, it) => { cyl(g, 0, 0, 0, 0.2, 0.04, WD.k, { seg: 12 }); cyl(g, 0, 0, 0, 0.05, 0.6, WD.k, { seg: 8 }); box(g, 0, 0.6, 0, 0.8, 0.05, 0.6, WD.a, 0.02); const b = new THREE.Group(); b.position.set(0, 0.66, 0); b.rotation.x = -0.25; g.add(b); box(b, 0, 0, 0, 0.6, 0.05, 0.42, '#8a2f3a', 0.02); box(b, -0.14, 0.05, 0, 0.26, 0.02, 0.36, '#fbf8f1', 0.005); box(b, 0.14, 0.05, 0, 0.26, 0.02, 0.36, '#fbf8f1', 0.005); };
  B.plant = (g) => { cyl(g, 0, 0, 0, 0.18, 0.36, '#c8693d', { r2: 0.24, seg: 14 }); for (const [x, y, z, r] of [[0, 0.62, 0, 0.24], [-0.15, 0.5, 0.05, 0.18], [0.15, 0.52, -0.05, 0.19], [0, 0.48, 0.16, 0.16]]) ball(g, x, y, z, r, '#4f9e48'); };
  B.monstera = (g) => { cyl(g, 0, 0, 0, 0.22, 0.45, '#ece5d6', { r2: 0.27, seg: 14 }); for (let i = 0; i < 7; i++) { const a = i * 0.9, h = 0.7 + (i % 3) * 0.3; const st = cyl(g, Math.cos(a) * 0.12, 0.4, Math.sin(a) * 0.12, 0.02, h, '#3a6b33', { seg: 5 }); st.rotation.z = Math.cos(a) * 0.35; st.rotation.x = -Math.sin(a) * 0.35; ball(g, Math.cos(a) * 0.38, 0.4 + h, Math.sin(a) * 0.38, 0.24, i % 2 ? '#2f7536' : '#3d8c43', { sy: 0.35 }); } };
  B.lamp = (g, it, c) => { cyl(g, 0, 0, 0, 0.16, 0.05, '#3b3350', { seg: 12 }); cyl(g, 0, 0, 0, 0.025, 1.4, '#3b3350', { seg: 6 }); const sh = cyl(g, 0, 1.3, 0, 0.26, 0.32, c, { r2: 0.12, seg: 16 }); const bulb = ball(g, 0, 1.33, 0, 0.08, iso.lit('#fff3c4', '#ffffff')); bulb.castShadow = false; sh.castShadow = true; };
  B.rug = (g, it, c, w, d) => { box(g, 0, 0, 0, w - 0.1, 0.02, d - 0.1, shade(c, -0.25), 0.01).castShadow = false; box(g, 0, 0.02, 0, w - 0.3, 0.01, d - 0.3, c, 0).castShadow = false; box(g, 0, 0.03, 0, w - 0.6, 0.004, d - 0.6, shade(c, 0.2), 0).castShadow = false; };
  B.rugr = (g, it, c, w) => { cyl(g, 0, 0, 0, w / 2 - 0.05, 0.02, shade(c, -0.25), { seg: 32 }).castShadow = false; cyl(g, 0, 0.02, 0, w / 2 - 0.22, 0.01, c, { seg: 32 }).castShadow = false; cyl(g, 0, 0.03, 0, w / 2 - 0.5, 0.004, shade(c, 0.25), { seg: 32 }).castShadow = false; };
  B.tv = (g) => { box(g, 0, -0.55, 0.03, 1.7, 0.95, 0.07, '#1d1c24', 0.03); const s = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 0.84), iso.lit('#3d6aa8', '#6fa8ff')); s.position.set(0, -0.075, 0.07); g.add(s); };
  B.clock = (g) => { const f = cyl(g, 0, 0, 0.03, 0.27, 0.05, '#3b3350', { seg: 24 }); f.rotation.x = Math.PI / 2; f.position.set(0, -0.05, 0.04); const fc = cyl(g, 0, 0, 0.07, 0.23, 0.01, '#fbf8f1', { seg: 24 }); fc.rotation.x = Math.PI / 2; fc.position.set(0, -0.05, 0.075); box(g, 0, -0.05, 0.085, 0.025, 0.16, 0.01, '#3b3350', 0); box(g, 0.05, -0.05, 0.088, 0.12, 0.02, 0.01, '#c8553d', 0); };
  B.window = (g, it, c) => { box(g, 0, -0.55, 0.01, 1.6, 1.0, 0.06, '#f1ece2', 0.02); const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.82), iso.lit('#9fd3f0', '#ffd98a')); gl.position.set(0, -0.05, 0.045); g.add(gl); box(g, 0, -0.55, 0.06, 0.04, 1.0, 0.02, '#f1ece2', 0); for (const s of [-1, 1]) box(g, s * 0.68, -0.7, 0.09, 0.32, 1.18, 0.05, c, 0.03); box(g, 0, 0.42, 0.08, 1.8, 0.05, 0.05, WD.k, 0.01); };
  B.bed = (g, it, c, w, d) => { box(g, 0, 0, 0, w - 0.05, 0.35, d - 0.05, WD.d, 0.06); box(g, 0, 0, -d / 2 + 0.12, w - 0.05, 1.0, 0.18, WD.k, 0.06); box(g, 0, 0.35, 0.05, w - 0.2, 0.22, d - 0.4, '#f7f3ea', 0.08); box(g, 0, 0.5, 0.45, w - 0.15, 0.14, d - 1.05, c, 0.07); box(g, 0, 0.56, -0.2, w - 0.15, 0.06, 0.22, shade(c, 0.25), 0.03); for (const s of [-1, 1]) box(g, s * 0.42, 0.56, -d / 2 + 0.5, 0.7, 0.16, 0.42, '#ffffff', 0.08); };
  B.piano = (g) => { box(g, 0, 0, -0.1, 1.85, 1.2, 0.55, '#1d1c24', 0.04); box(g, 0, 0.66, 0.24, 1.8, 0.06, 0.28, '#f7f3ea', 0.01); for (let i = 0; i < 12; i++) box(g, -0.8 + i * 0.15, 0.72, 0.18, 0.06, 0.03, 0.15, '#22212b', 0); box(g, 0, 0.8, 0.14, 0.4, 0.3, 0.02, '#fbf6ea', 0.01); };
  B.aquarium = (g) => { box(g, 0, 0, 0, 1.85, 0.55, 0.62, WD.d, 0.04); const t = new THREE.Mesh(iso.rgeo(1.8, 0.75, 0.6, 0.02), new THREE.MeshStandardMaterial({ color: '#4fb6e8', transparent: true, opacity: 0.45, roughness: 0.1 })); t.position.set(0, 0.93, 0); g.add(t); box(g, 0, 0.56, 0, 1.7, 0.08, 0.5, '#e8d6a0', 0.02); for (let i = 0; i < 4; i++) ball(g, -0.6 + i * 0.4, 0.85 + (i % 2) * 0.15, 0, 0.06, i % 2 ? '#ff8a3d' : '#ffd166', { sx: 1.5 }); ball(g, 0.6, 0.7, 0.05, 0.1, '#3d8c43', { sy: 2 }); };
  B.catbed = (g, it, c) => { cyl(g, 0, 0, 0, 0.42, 0.18, shade(c, -0.2), { seg: 20 }); cyl(g, 0, 0.04, 0, 0.34, 0.16, c, { seg: 20 }); const cat = iso.cat(); cat.scale.setScalar(0.62); cat.position.set(-0.05, 0.12, 0); g.add(cat); };
  B.tree = (g) => { cyl(g, 0, 0, 0, 0.13, 1.0, '#7b4a2a', { r2: 0.09, seg: 8 }); ball(g, 0, 1.45, 0, 0.72, '#3d8c43'); ball(g, 0.3, 1.8, -0.15, 0.45, '#66b85c'); };
  B.flowers = (g) => { box(g, 0, 0, 0, 0.85, 0.26, 0.6, WD.a, 0.04); box(g, 0, 0.26, 0, 0.75, 0.02, 0.5, '#5c3a20', 0); const cols = ['#ffffff', '#ffd34d', '#ff9fc0', '#c6bfff', '#ff8a80']; for (let i = 0; i < 6; i++) { cyl(g, -0.3 + i * 0.12, 0.26, (i % 2) * 0.15 - 0.07, 0.015, 0.22, '#3d8c43', { seg: 4 }); ball(g, -0.3 + i * 0.12, 0.5, (i % 2) * 0.15 - 0.07, 0.07, cols[i % 5]); } };
  B.lantern = (g) => { box(g, 0, 0, 0, 0.5, 0.15, 0.5, '#b6a98f', 0.04); cyl(g, 0, 0.15, 0, 0.1, 0.5, '#cfc6b4', { seg: 8 }); box(g, 0, 0.65, 0, 0.5, 0.4, 0.5, '#cfc6b4', 0.05); box(g, 0, 0.72, 0, 0.52, 0.24, 0.3, iso.lit('#efe3c0', '#ffd98a'), 0.02); const r = cyl(g, 0, 1.05, 0, 0.42, 0.25, '#9a8f79', { r2: 0.08, seg: 4 }); r.rotation.y = Math.PI / 4; };
  B.mailbox = (g, it, c) => { cyl(g, 0, 0, 0, 0.04, 0.85, WD.d, { seg: 6 }); box(g, 0, 0.82, 0, 0.32, 0.3, 0.5, c, 0.1); box(g, 0.18, 0.9, 0.1, 0.02, 0.3, 0.06, '#ffd27a', 0); };
  B.sign = (g) => { for (const s of [-1, 1]) cyl(g, s * 0.32, 0, 0, 0.04, 1.0, '#6b4a2a', { seg: 6 }); box(g, 0, 0.55, 0.02, 0.9, 0.5, 0.06, '#8a5c36', 0.03); const t = iso.plaque(M.houseName ? M.houseName() : 'Nhà của Thịnh', 0, 0.8, 0.06, 0.8, 0.4, { p: g, bg: '#e9d3a8', fg: '#5a3a20', border: '#8a5c36', size: 0.42 }); t.userData.keep = true; };

  const glowTypes = { lamp: [0, 1.3, 0, '#ffd98a'], lantern: [0, 0.8, 0, '#ffd98a'], aquarium: [0, 0.9, 0, '#7ee8ff'], nightstand: [0, 0.9, 0, '#ffd98a'] };
  // dựng 1 món -> Group đặt đúng chỗ
  function buildItem(it, d, color, fw, fh) {
    const g = new THREE.Group(), b = B[it.type];
    const inner = new THREE.Group(); g.add(inner);
    if (b) b(inner, it, color, d.w, d.h, it.x); else iso.box(0, 0, 0, d.w - 0.2, 0.5, d.h - 0.2, color, { p: inner });
    if (d.rot) inner.rotation.y = [0, -Math.PI / 2, Math.PI, Math.PI / 2][(it.dir | 0) % 4];
    const gl = glowTypes[it.type]; if (gl) { const s = iso.glow(0, 0, 0, 1.4, gl[3]); iso.dyn.remove(s); s.position.set(gl[0], gl[1], gl[2]); g.add(s); if (it.type !== 'nightstand') { const pl = iso.pool(0, 0, 1.6, gl[3]); iso.dyn.remove(pl); pl.position.set(0, 0.02, 0); g.add(pl); } }
    return g;
  }
  function place(g, it, x, y, d, fw, fh) {
    if (d.wall) { const w = at(x, y), h = wallH(x, y); g.position.set(w.x + (fw - 1) / 2, 0.08 + (h > 2 ? 1.6 : h - 0.5), w.z + 0.5); }
    else { const w = at(x, y); g.position.set(w.x + (fw - 1) / 2, 0.08, w.z + (fh - 1) / 2); }
  }
  const itemsG = new THREE.Group(); iso.scene.add(itemsG);
  const cache = new Map();
  const disposeTree = (g) => g.traverse((o) => { if (o.userData && o.userData.tex) o.userData.tex.dispose(); if (o.isMesh && o.material && o.material.map && !o.material.map.isCanvasTexture) o.material.map.dispose(); });
  // list: [{ it, x, y, visible }]
  function items(list, ctx) {
    const seen = new Set();
    for (const e of list) {
      const it = e.it, d = ctx.D(it), color = ctx.colOf(it), [fw, fh] = ctx.fp(it);
      const photos = (it.c || []).map((c) => (c.img ? c.img + (M.getImg(c.img) ? '+' : '-') : c.kind || '')).join(',');
      const sig = [it.type, it.dir | 0, color, photos].join('|');
      let rec = cache.get(it.id);
      if (!rec || rec.sig !== sig) { if (rec) { itemsG.remove(rec.g); disposeTree(rec.g); } rec = { sig, g: buildItem(it, d, color, fw, fh) }; cache.set(it.id, rec); itemsG.add(rec.g); }
      place(rec.g, it, e.x, e.y, d, fw, fh); rec.g.visible = e.visible; seen.add(it.id);
    }
    for (const [id, rec] of cache) if (!seen.has(id)) { itemsG.remove(rec.g); disposeTree(rec.g); cache.delete(id); }
  }
  // bóng mờ khi đang đặt đồ (chế độ trang trí)
  let ghostRec = null;
  const okMat = new THREE.MeshBasicMaterial({ color: '#5ee0a0', transparent: true, opacity: 0.5, depthWrite: false });
  const badMat = new THREE.MeshBasicMaterial({ color: '#ff6b6b', transparent: true, opacity: 0.5, depthWrite: false });
  function ghost(g0, ctx) {
    if (!g0) { if (ghostRec) ghostRec.g.visible = false; return; }
    const d = ctx.D(g0), color = ctx.colOf(g0), [fw, fh] = ctx.fp(g0), sig = [g0.type, g0.dir | 0, color].join('|');
    if (!ghostRec || ghostRec.sig !== sig) { if (ghostRec) iso.scene.remove(ghostRec.g); const g = buildItem({ ...g0, c: [] }, d, color, fw, fh); g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.noPick = true; } }); ghostRec = { sig, g }; iso.scene.add(g); }
    ghostRec.g.traverse((o) => { if (o.isMesh) o.material = g0.ok ? okMat : badMat; });
    place(ghostRec.g, g0, g0.x, g0.y, d, fw, fh); ghostRec.g.visible = true;
  }
  /* ---------------- vịt (10 bộ trang phục) ---------------- */
  const duckG = new THREE.Group(); iso.scene.add(duckG);
  const duckCache = new Map();
  function makeDuck(id) {
    const g = new THREE.Group(), body = id === 'rain' ? '#ffd23a' : '#ffffff';
    const b = new THREE.Mesh(iso.SPH, iso.mat(body)); b.scale.set(0.2, 0.16, 0.25); b.position.y = 0.17; b.castShadow = true; g.add(b);
    const h = new THREE.Mesh(iso.SPH, iso.mat(body)); h.scale.setScalar(0.13); h.position.set(0, 0.38, 0.12); h.castShadow = true; g.add(h);
    const k = new THREE.Mesh(iso.SPH, iso.mat('#f08a1c')); k.scale.set(0.07, 0.03, 0.08); k.position.set(0, 0.36, 0.25); g.add(k);
    for (const s of [-1, 1]) { const e = new THREE.Mesh(iso.SPH, iso.mat('#241a26')); e.scale.setScalar(0.022); e.position.set(s * 0.065, 0.41, 0.225); g.add(e); }
    const top = (m, y) => { m.position.y = y; m.position.z = 0.12; g.add(m); return m; };
    if (id === 'nonla') top(new THREE.Mesh(iso.cgeo(0.01, 0.22, 0.13, 16), iso.matF('#e9d39a')), 0.54);
    if (id === 'grad') { top(new THREE.Mesh(iso.rgeo(0.28, 0.03, 0.28, 0.005), iso.mat('#241a26')), 0.53); top(new THREE.Mesh(iso.cgeo(0.08, 0.09, 0.06, 10), iso.mat('#241a26')), 0.49); }
    if (id === 'chef') top(new THREE.Mesh(iso.cgeo(0.13, 0.09, 0.18, 12), iso.mat('#ffffff')), 0.56);
    if (id === 'santa') { top(new THREE.Mesh(iso.cgeo(0.0, 0.12, 0.22, 12), iso.mat('#e23b3b')), 0.58); const p = new THREE.Mesh(iso.SPH, iso.mat('#ffffff')); p.scale.setScalar(0.04); p.position.set(0, 0.7, 0.12); g.add(p); }
    if (id === 'crown') top(new THREE.Mesh(iso.cgeo(0.1, 0.09, 0.08, 6), iso.mat('#f2c14e')), 0.53);
    if (id === 'rain') top(new THREE.Mesh(iso.SPH, iso.mat('#ffd23a')), 0.47).scale.set(0.15, 0.08, 0.15);
    if (id === 'cool') { const s = new THREE.Mesh(iso.rgeo(0.2, 0.05, 0.03, 0.01), iso.mat('#241a26')); s.position.set(0, 0.42, 0.24); g.add(s); }
    if (id === 'cam') { const c = new THREE.Mesh(iso.rgeo(0.14, 0.1, 0.06, 0.02), iso.mat('#3b3350')); c.position.set(0, 0.2, 0.24); g.add(c); }
    if (id === 'cape') { const c = new THREE.Mesh(iso.rgeo(0.34, 0.26, 0.03, 0.02), iso.mat('#e23b3b')); c.position.set(0, 0.2, -0.24); c.rotation.x = 0.3; g.add(c); }
    return g;
  }
  function ducks(list, t) {
    const seen = new Set();
    for (const dk of list) {
      let g = duckCache.get(dk.id); if (!g) { g = makeDuck(dk.id); duckCache.set(dk.id, g); duckG.add(g); }
      const w = at(dk.x, dk.y); g.position.set(w.x, 0.08 + Math.max(0, Math.sin(t * 3 + dk.ph)) * 0.06, w.z); g.rotation.y = Math.sin(t * 0.7 + dk.ph) * 0.8; g.visible = true; seen.add(dk.id);
    }
    for (const [id, g] of duckCache) if (!seen.has(id)) g.visible = false;
  }
  return {
    shell, items, ghost, ducks, wallTop,
    roofOn(v) { roofG.visible = !!v; },
  };
}
