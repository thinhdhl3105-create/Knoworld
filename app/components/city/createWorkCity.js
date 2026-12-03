// v88: WorkStation City 3D (three.js r128, cùng phong cách isometric với Knoworld City / Creative City).
// createWorkCity(root, labelsEl, { onSelect(id) }) -> { focus(id), home(), destroy() }
import * as THREE_NS from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { mulberry32 } from '@/lib/workstation/engine';

const THREE = { ...THREE_NS, OrbitControls };
export const WS_DISTRICTS = [
  { id: 'hub', name: 'Tháp Điều Phối', short: 'Điều Phối', color: '#ffb547', cx: 0, cz: 0,
    desc: 'Trái tim WorkStation. Nhìn nhanh bài kiểm tra đang mở, số phiếu đã chấm và số phiếu còn chờ thầy duyệt, rồi đi thẳng tới trạm cần làm.' },
  { id: 'bank', name: 'Xưởng Ra Đề', short: 'Ra Đề', color: '#7ee8ff', cx: -30, cz: -30, step: 0,
    desc: 'Nhập ngân hàng câu hỏi (dán văn bản hoặc file Excel), chọn số mã đề. Máy xáo thứ tự câu và thứ tự A/B/C/D cho từng mã đề, thầy chỉ giữ một bộ đáp án gốc.' },
  { id: 'print', name: 'Xưởng In Phiếu', short: 'In Phiếu', color: '#ffd27a', cx: 30, cz: -30, step: 1,
    desc: 'Tải phiếu trả lời chuẩn (4 ô định vị, tô MSSV và mã đề) cùng đề thi PDF của từng mã đề để mang đi in.' },
  { id: 'grade', name: 'Phòng Chấm Thi', short: 'Chấm Thi', color: '#5ee0a0', cx: 30, cz: 30, step: 2,
    desc: 'Tải lên file PDF scan hoặc ảnh chụp phiếu. Máy đọc MSSV, mã đề, đáp án và cho điểm trong vài giây. Phiếu tô mờ, tô hai ô được đánh dấu để thầy duyệt lại.' },
  { id: 'report', name: 'Kho Điểm', short: 'Kho Điểm', color: '#c6bfff', cx: -30, cz: 30, step: 3,
    desc: 'Bảng điểm, phổ điểm và phân tích từng câu: câu khó, câu dễ, câu phân loại kém, đáp án nhiễu nào hút sinh viên. Xuất Excel theo lớp.' },
  { id: 'lotW', name: 'Lô trống phía Tây', short: 'Lô trống', color: '#8f97b8', cx: -76, cz: 0, empty: true,
    desc: 'Đất trống chờ xây trạm mới, ví dụ điểm danh bằng QR, lịch dạy trong ngày hoặc chấm tự luận theo rubric.' },
  { id: 'lotE', name: 'Lô trống phía Đông', short: 'Lô trống', color: '#8f97b8', cx: 76, cz: 0, empty: true,
    desc: 'Đất trống chờ xây trạm mới. Thầy muốn thêm công cụ gì cho công việc thì dựng ở đây.' },
];

export function createWorkCity(root, labelsEl, opts = {}) {
  let gl;
  try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') || c.getContext('webgl'); } catch (e) { /* ignore */ }
  if (!gl) { root.innerHTML = '<div class="city-fail">Trình duyệt không hiển thị được thành phố 3D. Dùng các nút trạm phía trên nhé.</div>'; return { focus() {}, home() {}, destroy() { root.innerHTML = ''; } }; }
  const RW = () => root.clientWidth || innerWidth, RH = () => root.clientHeight || innerHeight;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(innerWidth, innerHeight) < 600;
  const rnd = mulberry32(20261203), pick = (a) => a[(rnd() * a.length) | 0];
  const D = Object.fromEntries(WS_DISTRICTS.map((d) => [d.id, d]));

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0, 0); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.shadowMap.enabled = !small; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  root.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1200);
  const CAM_DIR = new THREE.Vector3(48, 40, 30).normalize().multiplyScalar(300);
  const HOME_T = new THREE.Vector3(0, -2, 0);
  camera.position.copy(HOME_T).add(CAM_DIR);
  let vBase = 100, aspect = 1;
  const homeZoom = () => Math.min(vBase * aspect / (RW() < 500 ? 162 : 190), vBase / 150);
  function fit() {
    aspect = RW() / RH(); vBase = Math.max(100, 170 / aspect);
    Object.assign(camera, { left: -vBase * aspect / 2, right: vBase * aspect / 2, top: vBase / 2, bottom: -vBase / 2 });
    camera.updateProjectionMatrix(); renderer.setSize(RW(), RH());
  }
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.copy(HOME_T); controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false; controls.minZoom = 0.4; controls.maxZoom = 6; controls.minPolarAngle = 0.55; controls.maxPolarAngle = 1.2;

  // ngày / đêm theo giờ Việt Nam
  const vnHour = (new Date().getUTCHours() + 7) % 24, night = vnHour < 6 || vnHour >= 18;
  root.closest('.city-wrap')?.classList.toggle('is-day', !night);
  scene.add(new THREE.HemisphereLight(night ? '#8d8fd8' : '#dfe9ff', night ? '#211d38' : '#6b6a5a', night ? 0.75 : 0.9));
  scene.add(new THREE.AmbientLight(night ? '#3a3560' : '#ffffff', night ? 0.35 : 0.25));
  const key = new THREE.DirectionalLight(night ? '#b9c2ff' : '#fff1dc', night ? 0.75 : 1.0);
  key.position.set(night ? -40 : 60, 90, night ? 30 : 20); key.castShadow = !small; key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 320 }); key.shadow.bias = -0.0008;
  scene.add(key, key.target);
  const warm = new THREE.PointLight('#ffcf7a', night ? 1.3 : 0.3, 50, 2); warm.position.set(0, 18, 0); scene.add(warm);

  const boxG = new THREE.BoxGeometry(1, 1, 1), planeG = new THREE.PlaneGeometry(1, 1);
  const mats = {}, mat = (c) => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
  const bmats = {}, neon = (c) => bmats[c] || (bmats[c] = new THREE.MeshBasicMaterial({ color: c }));
  function box(x, y, z, w, h, d, c, parent, noShadow) {
    const m = new THREE.Mesh(boxG, typeof c === 'string' ? mat(c) : c); m.scale.set(w, h, d); m.position.set(x, y + h / 2, z);
    if (!noShadow) { m.castShadow = true; m.receiveShadow = true; } (parent || scene).add(m); return m;
  }
  const nbox = (x, y, z, w, h, d, c, p) => box(x, y, z, w, h, d, neon(c), p, true);
  function cyl(x, y, z, r, h, c, parent, seg, r2) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 == null ? r : r2, r, h, seg || 16), typeof c === 'string' ? mat(c) : c);
    m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m;
  }
  function canvasTex(cw, ch, draw) { const c = document.createElement('canvas'); c.width = cw; c.height = ch; draw(c.getContext('2d'), cw, ch); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  const glowTex = canvasTex(128, 128, (x) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.35, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  function glow(x, y, z, s, c, op) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: (op ?? .8) * (night ? 1 : .45), blending: THREE.AdditiveBlending, depthWrite: false })); sp.position.set(x, y, z); sp.scale.set(s, s, 1); scene.add(sp); return sp; }
  function floorGlow(x, y, z, w, d, c, op) { const p = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: glowTex, color: c, transparent: true, opacity: op * (night ? 1 : .5), blending: THREE.AdditiveBlending, depthWrite: false })); p.rotation.x = -Math.PI / 2; p.scale.set(w, d, 1); p.position.set(x, y, z); scene.add(p); return p; }
  function sign(text, w, h, fg, bg) {
    const t = canvasTex(1024, Math.round(1024 * h / w), (x, cw, ch) => {
      x.fillStyle = bg; x.fillRect(0, 0, cw, ch); x.strokeStyle = fg; x.lineWidth = Math.max(6, ch * .06); x.strokeRect(x.lineWidth, x.lineWidth, cw - 2 * x.lineWidth, ch - 2 * x.lineWidth);
      let s = Math.round(ch * .5); x.font = `700 ${s}px "Space Grotesk", sans-serif`;
      while (x.measureText(text).width > cw * .86 && s > 14) { s -= 2; x.font = `700 ${s}px "Space Grotesk", sans-serif`; }
      x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = fg; x.shadowBlur = 16; x.fillText(text, cw / 2, ch / 2);
    });
    const m = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: t })); m.scale.set(w, h, 1); return m;
  }
  const tagged = []; // mesh nào thuộc khu nào (để bấm chọn)
  const own = (g, id) => { g.traverse((o) => { if (o.isMesh) o.userData.district = id; }); tagged.push(g); scene.add(g); return g; };
  const anim = [];

  // ===== khối đất lơ lửng =====
  const S = 52;
  box(0, -6, 0, S * 2, 6, S * 2, '#262c48');
  box(0, -9, 0, S * 2 - 6, 3, S * 2 - 6, '#1d2238');
  cyl(0, -16, 0, 30, 7, '#1a1f33', null, 8, 44);
  box(0, 0, 0, S * 2, 0.02, S * 2, night ? '#323a5e' : '#59637f', null);
  // đường trục + vành đai
  const road = night ? '#232842' : '#3d4560', dash = night ? '#ffd27a' : '#ffe2a0';
  box(0, 0.02, 0, 6, 0.05, S * 2, road); box(0, 0.02, 0, S * 2, 0.05, 6, road);
  for (const s of [-1, 1]) { box(s * 47, 0.02, 0, 5, 0.05, S * 2, road); box(0, 0.02, s * 47, S * 2, 0.05, 5, road); }
  for (let i = -46; i <= 46; i += 6) { if (Math.abs(i) < 11) continue; nbox(0, 0.08, i, 0.25, 0.02, 2.4, dash); nbox(i, 0.08, 0, 2.4, 0.02, 0.25, dash); }
  // viền neon quanh đảo
  const edge = '#ffb547';
  nbox(0, 0.05, S, S * 2, 0.12, 0.2, edge); nbox(0, 0.05, -S, S * 2, 0.12, 0.2, edge); nbox(S, 0.05, 0, 0.2, 0.12, S * 2, edge); nbox(-S, 0.05, 0, 0.2, 0.12, S * 2, edge);

  // ===== lô khu =====
  function plot(d, size) {
    const s = size || 30;
    box(d.cx, 0.02, d.cz, s, 0.35, s, night ? '#2b3252' : '#6a7392');
    nbox(d.cx, 0.38, d.cz - s / 2, s, 0.08, 0.18, d.color); nbox(d.cx, 0.38, d.cz + s / 2, s, 0.08, 0.18, d.color);
    nbox(d.cx - s / 2, 0.38, d.cz, 0.18, 0.08, s, d.color); nbox(d.cx + s / 2, 0.38, d.cz, 0.18, 0.08, s, d.color);
    floorGlow(d.cx, 0.4, d.cz, s * 1.1, s * 1.1, d.color, 0.16);
  }
  function windows(g, x, y, z, w, h, d, c, rows, face) {
    for (let r = 0; r < rows; r++) for (let k = 0; k < Math.floor(w / 2.2); k++) {
      if (rnd() < 0.25) continue;
      const wx = x - w / 2 + 1.4 + k * 2.2, wy = y + 1.4 + r * 2.1;
      if (face !== 'side') nbox(wx, wy, z + d / 2 + 0.03, 1.2, 0.9, 0.05, rnd() < .7 ? c : '#fff3c4', g);
    }
    for (let r = 0; r < rows; r++) for (let k = 0; k < Math.floor(d / 2.2); k++) {
      if (rnd() < 0.3) continue;
      nbox(x + w / 2 + 0.03, y + 1.4 + r * 2.1, z - d / 2 + 1.4 + k * 2.2, 0.05, 0.9, 1.2, rnd() < .7 ? c : '#fff3c4', g);
    }
  }
  function frontSign(g, d, x, y, z, w) { const s = sign(d.name.toUpperCase(), w, w * 0.16, d.color, night ? '#121528' : '#1d2340'); s.position.set(x, y, z); g.add(s); return s; }

  // Tháp Điều Phối
  (function () {
    const d = D.hub, g = new THREE.Group();
    cyl(0, 0.3, 0, 10, 0.4, night ? '#2e3557' : '#7a83a3', g, 40);
    nbox(0, 0.72, 0, 0.1, 0.02, 0.1, d.color, g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(10, 0.12, 6, 64), neon(d.color)); ring.rotation.x = Math.PI / 2; ring.position.y = 0.75; g.add(ring);
    box(0, 0.7, 0, 7, 5, 7, '#39406a', g); box(0, 5.7, 0, 5, 14, 5, '#434b7c', g); box(0, 19.7, 0, 6.2, 2.4, 6.2, '#2b3155', g);
    for (const yy of [8, 11, 14, 17]) { nbox(0, yy, 2.53, 3.8, 0.35, 0.05, d.color, g); nbox(2.53, yy, 0, 0.05, 0.35, 3.8, d.color, g); }
    const face = sign('WORKSTATION', 6, 1.4, d.color, '#121528'); face.position.set(0, 21, 3.12); g.add(face);
    const face2 = sign('WORKSTATION', 6, 1.4, d.color, '#121528'); face2.position.set(3.12, 21, 0); face2.rotation.y = Math.PI / 2; g.add(face2);
    cyl(0, 22.1, 0, 0.18, 6, '#9aa3c7', g, 8);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 12), neon('#ff6b7a')); tip.position.set(0, 28.3, 0); g.add(tip);
    const tg = glow(0, 28.3, 0, 4, '#ff6b7a', .9);
    anim.push((t) => { const on = (Math.sin(t * 3) > 0); tip.visible = on; tg.visible = on; });
    // bánh răng xoay
    const gear = new THREE.Group(); gear.position.set(0, 13, 2.6);
    const gm = neon(d.color); const torus = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.28, 6, 18), gm); gear.add(torus);
    for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(boxG, gm); t.scale.set(0.5, 0.6, 0.3); const a = i / 8 * Math.PI * 2; t.position.set(Math.cos(a) * 1.9, Math.sin(a) * 1.9, 0); t.rotation.z = a; gear.add(t); }
    g.add(gear); anim.push((t) => { gear.rotation.z = t * 0.6; });
    glow(0, 6, 0, 22, d.color, .25);
    own(g, 'hub');
  })();

  // Xưởng Ra Đề: chồng giấy + bút chì khổng lồ
  (function () {
    const d = D.bank, g = new THREE.Group(); plot(d);
    box(d.cx, 0.37, d.cz, 16, 8, 12, '#33406e', g); box(d.cx, 8.37, d.cz, 16.6, 0.6, 12.6, '#262f55', g);
    windows(g, d.cx, 0.37, d.cz, 16, 8, 12, d.color, 3);
    frontSign(g, d, d.cx, 6.9, d.cz + 6.06, 11);
    for (let i = 0; i < 7; i++) { const p = box(d.cx - 3 + (rnd() - .5) * .5, 8.97 + i * 0.42, d.cz - 1 + (rnd() - .5) * .5, 6, 0.32, 4.4, '#f4f6ff', g); p.rotation.y = (rnd() - .5) * .3; }
    const pen = new THREE.Group(); pen.position.set(d.cx + 4, 9, d.cz + 1);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 9, 6), mat('#ffcc4d')); body.position.y = 4.5; pen.add(body);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 6), mat('#f2d2a4')); cone.position.y = -0.9; cone.rotation.x = Math.PI; pen.add(cone);
    const lead = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.65, 6), mat('#2a2a35')); lead.position.y = -1.5; lead.rotation.x = Math.PI; pen.add(lead);
    const er = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 1.1, 6), mat('#ff8fb1')); er.position.y = 9.5; pen.add(er);
    pen.rotation.z = 0.5; pen.rotation.x = -0.2; pen.position.y = 10.6; g.add(pen);
    anim.push((t) => { pen.rotation.z = 0.5 + Math.sin(t * 2.2) * 0.08; });
    glow(d.cx, 10, d.cz, 18, d.color, .25);
    own(g, 'bank');
  })();

  // Xưởng In Phiếu: máy in khổng lồ nhả giấy
  (function () {
    const d = D.print, g = new THREE.Group(); plot(d);
    box(d.cx, 0.37, d.cz, 16, 7, 12, '#5a4a3b', g); box(d.cx, 7.37, d.cz, 16.6, 0.6, 12.6, '#3e3329', g);
    windows(g, d.cx, 0.37, d.cz, 16, 7, 12, d.color, 2);
    frontSign(g, d, d.cx, 6, d.cz + 6.06, 11);
    // máy in trên mái
    box(d.cx - 1, 7.97, d.cz, 10, 3.2, 7, '#e9e6df', g); box(d.cx - 1, 11.17, d.cz - 1.5, 10, 1.2, 4, '#cfcac0', g);
    nbox(d.cx - 1, 10.2, d.cz + 3.53, 8, 0.25, 0.05, d.color, g);
    nbox(d.cx + 2.6, 9.6, d.cz + 3.53, 0.6, 0.6, 0.05, '#5ee0a0', g);
    const papers = [];
    for (let i = 0; i < 3; i++) { const p = box(d.cx - 1, 9.1, d.cz + 3.6, 6.4, 0.08, 4.4, '#ffffff', g); papers.push(p); }
    anim.push((t) => { papers.forEach((p, i) => { const k = ((t * 0.35 + i / 3) % 1); p.position.z = d.cz + 3.4 + k * 6; p.position.y = 9.1 - k * k * 3.8; p.rotation.x = k * 0.5; p.material.opacity = 1; }); });
    // ống khói
    cyl(d.cx + 6, 7.97, d.cz - 4, 0.9, 5, '#3e3329', g, 10);
    const puffs = []; for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.9, 8, 8), new THREE.MeshLambertMaterial({ color: '#d9d4cc', transparent: true, opacity: .7 })); g.add(s); puffs.push(s); }
    anim.push((t) => { puffs.forEach((s, i) => { const k = (t * 0.25 + i / 4) % 1; s.position.set(d.cx + 6 + k * 2, 13.5 + k * 6, d.cz - 4 - k); s.scale.setScalar(0.6 + k * 1.6); s.material.opacity = 0.7 * (1 - k); }); });
    glow(d.cx, 10, d.cz, 18, d.color, .25);
    own(g, 'print');
  })();

  // Phòng Chấm Thi: máy scan với thanh quét xanh
  (function () {
    const d = D.grade, g = new THREE.Group(); plot(d);
    box(d.cx, 0.37, d.cz, 15, 9, 14, '#2c5448', g); box(d.cx, 9.37, d.cz, 15.6, 0.6, 14.6, '#1f3d34', g);
    windows(g, d.cx, 0.37, d.cz, 15, 9, 14, d.color, 3);
    frontSign(g, d, d.cx, 7.8, d.cz + 7.06, 11);
    box(d.cx, 9.97, d.cz, 11, 1.2, 9, '#d6dbe3', g);
    const glass = new THREE.Mesh(boxG, new THREE.MeshBasicMaterial({ color: d.color, transparent: true, opacity: night ? .35 : .25 })); glass.scale.set(9.6, 0.1, 7.6); glass.position.set(d.cx, 11.2, d.cz); g.add(glass);
    box(d.cx - 1, 11.25, d.cz, 6, 0.05, 4.4, '#ffffff', g);
    const bar = nbox(d.cx, 11.3, d.cz, 0.5, 0.3, 7.6, d.color, g);
    const beam = glow(d.cx, 12, d.cz, 8, d.color, .7);
    anim.push((t) => { const x = d.cx + Math.sin(t * 1.4) * 4.4; bar.position.x = x; beam.position.x = x; });
    glow(d.cx, 10, d.cz, 18, d.color, .3);
    own(g, 'grade');
  })();

  // Kho Điểm: nhà kho có cột biểu đồ trên mái
  (function () {
    const d = D.report, g = new THREE.Group(); plot(d);
    box(d.cx, 0.37, d.cz, 17, 6.5, 12, '#3f3a6b', g);
    for (let i = 0; i < 6; i++) { const r = box(d.cx - 7 + i * 2.8, 6.87, d.cz, 2.4, 0.9, 12.6, i % 2 ? '#352f5c' : '#4a447c', g); r.rotation.z = 0; }
    windows(g, d.cx, 0.37, d.cz, 17, 6.5, 12, d.color, 2);
    frontSign(g, d, d.cx, 5.5, d.cz + 6.06, 11);
    // cửa cuốn
    box(d.cx + 5, 0.37, d.cz + 6.02, 4, 3.6, 0.1, '#8b86b8', g);
    const bars = [], hs = [3, 5, 7.5, 6, 9];
    hs.forEach((h, i) => { const b = nbox(d.cx - 4.4 + i * 2.2, 7.8, d.cz, 1.4, 1, 1.4, i === 4 ? '#ffb547' : d.color, g); bars.push([b, h]); });
    anim.push((t) => { bars.forEach(([b, h], i) => { const hh = h * (0.75 + 0.25 * Math.sin(t * 1.2 + i)); b.scale.y = hh; b.position.y = 7.8 + hh / 2; }); });
    glow(d.cx, 10, d.cz, 18, d.color, .25);
    own(g, 'report');
  })();

  // ===== băng chuyền giấy nối 4 xưởng theo thứ tự làm việc =====
  const loop = [[-30, -30], [30, -30], [30, 30], [-30, 30]];
  const belt = (x1, z1, x2, z2) => {
    const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, len = Math.hypot(x2 - x1, z2 - z1), along = x1 !== x2;
    const w = along ? len : 2.2, dd = along ? 2.2 : len;
    box(cx, 1.6, cz, w, 0.45, dd, '#1c2033');
    nbox(cx + (along ? 0 : 1.15), 2.1, cz + (along ? 1.15 : 0), along ? len : 0.12, 0.12, along ? 0.12 : len, '#ffb547');
    nbox(cx - (along ? 0 : 1.15), 2.1, cz - (along ? 1.15 : 0), along ? len : 0.12, 0.12, along ? 0.12 : len, '#ffb547');
    for (let k = 0; k <= len; k += 6) { const px = x1 + (x2 - x1) * k / len, pz = z1 + (z2 - z1) * k / len; box(px, 0.37, pz, 0.5, 1.25, 0.5, '#4a5070'); }
  };
  for (let i = 0; i < 4; i++) {
    const [x1, z1] = loop[i], [x2, z2] = loop[(i + 1) % 4];
    const sx = Math.sign(x2 - x1), sz = Math.sign(z2 - z1);
    belt(x1 + sx * 8.5, z1 + sz * 8, x2 - sx * 8.5, z2 - sz * 8);
  }
  const sheetsOnBelt = [];
  for (let i = 0; i < 26; i++) { const p = box(0, 2.08, 0, 1.6, 0.12, 2.1, '#ffffff', null, true); sheetsOnBelt.push(p); }
  const perim = 240;
  const at = (s) => { s = ((s % perim) + perim) % perim; const seg = Math.floor(s / 60), k = (s % 60) / 60; const [x1, z1] = loop[seg], [x2, z2] = loop[(seg + 1) % 4]; return [x1 + (x2 - x1) * k, z1 + (z2 - z1) * k]; };
  anim.push((t) => {
    sheetsOnBelt.forEach((p, i) => {
      const [x, z] = at(i * (perim / sheetsOnBelt.length) + t * 4);
      const inside = loop.some(([cx, cz]) => Math.abs(x - cx) < 8.6 && Math.abs(z - cz) < 8.6);
      p.visible = !inside; p.position.set(x, 2.14, z);
    });
  });

  // ===== cây, đèn đường, người đi lại =====
  const TREE_C = ['#3f6b5a', '#4a7a62', '#365e55', '#4e6f8a'];
  function tree(x, z, s) { s = s || 1; cyl(x, 0, z, 0.15 * s, 0.9 * s, '#4b3c40', null, 6); const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9 * s, 0), mat(pick(TREE_C))); c.position.set(x, 1.6 * s, z); c.castShadow = true; scene.add(c); }
  for (const [x, z] of [[-12, -46], [12, -46], [-12, 46], [12, 46], [-46, -12], [-46, 12], [46, -12], [46, 12], [-12, -14], [14, 12], [-14, 12], [12, -14]]) tree(x, z, 1 + rnd() * .5);
  for (let i = 0; i < 26; i++) { const x = (rnd() - .5) * 96, z = (rnd() - .5) * 96; if (Math.abs(x) < 5 || Math.abs(z) < 5 || Math.abs(Math.abs(x) - 47) < 4 || Math.abs(Math.abs(z) - 47) < 4) continue; if (loop.some(([cx, cz]) => Math.abs(x - cx) < 16 && Math.abs(z - cz) < 16)) continue; tree(x, z, .8 + rnd() * .5); }
  for (let i = -42; i <= 42; i += 14) { if (Math.abs(i) < 12) continue; for (const [x, z] of [[4, i], [-4, i], [i, 4], [i, -4]]) { cyl(x, 0, z, .1, 3, '#5b6185', null, 6); nbox(x, 3, z, .5, .3, .5, '#ffe6a8'); glow(x, 3.2, z, 3, '#ffd27a', .6); } }
  const people = [], SHIRT = ['#ff8fb1', '#7ee8ff', '#ffd27a', '#5ee0a0', '#c6bfff', '#ffffff'];
  const routes = [[[0, -46], [0, 46]], [[-46, 0], [46, 0]], [[-47, -47], [47, -47]], [[47, -47], [47, 47]], [[47, 47], [-47, 47]], [[-47, 47], [-47, -47]]];
  for (let i = 0; i < (small ? 12 : 22); i++) {
    const g = new THREE.Group(), r = pick(routes);
    const b = new THREE.Mesh(new THREE.CylinderGeometry(.32, .38, 1.1, 8), mat(pick(SHIRT))); b.position.y = .75; b.castShadow = true; g.add(b);
    const h = new THREE.Mesh(new THREE.SphereGeometry(.3, 10, 10), mat('#f1c9a5')); h.position.y = 1.6; g.add(h);
    if (rnd() < .5) { const p = new THREE.Mesh(boxG, mat('#ffffff')); p.scale.set(.5, .65, .05); p.position.set(.42, 1, 0); g.add(p); } // ôm xấp phiếu
    scene.add(g); people.push({ g, r, o: rnd(), sp: .012 + rnd() * .012, side: (rnd() < .5 ? -1 : 1) * 1.6 });
  }
  anim.push((t) => { people.forEach((p) => { const k = (p.o + t * p.sp) % 2, f = k < 1 ? k : 2 - k; const [[x1, z1], [x2, z2]] = p.r; const along = x1 !== x2; p.g.position.set(x1 + (x2 - x1) * f + (along ? 0 : p.side), Math.abs(Math.sin(t * 8 + p.o * 9)) * .12, z1 + (z2 - z1) * f + (along ? p.side : 0)); p.g.rotation.y = Math.atan2(along ? (x2 - x1) * (k < 1 ? 1 : -1) : 0, along ? 0 : (z2 - z1) * (k < 1 ? 1 : -1)); }); });

  // ===== 2 ốc đảo "lô trống" nối bằng cầu =====
  for (const id of ['lotW', 'lotE']) {
    const d = D[id], g = new THREE.Group(), sx = Math.sign(d.cx);
    box(d.cx, -4, d.cz, 22, 4, 22, '#262c48', g); cyl(d.cx, -11, d.cz, 6, 7, '#1a1f33', g, 7, 13);
    box(d.cx, 0, d.cz, 22, 0.05, 22, night ? '#2e3454' : '#5d6684', g);
    for (let i = -9; i <= 9; i += 3) { nbox(d.cx + i, 0.1, d.cz - 9.5, 1.5, .4, .3, i % 2 ? '#ffd27a' : '#262c48', g); nbox(d.cx + i, 0.1, d.cz + 9.5, 1.5, .4, .3, i % 2 ? '#ffd27a' : '#262c48', g); }
    // cần cẩu
    box(d.cx - 4 * sx, 0, d.cz - 3, 1.2, 15, 1.2, '#ffc23d', g); box(d.cx - 4 * sx + 3 * sx, 15, d.cz - 3, 11, 0.9, 0.9, '#ffc23d', g);
    const hook = nbox(d.cx + 4 * sx, 9, d.cz - 3, .5, .5, .5, '#ffd27a', g); cyl(d.cx + 4 * sx, 9.5, d.cz - 3, .04, 5.5, '#d0d4e4', g, 4);
    anim.push((t) => { hook.position.y = 9.25 + Math.sin(t * .8 + sx) * 1.2; });
    box(d.cx + 2 * sx, 0, d.cz + 3, 3, 1.4, 3, '#8e7656', g); box(d.cx + 5 * sx, 0, d.cz + 4, 2, 2.2, 2, '#9d8461', g);
    const s = sign('LÔ TRỐNG · SẮP XÂY', 8, 1.4, '#ffd27a', '#121528'); s.position.set(d.cx, 3, d.cz + 11.05); g.add(s);
    cyl(d.cx - 3.6, 0, d.cz + 11, .12, 2.4, '#5b6185', g, 6); cyl(d.cx + 3.6, 0, d.cz + 11, .12, 2.4, '#5b6185', g, 6);
    own(g, id);
    // cầu
    const bx = sx * (S + (Math.abs(d.cx) - 11 - S) / 2), bl = Math.abs(d.cx) - 11 - S;
    box(bx, -0.4, 0, bl + 1, 0.4, 4, '#3a4166'); nbox(bx, 0.1, 1.9, bl + 1, .12, .12, '#ffb547'); nbox(bx, 0.1, -1.9, bl + 1, .12, .12, '#ffb547');
  }
  // sao
  if (night) { const g = new THREE.BufferGeometry(), pts = []; for (let i = 0; i < 400; i++) pts.push((rnd() - .5) * 600, 60 + rnd() * 200, (rnd() - .5) * 600); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: '#cfd6ff', size: 1.2, sizeAttenuation: false }))); }

  // ===== nhãn HTML =====
  const labelEls = {};
  WS_DISTRICTS.forEach((d) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'lbl' + (d.empty ? ' lbl-empty' : '');
    b.style.setProperty('--c', d.color);
    b.innerHTML = `${d.step != null ? `<i>${d.step + 1}</i>` : ''}<span></span>`; b.querySelector('span').textContent = d.short;
    b.addEventListener('click', () => opts.onSelect && opts.onSelect(d.id));
    labelsEl.appendChild(b); labelEls[d.id] = b;
  });
  const LH = { hub: 31, bank: 19, print: 17, grade: 16, report: 15, lotW: 18, lotE: 18 };
  const v3 = new THREE.Vector3();
  function placeLabels() {
    const w = RW(), h = RH();
    WS_DISTRICTS.forEach((d) => { v3.set(d.cx, LH[d.id], d.cz).project(camera); const el = labelEls[d.id]; el.style.transform = `translate(${(v3.x * .5 + .5) * w}px, ${(-v3.y * .5 + .5) * h}px) translate(-50%, -100%)`; el.hidden = v3.z > 1; });
  }

  // ===== chọn khu bằng chạm =====
  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(); let down = null;
  renderer.domElement.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
    const r = renderer.domElement.getBoundingClientRect(); ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(tagged, true)[0];
    if (hit && opts.onSelect) opts.onSelect(hit.object.userData.district);
  });

  // ===== camera bay tới khu =====
  let fly = null;
  function flyTo(target, zoom) { fly = { t0: performance.now(), from: controls.target.clone(), to: target, z0: camera.zoom, z1: zoom }; }
  function focus(id) { const d = D[id]; if (!d) return; Object.values(labelEls).forEach((el) => el.classList.toggle('on', el === labelEls[id])); flyTo(new THREE.Vector3(d.cx, 2, d.cz), homeZoom() * (d.empty ? 1.9 : id === 'hub' ? 1.7 : 2.1)); }
  function home() { Object.values(labelEls).forEach((el) => el.classList.remove('on')); flyTo(HOME_T.clone(), homeZoom()); }

  fit(); camera.zoom = homeZoom(); camera.updateProjectionMatrix();
  const ro = new ResizeObserver(() => { fit(); }); ro.observe(root);
  const clock = new THREE.Clock(); let paused = false;
  const onVis = () => { paused = document.hidden; };
  document.addEventListener('visibilitychange', onVis);
  let raf = 0, dead = false;
  (function loopFn() {
    if (dead) return;
    raf = requestAnimationFrame(loopFn); if (paused) return;
    const t = reduce ? 0 : clock.getElapsedTime();
    if (fly) {
      const k = Math.min(1, (performance.now() - fly.t0) / 900), e = 1 - Math.pow(1 - k, 3);
      controls.target.lerpVectors(fly.from, fly.to, e); camera.zoom = fly.z0 + (fly.z1 - fly.z0) * e;
      camera.position.copy(controls.target).add(CAM_DIR); camera.updateProjectionMatrix(); if (k >= 1) fly = null;
    }
    anim.forEach((f) => f(t)); controls.update(); renderer.render(scene, camera); placeLabels();
  })();
  function destroy() {
    dead = true; cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener('visibilitychange', onVis);
    controls.dispose();
    scene.traverse((o) => { if (o.geometry && o.geometry !== boxG && o.geometry !== planeG) o.geometry.dispose(); if (o.material) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); }); } });
    boxG.dispose(); planeG.dispose(); renderer.dispose(); renderer.forceContextLoss?.();
    root.innerHTML = ''; labelsEl.innerHTML = '';
  }
  return { focus, home, destroy, night };
}
