// ---------------------------------------------------------------------------
// v82: KNOWORLD TEMPLE 3D — dựng cảnh chùa isometric từ đúng bản đồ ô của templeGame.js.
// Mỗi công trình đặt theo toạ độ ô cũ (hall 16,3 14×6 · lầu chuông 11,5 · …) nên va chạm, NPC,
// khách thập phương, người chơi khác… vẫn chạy y như trước; chỉ hình ảnh đổi sang 3D.
// buildTemple3D(iso, { tile, obj, W, H, K, hash, MATS }) -> { labels, update(dt, time, ctx) }
// ---------------------------------------------------------------------------

const RED = '#c4453a', ROOF = '#d0603e', ROOF2 = '#d96a42', CREAM = '#f6e7c1', STONE = '#ece4d3', GOLD = '#f2c14e', WOOD = '#8a5a36';

export function buildTemple3D(iso, M) {
  const THREE = iso.THREE;
  const { tile, obj, W, H, K, hash } = M;
  const C = (x0, y0, w, h) => ({ x: x0 + w / 2 - W / 2, z: y0 + h / 2 - H / 2 });
  const { box, cyl, ball, hipRoof, plaque } = iso;

  iso.islandBase({ pad: 0.2 });

  /* ---------------- mặt đất theo ô ---------------- */
  const GRASS = ['#7cbf4f', '#74b84a', '#82c455', '#79bc4d']; // v83: xanh cỏ đậm hơn
  const under = (o) => (o === 'burner' || o === 'hall' || o === 'lamp' ? 'stone' : o === 'dummy' || o === 'rack' ? 'sand' : o === 'gate' || o === 'stall' || o === 'sign' || o === 'banyan' || o === 'broom' ? 'dirt' : 'grass');
  iso.groundTiles((x, y) => {
    const c = tile[y][x], j = hash(x, y, 31);
    let kind = 'grass';
    if (c === K.DIRT) kind = 'dirt'; else if (c === K.STONE || c === K.MAT) kind = 'stone'; else if (c === K.SAND) kind = 'sand';
    else if (c === K.WATER || c === K.LOTUS) kind = 'water'; else if (c === K.SOLID) kind = under(obj[y][x]);
    if (kind === 'grass') return { top: 0, c: GRASS[(j * 4) | 0] };
    if (kind === 'dirt') return { top: 0.02, c: j < 0.5 ? '#dcc39a' : '#d6bc92' };
    if (kind === 'stone') return { top: 0.05, c: (x + y) % 2 ? '#ece4d3' : '#e3dac7' };
    if (kind === 'sand') return { top: 0.03, c: j < 0.5 ? '#ecd3a0' : '#e6cb95' };
    return { top: -0.28, c: '#7cc8dc', depth: 0.4 };
  });
  // bờ hồ đá + mặt nước trong
  { const px = [], pz = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (tile[y][x] === K.WATER || tile[y][x] === K.LOTUS) { px.push(x); pz.push(y); }
    if (px.length) {
      const x0 = Math.min(...px), x1 = Math.max(...px) + 1, y0 = Math.min(...pz), y1 = Math.max(...pz) + 1, c = C(x0, y0, x1 - x0, y1 - y0), w = x1 - x0, d = y1 - y0;
      for (const [cx, cz, ww, dd] of [[c.x, c.z - d / 2, w + 0.3, 0.3], [c.x, c.z + d / 2, w + 0.3, 0.3], [c.x - w / 2, c.z, 0.3, d + 0.3], [c.x + w / 2, c.z, 0.3, d + 0.3]]) box(cx, 0, cz, ww, 0.16, dd, '#d9d0bd', { r: 0.06 });
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(w, d), iso.matT('#9ddcec', 0.55)); wm.rotation.x = -Math.PI / 2; wm.position.set(c.x, -0.12, c.z); iso.dyn.add(wm);
    }
  }
  /* ---------------- tường bao (gộp theo đoạn) ---------------- */
  const wallRuns = [];
  for (let y = 0; y < H; y++) { let s = -1; for (let x = 0; x <= W; x++) { const on = x < W && tile[y][x] === K.WALL; if (on && s < 0) s = x; if (!on && s >= 0) { if (x - s > 1) wallRuns.push([s, y, x - s, 1]); s = -1; } } }
  for (let x = 0; x < W; x++) { let s = -1; for (let y = 0; y <= H; y++) { const on = y < H && tile[y][x] === K.WALL; if (on && s < 0) s = y; if (!on && s >= 0) { if (y - s > 1) wallRuns.push([x, s, 1, y - s]); s = -1; } } }
  for (const [x0, y0, w, h] of wallRuns) {
    const c = C(x0, y0, w, h), ww = w > 1 ? w : 0.7, dd = h > 1 ? h : 0.7;
    box(c.x, 0, c.z, ww, 1.0, dd, '#f3e6c6', { r: 0.08 });
    box(c.x, 1.0, c.z, ww + 0.16, 0.12, dd + 0.16, '#e1cfa6', { r: 0.04 });
    hipRoof(c.x, 1.12, c.z, ww + 0.36, dd + 0.36, 0.3, ROOF, { top: 0.2 });
    // ô gió trang trí
    if (w > 4) for (let i = 1; i < w - 1; i += 3) box(x0 + i + 0.5 - W / 2, 0.45, c.z + 0.36, 0.5, 0.35, 0.04, '#c9b383', { r: 0.02, cast: false });
  }

  /* ---------------- cây + hoa ---------------- */
  const trees = [], flowers = [], tufts = [], bushes = [];
  const walkT = (c) => c === K.G || c === K.FL || c === K.DIRT || c === K.STONE || c === K.SAND || c === K.MAT;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const c = tile[y][x], w = iso.at(x, y), j = hash(x, y, 5), j2 = hash(x, y, 9);
    if (c === K.TR) {
      const inside = x > K.WL && x < K.WR && y > K.WT && y < K.WB;
      // cây đứng chắn tầm nhìn tới ô đi được phía sau (camera nhìn từ +x,+z) -> thành bụi thấp
      let blocks = false;
      for (let a = 0; a <= 3 && !blocks; a++) for (let b = 0; b <= 3 && !blocks; b++) {
        if (!a && !b) continue; const xx = x - a, yy = y - b;
        if (xx >= 0 && yy >= 0 && walkT(tile[yy][xx])) blocks = true;
      }
      if (blocks) { bushes.push({ x: w.x, y: 0.2, z: w.z, sx: 0.5 + j * 0.12, sy: 0.27, sz: 0.5 + j2 * 0.12, c: j2 < 0.5 ? '#7cbf52' : '#8ccb5c' }); if (j < 0.4) flowers.push({ x: w.x + 0.15, y: 0.6, z: w.z + 0.1, s: 0.08, c: j2 < 0.5 ? '#ff7aa2' : '#ffffff' }); continue; }
      const kind = inside ? 'round' : j < 0.42 ? 'cone' : j < 0.75 ? 'round' : 'puff';
      const col = inside ? (j2 < 0.5 ? '#f4a6c0' : '#ffd36b') : kind === 'cone' ? (j2 < 0.5 ? '#3f9a5c' : '#4aa865') : (j2 < 0.5 ? '#9fd25a' : '#86c457');
      trees.push({ x: w.x + (j2 - 0.5) * 0.3, z: w.z + (j - 0.5) * 0.3, s: 0.95 + j2 * 0.4, kind, c: col });
    } else if (c === K.FL) {
      for (let i = 0; i < 3; i++) flowers.push({ x: w.x - 0.3 + hash(x, y, 40 + i) * 0.6, y: 0.18, z: w.z - 0.3 + hash(x, y, 50 + i) * 0.6, s: 0.08, c: ['#ff7aa2', '#ffd166', '#ffffff', '#c6bfff'][(hash(x, y, 60 + i) * 4) | 0] });
    } else if (c === K.G && j < 0.12) tufts.push({ x: w.x + (j2 - 0.5) * 0.6, y: 0.06, z: w.z + (j - 0.5) * 0.6, sx: 0.18, sy: 0.1, sz: 0.18, c: '#7fbf4e' });
  }
  iso.forest(trees);
  iso.inst(iso.SPH, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.92 }), bushes);
  iso.inst(iso.SPH, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.8 }), flowers, { cast: false });
  iso.inst(iso.SPH, new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 }), tufts, { cast: false });

  /* ---------------- Chánh điện (16,3 · 14×6) ---------------- */
  { const c = C(16, 3, 14, 6), x = c.x, z = c.z;
    box(x, 0, z, 14, 0.5, 6, '#efe6d4', { r: 0.1 });
    for (let i = 0; i < 3; i++) box(x, 0, z + 3 - 0.18 - i * 0.28, 4.2, 0.5 - i * 0.16, 0.36, '#e3d8c2', { r: 0.04, cast: false });
    box(x, 0.5, z - 0.4, 12, 2.4, 4.2, CREAM, { r: 0.1 });
    for (const dx of [-5.6, -3.4, -1.2, 1.2, 3.4, 5.6]) cyl(x + dx, 0.5, z + 2.1, 0.2, 2.6, RED, { seg: 12 });
    box(x, 0.5, z + 1.72, 2.0, 1.9, 0.12, '#8f2a22', { r: 0.04 });
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.6), iso.lit('#5a1f19', '#ffcf7a')); door.position.set(x, 1.35, z + 1.8); iso.root.add(door);
    for (const dx of [-4.3, 4.3]) { box(x + dx, 1.2, z + 1.72, 1.3, 0.9, 0.1, '#b86b3e', { r: 0.03 }); for (let i = 0; i < 3; i++) box(x + dx - 0.4 + i * 0.4, 1.25, z + 1.79, 0.08, 0.8, 0.03, '#7a3f22', { r: 0, cast: false }); }
    plaque('ĐẠI HÙNG BẢO ĐIỆN', x, 2.55, z + 1.79, 3.6, 0.5);
    hipRoof(x, 2.9, z - 0.3, 14.4, 6.6, 1.3, ROOF, { tips: ROOF, top: 0.32, tipS: 0.5 });
    box(x, 4.2, z - 0.4, 9, 0.7, 3.6, CREAM, { r: 0.06 });
    for (const dx of [-3.6, -1.2, 1.2, 3.6]) box(x + dx, 4.35, z + 1.42, 0.7, 0.38, 0.05, iso.lit('#c9b383', '#ffd98a'), { r: 0.02, cast: false });
    hipRoof(x, 4.9, z - 0.4, 10.6, 5.0, 1.15, ROOF2, { tips: ROOF2, top: 0.26, tipS: 0.42 });
    box(x, 6.0, z - 0.4, 5.4, 0.6, 2.4, CREAM, { r: 0.06 });
    hipRoof(x, 6.6, z - 0.4, 6.6, 3.4, 1.0, '#dc6a43', { tips: '#dc6a43', top: 0.1, tipS: 0.36 });
    box(x, 7.55, z - 0.4, 3.2, 0.2, 0.26, GOLD, { r: 0.08 });
    ball(x, 7.95, z - 0.4, 0.28, GOLD);
    for (const s of [-1, 1]) { ball(x + s * 1.75, 7.75, z - 0.4, 0.22, '#4fae7a', { sx: 1.4, sy: 0.9 }); }
    // đèn lồng đỏ dưới mái
    for (const dx of [-4.5, -1.6, 1.6, 4.5]) { cyl(x + dx, 2.35, z + 2.75, 0.01, 0.5, '#3b2a1a', { seg: 4 }); const l = ball(x + dx, 2.2, z + 2.75, 0.22, iso.lit('#d83b2f', '#ff6a4a'), { sy: 1.25 }); l.userData.keep = true; iso.glow(x + dx, 2.2, z + 2.75, 1.6, '#ff8a5a'); }
    iso.glow(x, 1.4, z + 2.2, 3.4, '#ffcf7a'); iso.pool(x, z + 4.5, 4.2, '#ffc070');
  }
  // chiếu lạy (MATS) + bồ đoàn
  for (const m of M.MATS) { const w = iso.at(m.x, m.y); box(w.x, 0.05, w.z, 0.86, 0.05, 0.86, '#c63a3a', { r: 0.03, cast: false }); box(w.x, 0.1, w.z, 0.66, 0.012, 0.66, '#e0a13a', { r: 0, cast: false }); ball(w.x, 0.14, w.z - 0.18, 0.2, GOLD, { sy: 0.35 }); }

  /* ---------------- Lầu chuông / Lầu trống (3×3) ---------------- */
  for (const [x0, kind] of [[11, 'bell'], [32, 'drum']]) {
    const c = C(x0, 5, 3, 3);
    box(c.x, 0, c.z, 3, 0.4, 3, '#e3d8c2', { r: 0.08 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(c.x + sx * 1.15, 0.4, c.z + sz * 1.15, 0.13, 2.1, RED, { seg: 10 });
    box(c.x, 2.4, c.z, 3, 0.2, 3, CREAM, { r: 0.05 });
    hipRoof(c.x, 2.6, c.z, 3.9, 3.9, 1.0, ROOF, { tips: ROOF, top: 0.14, tipS: 0.4 });
    hipRoof(c.x, 3.6, c.z, 2.0, 2.0, 0.6, ROOF2, { tips: ROOF2, top: 0.05, tipS: 0.28 });
    ball(c.x, 4.3, c.z, 0.16, GOLD);
    if (kind === 'bell') { cyl(c.x, 1.0, c.z, 0.55, 1.2, '#c9a046', { r2: 0.34 }); ball(c.x, 2.2, c.z, 0.34, '#c9a046', { sy: 0.45 }); cyl(c.x, 0.85, c.z, 0.58, 0.12, '#a8842e'); }
    else { const d = cyl(c.x, 0, c.z, 0.6, 0.9, '#c13f35'); d.rotation.x = Math.PI / 2; d.position.y = 1.5; const sk = cyl(c.x, 0, c.z, 0.62, 0.06, '#f1dfb5'); sk.rotation.x = Math.PI / 2; sk.position.set(c.x, 1.5, c.z + 0.45); box(c.x, 0.4, c.z, 0.9, 0.55, 0.5, WOOD, { r: 0.05 }); }
  }
  /* ---------------- Bảo tháp (37,3 · 3×4) ---------------- */
  { const c = C(37, 3, 3, 4); let w = 2.6, y = 0.35;
    box(c.x, 0, c.z, 3, 0.35, 3.6, '#e3d8c2', { r: 0.08 });
    for (let i = 0; i < 6; i++) { box(c.x, y, c.z, w, 0.75, w, '#f1e2c2', { r: 0.06 }); box(c.x, y + 0.2, c.z + w / 2 + 0.01, 0.3, 0.4, 0.04, '#8f2a22', { r: 0.02, cast: false }); hipRoof(c.x, y + 0.75, c.z, w + 0.8, w + 0.8, 0.36, '#b9553a', { tips: '#b9553a', top: 0.6, tipS: 0.22 }); y += 1.08; w *= 0.84; }
    cyl(c.x, y, c.z, 0.1, 1.0, GOLD, { r2: 0.02, seg: 8 }); ball(c.x, y + 0.3, c.z, 0.14, GOLD); }
  /* ---------------- Cây bồ đề (5,4 · 3×3) ---------------- */
  { const c = C(5, 4, 3, 3);
    cyl(c.x, 0, c.z, 1.4, 0.3, '#d9d0bd', { seg: 24 }); cyl(c.x, 0, c.z, 0.45, 2.2, '#8a6646', { r2: 0.32 });
    for (const [dx, dy, dz, r] of [[0, 2.9, 0, 1.7], [1.0, 2.6, 0.6, 1.2], [-1.1, 2.6, -0.3, 1.25], [0.2, 3.7, -0.5, 1.1]]) ball(c.x + dx, dy, c.z + dz, r, '#6bb45e', { lumpy: true }); }
  /* ---------------- Nhà mõ (6,10 · 4×4) ---------------- */
  { const c = C(6, 10, 4, 4);
    box(c.x, 0, c.z, 4, 0.35, 4, '#e3d8c2', { r: 0.08 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(c.x + sx * 1.6, 0.35, c.z + sz * 1.6, 0.13, 2.0, RED, { seg: 10 });
    hipRoof(c.x, 2.35, c.z, 4.8, 4.8, 1.1, ROOF, { tips: ROOF, top: 0.12, tipS: 0.42 }); ball(c.x, 3.55, c.z, 0.16, GOLD);
    box(c.x, 0.35, c.z, 1.6, 0.5, 1.1, WOOD, { r: 0.06 }); box(c.x, 0.85, c.z, 1.7, 0.08, 1.2, '#c63a3a', { r: 0.03 });
    const mo = ball(c.x, 1.25, c.z, 0.45, '#a3532c', { sy: 0.72 }); mo.userData.keep = true; M.moMesh = mo;
    box(c.x - 0.1, 1.2, c.z + 0.44, 0.5, 0.05, 0.08, '#5a2a14', { r: 0.02 });
    cyl(c.x + 0.6, 0.95, c.z + 0.35, 0.03, 0.55, '#c99a5e', { seg: 6 });
    for (const sx of [-1, 1]) { cyl(c.x + sx * 1.6, 2.0, c.z + 1.75, 0.01, 0.3, '#3b2a1a', { seg: 4 }); const l = ball(c.x + sx * 1.6, 1.85, c.z + 1.75, 0.18, iso.lit('#d83b2f', '#ff6a4a'), { sy: 1.25 }); l.userData.keep = true; iso.glow(c.x + sx * 1.6, 1.85, c.z + 1.75, 1.4, '#ff8a5a'); } iso.pool(c.x, c.z + 1.6, 3, '#ff9a5a'); }
  /* ---------------- Lư hương (22,13 · 2×1) ---------------- */
  const burner = C(22, 13, 2, 1);
  { const { x, z } = burner;
    box(x, 0.05, z, 1.8, 0.25, 0.9, '#d6cfbf', { r: 0.06 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(x + sx * 0.45, 0.3, z + sz * 0.22, 0.06, 0.35, '#8b6a34', { seg: 8 });
    cyl(x, 0.6, z, 0.55, 0.55, '#b98a3e', { r2: 0.7, seg: 20 }); cyl(x, 1.15, z, 0.4, 0.3, '#a07530', { r2: 0.2, seg: 20 });
    ball(x, 1.55, z, 0.14, GOLD);
    for (const s of [-1, 1]) { const h = cyl(x + s * 0.7, 0.95, z, 0.12, 0.05, '#a07530', { seg: 12 }); h.rotation.z = Math.PI / 2; }
    for (let i = 0; i < 5; i++) cyl(x - 0.3 + i * 0.15, 1.25, z, 0.012, 0.45, '#c23a2a', { seg: 4 });
    iso.glow(x, 1.4, z, 1.6, '#ffb46b'); iso.pool(x, z + 0.6, 2.2, '#ff9a4a'); }
  /* ---------------- đèn đá ---------------- */
  const lamp = (x, z) => { box(x, 0, z, 0.5, 0.15, 0.5, '#cfc6b4', { r: 0.04 }); cyl(x, 0.15, z, 0.1, 0.55, '#d6cfbf', { seg: 8 }); box(x, 0.7, z, 0.52, 0.42, 0.52, '#d6cfbf', { r: 0.06 }); box(x, 0.78, z, 0.54, 0.26, 0.3, iso.lit('#efe3c0', '#ffd98a'), { r: 0.02, cast: false }); hipRoof(x, 1.12, z, 0.78, 0.78, 0.3, '#b8ae9c', { top: 0.15 }); ball(x, 1.48, z, 0.07, '#b8ae9c'); iso.glow(x, 0.92, z, 2.2); iso.pool(x, z, 2.4); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (obj[y][x] === 'lamp') { const w = iso.at(x, y); lamp(w.x, w.z); }
  /* ---------------- sân võ: mộc nhân, giá binh khí ---------------- */
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (obj[y][x] === 'dummy') {
    const w = iso.at(x, y); cyl(w.x, 0, w.z, 0.22, 1.5, '#9a6a40', { seg: 12 }); ball(w.x, 1.62, w.z, 0.2, '#9a6a40');
    for (const [ay, ry] of [[0.95, 0], [1.2, Math.PI / 2]]) { const a = cyl(w.x, 0, w.z, 0.05, 0.75, '#7a5236', { seg: 6 }); a.rotation.z = Math.PI / 2; a.rotation.y = ry; a.position.y = ay; }
  }
  { const c = C(15, 27, 2, 1); box(c.x, 0, c.z, 1.8, 0.12, 0.4, WOOD, { r: 0.03 }); for (const s of [-1, 1]) cyl(c.x + s * 0.8, 0, c.z, 0.05, 1.3, WOOD, { seg: 6 }); box(c.x, 1.2, c.z, 1.8, 0.08, 0.1, WOOD, { r: 0.02 });
    for (let i = 0; i < 5; i++) { const s = cyl(c.x - 0.6 + i * 0.3, 0.1, c.z + 0.05, 0.025, 1.4, i % 2 ? '#c99a5e' : '#a8774a', { seg: 5 }); s.rotation.z = 0.08; } }
  /* ---------------- Cây đa (33,20 · 4×3) + giá chổi ---------------- */
  const banyan = C(33, 20, 4, 3);
  const canopy = [];
  { const { x, z } = banyan;
    cyl(x, 0, z, 0.75, 2.4, '#8a6646', { r2: 0.55, seg: 14 });
    for (let i = 0; i < 6; i++) { const a = i * 1.05; const r = cyl(x + Math.cos(a) * 0.7, 0, z + Math.sin(a) * 0.7, 0.16, 0.5, '#7a5a3c', { r2: 0.04, seg: 6 }); r.rotation.z = Math.cos(a) * 0.5; r.rotation.x = -Math.sin(a) * 0.5; }
    const cm = new THREE.MeshStandardMaterial({ color: '#5ea65a', roughness: 0.9, transparent: true, opacity: 1 });
    const cm2 = new THREE.MeshStandardMaterial({ color: '#73b968', roughness: 0.9, transparent: true, opacity: 1 });
    for (const [dx, dy, dz, r, m] of [[0, 3.2, 0, 2.2, cm], [1.5, 2.9, 0.8, 1.5, cm2], [-1.6, 3.0, -0.4, 1.6, cm2], [0.3, 4.1, -0.8, 1.4, cm], [-0.5, 2.8, 1.4, 1.3, cm]]) {
      const b = new THREE.Mesh(iso.SPH, m); b.scale.setScalar(r); b.position.set(x + dx, dy, z + dz); b.castShadow = true; iso.dyn.add(b); canopy.push(b);
    }
    for (let i = 0; i < 8; i++) { const a = i * 0.8 + 0.3, rr = 1.6 + (i % 3) * 0.4; cyl(x + Math.cos(a) * rr, 0.3, z + Math.sin(a) * rr, 0.03, 2.2, '#7a5a3c', { seg: 4 }); }
    M.canopyMats = [cm, cm2];
  }
  { const c = C(40, 27, 1, 1); box(c.x, 0, c.z - 0.2, 0.9, 1.2, 0.18, WOOD, { r: 0.04 }); for (let i = 0; i < 3; i++) { cyl(c.x - 0.3 + i * 0.3, 0.1, c.z - 0.05, 0.025, 1.3, '#c99a5e', { seg: 5 }); cyl(c.x - 0.3 + i * 0.3, 0.05, c.z - 0.05, 0.1, 0.3, '#e6c36a', { r2: 0.03, seg: 6 }); } }
  /* ---------------- Cổng tam quan (20,29 · 6×2) ---------------- */
  { const c = C(20, 29, 6, 2), x = c.x, z = c.z;
    for (const sx of [-1, 1]) {
      box(x + sx * 2, 0, z, 2, 1.9, 1.4, CREAM, { r: 0.08 });
      box(x + sx * 2, 0.5, z + 0.71, 0.9, 1.1, 0.04, '#7a3f22', { r: 0.03, cast: false });
      hipRoof(x + sx * 2, 1.9, z, 2.6, 2.0, 0.75, ROOF, { tips: ROOF, top: 0.15, tipS: 0.32 });
    }
    for (const dx of [-1.05, 1.05]) cyl(x + dx, 0, z + 0.55, 0.17, 2.8, RED, { seg: 12 });
    for (const dx of [-1.05, 1.05]) cyl(x + dx, 0, z - 0.55, 0.17, 2.8, RED, { seg: 12 });
    box(x, 2.8, z, 2.7, 0.3, 1.5, '#f1d9a6', { r: 0.06 });
    hipRoof(x, 3.1, z, 3.6, 2.4, 0.95, ROOF2, { tips: ROOF2, top: 0.2, tipS: 0.42 });
    hipRoof(x, 4.05, z, 1.9, 1.3, 0.55, ROOF2, { tips: ROOF2, top: 0.05, tipS: 0.26 });
    ball(x, 4.7, z, 0.18, GOLD);
    plaque('KNOWORLD TỰ', x, 2.55, z + 0.77, 2.0, 0.42);
    for (const dx of [-1.05, 1.05]) { const l = ball(x + dx, 2.3, z + 0.95, 0.17, iso.lit('#d83b2f', '#ff6a4a'), { sy: 1.25 }); l.userData.keep = true; iso.glow(x + dx, 2.3, z + 0.95, 1.5, '#ff8a5a'); }
    iso.pool(x, z + 1.4, 2.2, '#ff9a5a'); iso.pool(x, z - 1.4, 2.2, '#ff9a5a');
  }
  /* ---------------- Quầy nhang (25,33 · 3×2) + biển chỉ dẫn ---------------- */
  { const c = C(25, 33, 3, 2), x = c.x, z = c.z;
    box(x, 0, z - 0.75, 3, 1.9, 0.3, '#e5c08e', { r: 0.05 });
    for (let i = 0; i < 3; i++) box(x, 0.6 + i * 0.45, z - 0.55, 2.7, 0.06, 0.3, WOOD, { r: 0.02 });
    for (let i = 0; i < 9; i++) cyl(x - 1.1 + i * 0.28, 0.66 + (i % 3) * 0.45, z - 0.55, 0.05, 0.3, ['#d64a3a', '#8a5a32', '#f2c14e'][i % 3], { seg: 6 });
    box(x, 0, z + 0.6, 3, 0.95, 0.75, '#c9935e', { r: 0.08 }); box(x, 0.95, z + 0.6, 3.1, 0.1, 0.85, '#e9c48d', { r: 0.03 });
    for (let i = 0; i < 4; i++) { ball(x - 1 + i * 0.65, 1.15, z + 0.6, 0.14, ['#ff9fc0', '#f08a3c', '#ffd166', '#7cc25e'][i]); }
    for (const sx of [-1, 1]) cyl(x + sx * 1.45, 0, z + 0.95, 0.06, 2.3, '#7a5236', { seg: 8 });
    const aw = new THREE.Group(); aw.position.set(x, 2.25, z + 0.1); aw.rotation.x = 0.3; iso.root.add(aw);
    for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(iso.rgeo(3.4 / 8 + 0.002, 0.07, 1.9, 0.02), iso.mat(i % 2 ? '#ffe08a' : '#d64a3a')); s.position.set(-1.7 + (i + 0.5) * 3.4 / 8, 0, 0.5); s.castShadow = true; aw.add(s); }
    iso.glow(x, 1.6, z + 0.8, 2.6); iso.pool(x, z + 1.4, 2.8); }
  { const c = C(19, 33, 1, 1); for (const s of [-1, 1]) cyl(c.x + s * 0.35, 0, c.z, 0.05, 1.3, '#6b4a2a', { seg: 6 }); box(c.x, 0.85, c.z, 1.0, 0.65, 0.1, '#8a5c36', { r: 0.04 }); plaque('CHỈ DẪN', c.x, 1.18, c.z + 0.06, 0.82, 0.48, { bg: '#e9d3a8', fg: '#5a3a20', border: '#8a5c36' }); }
  /* ---------------- bến phà + cầu sang My Home (ngoài mép dưới) ---------------- */
  { const z0 = H / 2, x = 0;
    box(x, -0.25, z0 + 2.6, 2.2, 0.22, 5.4, '#c79a6a', { r: 0.05, cast: false });
    for (let i = 0; i < 9; i++) box(x, -0.02, z0 + 0.3 + i * 0.6, 2.1, 0.02, 0.08, '#a97b4d', { r: 0, cast: false });
    for (const s of [-1, 1]) { box(x + s * 1.05, -0.2, z0 + 2.6, 0.1, 0.65, 5.4, '#8c6440', { r: 0.03 }); for (let i = 0; i < 4; i++) cyl(x + s * 1.05, -1.0, z0 + 0.5 + i * 1.5, 0.1, 1.1, '#7a5236', { seg: 8 }); }
    const boat = new THREE.Group(); boat.position.set(2.8, -0.85, z0 + 4.2); iso.dyn.add(boat); M.boat = boat;
    const hb = new THREE.Mesh(iso.rgeo(1.6, 0.6, 3.4, 0.28), iso.mat('#b8462f')); hb.position.y = 0.3; hb.castShadow = true; boat.add(hb);
    const cab = new THREE.Mesh(iso.rgeo(1.3, 0.8, 1.6, 0.2), iso.mat('#f3e6c6')); cab.position.set(0, 0.95, -0.2); cab.castShadow = true; boat.add(cab);
    const rf = new THREE.Mesh(iso.rgeo(1.5, 0.12, 1.9, 0.05), iso.mat('#3d5a80')); rf.position.set(0, 1.42, -0.2); boat.add(rf);
  }
  iso.freeze();

  /* ---------------- động: lá đa, lá rơi, khói nhang ---------------- */
  const leafCap = 160;
  const leafIM = new THREE.InstancedMesh(iso.cgeo(0.13, 0.13, 0.02, 7), new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 }), leafCap);
  leafIM.frustumCulled = false; leafIM.receiveShadow = true; iso.scene.add(leafIM);
  const LCOL = ['#e3b341', '#c98a2e', '#c9c24a', '#b9772e'].map((c) => new THREE.Color(c));
  for (let i = 0; i < leafCap; i++) leafIM.setColorAt(i, LCOL[i % 4]);
  const dm = new THREE.Object3D();
  const fallM = [];
  for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(iso.cgeo(0.12, 0.12, 0.02, 7), iso.mat(['#e3b341', '#c98a2e'][i % 2])); m.visible = false; iso.dyn.add(m); fallM.push(m); }
  const smoke = [];
  for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ color: '#f3f1f6', transparent: true, opacity: 0.4, depthWrite: false })); s.userData.t = i / 7; iso.dyn.add(s); smoke.push(s); }

  const labels = [
    ['Chánh điện', C(16, 3, 14, 6), 8.7], ['Lầu chuông', C(11, 5, 3, 3), 4.9], ['Lầu trống', C(32, 5, 3, 3), 4.9], ['Bảo tháp', C(37, 3, 3, 4), 8.6],
    ['Cây bồ đề', C(5, 4, 3, 3), 5.1], ['Nhà mõ', C(6, 10, 4, 4), 4.0], ['Hồ sen', C(33, 9, 7, 5), 0.9], ['Sân luyện võ', C(5, 19, 12, 10), 2.4],
    ['Cây đa · quét lá', C(33, 20, 4, 3), 5.8], ['Giá chổi', C(40, 27, 1, 1), 1.9], ['Cổng tam quan', C(20, 29, 6, 2), 5.3], ['Quầy nhang', C(25, 33, 3, 2), 3.0],
    ['Phà Game Island · Cầu sang My Home', { x: 0, z: H / 2 + 2.4 }, 1.2],
  ].map(([t, p, h]) => ({ t, x: p.x, y: h, z: p.z }));

  let canopyA = 1;
  return {
    labels,
    update(dt, time, ctx) {
      // lá đa trên đất
      let i = 0;
      for (const [k, n] of ctx.leaves) {
        const x = k % W, y = (k - x) / W, w = iso.at(x, y);
        for (let j = 0; j < n * 2 + 1 && i < leafCap; j++, i++) {
          dm.position.set(w.x - 0.35 + hash(x, y, 210 + j) * 0.7, 0.03, w.z - 0.35 + hash(x, y, 220 + j) * 0.7);
          dm.rotation.set(0, hash(x, y, 230 + j) * 6, 0); dm.scale.setScalar(1); dm.updateMatrix(); leafIM.setMatrixAt(i, dm.matrix);
        }
      }
      for (; i < leafCap; i++) { dm.scale.setScalar(0); dm.updateMatrix(); leafIM.setMatrixAt(i, dm.matrix); }
      leafIM.instanceMatrix.needsUpdate = true;
      fallM.forEach((m, j) => {
        const p = ctx.falling[j]; m.visible = !!p; if (!p) return;
        const k = p.t / p.dur, w = iso.at(p.tx, p.ty);
        m.position.set(w.x + Math.sin(p.t * 4 + p.ph) * 0.35, 4 * (1 - k) + 0.05, w.z); m.rotation.set(Math.sin(p.t * 5) * 0.8, p.t * 3, 0);
      });
      for (const s of smoke) {
        s.userData.t = (s.userData.t + dt * 0.22) % 1; const k = s.userData.t;
        s.position.set(burner.x + Math.sin(k * 6 + s.id) * 0.25, 1.6 + k * 3.2, burner.z + Math.cos(k * 5) * 0.15); s.scale.setScalar(0.25 + k * 1.0); s.material.opacity = 0.42 * (1 - k);
      }
      if (M.moMesh) { const hit = ctx.moHit > 0 ? ctx.moHit : 0; M.moMesh.scale.set(0.45, 0.45 * 0.72 * (1 - hit * 1.2), 0.45); }
      if (M.boat) { M.boat.position.y = -0.85 + Math.sin(time * 1.4) * 0.05; M.boat.rotation.z = Math.sin(time * 1.1) * 0.03; }
      // tán đa mờ đi khi người chơi đứng dưới để không che nhân vật
      const near = Math.hypot(ctx.px - banyan.x, ctx.pz - banyan.z) < 3.6;
      canopyA += ((near ? 0.35 : 1) - canopyA) * Math.min(1, dt * 6);
      M.canopyMats.forEach((m) => { m.opacity = canopyA; m.depthWrite = canopyA > 0.95; });
    },
  };
}
