/* ---------------------------------------------------------------------------
   v82: MEDISLAND 3D — đảo thành phố isometric (giống ảnh mẫu: phố trắng, mái hiên sọc, cây tròn,
   đường xám có vạch, xe chạy, cư dân đi lại) + văn phòng agency 3D.
   Dựng từ đúng lưới ô của game.html (MAP/BLD/OFF) nên logic chiến dịch, phỏng vấn, Supabase giữ nguyên.
   createMedis3D(THREE, stageEl, G) -> { world, office, syncWorld(...), syncOffice(...) } | null
   --------------------------------------------------------------------------- */
(function () {
  'use strict';
  window.createMedis3D = function (THREE, stage, G) {
    var KI = window.KwIso; if (!KI) return null;
    var world = KI.create(THREE, stage, { W: G.W, H: G.H, view: 17 });
    if (!world) return null;
    var office = KI.create(THREE, stage, { W: G.OW, H: G.OH, view: 13 });
    if (!office) { world.dispose(); return null; }
    office.setVisible(false);
    var K = G.K, MAP = G.MAP, T = G.T, W = G.W, H = G.H, hash = G.hash;
    var iso = world;
    var at = function (x, y) { return iso.at(x, y); };
    var C = function (b) { return { x: b.x + b.w / 2 - W / 2, z: b.y + b.h / 2 - H / 2 }; };
    var box = function (x, y, z, w, h, d, c, o) { return iso.box(x, y, z, w, h, d, c, o); };
    var cyl = function (x, y, z, r, h, c, o) { return iso.cyl(x, y, z, r, h, c, o); };
    var ball = function (x, y, z, r, c, o) { return iso.ball(x, y, z, r, c, o); };

    /* ================= mặt đất ================= */
    var wm = new THREE.MeshStandardMaterial({ color: '#3fb6e0', roughness: 0.5 }); // v83: nước đậm hơn
    var water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), wm); water.rotation.x = -Math.PI / 2; water.position.y = -0.9; water.receiveShadow = true; water.userData.noPick = true; iso.scene.add(water); if (iso.useWater) iso.useWater(water);
    var land = function (c) { return c !== K.WATER && c !== K.PLANK; };
    var dirt = [], top = [], lines = [], tufts = [], flowers = [];
    var GR = ['#7cbf4f', '#74b84a', '#82c455']; // v83
    var isRoad = function (x, y) { return x >= 0 && y >= 0 && x < W && y < H && MAP.tile[y][x] === K.ROAD; };
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      var c = MAP.tile[y][x], w = at(x, y), j = hash(x, y, 3), o = MAP.obj[y][x];
      if (!land(c)) continue;
      dirt.push({ x: w.x, y: -0.75, z: w.z, sx: 1.002, sy: 0.9, sz: 1.002, c: j < 0.5 ? '#c08a5a' : '#b8814f' });
      var col, h = 0;
      if (c === K.ROAD) { col = (x + y) % 2 ? '#8e929c' : '#8a8e98'; h = -0.04; }
      else if (c === K.STONE) col = (x + y) % 2 ? '#e8eaee' : '#e0e3e8';
      else if (c === K.PLAZA) col = (x + y) % 2 ? '#ecdcba' : '#e3d1ad';
      else if (c === K.SAND || c === K.PALM) col = j < 0.5 ? '#f0dca8' : '#ead4a0';
      else if (c === K.SOLID && MAP.blds[o]) col = MAP.blds[o].dist ? '#e8eaee' : '#ecdcba';
      else if (c === K.SOLID) col = '#e8eaee';
      else col = GR[(j * 3) | 0];
      top.push({ x: w.x, y: h - 0.15, z: w.z, sx: 1.002, sy: 0.3, sz: 1.002, c: col });
      if ((c === K.G || c === K.FL) && j < 0.08) tufts.push({ x: w.x, y: 0.04, z: w.z, sx: 0.16, sy: 0.08, sz: 0.16, c: '#7fbf4e' });
      if (c === K.FL) for (var i = 0; i < 3; i++) flowers.push({ x: w.x - 0.3 + hash(x, y, 40 + i) * 0.6, y: 0.16, z: w.z - 0.3 + hash(x, y, 50 + i) * 0.6, s: 0.08, c: ['#ff7aa2', '#ffd166', '#ffffff', '#c6bfff'][(hash(x, y, 60 + i) * 4) | 0] });
      // vạch đường
      if (c === K.ROAD) {
        var inH = G.ROWS_H.indexOf(y) >= 0, inV = G.COLS_V.indexOf(x) >= 0;
        if (inH && !inV && G.ROWS_H.indexOf(y) % 2 === 0 && isRoad(x, y + 1)) lines.push({ x: w.x, y: -0.02, z: w.z + 0.5, sx: 0.45, sy: 0.02, sz: 0.07, c: '#f2d36b' });
        if (inV && !inH && G.COLS_V.indexOf(x) % 2 === 0 && isRoad(x + 1, y)) lines.push({ x: w.x + 0.5, y: -0.02, z: w.z, sx: 0.07, sy: 0.02, sz: 0.45, c: '#f2d36b' });
        // vạch qua đường cạnh giao lộ
        if (inH && !inV && (G.COLS_V.indexOf(x - 1) >= 0 || G.COLS_V.indexOf(x + 1) >= 0)) for (var k = 0; k < 3; k++) lines.push({ x: w.x, y: -0.02, z: w.z - 0.33 + k * 0.33, sx: 0.7, sy: 0.02, sz: 0.13, c: '#f4f4f6' });
        if (inV && !inH && (G.ROWS_H.indexOf(y - 1) >= 0 || G.ROWS_H.indexOf(y + 1) >= 0)) for (var k2 = 0; k2 < 3; k2++) lines.push({ x: w.x - 0.33 + k2 * 0.33, y: -0.02, z: w.z, sx: 0.13, sy: 0.02, sz: 0.7, c: '#f4f4f6' });
      }
    }
    var U = new THREE.BoxGeometry(1, 1, 1), WM = function (r) { return new THREE.MeshStandardMaterial({ color: '#fff', roughness: r || 0.92 }); };
    iso.inst(U, WM(0.95), dirt, { cast: false });
    iso.inst(U, WM(0.95), top, { cast: false });
    iso.inst(U, WM(0.6), lines, { cast: false });
    iso.inst(iso.SPH, WM(), tufts, { cast: false });
    iso.inst(iso.SPH, WM(0.8), flowers, { cast: false });
    // cây, cọ, hàng rào cây
    var trees = [], palms = [], hedges = [];
    for (var yy = 0; yy < H; yy++) for (var xx = 0; xx < W; xx++) {
      var t = MAP.tile[yy][xx], ww = at(xx, yy), q = hash(xx, yy, 9);
      if (t === K.TR) trees.push({ x: ww.x, z: ww.z, s: 0.9 + q * 0.35, kind: q < 0.35 ? 'cone' : q < 0.7 ? 'round' : 'puff', c: q < 0.35 ? '#3f9a5c' : q < 0.7 ? '#9fd25a' : '#86c457' });
      if (t === K.PALM) palms.push([ww.x, ww.z, q]);
      if (t === K.HEDGE) hedges.push({ x: ww.x, y: 0.32, z: ww.z, sx: 0.96, sy: 0.64, sz: 0.96, c: (xx + yy) % 2 ? '#3d8c43' : '#4a9a4e' });
    }
    iso.forest(trees);
    iso.inst(iso.rgeo(1, 1, 1, 0.22), WM(), hedges);
    palms.forEach(function (p) {
      var tr = cyl(p[0], 0, p[1], 0.1, 1.9, '#a8774a', { r2: 0.07, seg: 7 }); tr.rotation.z = (p[2] - 0.5) * 0.4;
      for (var i = 0; i < 6; i++) { var a = i * 1.05 + p[2]; var lf = ball(p[0] + Math.cos(a) * 0.5, 1.95, p[1] + Math.sin(a) * 0.5, 0.42, i % 2 ? '#4fae5a' : '#5fbf68', { sy: 0.18 }); lf.rotation.y = -a; }
    });
    // bến phà (ván gỗ)
    for (var py = 0; py < H; py++) for (var px = 0; px < W; px++) if (MAP.tile[py][px] === K.PLANK) { var pw = at(px, py); box(pw.x, -0.22, pw.z, 1.0, 0.2, 1.0, '#c79a6a', { r: 0.02, cast: false }); box(pw.x, -0.02, pw.z, 0.96, 0.02, 0.08, '#a97b4d', { r: 0, cast: false }); }

    /* ================= công trình ================= */
    var LIT = function () { return iso.lit('#bfe0f0', '#ffd98a'); };
    function winGrid(x, z, w, d, y0, floors, fh, o) {
      o = o || {}; var glass = o.lit === false ? iso.mat('#bfe0f0') : LIT(), fr = o.f || '#ffffff';
      for (var f = 0; f < floors; f++) {
        var yy = y0 + f * fh + fh * 0.3, hh = fh * 0.45, nx = Math.max(1, Math.floor(w / 1.15)), nz = Math.max(1, Math.floor(d / 1.15));
        for (var i = 0; i < nx; i++) { var xx = x - w / 2 + (i + 0.5) * w / nx; box(xx, yy - 0.04, z + d / 2 + 0.02, 0.66, hh + 0.08, 0.06, fr, { r: 0.02, cast: false }); box(xx, yy, z + d / 2 + 0.05, 0.54, hh, 0.03, glass, { r: 0.01, cast: false }); }
        for (var k = 0; k < nz; k++) { var zz = z - d / 2 + (k + 0.5) * d / nz; box(x + w / 2 + 0.02, yy - 0.04, zz, 0.06, hh + 0.08, 0.66, fr, { r: 0.02, cast: false }); box(x + w / 2 + 0.05, yy, zz, 0.03, hh, 0.54, glass, { r: 0.01, cast: false }); }
      }
    }
    function awning(x, y, z, w, dep, c1, c2, face) {
      var g = new THREE.Group(), n = Math.max(4, Math.round(w / 0.4));
      for (var i = 0; i < n; i++) { var s = new THREE.Mesh(iso.rgeo(w / n + 0.002, 0.06, dep, 0.015), iso.mat(i % 2 ? c2 : c1)); s.position.set(-w / 2 + (i + 0.5) * w / n, 0, dep / 2); s.castShadow = true; g.add(s); var sc = new THREE.Mesh(iso.cgeo(w / n / 2, w / n / 2, 0.06, 10), iso.mat(i % 2 ? c2 : c1)); sc.rotation.x = Math.PI / 2; sc.position.set(-w / 2 + (i + 0.5) * w / n, -0.04, dep); g.add(sc); }
      g.rotation.x = 0.32; var wr = new THREE.Group(); wr.add(g); wr.position.set(x, y, z); wr.rotation.y = face === '+x' ? Math.PI / 2 : 0; iso.root.add(wr); return wr;
    }
    function door(x, z, w, h, col, face) { if (face === '+x') box(x, 0, z, 0.06, h, w, col, { r: 0.02, cast: false }); else box(x, 0, z, w, h, 0.06, col, { r: 0.02, cast: false }); }
    function body(b, h, col, accent) { // thân nhà + mái bằng sáng màu + viền nhấn (giống phố trong ảnh mẫu)
      var c = C(b); box(c.x, 0, c.z, b.w - 0.1, h, b.h - 0.1, col, { r: 0.14 });
      if (accent) box(c.x, h - 0.16, c.z, b.w - 0.02, 0.16, b.h - 0.02, accent, { r: 0.04 });
      // v83: mái có lan can viền màu nhấn + sàn mái xám + máy lạnh, bồn nước, ống thông gió (giống ảnh mẫu)
      var pc = accent || '#f6f5f2', ww = b.w + 0.04, dd = b.h + 0.04, th = 0.18;
      box(c.x, h, c.z, ww, 0.1, dd, '#9ea3b3', { r: 0.03 });
      box(c.x, h, c.z + dd / 2 - th / 2, ww, 0.34, th, pc, { r: 0.05 }); box(c.x, h, c.z - dd / 2 + th / 2, ww, 0.34, th, pc, { r: 0.05 });
      box(c.x + ww / 2 - th / 2, h, c.z, th, 0.34, dd, pc, { r: 0.05 }); box(c.x - ww / 2 + th / 2, h, c.z, th, 0.34, dd, pc, { r: 0.05 });
      var q = hash(b.x, b.y, 77), q2 = hash(b.x, b.y, 78);
      if (b.w >= 3 && b.h >= 3) {
        var ax = c.x - b.w / 2 + 0.9 + q * (b.w - 1.8), az = c.z - b.h / 2 + 0.9 + q2 * Math.max(0, b.h - 2.6);
        box(ax, h + 0.1, az, 0.75, 0.45, 0.6, '#dfe3ea', { r: 0.05 }); box(ax, h + 0.2, az + 0.31, 0.55, 0.25, 0.02, '#5b6275', { r: 0, cast: false });
        if (b.w >= 4) { box(ax + (q < 0.5 ? 0.95 : -0.95), h + 0.1, az, 0.75, 0.45, 0.6, '#dfe3ea', { r: 0.05 }); }
        if (q2 > 0.35) { var tx = c.x + (q < 0.5 ? 1 : -1) * (b.w / 2 - 0.8), tz = c.z - b.h / 2 + 0.8; for (var sx = -1; sx <= 1; sx += 2) cyl(tx + sx * 0.25, h + 0.1, tz, 0.04, 0.45, '#5b6275', { seg: 5 }); cyl(tx, h + 0.55, tz, 0.42, 0.7, q2 > 0.7 ? '#3d8fd6' : '#e8eef4', { seg: 18 }); cyl(tx, h + 1.25, tz, 0.44, 0.08, '#5b6275', { seg: 18 }); }
        else { var vx = c.x + (q < 0.5 ? 1 : -1) * (b.w / 2 - 0.7); cyl(vx, h + 0.1, c.z + 0.3, 0.12, 0.5, '#b8bdc9', { seg: 10 }); cyl(vx, h + 0.6, c.z + 0.3, 0.2, 0.08, '#8a90a0', { seg: 10 }); }
      }
      return c;
    }
    var signs = []; // nhãn 3D phát sáng ban đêm
    function sign(text, x, y, z, w, h, bg, fg, face) { var p = iso.plaque(text, x, y, z, w, h, { bg: bg, fg: fg, border: false, ry: face === '+x' ? Math.PI / 2 : 0, glow: true }); signs.push(p); return p; }
    var dynB = {}; // phần động: LED, logo brand, biển quảng cáo, sóng TV
    var BUILD = {
      univ: function (b) { var c = body(b, 2.2, '#f4d9a4', '#b8513c'); iso.hipRoof(c.x, 2.38, c.z, b.w + 0.3, b.h + 0.3, 1.1, '#b8513c', { top: 0.35 }); box(c.x, 0, c.z + 1.0, 2.0, 4.4, 1.6, '#f1e3c4', { r: 0.08 }); iso.hipRoof(c.x, 4.4, c.z + 1.0, 2.4, 2.0, 0.9, '#b8513c', { top: 0.05 }); var ck = cyl(c.x, 3.45, c.z + 1.82, 0.42, 0.06, '#ffffff', { seg: 24 }); ck.rotation.x = Math.PI / 2; ck.position.set(c.x, 3.6, c.z + 1.82); for (var i = 0; i < 8; i++) cyl(c.x - b.w / 2 + 0.8 + i * (b.w - 1.6) / 7, 0, c.z + b.h / 2 + 0.25, 0.14, 1.9, '#efe9de', { seg: 10 }); sign('ĐẠI HỌC MEDIS', c.x, 1.7, c.z + b.h / 2 + 0.06, 3.2, 0.45, '#6e2b20', '#ffe7b0'); door(c.x, c.z + b.h / 2 + 0.02, 0.9, 1.3, '#6b4423'); winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0, 1, 2.2); },
      library: function (b) { var c = body(b, 2.0, '#b5654a', '#3f4a5c'); sign('THƯ VIỆN', c.x, 1.55, c.z + b.h / 2 + 0.06, 2.2, 0.42, '#3f4a5c', '#ffe7b0'); door(c.x, c.z + b.h / 2 + 0.02, 0.8, 1.2, '#3f4a5c'); winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0, 1, 2.0); },
      dorm: function (b) { var c = body(b, 3.4, '#9fb6e6', '#3b4a78'); winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0.3, 3, 1.0); sign('KÝ TÚC XÁ', c.x, 0.42, c.z + b.h / 2 + 0.06, 2.0, 0.36, '#4a5878', '#ffffff'); door(c.x + 1.5, c.z + b.h / 2 + 0.02, 0.8, 1.0, '#4a5878'); },
      tower: function (b) { var hh = b.id === 'tw1' ? 7.5 : b.id === 'tw2' ? 6.4 : 4.6, c = body(b, hh, b.col || '#7d8db5', '#e6e8ee'); winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0.6, Math.floor((hh - 0.6) / 0.9), 0.9, { f: '#eef1f6' }); box(c.x, 0, c.z + b.h / 2 + 0.05, 2.2, 1.1, 0.08, '#2b3346', { r: 0.02, cast: false }); box(c.x, 0.05, c.z + b.h / 2 + 0.1, 1.6, 0.95, 0.03, iso.lit('#9fd3f0', '#ffe39a'), { r: 0, cast: false }); if (b.antenna) { cyl(c.x + 1.2, hh, c.z - 1, 0.05, 1.6, '#3b3350', { seg: 6 }); ball(c.x + 1.2, hh + 1.65, c.z - 1, 0.08, iso.lit('#ff3b3b', '#ff5555')); } if (b.label) sign(b.label, c.x, 1.35, c.z + b.h / 2 + 0.11, 2.4, 0.4, '#13121b', '#ffd27a'); if (b.led) { var led = new THREE.Mesh(new THREE.PlaneGeometry(b.h - 1.0, 3.0), new THREE.MeshBasicMaterial({ color: '#ffffff' })); led.position.set(c.x + b.w / 2 + 0.1, hh * 0.58, c.z); led.rotation.y = Math.PI / 2; iso.dyn.add(led); box(c.x + b.w / 2 + 0.02, hh * 0.58 - 1.65, c.z, 0.12, 3.3, b.h - 0.7, '#13121b', { r: 0.03 }); dynB.led = led; } },
      agency: function (b) { var c = body(b, 3.6, '#5b4a8e', '#2b2348'); box(c.x, 3.25, c.z + b.h / 2 - 0.02, b.w - 0.1, 0.16, 0.12, '#ffd27a', { r: 0.03 }); for (var i = 0; i < 4; i++) { var wx = c.x - b.w / 2 + 1.2 + i * (b.w - 2.4) / 3; box(wx, 0.9, c.z + b.h / 2 + 0.02, 1.5, 2.0, 0.06, '#2c3a55', { r: 0.02, cast: false }); box(wx, 0.95, c.z + b.h / 2 + 0.06, 1.36, 1.9, 0.02, iso.lit('#a8c8ff', '#ffe39a'), { r: 0, cast: false }); } winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0.9, 2, 1.2, { f: '#3a2f63' }); sign('AGENCY HUB', c.x, 2.95, c.z + b.h / 2 + 0.11, 3.4, 0.5, '#ffd27a', '#2b2348'); box(c.x, 0, c.z + b.h / 2 + 0.03, 1.4, 1.0, 0.06, '#2c3a55', { r: 0.02, cast: false }); awning(c.x, 1.2, c.z + b.h / 2 + 0.05, 2.6, 1.0, '#7b5ea7', '#ffffff'); var lg = cyl(c.x + 2.5, 3.78, c.z - 1.2, 0.8, 0.22, '#6b5cf0', { seg: 24 }); cyl(c.x + 2.5, 4.0, c.z - 1.2, 0.5, 0.04, '#ffffff', { seg: 24 }); cyl(c.x + 2.5, 4.04, c.z - 1.2, 0.25, 0.04, '#6b5cf0', { seg: 24 }); for (var s = -1; s <= 1; s += 2) { cyl(c.x + s * 3.3, 0, c.z + b.h / 2 + 0.6, 0.22, 0.4, '#8a5c36', { seg: 10 }); ball(c.x + s * 3.3, 0.7, c.z + b.h / 2 + 0.6, 0.35, '#46a055'); } },
      brandhq: function (b) { var c = body(b, 5.4, '#f2a7b8', '#8f3d5a'); winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0.4, 3, 0.9, { f: '#eef1f6' }); var lp = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), new THREE.MeshBasicMaterial({ color: '#ffffff' })); lp.position.set(c.x, 4.45, c.z + b.h / 2 + 0.07); iso.dyn.add(lp); dynB.logo = lp; box(c.x, 3.7, c.z + b.h / 2 + 0.02, 3.4, 1.5, 0.08, '#2b2530', { r: 0.03 }); sign('THÁP THƯƠNG HIỆU', c.x, 0.32, c.z + b.h / 2 + 0.06, 2.6, 0.34, '#2b2530', '#ffffff'); box(c.x, 0, c.z + b.h / 2 + 0.03, 1.2, 1.0, 0.06, '#9fd3f0', { r: 0.02, cast: false }); },
      datalab: function (b) { var c = body(b, 2.2, '#a9c8ec', '#3e5f8f'); ball(c.x, 2.3, c.z, 2.0, '#c3d4ea', { sy: 0.7 }); cyl(c.x, 3.6, c.z, 0.04, 0.8, '#2b2530', { seg: 6 }); var dish = ball(c.x + 2.3, 2.9, c.z - 1.5, 0.7, '#ffffff', { sy: 0.35 }); dish.rotation.z = 0.7; cyl(c.x + 2.3, 2.2, c.z - 1.5, 0.05, 0.6, '#3b3350', { seg: 6 }); var scr = box(c.x, 0.7, c.z + b.h / 2 + 0.02, 3.6, 1.0, 0.06, '#13233a', { r: 0.02, cast: false }); sign('ĐÀI DỮ LIỆU', c.x, 0.42, c.z + b.h / 2 + 0.06, 2.4, 0.36, '#7ee8ff', '#13233a'); for (var i = 0; i < 5; i++) box(c.x - 1.3 + i * 0.55, 0.85, c.z + b.h / 2 + 0.06, 0.3, 0.15 + i * 0.13, 0.02, iso.lit(i % 2 ? '#7ee8ff' : '#ffd27a', i % 2 ? '#7ee8ff' : '#ffd27a'), { r: 0, cast: false }); },
      tv: function (b) { var c = body(b, 2.4, '#ffd59a', '#a04848'); sign('ĐÀI SÓNG ĐẢO', c.x, 1.9, c.z + b.h / 2 + 0.06, 2.8, 0.45, '#c25a4a', '#ffffff'); winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0.2, 1, 1.4); door(c.x, c.z + b.h / 2 + 0.02, 0.8, 1.1, '#7a2f2f'); var dsh = ball(c.x - 1.5, 2.7, c.z - 0.5, 0.55, '#ffffff', { sy: 0.35 }); dsh.rotation.z = -0.6; },
      tvtower: function (b) { var c = C(b); for (var i = 0; i < 6; i++) cyl(c.x, i * 1.4, c.z, 0.38 - i * 0.05, 1.4, i % 2 ? '#e8e3ea' : '#e0473a', { r2: 0.33 - i * 0.05, seg: 6 }); cyl(c.x, 8.4, c.z, 0.03, 1.0, '#3b3350', { seg: 5 }); var lt = ball(c.x, 9.45, c.z, 0.12, iso.lit('#ff3b3b', '#ff5555'), { dyn: true }); dynB.tvLight = lt; dynB.tvTop = { x: c.x, z: c.z }; },
      mart: function (b) { var c = body(b, 2.3, '#9fd9b4', '#2f6f4c'); sign('SIÊU THỊ HOA SỨ', c.x, 1.95, c.z + b.h / 2 + 0.06, 4.4, 0.5, '#5ee0a0', '#13332a'); awning(c.x, 1.45, c.z + b.h / 2 + 0.05, b.w - 0.6, 1.0, '#e8524a', '#ffffff'); box(c.x, 0.15, c.z + b.h / 2 + 0.03, b.w - 1.5, 1.1, 0.04, iso.lit('#a8d8f0', '#ffe39a'), { r: 0.01, cast: false }); },
      mall: function (b) { var c = body(b, 3.2, '#f6b6d4', '#6e3a5e'); sign('MEDI MALL', c.x, 2.6, c.z + b.h / 2 + 0.06, 3.0, 0.55, '#ff8fb1', '#ffffff'); winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0.3, 2, 1.1); box(c.x, 0, c.z + b.h / 2 + 0.03, 1.6, 1.1, 0.06, '#9fd3f0', { r: 0.02, cast: false }); },
      house: function (b) { var cols = G.HOUSE_COLS[b.v % G.HOUSE_COLS.length], c = C(b); box(c.x, 0, c.z, b.w - 0.5, 1.6, b.h - 0.5, cols[1], { r: 0.12 }); iso.gable(c.x, 1.6, c.z, b.w - 0.3, b.h - 0.6, 1.1, cols[0]); door(c.x, c.z + (b.h - 0.5) / 2 + 0.02, 0.5, 0.9, '#6b4423'); winGrid(c.x, c.z, b.w - 0.5, b.h - 0.5, 0, 1, 1.6); cyl(c.x + 0.8, 2.2, c.z - 0.4, 0.13, 0.7, '#857266', { seg: 8 }); },
      stall: function (b) { var cc = ['#e8524a', '#4f7fd9', '#3f9d6a', '#d98b3a', '#8b6fd9'][b.v % 5], c = C(b); for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) cyl(c.x + sx * 0.8, 0, c.z + sz * 0.7, 0.04, 1.7, '#8a5c36', { seg: 6 }); box(c.x, 0, c.z + 0.2, 1.7, 0.75, 0.9, '#a8774a', { r: 0.04 }); for (var i = 0; i < 5; i++) ball(c.x - 0.6 + i * 0.3, 0.86, c.z + 0.25, 0.12, ['#ffd34d', '#ff7a5a', '#7cc56f', '#ffb35c', '#e8524a'][(i + b.v) % 5]); iso.hipRoof(c.x, 1.7, c.z, 2.0, 1.9, 0.45, cc, { top: 0.1 }); },
      shop: function (b) { var cc = ['#f2b84b', '#7ec8b8', '#e8908a', '#b8a6e8'][b.v % 4], c = body(b, 2.0, ['#ffe3a3', '#bfe8de', '#ffd0c8', '#ddd2ff'][b.v % 4], '#7a4a2a'); awning(c.x, 1.25, c.z + b.h / 2 + 0.05, b.w - 0.4, 0.8, cc, '#ffffff'); sign(['TẠP HÓA', 'TIỆM VÀNG', 'CÀ PHÊ', 'THUỐC'][b.v % 4], c.x, 1.65, c.z + b.h / 2 + 0.06, 1.9, 0.36, '#2b2530', '#ffe7b0'); door(c.x, c.z + b.h / 2 + 0.02, 0.7, 1.05, '#5a3420'); winGrid(c.x, c.z, b.w - 0.1, b.h - 0.1, 0, 1, 2.0); },
      kiosk: function (b) { var c = C(b); for (var s = -1; s <= 1; s += 2) cyl(c.x + s * 0.8, 0, c.z, 0.05, 1.3, '#6b4a2a', { seg: 6 }); box(c.x, 0.7, c.z, 1.9, 0.9, 0.1, '#2b2530', { r: 0.03 }); sign('BẢNG TIN', c.x, 1.32, c.z + 0.06, 1.7, 0.3, '#7ee8ff', '#13233a'); for (var i = 0; i < 3; i++) box(c.x - 0.55 + i * 0.55, 0.78, c.z + 0.06, 0.4, 0.4, 0.01, ['#ffffff', '#ffd27a', '#ff9fc0'][i], { r: 0, cast: false }); },
      fountain: function (b) { var c = C(b); cyl(c.x, 0, c.z, 1.8, 0.35, '#ddd3c2', { seg: 32 }); var wt = cyl(c.x, 0.05, c.z, 1.55, 0.32, '#5aaee3', { seg: 32 }); wt.castShadow = false; cyl(c.x, 0.3, c.z, 0.5, 0.3, '#ddd3c2', { seg: 18 }); cyl(c.x, 0.6, c.z, 0.16, 1.0, '#cfc6b4', { seg: 10 }); cyl(c.x, 1.6, c.z, 0.55, 0.12, '#ddd3c2', { seg: 18 }); var sp = ball(c.x, 1.9, c.z, 0.3, iso.matT('#cfeeff', 0.7), { dyn: true }); dynB.spout = sp; },
      bench: function (b) { var c = C(b); for (var s = -1; s <= 1; s += 2) box(c.x + s * 0.7, 0, c.z, 0.08, 0.4, 0.45, '#3b3350', { r: 0.02 }); box(c.x, 0.4, c.z, 1.8, 0.07, 0.45, '#a8774a', { r: 0.02 }); box(c.x, 0.55, c.z - 0.2, 1.8, 0.3, 0.06, '#a8774a', { r: 0.02 }); },
      ferry: function (b) { var c = C(b), g = new THREE.Group(); g.position.set(c.x, -0.75, c.z + 0.3); iso.dyn.add(g); dynB.ferry = g; var hb = new THREE.Mesh(iso.rgeo(b.w - 0.6, 0.8, b.h - 0.4, 0.3), iso.mat('#ffffff')); hb.position.y = 0.4; hb.castShadow = true; g.add(hb); var st = new THREE.Mesh(iso.rgeo(b.w - 0.5, 0.3, b.h - 0.3, 0.12), iso.mat('#e0473a')); st.position.y = 0.15; g.add(st); var cab = new THREE.Mesh(iso.rgeo(b.w - 2.5, 0.9, b.h - 1.0, 0.15), iso.mat('#f6f2ea')); cab.position.y = 1.2; cab.castShadow = true; g.add(cab); var rf = new THREE.Mesh(iso.rgeo(b.w - 2.2, 0.1, b.h - 0.8, 0.04), iso.mat('#3d5a80')); rf.position.y = 1.7; g.add(rf); var fl = new THREE.Mesh(iso.cgeo(0.04, 0.04, 1.0, 5), iso.mat('#2b2530')); fl.position.set(0, 2.2, 0); g.add(fl); var fg = new THREE.Mesh(iso.rgeo(0.5, 0.3, 0.02, 0.01), iso.mat('#ffd27a')); fg.position.set(0.27, 2.55, 0); g.add(fg); var p = iso.plaque('KNOWORLD ⇄ MEDIS', 0, 0.42, (b.h - 0.4) / 2 + 0.01, 4, 0.4, { p: g, bg: '#ffffff', fg: '#2b2530', border: false }); },
      billboard: function (b) { var c = C(b); for (var s = -1; s <= 1; s += 2) cyl(c.x + s * 1.1, 0, c.z, 0.08, 2.4, '#5a5f6e', { seg: 8 }); box(c.x, 2.2, c.z, 3.0, 1.5, 0.18, '#2b2530', { r: 0.04 }); var pl = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.32), new THREE.MeshBasicMaterial({ color: '#ffffff' })); pl.position.set(c.x, 2.95, c.z + 0.1); iso.dyn.add(pl); dynB['bb' + MAP.boards.indexOf(b)] = pl; var lt = box(c.x, 3.7, c.z + 0.2, 0.3, 0.06, 0.3, '#3b3350', { r: 0.01 }); iso.glow(c.x, 3.5, c.z + 0.5, 1.6, '#fff1c8'); },
    };
    G.BLD.forEach(function (b) { try { (BUILD[b.kind] || function () { body(b, 1.5, '#dddddd'); })(b); } catch (e) { console.warn('3D bld', b.id, e); } });
    // đèn đường
    MAP.lamps.forEach(function (l) { var w = at(l[0], l[1]); cyl(w.x, 0, w.z, 0.06, 2.3, '#3d4150', { seg: 8 }); box(w.x, 2.25, w.z + 0.15, 0.08, 0.06, 0.4, '#3d4150', { r: 0.01 }); var hd = ball(w.x, 2.2, w.z + 0.35, 0.13, iso.lit('#f4f4f0', '#fff2c4'), { sy: 0.6 }); iso.glow(w.x, 2.15, w.z + 0.35, 1.8); iso.pool(w.x, w.z + 0.4, 2.0); });
    // cửa sổ ban đêm toả sáng quanh nhà/tháp
    G.BLD.forEach(function (b) { if (['tower', 'dorm', 'house', 'mall', 'univ'].indexOf(b.kind) >= 0) { var c = C(b); iso.pool(c.x, c.z + b.h / 2 + 0.6, b.kind === 'house' ? 1.6 : 2.6, '#ffd08a'); } });
    iso.freeze();

    // booth activation (dựng khi có ngân sách)
    var booth = new THREE.Group(); booth.visible = false; iso.dyn.add(booth);
    (function () {
      var g = booth;
      var base = new THREE.Mesh(iso.rgeo(2.8, 0.15, 1.8, 0.05), iso.mat('#f6f2ea')); base.position.set(0, 0.07, 0); base.receiveShadow = true; g.add(base);
      for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) { var p = new THREE.Mesh(iso.cgeo(0.05, 0.05, 1.9, 6), iso.mat('#ffffff')); p.position.set(sx * 1.3, 0.95, sz * 0.8); g.add(p); }
      var rf = new THREE.Mesh(iso.cgeo(0.05 * 0.7071, 0.7071, 1, 4), iso.matF('#ef5350')); rf.rotation.y = Math.PI / 4; var rg = new THREE.Group(); rg.add(rf); rg.scale.set(3.2, 0.8, 2.2); rg.position.set(0, 2.3, 0); rf.castShadow = true; g.add(rg);
      var tb = new THREE.Mesh(iso.rgeo(1.8, 0.7, 0.5, 0.05), iso.mat('#ffffff')); tb.position.set(0, 0.5, 0.5); g.add(tb); booth.userData.table = tb;
      for (var i = 0; i < 5; i++) { var a = i * 1.25; var bl = new THREE.Mesh(iso.SPH, iso.mat(['#ef5350', '#ffd166', '#1fb6ff', '#b39ddb', '#06d6a0'][i])); bl.scale.set(0.25, 0.3, 0.25); bl.position.set(Math.cos(a) * 1.5, 2.5 + (i % 2) * 0.3, Math.sin(a) * 1.0 + 0.6); g.add(bl); var st = new THREE.Mesh(iso.cgeo(0.01, 0.01, 2.2, 4), iso.mat('#ffffff')); st.position.set(Math.cos(a) * 1.5, 1.3, Math.sin(a) * 1.0 + 0.6); g.add(st); }
    })();
    // sóng truyền hình
    var waves = [];
    for (var wv = 0; wv < 3; wv++) { var r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 6, 32, Math.PI), new THREE.MeshBasicMaterial({ color: '#ff8f6b', transparent: true, opacity: 0, depthWrite: false })); r.userData.noPick = true; iso.dyn.add(r); waves.push(r); }
    // xe
    var carCache = new Map();
    function car(col) {
      var g = new THREE.Group();
      var b = new THREE.Mesh(iso.rgeo(0.8, 0.38, 1.5, 0.16), iso.mat(col)); b.position.y = 0.34; b.castShadow = true; g.add(b);
      var c = new THREE.Mesh(iso.rgeo(0.7, 0.32, 0.8, 0.14), iso.mat(col)); c.position.set(0, 0.62, -0.06); c.castShadow = true; g.add(c);
      var w = new THREE.Mesh(iso.rgeo(0.72, 0.22, 0.7, 0.08), iso.mat('#bfe2f2')); w.position.set(0, 0.63, -0.06); g.add(w);
      [[0.38, 0.5], [-0.38, 0.5], [0.38, -0.5], [-0.38, -0.5]].forEach(function (p) { var wh = new THREE.Mesh(iso.cgeo(0.15, 0.15, 0.12, 12), iso.mat('#2b2b33')); wh.rotation.z = Math.PI / 2; wh.position.set(p[0], 0.15, p[1]); g.add(wh); });
      var hl = new THREE.Mesh(iso.rgeo(0.6, 0.06, 0.03, 0.01), iso.lit('#fff3c4', '#ffffff')); hl.position.set(0, 0.38, 0.76); g.add(hl);
      return g;
    }

    /* ================= văn phòng agency ================= */
    (function () {
      var o = office, OK = G.OK, OFF = G.OFF, OW = G.OW, OH = G.OH, oat = function (x, y) { return o.at(x, y); };
      var ground = [], walls = [], caps = [];
      var wallH = function (x, y) { if (y <= 2 || x === 0) return 2.6; if (y === OH - 1 || x === OW - 1) return 0.5; return 1.2; };
      for (var y = 0; y < OH; y++) for (var x = 0; x < OW; x++) {
        var t = OFF.tile[y][x], w = oat(x, y), carpet = x >= 8 && x <= 15 && y >= 3 && y <= 7;
        ground.push({ x: w.x, y: -0.25, z: w.z, sx: 1.002, sy: 0.5, sz: 1.002, c: carpet ? ((x + y) % 2 ? '#cfd6e2' : '#c7cfdc') : ((x + y) % 2 ? '#ece4d6' : '#e4dbcb') });
        if (t === OK.OWL) { var h = wallH(x, y); walls.push({ x: w.x, y: h / 2, z: w.z, sx: 1, sy: h, sz: 1, c: y <= 2 ? '#f6f1e8' : '#f3eee6' }); caps.push({ x: w.x, y: h + 0.04, z: w.z, sx: 1.03, sy: 0.08, sz: 1.03, c: '#d9d2c4' }); }
        if (t === OK.OX) ground.push({ x: w.x, y: 0.01, z: w.z, sx: 0.9, sy: 0.02, sz: 0.8, c: '#5b4a8e' });
      }
      o.inst(U, WM(0.95), ground, { cast: false });
      o.box(0, -1.6, 0, OW + 0.6, 1.1, OH + 0.6, '#cfc6b8', { r: 0.2, cast: false }); // bệ toà nhà
      o.box(0, -0.62, 0, OW + 0.3, 0.12, OH + 0.3, '#b9b0a2', { r: 0.05, cast: false });
      o.inst(iso.rgeo(1, 1, 1, 0.03), WM(0.9), walls);
      o.inst(U, WM(0.8), caps);
      // vách kính phòng họp
      var gm = new THREE.MeshStandardMaterial({ color: '#a9d8f0', transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false });
      for (var yy = 0; yy < OH; yy++) for (var xx = 0; xx < OW; xx++) if (OFF.tile[yy][xx] === OK.OGL) { var ww = oat(xx, yy), hor = yy === 8; var pm = new THREE.Mesh(o.rgeo(hor ? 1 : 0.08, 1.5, hor ? 0.08 : 1, 0.01), gm); pm.position.set(ww.x, 0.75, ww.z); o.scene.add(pm); o.box(ww.x, 0, ww.z, hor ? 1 : 0.12, 0.08, hor ? 0.12 : 1, '#ffffff', { r: 0.01 }); o.box(ww.x, 1.5, ww.z, hor ? 1 : 0.12, 0.06, hor ? 0.12 : 1, '#ffffff', { r: 0.01 }); }
      // cửa sổ tường sau
      for (var wx = 2; wx < OW - 2; wx += 5) { var wpos = oat(wx, 2); o.box(wpos.x + 1, 1.0, wpos.z + 0.52, 2.6, 1.2, 0.04, o.lit('#9fc7e3', '#3a4a7a'), { r: 0.02, cast: false }); }
      var blocks = {};
      for (var by = 0; by < OH; by++) for (var bx = 0; bx < OW; bx++) { var id = OFF.obj[by][bx]; if (!id) continue; var bb = blocks[id] || (blocks[id] = { x0: bx, y0: by, x1: bx, y1: by }); bb.x0 = Math.min(bb.x0, bx); bb.y0 = Math.min(bb.y0, by); bb.x1 = Math.max(bb.x1, bx); bb.y1 = Math.max(bb.y1, by); }
      var cen = function (b) { return { x: (b.x0 + b.x1 + 1) / 2 - OW / 2, z: (b.y0 + b.y1 + 1) / 2 - OH / 2, w: b.x1 - b.x0 + 1, d: b.y1 - b.y0 + 1 }; };
      var chair = function (x, z, ry) { var g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; o.root.add(g); o.box(0, 0.4, 0, 0.5, 0.08, 0.5, '#4a4458', { p: g }); o.box(0, 0.48, -0.22, 0.5, 0.55, 0.08, '#4a4458', { p: g }); o.cyl(0, 0, 0, 0.04, 0.4, '#2b2530', { p: g, seg: 6 }); o.cyl(0, 0, 0, 0.22, 0.04, '#2b2530', { p: g, seg: 10 }); };
      Object.keys(blocks).forEach(function (id) {
        var c = cen(blocks[id]);
        if (id === 'table') { o.box(c.x, 0, c.z, c.w - 0.4, 0.7, c.d - 0.6, '#b8885a', { r: 0.08 }); for (var i = 0; i < 5; i++) { chair(c.x - 2.4 + i * 1.2, c.z - c.d / 2 - 0.05, 0); chair(c.x - 2.4 + i * 1.2, c.z + c.d / 2 + 0.05, Math.PI); o.box(c.x - 2.4 + i * 1.2, 0.7, c.z - 0.6, 0.35, 0.02, 0.25, '#4f7fd9', { r: 0 }); } o.box(c.x, 0.7, c.z, 0.6, 0.25, 0.4, '#2b2530', { r: 0.03 }); }
        else if (id === 'console') { o.box(c.x, 0, c.z, c.w - 0.2, 0.75, c.d - 0.3, '#5b4a8e', { r: 0.08 }); for (var m = 0; m < 3; m++) { o.box(c.x - 1.2 + m * 1.2, 0.75, c.z - 0.35, 0.95, 0.65, 0.06, '#13121b', { r: 0.02 }); o.box(c.x - 1.2 + m * 1.2, 0.8, c.z - 0.31, 0.85, 0.55, 0.01, o.lit(['#5ee0a0', '#ffd27a', '#7ee8ff'][m], ['#5ee0a0', '#ffd27a', '#7ee8ff'][m]), { r: 0, cast: false }); } o.plaque('BÀN ĐIỀU PHỐI', c.x, 0.45, c.z + (c.d - 0.3) / 2 + 0.01, 2.4, 0.3, { bg: '#ffd27a', fg: '#2b2348', border: false }); chair(c.x, c.z + 1.0, Math.PI); }
        else if (id === 'cabinet') { o.box(c.x, 0, c.z, c.w - 0.2, 1.3, c.d - 0.3, '#e9e4da', { r: 0.05 }); for (var d = 0; d < 3; d++) o.box(c.x + (c.w - 0.2) / 2 + 0.01, 0.2 + d * 0.4, c.z, 0.02, 0.02, 0.5, '#7a7468', { r: 0 }); o.box(c.x, 1.3, c.z, 0.8, 0.35, 0.5, '#4a4458', { r: 0.04 }); }
        else if (id === 'screen') { o.box(c.x, 0.7, c.z + 0.52, c.w - 0.2, 1.4, 0.06, '#13121b', { r: 0.03 }); o.box(c.x, 0.78, c.z + 0.56, c.w - 0.4, 1.24, 0.01, o.lit('#13233a', '#1d3a5a'), { r: 0, cast: false }); for (var bi = 0; bi < 6; bi++) o.box(c.x - 1.4 + bi * 0.55, 0.9, c.z + 0.57, 0.32, 0.2 + bi * 0.12, 0.01, o.lit(bi % 2 ? '#7ee8ff' : '#ffd27a', bi % 2 ? '#7ee8ff' : '#ffd27a'), { r: 0, cast: false }); }
        else if (id === 'board') { o.box(c.x, 0.8, c.z + 0.52, c.w - 0.2, 1.0, 0.05, '#ffffff', { r: 0.02 }); for (var n = 0; n < 4; n++) o.box(c.x - 0.6 + n * 0.4, 1.1 + (n % 2) * 0.3, c.z + 0.555, 0.3, 0.28, 0.01, ['#ffd27a', '#ff8fb1', '#7ee8ff', '#5ee0a0'][n], { r: 0 }); }
        else if (id.indexOf('desk') === 0) { o.box(c.x, 0, c.z, c.w - 0.15, 0.72, 0.85, '#a8774a', { r: 0.05 }); o.box(c.x, 0.72, c.z - 0.38, c.w - 0.15, 0.4, 0.06, '#d6d2cc', { r: 0.02 }); o.box(c.x, 0.72, c.z - 0.15, 0.6, 0.42, 0.04, '#2b2530', { r: 0.02 }); o.box(c.x, 0.78, c.z - 0.125, 0.52, 0.32, 0.01, o.lit('#7ec8f0', '#9fdcff'), { r: 0, cast: false }); o.box(c.x, 0.72, c.z + 0.15, 0.45, 0.02, 0.15, '#e9e6ee', { r: 0 }); chair(c.x, c.z + 0.85, Math.PI); }
        else if (id === 'cooler') { o.box(c.x, 0, c.z, 0.5, 0.9, 0.5, '#e9e6ee', { r: 0.05 }); o.cyl(c.x, 0.9, c.z, 0.2, 0.45, o.matT('#5aaee3', 0.7), { seg: 14 }); }
        else if (id === 'plant') { o.cyl(c.x, 0, c.z, 0.2, 0.4, '#e9e6ee', { r2: 0.24, seg: 12 }); o.ball(c.x, 0.7, c.z, 0.35, '#3d8c43'); o.ball(c.x + 0.15, 0.9, c.z - 0.1, 0.22, '#46a055'); }
      });
      o.freeze();
    })();

    /* ================= cập nhật mỗi khung hình ================= */
    var texCache = new Map();
    function texOf(cv) { if (!cv) return null; var t = texCache.get(cv); if (!t) { t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; texCache.set(cv, t); if (texCache.size > 60) { var k = texCache.keys().next().value; texCache.get(k).dispose(); texCache.delete(k); } } return t; }
    function setImg(mesh, cv) { if (!mesh) return; var t = texOf(cv); if (mesh.material.map !== t) { mesh.material.map = t; mesh.material.needsUpdate = true; } }
    var brandKey = '';
    function updateWorld(dt, time, S) {
      // biển quảng cáo + màn hình LED + logo thương hiệu
      MAP.boards.forEach(function (b, i) { setImg(dynB['bb' + i], S.boardImg(i)); });
      if (dynB.led) setImg(dynB.led, S.ledImg());
      var br = S.brand();
      if (br && dynB.logo) {
        var key = br.brand + br.logo + br.logo2;
        if (key !== brandKey) { brandKey = key; var cv = document.createElement('canvas'); cv.width = 512; cv.height = 224; var g = cv.getContext('2d'); g.fillStyle = br.logo; g.fillRect(0, 0, 512, 224); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, 0, 512, 18); var s = 96; g.font = '800 ' + s + 'px ' + KI.FONT; var txt = String(br.brand || '').toUpperCase(); while (g.measureText(txt).width > 470 && s > 20) { s -= 4; g.font = '800 ' + s + 'px ' + KI.FONT; } g.fillStyle = br.logo2 === '#ffffff' ? '#ffffff' : '#2b2530'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 118); var t = new THREE.CanvasTexture(cv); if (dynB.logo.material.map) dynB.logo.material.map.dispose(); dynB.logo.material.map = t; dynB.logo.material.needsUpdate = true; }
      }
      // booth
      var bt = S.booth();
      booth.visible = !!bt;
      if (bt) { var w0 = at(bt[0], bt[1]); booth.position.set(w0.x + 1, 0, w0.z + 0.5); if (br) booth.userData.table.material = iso.mat(br.logo || '#ef5350'); }
      // tháp phát sóng nhấp nháy + sóng khi có TV
      if (dynB.tvLight) dynB.tvLight.visible = Math.floor(time * 2) % 2 === 0;
      waves.forEach(function (r, k) {
        if (!S.tvOn || !dynB.tvTop) { r.material.opacity = 0; return; }
        var p = ((time * 0.6 + k / 3) % 1); r.position.set(dynB.tvTop.x, 9.3, dynB.tvTop.z); r.scale.setScalar(0.6 + p * 4); r.rotation.set(0, Math.PI / 4, 0); r.material.opacity = 0.8 * (1 - p);
      });
      if (dynB.spout) dynB.spout.scale.set(0.3 + Math.sin(time * 6) * 0.03, 0.34, 0.3);
      if (dynB.ferry) { dynB.ferry.position.y = -0.75 + Math.sin(time * 1.3) * 0.05; dynB.ferry.rotation.z = Math.sin(time) * 0.02; }
      // xe
      var seen = new Set();
      S.cars.forEach(function (c, i) {
        var g = carCache.get(c); if (!g) { g = car(c.col); carCache.set(c, g); iso.dyn.add(g); }
        var ln = c.ln, x, z;
        if (ln.axis === 'h') { var wp = at(c.pos, ln.y); x = wp.x; z = wp.z; g.rotation.y = ln.dir > 0 ? Math.PI / 2 : -Math.PI / 2; }
        else { var wq = at(ln.x, c.pos); x = wq.x; z = wq.z; g.rotation.y = ln.dir > 0 ? 0 : Math.PI; }
        g.position.set(x, -0.04, z); g.visible = c.pos > ln.a - 1 && c.pos < ln.b + 1; seen.add(c);
      });
    }
    return {
      world: world, office: office,
      update: updateWorld,
      setOffice: function (v) { world.setVisible(!v); office.setVisible(!!v); },
    };
  };
})();
