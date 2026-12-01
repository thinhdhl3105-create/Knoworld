/* ---------------------------------------------------------------------------
   v82: KNOWORLD ISO 3D — bộ dựng 3D isometric dùng chung cho Temple, My Home, Medisland.
   • Góc camera trực giao giống hệt Knoworld City (hướng 54/38/22) nên đi từ thành phố vào đảo liền mạch.
   • Chỉ thay LỚP HIỂN THỊ: game vẫn chạy trên lưới ô cũ (logic, Supabase, nhiều người chơi giữ nguyên).
   • Phong cách "đồ chơi đất sét": khối bo tròn, vật liệu nhám, bóng mềm, ánh sáng theo giờ VN + mưa thật.
   • File script thường (không import) để dùng được cả trong Next (import '…/public/iso3d/engine.js')
     lẫn trong iframe tĩnh (/medisland/game.html). Gọi: KwIso.create(THREE, hostEl, { W, H })
   --------------------------------------------------------------------------- */
(function (G) {
  'use strict';
  if (G.KwIso) return;

  function create(THREE, host, o) {
    o = o || {};
    var TW = o.W, TH = o.H;
    var probe;
    try { var c0 = document.createElement('canvas'); probe = c0.getContext('webgl2') || c0.getContext('webgl'); } catch (e) { probe = null; }
    if (!probe) return null;
    var small = Math.min(innerWidth, innerHeight) < 640;
    var V3 = THREE.Vector3;

    /* ---------------- renderer / camera ---------------- */
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }); } catch (e) { return null; }
    renderer.setClearColor(0x000000, 0);
    // v83: màn hình thường (DPR 1) vẽ dư 1.5× rồi thu nhỏ -> cạnh khối nét, không răng cưa
    renderer.setPixelRatio(small ? Math.min(devicePixelRatio || 1, 2) : Math.min(2, Math.max(1.5, devicePixelRatio || 1)));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    var gl = renderer.domElement;
    gl.className = 'kw-iso-gl';
    gl.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;filter:saturate(1.06) contrast(1.06)';
    host.insertBefore(gl, host.firstChild);

    var scene = new THREE.Scene();
    var camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 600);
    var CAM = new V3(54, 38, 22).normalize();
    var camT = new V3(), zoom = o.zoom || 1, viewH = 16, aspect = 1, cw = 1, ch = 1;
    function resize() {
      var r = host.getBoundingClientRect();
      cw = Math.max(1, r.width); ch = Math.max(1, r.height); aspect = cw / ch;
      renderer.setSize(cw, ch, false);
      var base = o.view || (aspect < 0.9 ? 20 : 15);
      viewH = base / zoom;
      camera.left = -viewH * aspect / 2; camera.right = viewH * aspect / 2; camera.top = viewH / 2; camera.bottom = -viewH / 2;
      camera.updateProjectionMatrix();
    }
    var ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    if (ro) ro.observe(host); else addEventListener('resize', resize);

    /* ---------------- lights ---------------- */
    var hemi = new THREE.HemisphereLight('#e4f1ff', '#7d6f62', 0.4); scene.add(hemi);
    // v83: nắng chính mạnh hơn + đèn hắt lạnh phía đối diện -> 3 mặt khối sáng/tối rõ, nhìn "ra hình" hơn
    var fill = new THREE.DirectionalLight('#b9cdf5', 0.22); scene.add(fill, fill.target);
    var sun = new THREE.DirectionalLight('#fff0d6', 0.76);
    sun.castShadow = true;
    sun.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 120 });
    sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02; sun.shadow.radius = 2;
    scene.add(sun, sun.target);

    /* ---------------- materials / geometry cache ---------------- */
    var mats = {}, geos = {}, owned = [];
    // v83: màu "đậm đà" hơn — tăng độ bão hoà, hạ nhẹ độ sáng của các màu pastel để khối không bị bạc màu
    var hsl = {}, vc = new THREE.Color();
    function vivid(c) {
      vc.set(c); vc.getHSL(hsl);
      if (hsl.s < 0.04) return vc.setHSL(hsl.h, hsl.s, hsl.l > 0.9 ? hsl.l * 0.985 : hsl.l);
      var s = Math.min(0.92, hsl.s * 1.12 + 0.03), l = hsl.l > 0.7 ? 0.7 + (hsl.l - 0.7) * 0.75 : hsl.l * 0.97;
      return vc.setHSL(hsl.h, s, l);
    }
    function mat(c) { return mats[c] || (mats[c] = new THREE.MeshStandardMaterial({ color: vivid(c).clone(), roughness: 0.68, metalness: 0.02 })); }
    function matF(c) { var k = 'F' + c; return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: vivid(c).clone(), roughness: 0.66, metalness: 0.02, flatShading: true })); }
    function matT(c, op) { var k = 'T' + c + op; return mats[k] || (mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, metalness: 0, transparent: true, opacity: op, depthWrite: false })); }
    function rgeo(w, h, d, r) {
      r = Math.max(0, Math.min(r, w / 2 - 0.004, h / 2 - 0.004, d / 2 - 0.004));
      var k = 'r' + [w, h, d, r].map(function (v) { return v.toFixed(3); }).join();
      if (geos[k]) return geos[k];
      if (r < 0.012) return (geos[k] = new THREE.BoxGeometry(w, h, d));
      var N = 5, g = new THREE.BoxGeometry(1, 1, 1, N, N, N);
      var p = g.attributes.position, n = g.attributes.normal, half = [w / 2 - r, h / 2 - r, d / 2 - r], inner = 0.5 / N, dv = new V3(), v = [0, 0, 0];
      for (var i = 0; i < p.count; i++) {
        v[0] = p.getX(i); v[1] = p.getY(i); v[2] = p.getZ(i);
        var t = v.map(function (c) { return Math.sign(c) * Math.max(0, (Math.abs(c) - inner) / (0.5 - inner)); });
        dv.set(t[0], t[1], t[2]); if (dv.lengthSq() < 1e-6) dv.set(0, 1, 0); dv.normalize();
        p.setXYZ(i, Math.sign(v[0]) * half[0] + dv.x * r, Math.sign(v[1]) * half[1] + dv.y * r, Math.sign(v[2]) * half[2] + dv.z * r);
        n.setXYZ(i, dv.x, dv.y, dv.z);
      }
      p.needsUpdate = true; n.needsUpdate = true;
      return (geos[k] = g);
    }
    function cgeo(rt, rb, h, s) { var k = 'c' + [rt, rb, h, s]; return geos[k] || (geos[k] = new THREE.CylinderGeometry(rt, rb, h, s || 16)); }
    var SPH = new THREE.SphereGeometry(1, 18, 12), SPHL = new THREE.SphereGeometry(1, 10, 7), ICO = new THREE.IcosahedronGeometry(1, 1);
    var root = new THREE.Group(); scene.add(root);         // tĩnh (sẽ gộp)
    var dyn = new THREE.Group(); scene.add(dyn);           // động
    function sh(m, cast) { m.castShadow = cast !== false; m.receiveShadow = true; return m; }
    function M(c) { return typeof c === 'string' ? mat(c) : c; }
    function parentOf(op) { return (op && op.p) || (op && op.dyn ? dyn : root); }
    function box(x, y, z, w, h, d, c, op) {
      op = op || {};
      var m = sh(new THREE.Mesh(rgeo(w, h, d, op.r == null ? 0.08 : op.r), M(c)), op.cast);
      m.position.set(x, y + h / 2, z); if (op.ry) m.rotation.y = op.ry; if (op.rx) m.rotation.x = op.rx; if (op.rz) m.rotation.z = op.rz;
      parentOf(op).add(m); return m;
    }
    function cyl(x, y, z, r, h, c, op) {
      op = op || {};
      var m = sh(new THREE.Mesh(cgeo(op.r2 == null ? r : op.r2, r, h, op.seg || 16), op.flat ? matF(c) : M(c)), op.cast);
      m.position.set(x, y + h / 2, z); parentOf(op).add(m); return m;
    }
    function ball(x, y, z, r, c, op) {
      op = op || {};
      var m = sh(new THREE.Mesh(op.lumpy ? ICO : (op.lo ? SPHL : SPH), op.flat ? matF(c) : M(c)), op.cast);
      m.position.set(x, y, z); m.scale.set(r * (op.sx || 1), r * (op.sy || 1), r * (op.sz || 1)); parentOf(op).add(m); return m;
    }
    // Mái chùa/nhà: chóp cụt 4 cạnh, có đầu đao cong vểnh ở 4 góc (tips)
    function hipRoof(x, y, z, w, d, h, c, op) {
      op = op || {};
      var top = op.top == null ? 0.2 : op.top;
      var m = sh(new THREE.Mesh(cgeo(top * 0.7071, 0.7071, 1, 4), matF(c)));
      m.rotation.y = Math.PI / 4;
      var g = new THREE.Group(); g.add(m); g.scale.set(w, h, d); g.position.set(x, y + h / 2, z); parentOf(op).add(g);
      if (op.tips) {
        var tc = typeof op.tips === 'string' ? op.tips : c, s = op.tipS || Math.min(w, d) * 0.12 + 0.1;
        for (var sx = -1; sx <= 1; sx += 2) for (var sz = -1; sz <= 1; sz += 2) {
          var t = sh(new THREE.Mesh(cgeo(0, 0.5 * s, 2 * s, 6), matF(tc)));
          t.position.set(x + sx * (w / 2 - s * 0.2), y + s * 0.55, z + sz * (d / 2 - s * 0.2));
          t.rotation.z = -sx * 0.75; t.rotation.x = sz * 0.75; parentOf(op).add(t);
        }
      }
      if (op.ridge) { box(x, y + h - 0.02, z, Math.max(0.2, w * top * 1.02), 0.12, Math.max(0.12, d * top * 0.5), op.ridge, { r: 0.05, p: op.p }); }
      return g;
    }
    function gable(x, y, z, w, d, h, c, op) { // mái hai mái (nhà dân)
      op = op || {};
      var shp = new THREE.Shape(); shp.moveTo(-w / 2 - 0.15, 0); shp.lineTo(0, h); shp.lineTo(w / 2 + 0.15, 0); shp.lineTo(-w / 2 - 0.15, 0);
      var k = 'g' + [w, h, d].join(), g = geos[k] || (geos[k] = new THREE.ExtrudeGeometry(shp, { depth: d + 0.3, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 }));
      var m = sh(new THREE.Mesh(g, matF(c))); m.position.set(x, y, z - (d + 0.3) / 2);
      if (op.ry) { m.rotation.y = op.ry; m.position.set(x - (d + 0.3) / 2 * Math.sin(op.ry), y, z - (d + 0.3) / 2 * Math.cos(op.ry)); }
      parentOf(op).add(m); return m;
    }
    function canvasTex(w, h, draw) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
      var t = new THREE.CanvasTexture(c); t.anisotropy = 4; owned.push(t); return t;
    }
    function plaque(text, x, y, z, w, h, op) {
      op = op || {};
      var tex = canvasTex(512, Math.max(64, Math.round(512 * h / w)), function (g, cw2, ch2) {
        g.fillStyle = op.bg || '#b8322b'; g.fillRect(0, 0, cw2, ch2);
        if (op.border !== false) { g.strokeStyle = op.border || '#e8b84a'; g.lineWidth = ch2 * 0.1; g.strokeRect(0, 0, cw2, ch2); }
        var s = ch2 * (op.size || 0.52); g.font = '800 ' + s + 'px "Be Vietnam Pro", system-ui, sans-serif';
        while (g.measureText(text).width > cw2 * 0.86 && s > 10) { s -= 2; g.font = '800 ' + s + 'px "Be Vietnam Pro", system-ui, sans-serif'; }
        g.fillStyle = op.fg || '#ffd56b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, cw2 / 2, ch2 / 2 + 2);
      });
      var mm = new THREE.MeshBasicMaterial({ map: tex });
      if (op.glow) neon.push({ m: mm, day: new THREE.Color('#ffffff'), night: new THREE.Color('#ffffff') });
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mm);
      m.position.set(x, y, z); if (op.ry) m.rotation.y = op.ry; parentOf(op).add(m); return m;
    }
    // Ảnh (canvas/ảnh thật) dán lên mặt phẳng — dùng cho khung ảnh, poster, màn hình
    function picture(src, w, h, op) {
      op = op || {};
      var tex = new THREE.Texture(src); tex.needsUpdate = true; tex.anisotropy = 4; owned.push(tex);
      if (THREE.sRGBEncoding && op.srgb) tex.encoding = THREE.sRGBEncoding;
      var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), op.basic ? new THREE.MeshBasicMaterial({ map: tex }) : new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75 }));
      m.userData.tex = tex; return m;
    }

    /* ---------------- instancing ---------------- */
    var dummy = new THREE.Object3D(), tmpC = new THREE.Color();
    function inst(geo, material, items, op) {
      op = op || {};
      if (!items.length) return null;
      var im = new THREE.InstancedMesh(geo, material, items.length);
      for (var i = 0; i < items.length; i++) {
        var it = items[i];
        dummy.position.set(it.x, it.y || 0, it.z);
        dummy.rotation.set(it.rx || 0, it.ry || 0, it.rz || 0);
        dummy.scale.set(it.sx == null ? (it.s || 1) : it.sx, it.sy == null ? (it.s || 1) : it.sy, it.sz == null ? (it.s || 1) : it.sz);
        dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix);
        if (it.c) im.setColorAt(i, tmpC.copy(vivid(it.c)));
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = op.cast !== false; im.receiveShadow = true; im.frustumCulled = false;
      (op.p || scene).add(im); return im;
    }
    var WHITE = function (rough) { return new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: Math.min(0.85, (rough || 0.88) - 0.12), metalness: 0 }); };
    var UNIT = new THREE.BoxGeometry(1, 1, 1);
    // Mặt đất theo ô: fn(tx,ty) -> { top, c, depth? } | null. Gộp hết thành 1 InstancedMesh.
    function groundTiles(fn) {
      var items = [];
      for (var y = 0; y < TH; y++) for (var x = 0; x < TW; x++) {
        var t = fn(x, y); if (!t) continue;
        var dep = t.depth || 0.6, w = at(x, y);
        items.push({ x: w.x, y: t.top - dep / 2, z: w.z, sx: 1.002, sy: dep, sz: 1.002, c: t.c });
      }
      return inst(UNIT, WHITE(0.95), items, { cast: false });
    }
    function forest(list) { // list: {x,z,s,kind:'round'|'cone'|'puff'|'palm', c}
      var trunks = [], round = [], cone = [];
      list.forEach(function (t) {
        var s = t.s || 1;
        trunks.push({ x: t.x, y: 0.32 * s, z: t.z, sx: 0.1 * s, sy: 0.64 * s, sz: 0.1 * s, c: t.trunk || '#8a6a4a' });
        if (t.kind === 'cone') cone.push({ x: t.x, y: 1.05 * s, z: t.z, sx: 0.46 * s, sy: 0.82 * s, sz: 0.46 * s, c: t.c || '#3f9a5c' });
        else if (t.kind === 'puff') { round.push({ x: t.x, y: 0.95 * s, z: t.z, s: 0.55 * s, c: t.c || '#9fd25a' }); round.push({ x: t.x + 0.2 * s, y: 1.25 * s, z: t.z - 0.12 * s, s: 0.36 * s, c: t.c || '#9fd25a' }); }
        else round.push({ x: t.x, y: 0.98 * s, z: t.z, s: 0.58 * s, c: t.c || '#9fd25a' });
      });
      inst(cgeo(0.8, 1, 1, 7), WHITE(), trunks);
      inst(SPH, WHITE(0.92), round);
      inst(SPH, WHITE(0.92), cone);
    }

    /* ---------------- coordinates ---------------- */
    function at(tx, ty) { return { x: tx + 0.5 - TW / 2, z: ty + 0.5 - TH / 2 }; }
    var pv = new V3();
    function project(x, y, z) { pv.set(x, y, z).project(camera); return { x: (pv.x + 1) / 2 * cw, y: (1 - pv.y) / 2 * ch }; }
    function projectTile(tx, ty, h) { return project(tx - TW / 2, h || 0, ty - TH / 2); }
    var ray = new THREE.Raycaster(), plane = new THREE.Plane(new V3(0, 1, 0), 0), nd = new THREE.Vector2();
    function pick(clientX, clientY, h) {
      var r = host.getBoundingClientRect();
      nd.set((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1);
      ray.setFromCamera(nd, camera);
      if (h === true) { // bấm trúng vật thể 3D (mái nhà, quầy, người…) -> ô dưới vật đó
        var hits = ray.intersectObjects(scene.children, true);
        for (var i = 0; i < hits.length; i++) {
          var ob = hits[i].object, mt = ob.material;
          if (ob.isSprite || ob === rainMesh || ob === water || (mt && mt.transparent && mt.opacity < 0.9) || ob.userData.noPick) continue;
          var q = hits[i].point.clone().addScaledVector(ray.ray.direction, 0.06);
          return { tx: q.x + TW / 2, ty: q.z + TH / 2, y: q.y };
        }
        h = 0;
      }
      plane.constant = -(h || 0);
      var p = new V3(); if (!ray.ray.intersectPlane(plane, p)) return null;
      return { tx: p.x + TW / 2, ty: p.z + TH / 2 };
    }

    /* ---------------- glow / neon (đèn ban đêm) ---------------- */
    var glowTex = canvasTex(128, 128, function (x) {
      var g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    });
    var glows = [], neon = [], moodDirty = true;
    function glow(x, y, z, size, color) {
      var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: color || '#ffbf6b', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.position.set(x, y, z); s.scale.setScalar((size || 2) * 1.5); dyn.add(s); glows.push(s); moodDirty = true; return s;
    }
    function pool(x, z, r, color, y) { // vũng sáng ấm trên mặt đất ban đêm
      var m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: glowTex, color: color || '#ffb45e', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(x, y == null ? 0.09 : y, z); m.scale.set(r * 2, r * 2, 1); m.userData.noPick = true; m.userData.pool = true; dyn.add(m); glows.push(m); moodDirty = true; return m;
    }
    function lit(day, night) { // vật liệu sáng lên ban đêm (cửa sổ, đèn lồng, biển hiệu)
      var m = new THREE.MeshBasicMaterial({ color: day });
      neon.push({ m: m, day: new THREE.Color(day), night: new THREE.Color(night) }); moodDirty = true; return m;
    }

    /* ---------------- base island + water ---------------- */
    var water = null;
    function islandBase(op) {
      op = op || {};
      var w = TW + (op.pad || 0) * 2, d = TH + (op.pad || 0) * 2;
      box(0, -2.2, 0, w + 0.5, 1.6, d + 0.5, op.dirt || '#c08a5a', { r: 0.35, cast: false });
      box(0, -0.62, 0, w + 0.2, 0.3, d + 0.2, op.edge || '#a8764c', { r: 0.12, cast: false });
      var wm = new THREE.MeshStandardMaterial({ color: op.water || '#3fb6e0', roughness: 0.5, metalness: 0 });
      water = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), wm); water.rotation.x = -Math.PI / 2; water.position.y = -1.0; water.receiveShadow = true; scene.add(water);
    }

    /* ---------------- người (vinyl, giống avatar cư dân) ---------------- */
    var SCALE = o.personScale || 0.56;
    function person(pal) {
      pal = pal || {};
      var g = new THREE.Group(), body = new THREE.Group(); g.add(body);
      var skin = pal.skin || '#f2c9a6', hair = pal.hair || '#2b2530', shirt = pal.shirt || '#8b7cf6', shirt2 = pal.shirt2 || shirt, pants = pal.pants || '#3b3f6b', shoe = pal.shoe || '#3a2a20';
      var hips = new THREE.Group(); hips.position.y = 0.52; body.add(hips);
      function leg(sx) {
        var p = new THREE.Group(); p.position.set(sx * 0.13, 0, 0); hips.add(p);
        var m = sh(new THREE.Mesh(rgeo(0.17, 0.42, 0.19, 0.08), mat(pal.robe ? shirt2 : pants))); m.position.y = -0.24; p.add(m);
        var f = sh(new THREE.Mesh(rgeo(0.2, 0.12, 0.28, 0.05), mat(shoe))); f.position.set(0, -0.47, 0.04); p.add(f); return p;
      }
      var lL = leg(-1), lR = leg(1);
      var upper = new THREE.Group(); hips.add(upper);
      var torso = sh(new THREE.Mesh(pal.robe ? cgeo(0.25, 0.4, 0.86, 18) : cgeo(0.25, 0.31, 0.56, 18), mat(shirt)));
      torso.position.y = pal.robe ? 0.0 : 0.3; upper.add(torso);
      if (!pal.robe) { var belt = sh(new THREE.Mesh(cgeo(0.315, 0.32, 0.1, 18), mat(shirt2))); belt.position.y = 0.06; upper.add(belt); }
      else { var sash = sh(new THREE.Mesh(cgeo(0.3, 0.33, 0.08, 18), mat(shirt2))); sash.position.y = 0.3; upper.add(sash); }
      function arm(sx) {
        var p = new THREE.Group(); p.position.set(sx * 0.32, 0.52, 0); upper.add(p);
        var m = sh(new THREE.Mesh(rgeo(0.14, 0.44, 0.15, 0.07), mat(shirt))); m.position.y = -0.2; p.add(m);
        var hd = sh(new THREE.Mesh(SPH, mat(skin))); hd.scale.setScalar(0.085); hd.position.y = -0.45; p.add(hd); return p;
      }
      var aL = arm(-1), aR = arm(1);
      var head = new THREE.Group(); head.position.y = 0.93; upper.add(head);
      var hd2 = sh(new THREE.Mesh(SPH, mat(skin))); hd2.scale.setScalar(0.38); head.add(hd2);
      for (var s = -1; s <= 1; s += 2) { var ear = sh(new THREE.Mesh(SPH, mat(skin))); ear.scale.set(0.07, 0.09, 0.05); ear.position.set(s * 0.37, -0.02, 0); head.add(ear); }
      var style = pal.style || (pal.bald ? 'bald' : 'short');
      if (style === 'bald') { var cap = sh(new THREE.Mesh(SPH, mat(pal.hair || skin))); cap.scale.set(0.385, 0.3, 0.385); cap.position.set(0, 0.1, -0.03); head.add(cap); }
      else {
        var hr = sh(new THREE.Mesh(SPH, mat(hair))); hr.scale.set(0.405, 0.37, 0.41); hr.position.set(0, 0.09, -0.07); head.add(hr);
        var fr = sh(new THREE.Mesh(rgeo(0.64, 0.15, 0.22, 0.07), mat(hair))); fr.position.set(style === 'side' ? 0.06 : 0, 0.25, 0.22); fr.rotation.x = -0.42; if (style === 'side') fr.rotation.z = -0.18; head.add(fr);
        if (style === 'bob' || style === 'long') { var b = sh(new THREE.Mesh(rgeo(0.82, style === 'long' ? 0.8 : 0.46, 0.52, 0.2), mat(hair))); b.position.set(0, style === 'long' ? -0.2 : -0.07, -0.11); head.add(b); }
        if (style === 'buns') for (var t = -1; t <= 1; t += 2) { var bn = sh(new THREE.Mesh(SPH, mat(hair))); bn.scale.setScalar(0.15); bn.position.set(t * 0.28, 0.3, -0.05); head.add(bn); }
        if (style === 'messy') for (var q = 0; q < 5; q++) { var sp = sh(new THREE.Mesh(cgeo(0, 0.08, 0.2, 5), mat(hair))); sp.position.set(-0.24 + q * 0.12, 0.38, -0.02 + (q % 2) * 0.06); sp.rotation.z = (q - 2) * 0.3; head.add(sp); }
      }
      for (var e = -1; e <= 1; e += 2) {
        var ey = new THREE.Mesh(SPH, mat('#2a2230')); ey.scale.set(0.046, 0.062, 0.03); ey.position.set(e * 0.135, 0.0, 0.35); head.add(ey);
        var hl = new THREE.Mesh(SPH, mat('#ffffff')); hl.scale.setScalar(0.014); hl.position.set(e * 0.135 + 0.014, 0.02, 0.38); head.add(hl);
        var bl = new THREE.Mesh(SPH, mat('#f4a3a8')); bl.scale.set(0.062, 0.034, 0.02); bl.position.set(e * 0.215, -0.09, 0.315); head.add(bl);
      }
      var mouth = new THREE.Mesh(SPH, mat('#b5523f')); mouth.scale.set(0.04, 0.018, 0.02); mouth.position.set(0, -0.12, 0.36); head.add(mouth);
      if (pal.cap) { var cp = sh(new THREE.Mesh(SPH, mat(pal.cap))); cp.scale.set(0.4, 0.22, 0.4); cp.position.set(0, 0.22, -0.02); head.add(cp); var br = sh(new THREE.Mesh(rgeo(0.4, 0.04, 0.26, 0.02), mat(pal.cap))); br.position.set(0, 0.2, 0.32); head.add(br); }
      if (pal.glasses) for (var gq = -1; gq <= 1; gq += 2) { var gl2 = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 14), mat('#2a1f2a')); gl2.position.set(gq * 0.135, 0.0, 0.37); head.add(gl2); }
      if (pal.tie) { var ti = sh(new THREE.Mesh(rgeo(0.08, 0.3, 0.03, 0.01), mat(pal.tie))); ti.position.set(0, 0.36, 0.27); upper.add(ti); }
      if (pal.phone) { var phn = sh(new THREE.Mesh(rgeo(0.1, 0.16, 0.03, 0.01), mat('#2b2530'))); phn.position.set(0, -0.44, 0.08); aR.add(phn); }
      if (pal.hat) { var nl = sh(new THREE.Mesh(cgeo(0.02, 0.56, 0.32, 20), matF('#e8d28f'))); nl.position.y = 0.38; head.add(nl); }
      if (pal.bag) { var bg = sh(new THREE.Mesh(rgeo(0.34, 0.36, 0.16, 0.06), mat(pal.bag))); bg.position.set(0, 0.32, -0.3); upper.add(bg); }
      if (pal.book) { var bk = sh(new THREE.Mesh(rgeo(0.06, 0.26, 0.2, 0.02), mat('#c8553d'))); bk.position.set(0, -0.4, 0.05); aL.add(bk); }
      var broom = new THREE.Group(); broom.visible = false; aR.add(broom);
      var st = sh(new THREE.Mesh(cgeo(0.025, 0.025, 1.1, 6), mat('#c99a5e'))); st.position.set(0, -0.4, 0.12); st.rotation.x = 0.5; broom.add(st);
      var bh = sh(new THREE.Mesh(cgeo(0.06, 0.2, 0.32, 8), mat('#e6c36a'))); bh.position.set(0, -0.92, 0.38); bh.rotation.x = 0.5; broom.add(bh);
      var stick = new THREE.Group(); stick.visible = false; upper.add(stick);
      var ss = new THREE.Mesh(cgeo(0.015, 0.015, 0.5, 5), mat('#c23a2a')); ss.position.set(0, 0.55, 0.42); stick.add(ss);
      var ember = new THREE.Mesh(SPH, new THREE.MeshBasicMaterial({ color: '#ff9a3a' })); ember.scale.setScalar(0.03); ember.position.set(0, 0.8, 0.42); stick.add(ember);
      g.scale.setScalar(SCALE * (pal.scale || 1));
      g.userData = { body: body, hips: hips, upper: upper, head: head, lL: lL, lR: lR, aL: aL, aR: aR, broom: broom, stick: stick, phase: Math.random() * 6, ry: 0 };
      return g;
    }
    var DIR_RY = { down: 0, up: Math.PI, right: Math.PI / 2, left: -Math.PI / 2 };
    function ease(a, b, k) { return a + (b - a) * k; }
    // s: { moving, dir|ry, pose, broom, incense, speed }
    function pose(p, s, dt) {
      var u = p.userData, k = Math.min(1, dt * 14);
      if (s.moving) u.phase += dt * 11 * (s.speed || 1);
      var w = s.moving ? Math.sin(u.phase) : 0;
      var T = { lL: s.moving ? w * 0.7 : 0, lR: s.moving ? -w * 0.7 : 0, aL: s.moving ? -w * 0.55 : 0, aR: s.moving ? w * 0.55 : 0, aLz: 0, aRz: 0, y: s.moving ? Math.abs(w) * 0.07 : 0, tilt: 0, head: 0 };
      var ps = s.pose;
      if (ps === 'join' || s.incense) { T.aL = T.aR = -1.15; T.aLz = -0.5; T.aRz = 0.5; }
      else if (ps === 'bow1') { T.lL = T.lR = -1.45; T.y = -0.36; T.aL = T.aR = -1.0; T.aLz = -0.45; T.aRz = 0.45; T.tilt = 0.25; }
      else if (ps === 'bow2') { T.lL = T.lR = -1.45; T.y = -0.36; T.aL = T.aR = -2.2; T.aLz = -0.2; T.aRz = 0.2; T.tilt = 1.0; T.head = 0.3; }
      else if (ps === 'pL') { T.aL = -1.55; T.aR = -0.3; T.aRz = 0.2; }
      else if (ps === 'pR') { T.aR = -1.55; T.aL = -0.3; T.aLz = -0.2; }
      else if (ps === 'pU') { T.aL = T.aR = -2.9; }
      else if (ps === 'kick') { T.lR = -1.35; T.aL = -0.6; T.aR = 0.5; T.tilt = -0.15; }
      else if (ps === 'sit') { T.lL = T.lR = -1.5; T.y = -0.26; T.aL = T.aR = -0.4; }
      else if (ps === 'wave') { T.aRz = 2.6 + Math.sin(u.phase * 2 + performance.now() / 90) * 0.25; }
      if (s.broom && !ps) { T.aR = -0.45 + (s.moving ? Math.sin(u.phase) * 0.35 : 0); }
      u.lL.rotation.x = ease(u.lL.rotation.x, T.lL, k); u.lR.rotation.x = ease(u.lR.rotation.x, T.lR, k);
      u.aL.rotation.x = ease(u.aL.rotation.x, T.aL, k); u.aR.rotation.x = ease(u.aR.rotation.x, T.aR, k);
      u.aL.rotation.z = ease(u.aL.rotation.z, T.aLz, k); u.aR.rotation.z = ease(u.aR.rotation.z, T.aRz, k);
      u.body.position.y = ease(u.body.position.y, T.y, k); u.upper.rotation.x = ease(u.upper.rotation.x, T.tilt, k); u.head.rotation.x = ease(u.head.rotation.x, T.head, k);
      u.broom.visible = !!s.broom; u.stick.visible = !!s.incense;
      var ry = s.ry != null ? s.ry : DIR_RY[s.dir] != null ? DIR_RY[s.dir] : u.ry;
      var d = Math.atan2(Math.sin(ry - u.ry), Math.cos(ry - u.ry)); u.ry += d * Math.min(1, dt * 16); p.rotation.y = u.ry;
    }
    function cat() {
      var g = new THREE.Group(), c = '#f0a050', w = '#ffffff';
      var b = sh(new THREE.Mesh(SPH, mat(c))); b.scale.set(0.42, 0.26, 0.3); b.position.y = 0.26; g.add(b);
      var bel = sh(new THREE.Mesh(SPH, mat(w))); bel.scale.set(0.26, 0.17, 0.22); bel.position.set(0.12, 0.2, 0.08); g.add(bel);
      var h = sh(new THREE.Mesh(SPH, mat(c))); h.scale.setScalar(0.21); h.position.set(0.34, 0.34, 0.1); g.add(h);
      for (var s = -1; s <= 1; s += 2) { var e = sh(new THREE.Mesh(cgeo(0, 0.07, 0.14, 4), mat(c))); e.position.set(0.34 + s * 0.1, 0.55, 0.06); g.add(e); }
      var t = sh(new THREE.Mesh(cgeo(0.05, 0.06, 0.5, 6), mat('#c97a32'))); t.rotation.z = Math.PI / 2.3; t.position.set(-0.42, 0.24, -0.1); g.add(t);
      g.scale.setScalar(0.9); return g;
    }
    function duck() {
      var g = new THREE.Group();
      var b = sh(new THREE.Mesh(SPH, mat('#ffd84a'))); b.scale.set(0.2, 0.16, 0.25); b.position.y = 0.16; g.add(b);
      var h = sh(new THREE.Mesh(SPH, mat('#ffd84a'))); h.scale.setScalar(0.12); h.position.set(0, 0.36, 0.13); g.add(h);
      var k = new THREE.Mesh(SPH, mat('#ff8a3d')); k.scale.set(0.07, 0.03, 0.08); k.position.set(0, 0.34, 0.26); g.add(k);
      for (var s = -1; s <= 1; s += 2) { var e = new THREE.Mesh(SPH, mat('#2a2230')); e.scale.setScalar(0.022); e.position.set(s * 0.06, 0.39, 0.23); g.add(e); }
      return g;
    }

    /* ---------------- đồng bộ nhân vật với thực thể của game ---------------- */
    var ents = new Map(), seen = new Set();
    // spec: { key, make: () => Object3D, x, z, y?, dir|ry, moving, pose, broom, incense, speed, hidden, human:boolean }
    function sync(list, dt) {
      seen.clear();
      for (var i = 0; i < list.length; i++) {
        var s = list[i]; if (!s || s.hidden) continue;
        var rec = ents.get(s.id);
        if (!rec || rec.key !== s.key) { if (rec) dyn.remove(rec.o); rec = { key: s.key, o: s.make(), human: s.human !== false }; dyn.add(rec.o); ents.set(s.id, rec); }
        seen.add(s.id);
        rec.o.position.set(s.x, s.y || 0, s.z);
        if (rec.human) pose(rec.o, s, dt);
        else if (s.ry != null) rec.o.rotation.y = s.ry;
        else if (DIR_RY[s.dir] != null) rec.o.rotation.y = DIR_RY[s.dir];
      }
      ents.forEach(function (rec, id) { if (!seen.has(id)) { dyn.remove(rec.o); ents.delete(id); } });
    }

    /* ---------------- ánh sáng theo giờ + mưa ---------------- */
    var mood = { night: -1, rain: 0 };
    var C = function (c) { return new THREE.Color(c); };
    var DAY = { hs: C('#e4f1ff'), hg: C('#7d6f62'), hi: 0.4, sc: C('#fff0d6'), si: 0.76, bg: ['#7cc8f2', '#d9f1ff'], water: C('#3fb6e0') };
    var DUSK = { hs: C('#ffcfae'), hg: C('#6e5266'), hi: 0.4, sc: C('#ff9f5e'), si: 0.78, bg: ['#f08a6a', '#ffd3a0'], water: C('#4f8fc0') };
    var NIGHT = { hs: C('#7a6fd0'), hg: C('#2a2246'), hi: 0.5, sc: C('#9fb0ff'), si: 0.3, bg: ['#120f2e', '#2d2358'], water: C('#1d2c58') };
    function vnHour() { var d = new Date(Date.now() + 7 * 3600e3); return d.getUTCHours() + d.getUTCMinutes() / 60; }
    function nightLevel(h) { if (h >= 6.5 && h < 16.5) return 0; if (h >= 16.5 && h < 18) return 0.35 * (h - 16.5) / 1.5; if (h >= 18 && h < 19) return 0.35 + 0.65 * (h - 18); if (h >= 5.5 && h < 6.5) return 1 - (h - 5.5); return 1; }
    var bgCss = '';
    function applyMood(force) {
      var h = G.__kwIsoHour != null ? G.__kwIsoHour : o.hour != null ? o.hour : vnHour(), n = nightLevel(h), dusk = h >= 16 && h < 19.5 ? Math.max(0, 1 - Math.abs(h - 17.7) / 1.6) : 0;
      if (!force && Math.abs(n - mood.night) < 0.01 && mood.dusk === dusk && mood.rainApplied === mood.rain) return;
      mood.night = n; mood.dusk = dusk; mood.rainApplied = mood.rain;
      var a = DAY, tmp = {};
      ['hs', 'hg', 'sc', 'water'].forEach(function (k) { tmp[k] = a[k].clone().lerp(DUSK[k], dusk * (1 - n)).lerp(NIGHT[k], n); });
      var r = mood.rain;
      hemi.color.copy(tmp.hs); hemi.groundColor.copy(tmp.hg); hemi.intensity = ease(ease(DAY.hi, NIGHT.hi, n), 0.5, r * 0.4); fill.intensity = ease(0.22, 0.12, n);
      sun.color.copy(tmp.sc); sun.intensity = ease(DAY.si, NIGHT.si, n) * (1 - r * 0.55);
      if (water) water.material.color.copy(tmp.water).lerp(C('#6f8f9e'), r * 0.4);
      glows.forEach(function (g) { g.material.opacity = Math.min(1, Math.max(0, n * 1.25 - 0.1)) * (g.userData.pool ? 0.85 : 1); });
      neon.forEach(function (x) { x.m.color.copy(x.day).lerp(x.night, n); });
      var top = n > 0.5 ? NIGHT.bg[0] : dusk > 0.3 ? DUSK.bg[0] : DAY.bg[0], bot = n > 0.5 ? NIGHT.bg[1] : dusk > 0.3 ? DUSK.bg[1] : DAY.bg[1];
      if (r > 0.3 && n < 0.5) { top = '#b6c3cf'; bot = '#dfe5e8'; }
      var css = 'linear-gradient(180deg,' + top + ',' + bot + ')';
      if (css !== bgCss) { bgCss = css; host.style.background = css; }
    }
    var rainMesh = null, RAIN_N = small ? 260 : 520, drops = [];
    function setRain(level) {
      mood.rain = Math.max(0, Math.min(1, level || 0));
      if (mood.rain > 0 && !rainMesh) {
        rainMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.02, 0.5, 0.02), new THREE.MeshBasicMaterial({ color: '#cfe3f2', transparent: true, opacity: 0.55 }), RAIN_N);
        rainMesh.frustumCulled = false; scene.add(rainMesh);
        for (var i = 0; i < RAIN_N; i++) drops.push({ x: (Math.random() - 0.5) * 40, y: Math.random() * 14, z: (Math.random() - 0.5) * 40 });
      }
      if (rainMesh) rainMesh.visible = mood.rain > 0;
      applyMood(true);
    }
    function stepRain(dt) {
      if (!rainMesh || !rainMesh.visible) return;
      var n = Math.floor(RAIN_N * mood.rain);
      for (var i = 0; i < RAIN_N; i++) {
        var d = drops[i];
        d.y -= dt * 16; if (d.y < 0) { d.y = 12 + Math.random() * 3; d.x = (Math.random() - 0.5) * 40; d.z = (Math.random() - 0.5) * 40; }
        dummy.position.set(camT.x + d.x, d.y, camT.z + d.z); dummy.rotation.set(0, 0, 0.12); dummy.scale.setScalar(i < n ? 1 : 0); dummy.updateMatrix(); rainMesh.setMatrixAt(i, dummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }

    /* ---------------- gộp mesh tĩnh (ít draw call -> mượt trên điện thoại) ---------------- */
    function freeze() {
      root.updateMatrixWorld(true);
      var buckets = new Map(), kill = [];
      root.traverse(function (m) {
        if (!m.isMesh || m.isInstancedMesh || m.userData.keep || !m.material || Array.isArray(m.material) || m.material.map || m.material.transparent) return;
        var key = m.material.uuid + (m.castShadow ? 'c' : 'n');
        var g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
        g.applyMatrix4(m.matrixWorld);
        var b = buckets.get(key); if (!b) { b = { mat: m.material, cast: m.castShadow, pos: [], nor: [] }; buckets.set(key, b); }
        b.pos.push(g.attributes.position.array); b.nor.push(g.attributes.normal.array); g.dispose(); kill.push(m);
      });
      kill.forEach(function (m) { m.parent.remove(m); });
      buckets.forEach(function (b) {
        var len = b.pos.reduce(function (a, x) { return a + x.length; }, 0), P = new Float32Array(len), N = new Float32Array(len), off = 0;
        for (var i = 0; i < b.pos.length; i++) { P.set(b.pos[i], off); N.set(b.nor[i], off); off += b.pos[i].length; }
        var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
        g.computeBoundingSphere(); owned.push(g);
        var mesh = new THREE.Mesh(g, b.mat); mesh.castShadow = b.cast; mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; root.add(mesh);
      });
      // các group rỗng còn lại
      var empties = []; root.traverse(function (x) { if (x !== root && x.type === 'Group' && !x.children.length) empties.push(x); });
      empties.forEach(function (x) { x.parent && x.parent.remove(x); });
    }

    /* ---------------- vòng render ---------------- */
    var moodT = 0, wt = 0;
    function follow(x, z, dt, snap) {
      var k = snap ? 1 : 1 - Math.pow(0.0025, dt || 0.016);
      camT.x += (x - camT.x) * k; camT.z += (z - camT.z) * k;
      if (o.clamp) { camT.x = Math.max(o.clamp.x0, Math.min(o.clamp.x1, camT.x)); camT.z = Math.max(o.clamp.z0, Math.min(o.clamp.z1, camT.z)); }
    }
    function render(dt) {
      dt = dt || 0.016;
      moodT -= dt; if (moodDirty) { moodDirty = false; applyMood(true); } else if (moodT <= 0) { moodT = 5; applyMood(false); }
      stepRain(dt);
      if (water) { wt += dt; water.position.y = -1.0 + Math.sin(wt * 0.8) * 0.03; }
      camera.position.copy(camT).addScaledVector(CAM, 150); camera.lookAt(camT);
      sun.position.set(camT.x + 16, 21, camT.z + 6); sun.target.position.copy(camT);
      fill.position.set(camT.x - 4, 9, camT.z + 20); fill.target.position.copy(camT);
      var ext = Math.min(30, viewH * 0.95 + 4); var sc = sun.shadow.camera;
      if (Math.abs(sc.right - ext) > 0.5) { sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.updateProjectionMatrix(); }
      renderer.render(scene, camera);
    }
    function setZoom(z) { zoom = Math.max(o.minZoom || 0.55, Math.min(o.maxZoom || 2.4, z)); resize(); }
    function dispose() {
      if (ro) ro.disconnect(); else removeEventListener('resize', resize);
      scene.traverse(function (x) { if (x.geometry) x.geometry.dispose(); if (x.material) { (Array.isArray(x.material) ? x.material : [x.material]).forEach(function (m) { if (m.map) m.map.dispose(); m.dispose(); }); } });
      Object.keys(geos).forEach(function (k) { geos[k].dispose(); });
      owned.forEach(function (t) { t.dispose && t.dispose(); });
      renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) { /* ignore */ }
      if (gl.parentNode) gl.parentNode.removeChild(gl);
      host.style.background = '';
    }
    resize(); applyMood(true);
    return {
      THREE: THREE, scene: scene, camera: camera, renderer: renderer, root: root, dyn: dyn, small: small, W: TW, H: TH,
      mat: mat, matF: matF, matT: matT, vivid: function (c) { return vivid(c).clone(); }, rgeo: rgeo, cgeo: cgeo, SPH: SPH, box: box, cyl: cyl, ball: ball, hipRoof: hipRoof, gable: gable,
      canvasTex: canvasTex, plaque: plaque, picture: picture, inst: inst, groundTiles: groundTiles, forest: forest, islandBase: islandBase,
      glow: glow, pool: pool, lit: lit, person: person, pose: pose, cat: cat, duck: duck, sync: sync, at: at,
      project: project, projectTile: projectTile, pick: pick, follow: follow, render: render, resize: resize, freeze: freeze,
      setRain: setRain, useWater: function (m) { water = m; moodDirty = true; }, // v83: nước riêng của cảnh cũng đổi màu theo giờ
       applyMood: function () { applyMood(true); }, isNight: function () { return mood.night > 0.5; },
      zoomBy: function (f) { setZoom(zoom * f); },
      setHour: function (h) { if (h == null ? o.hour != null : Math.abs((o.hour == null ? -9 : o.hour) - h) > 0.05) { o.hour = h; moodDirty = true; } },
      setVisible: function (v) { gl.style.display = v ? 'block' : 'none'; }, getZoom: function () { return zoom; }, size: function () { return { w: cw, h: ch }; },
      dispose: dispose,
    };
  }

  // Overlay 2D: nhãn bo tròn, thẻ tên, bong bóng lời nói (vẽ trên canvas phủ trên 3D cho chữ luôn nét)
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  var FONT = '"Be Vietnam Pro", system-ui, sans-serif';
  function pill(g, text, x, y, op) {
    op = op || {}; var k = op.k || 1, fs = Math.round((op.size || 12) * k);
    g.font = (op.weight || 700) + ' ' + fs + 'px ' + FONT;
    var dot = op.dot ? 12 * k : 0, tw = g.measureText(text).width, w = tw + 18 * k + dot, h = fs + 12 * k;
    var X = x - w / 2, Y = y - h / 2;
    g.save();
    g.shadowColor = 'rgba(20,24,40,.22)'; g.shadowBlur = 8 * k; g.shadowOffsetY = 2 * k;
    g.fillStyle = op.bg || 'rgba(255,255,255,.94)'; rr(g, X, Y, w, h, h / 2); g.fill();
    g.restore();
    if (op.border) { g.strokeStyle = op.border; g.lineWidth = 1.5 * k; rr(g, X, Y, w, h, h / 2); g.stroke(); }
    if (op.dot) { g.fillStyle = op.dot; g.beginPath(); g.arc(X + 10 * k, y, 4 * k, 0, 7); g.fill(); }
    g.fillStyle = op.fg || '#23262e'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.fillText(text, X + 9 * k + dot, y + 0.5 * k);
    return { x: X, y: Y, w: w, h: h };
  }
  function bubble(g, text, x, y, op) {
    op = op || {}; var k = op.k || 1, fs = Math.round(13 * k);
    g.font = '600 ' + fs + 'px ' + FONT;
    var w = g.measureText(text).width + 20 * k, h = fs + 14 * k, X = x - w / 2, Y = y - h - 8 * k;
    g.save(); g.globalAlpha = op.alpha == null ? 1 : op.alpha;
    g.shadowColor = 'rgba(20,24,40,.25)'; g.shadowBlur = 10 * k; g.shadowOffsetY = 3 * k;
    g.fillStyle = '#ffffff'; rr(g, X, Y, w, h, 10 * k); g.fill();
    g.beginPath(); g.moveTo(x - 6 * k, Y + h - 1); g.lineTo(x, Y + h + 7 * k); g.lineTo(x + 6 * k, Y + h - 1); g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#23262e'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, Y + h / 2 + 0.5 * k);
    g.restore();
  }
  function floatText(g, text, x, y, op) {
    op = op || {}; var k = op.k || 1;
    g.save(); g.globalAlpha = op.alpha == null ? 1 : op.alpha;
    g.font = '800 ' + Math.round((op.size || 17) * k) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 4 * k; g.strokeStyle = 'rgba(255,255,255,.95)'; g.strokeText(text, x, y);
    g.fillStyle = op.col || '#c2410c'; g.fillText(text, x, y); g.restore();
  }
  function hint(g, x, y, t, k) { // dấu "!" nhấp nhô trên đầu khi có thể tương tác
    k = k || 1; var yy = y + Math.sin(t * 6) * 3 * k;
    g.save(); g.shadowColor = 'rgba(20,24,40,.3)'; g.shadowBlur = 6 * k;
    g.fillStyle = '#ffb347'; g.beginPath(); g.arc(x, yy, 11 * k, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#23262e'; g.font = '900 ' + Math.round(15 * k) + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', x, yy + 1);
  }

  G.KwIso = { create: create, pill: pill, bubble: bubble, floatText: floatText, hint: hint, rr: rr, FONT: FONT };
})(typeof globalThis !== 'undefined' ? globalThis : window);
