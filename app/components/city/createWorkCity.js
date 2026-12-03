// v89: WorkStation City — dựng trên cùng bộ máy với Creative City (khối đất lơ lửng, khu phố, xe chạy, mây,
// Lumi lái máy bay, giờ & thời tiết thật ở TP.HCM). createWorkCity(root, { onSelect(id) }) -> { focus(id), home(), setPad(), destroy() }
// Bố cục: một khối đất lơ lửng; Trung tâm Sáng tạo ở giữa (gom toàn bộ hoạt động),
// 4 khu chức năng ở 4 góc nối bằng đường vành đai + 4 trục đường có cổng vòm neon.
import * as THREE_NS from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { fetchLiveWeather } from '@/lib/liveWeather';
import { lumiStaticSvg } from '../onboarding/lumiArt';

const THREE = { ...THREE_NS, OrbitControls };

export const WS_DISTRICTS = [
  { id: 'hub', name: 'Tháp Điều Phối', short: 'Điều Phối', color: '#ffb547', cx: 0, cz: 0, size: 26,
    desc: 'Trái tim WorkStation. Nhìn nhanh bài kiểm tra đang mở, số phiếu đã chấm và số phiếu còn chờ thầy duyệt, rồi đi thẳng tới trạm cần làm.' },
  { id: 'bank', name: 'Xưởng Ra Đề', short: 'Ra Đề', color: '#7ee8ff', cx: -34, cz: -34, size: 30, step: 0,
    desc: 'Nhập ngân hàng câu hỏi (dán văn bản hoặc file Excel), chọn số mã đề. Máy xáo thứ tự câu và thứ tự A/B/C/D cho từng mã đề, thầy chỉ giữ một bộ đáp án gốc.' },
  { id: 'print', name: 'Xưởng In Phiếu', short: 'In Phiếu', color: '#ffd27a', cx: 34, cz: -34, size: 30, step: 1,
    desc: 'Tải phiếu trả lời chuẩn (4 ô định vị, tô MSSV và mã đề) cùng đề thi PDF của từng mã đề để mang đi in.' },
  { id: 'grade', name: 'Phòng Chấm Thi', short: 'Chấm Thi', color: '#5ee0a0', cx: 34, cz: 34, size: 30, step: 2,
    desc: 'Tải lên file PDF scan hoặc ảnh chụp phiếu. Máy đọc MSSV, mã đề, đáp án và cho điểm trong vài giây. Phiếu tô mờ, tô hai ô được đánh dấu để thầy duyệt lại.' },
  { id: 'report', name: 'Kho Điểm', short: 'Kho Điểm', color: '#c6bfff', cx: -34, cz: 34, size: 30, step: 3,
    desc: 'Bảng điểm, phổ điểm và phân tích từng câu: câu khó, câu dễ, câu phân loại kém, đáp án nhiễu nào hút sinh viên. Xuất Excel theo lớp.' },
  { id: 'lotW', name: 'Lô trống phía Tây', short: 'Lô trống', color: '#8f97b8', cx: -86, cz: 0, size: 24, island: true, empty: true,
    desc: 'Đất trống chờ xây trạm mới, ví dụ điểm danh bằng QR, lịch dạy trong ngày hoặc chấm tự luận theo rubric.' },
  { id: 'lotE', name: 'Lô trống phía Đông', short: 'Lô trống', color: '#8f97b8', cx: 86, cz: 0, size: 24, island: true, empty: true,
    desc: 'Đất trống chờ xây trạm mới. Thầy muốn thêm công cụ gì cho công việc thì dựng ở đây.' },
];

export function createWorkCity(root, opts = {}) {
  root.innerHTML = '<div class="ccx-stage" data-id="stage"></div><div class="ccx-labels" data-id="labels"></div><div class="ccx-tip" data-id="tip" hidden></div><div class="ccx-wx" data-id="wx" aria-live="off"></div>';
  const $ = (id) => root.querySelector(`[data-id="${id}"]`);
  const cleanups = [];
  let gl;
  try { const c = document.createElement('canvas'); gl = c.getContext('webgl2') || c.getContext('webgl'); } catch (e) { /* ignore */ }
  if (!gl) {
    root.innerHTML = '<div class="ccx-fail">Trình duyệt không hiển thị được thành phố 3D (WebGL đang tắt). Dùng các nút khu bên trên nhé.</div>';
    return { focus() {}, home() {}, setPad() {}, destroy() { root.innerHTML = ''; } };
  }

  const RW = () => root.clientWidth || window.innerWidth;
  const RH = () => root.clientHeight || window.innerHeight;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  let seed = 20261203;
  const rand = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (a) => a[(rand() * a.length) | 0];
  const D = Object.fromEntries(WS_DISTRICTS.map((d) => [d.id, { ...d }]));
  const DL = Object.values(D);

  // ================= renderer / camera =================
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.5 : 2));
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  $('stage').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1200);
  const CAM_DIR = new THREE.Vector3(48, 40, 30).normalize().multiplyScalar(300);
  const HOME_T = new THREE.Vector3(0, -2, 0);
  camera.position.copy(HOME_T).add(CAM_DIR);
  let vBase = 100, aspect = 1;
  const homeZoom = () => Math.min(vBase * aspect / 232, vBase / 150) * (RW() < 500 ? 1.35 : 1);
  function fit() {
    aspect = RW() / RH();
    vBase = Math.max(100, 170 / aspect);
    camera.left = -vBase * aspect / 2; camera.right = vBase * aspect / 2; camera.top = vBase / 2; camera.bottom = -vBase / 2;
    camera.updateProjectionMatrix();
    renderer.setSize(RW(), RH());
  }
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.copy(HOME_T);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enablePan = false; controls.minZoom = 0.35; controls.maxZoom = 7;
  controls.minPolarAngle = 0.55; controls.maxPolarAngle = 1.2;

  // ================= lights — v69: ngày/đêm theo giờ Việt Nam + thời tiết thật (như Knoworld City) =================
  const hemi = new THREE.HemisphereLight('#8d8fd8', '#211d38', 0.75); scene.add(hemi);
  const amb = new THREE.AmbientLight('#3a3560', 0.35); scene.add(amb);
  const moon = new THREE.DirectionalLight('#b9c2ff', 0.75);
  moon.position.set(-40, 90, 30); moon.castShadow = !small;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 300 });
  moon.shadow.bias = -0.0008;
  scene.add(moon, moon.target);
  const sun = new THREE.DirectionalLight('#fff4e0', 0);
  sun.position.set(60, 80, 20);
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 300 });
  sun.shadow.bias = -0.0008;
  scene.add(sun, sun.target);
  const warm = new THREE.PointLight('#ffcf7a', 1.2, 46, 2); warm.position.set(0, 16, 0); scene.add(warm);

  // ================= helpers =================
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  const planeG = new THREE.PlaneGeometry(1, 1);
  const mats = {};
  const mat = (c) => mats[c] || (mats[c] = new THREE.MeshLambertMaterial({ color: c }));
  const bmats = {};
  const neon = (c, o) => (o ? new THREE.MeshBasicMaterial(Object.assign({ color: c }, o)) : (bmats[c] || (bmats[c] = new THREE.MeshBasicMaterial({ color: c }))));
  function box(x, y, z, w, h, d, c, parent, noShadow) {
    const m = new THREE.Mesh(boxG, typeof c === 'string' ? mat(c) : c);
    m.scale.set(w, h, d); m.position.set(x, y + h / 2, z);
    if (!noShadow) { m.castShadow = true; m.receiveShadow = true; }
    (parent || scene).add(m); return m;
  }
  const nbox = (x, y, z, w, h, d, c, parent) => box(x, y, z, w, h, d, neon(c), parent, true);
  function cyl(x, y, z, r, h, c, parent, seg, r2) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r2 == null ? r : r2, r, h, seg || 16), typeof c === 'string' ? mat(c) : c);
    m.position.set(x, y + h / 2, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m;
  }
  function canvasTex(cw, ch, draw) {
    const c = document.createElement('canvas'); c.width = cw; c.height = ch;
    draw(c.getContext('2d'), cw, ch);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  const glows = [];
  const glowTex = canvasTex(128, 128, (x) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.4)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  });
  function glow(x, y, z, s, c, parent, op) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: op == null ? 0.8 : op, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.position.set(x, y, z); sp.scale.set(s, s, 1); (parent || scene).add(sp); glows.push({ m: sp.material, o: sp.material.opacity }); return sp;
  }
  function floorGlow(x, y, z, w, d, c, op, parent) {
    const p = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: glowTex, color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
    p.rotation.x = -Math.PI / 2; p.scale.set(w, d, 1); p.position.set(x, y, z); (parent || scene).add(p); glows.push({ m: p.material, o: op }); return p;
  }
  function textSprite(text, color, h, parent) {
    const t = canvasTex(512, 128, (x, w, hh) => {
      x.font = '700 64px "Space Grotesk", ui-sans-serif, sans-serif';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.shadowColor = color; x.shadowBlur = 18; x.fillStyle = color; x.fillText(text, w / 2, hh / 2);
      x.shadowBlur = 0; x.fillStyle = '#ffffff'; x.globalAlpha = 0.85; x.fillText(text, w / 2, hh / 2);
    });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
    sp.scale.set(h * 4, h, 1); (parent || scene).add(sp); return sp;
  }
  function signPlane(text, w, h, fg, bg, parent) {
    const t = canvasTex(1024, Math.round(1024 * h / w), (x, cw, ch) => {
      x.fillStyle = bg; x.fillRect(0, 0, cw, ch);
      x.strokeStyle = fg; x.lineWidth = Math.max(6, ch * 0.06); x.strokeRect(x.lineWidth, x.lineWidth, cw - 2 * x.lineWidth, ch - 2 * x.lineWidth);
      let s = Math.round(ch * 0.5); x.font = `700 ${s}px "Space Grotesk", sans-serif`;
      while (x.measureText(text).width > cw * 0.86 && s > 14) { s -= 2; x.font = `700 ${s}px "Space Grotesk", sans-serif`; }
      x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle'; x.shadowColor = fg; x.shadowBlur = 16; x.fillText(text, cw / 2, ch / 2);
    });
    const m = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: t }));
    m.scale.set(w, h, 1); (parent || scene).add(m); return m;
  }
  const TREE_C = ['#3f6b5a', '#4a7a62', '#365e55', '#4e6f8a'];
  function tree(x, y, z, parent, s) {
    s = s || 1;
    cyl(x, y, z, 0.12 * s, 0.7 * s, '#4b3c40', parent, 6);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7 * s, 0), mat(pick(TREE_C)));
    c.position.set(x, y + 1.25 * s, z); c.castShadow = true; (parent || scene).add(c);
  }
  const lamps = [];
  function lamp(x, y, z, c, parent) {
    cyl(x, y, z, 0.07, 2.2, '#5d5a78', parent, 6);
    nbox(x, y + 2.2, z, 0.3, 0.18, 0.3, c || '#ffd9a0', parent);
    lamps.push(glow(x, y + 2.3, z, 2.2, c || '#ffbf6b', parent, 0.55));
  }

  // ================= windows (một InstancedMesh) =================
  const WIN_MAX = 9000;
  const winMesh = new THREE.InstancedMesh(boxG, new THREE.MeshBasicMaterial(), WIN_MAX);
  winMesh.count = 0; scene.add(winMesh);
  const winLit = [], winCol = [];
  const DIM = new THREE.Color('#202238');
  const PAL = { warm: ['#ffd27a', '#ffc76b', '#ffe4a8'], cyan: ['#9be7ff', '#ffd27a', '#e8f6ff'], pink: ['#ffb3cc', '#ffd27a', '#ffe4a8'], mint: ['#a8f5cf', '#ffd27a', '#e8fff4'], lav: ['#d6ccff', '#ffd27a', '#9be7ff'] };
  const dummy = new THREE.Object3D();
  function addWin(x, y, z, sx, sy, sz, pal, p) {
    if (winMesh.count >= WIN_MAX) return;
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    const i = winMesh.count++; winMesh.setMatrixAt(i, dummy.matrix);
    winCol[i] = new THREE.Color(pick(PAL[pal] || PAL.warm)); winLit[i] = rand() < p;
  }
  function windows(x, y0, z, w, h, d, pal, p) {
    p = p == null ? 0.6 : p;
    const cols = (len) => Math.max(1, Math.floor((len - 0.4) / 0.8));
    for (let fy = y0 + 0.75; fy + 0.25 < y0 + h - 0.35; fy += 0.95) {
      let n = cols(w), sp = w / n;
      for (let i = 0; i < n; i++) { const xx = x - w / 2 + sp * (i + 0.5); addWin(xx, fy, z + d / 2 + 0.03, 0.38, 0.48, 0.05, pal, p); addWin(xx, fy, z - d / 2 - 0.03, 0.38, 0.48, 0.05, pal, p); }
      n = cols(d); sp = d / n;
      for (let i = 0; i < n; i++) { const zz = z - d / 2 + sp * (i + 0.5); addWin(x + w / 2 + 0.03, fy, zz, 0.05, 0.48, 0.38, pal, p); addWin(x - w / 2 - 0.03, fy, zz, 0.05, 0.48, 0.38, pal, p); }
    }
  }
  const BODY = ['#2a2c48', '#30324f', '#272943', '#35304f', '#2c2f4d'];
  function bldg(x, y, z, w, d, h, cap, pal, parent) {
    box(x, y, z, w, h, d, pick(BODY), parent);
    windows(x, y, z, w, h, d, pal);
    if (cap) nbox(x, y + h, z, w * 0.98, 0.14, d * 0.98, cap, parent);
    else box(x, y + h, z, w * 0.8, 0.5, d * 0.8, '#3b3d5a', parent);
    if (h > 7 && rand() < 0.5) { cyl(x + w * 0.2, y + h, z - d * 0.2, 0.05, 1.6, '#8b8aa6', parent, 4); blinkers.push(nbox(x + w * 0.2, y + h + 1.6, z - d * 0.2, 0.18, 0.18, 0.18, '#ff4a5a', parent)); }
  }
  const blinkers = [], spinners = [], bobbers = [];

  // ================= khối đất lơ lửng =================
  const HALF = 58, Y0 = 0.35;
  const LAB_Y = -14; // v80: sàn Tầng Thí Nghiệm (basement); v81: nâng lên, trần là đáy thành phố
  box(0, -3.2, 0, HALF * 2, 3.2, HALF * 2, '#232540');
  box(0, -4.6, 0, HALF * 2 + 3, 1.6, HALF * 2 + 3, '#1a1b30');
  box(0, -7.2, 0, HALF * 2 - 10, 2.6, HALF * 2 - 10, '#15162a');
  for (const s of [-1, 1]) {
    nbox(0, -3.05, s * (HALF + 1.55), HALF * 2 + 3, 0.08, 0.06, '#6f63d9');
    nbox(s * (HALF + 1.55), -3.05, 0, 0.06, 0.08, HALF * 2 + 3, '#6f63d9');
  }
  floorGlow(0, -9, 0, 170, 170, '#5844d9', 0.35);

  // ================= đường: vành đai + 4 trục =================
  const RING = 16, RW2 = 2.3;
  const road = (x, z, w, d) => box(x, 0, z, w, 0.06, d, '#15162a', null, true);
  for (const s of [-1, 1]) { road(0, s * RING, RING * 2 + RW2 * 2, RW2 * 2); road(s * RING, 0, RW2 * 2, RING * 2 + RW2 * 2); }
  for (const s of [-1, 1]) { road(s * (RING + HALF) / 2, 0, HALF - RING, RW2 * 2); road(0, s * (RING + HALF) / 2, RW2 * 2, HALF - RING); }
  const dash = (x, z, alongX) => box(x, 0.06, z, alongX ? 0.8 : 0.1, 0.02, alongX ? 0.1 : 0.8, '#d8d4c4', null, true);
  for (let t = -RING + 1.5; t < RING - 1; t += 1.7) for (const s of [-1, 1]) { dash(t, s * RING, true); dash(s * RING, t, false); }
  for (let t = RING + 3; t < HALF - 0.6; t += 1.7) for (const s of [-1, 1]) { dash(s * t, 0, true); dash(0, s * t, false); }

  // cổng vòm neon trên 4 trục (giống cầu vòm của Knoworld City)
  for (const [ax, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
    for (const off of [0, 1.4]) {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(3.4, 0.12, 6, 36, Math.PI), neon('#ff8fb1'));
      const d = (RING + 4.5 + off) * s;
      if (ax === 'x') { arc.position.set(d, 0, 0); arc.rotation.y = Math.PI / 2; } else arc.position.set(0, 0, d);
      scene.add(arc);
    }
  }

  // ================= các khu =================
  const groups = {};
  for (const d of DL) {
    const g = new THREE.Group(); g.userData.key = d.id; scene.add(g); groups[d.id] = g;
    if (d.basement) continue; // v80: tầng hầm vẽ riêng
    const hs = d.size / 2;
    box(d.cx, 0, d.cz, d.size, Y0, d.size, '#' + new THREE.Color('#2c2e4c').lerp(new THREE.Color(d.color), d.id === 'hub' ? 0.2 : 0.14).getHexString(), g);
    // viền neon màu khu
    for (const s of [-1, 1]) {
      nbox(d.cx, Y0 - 0.06, d.cz + s * (hs + 0.04), d.size, 0.06, 0.06, d.color, g);
      nbox(d.cx + s * (hs + 0.04), Y0 - 0.06, d.cz, 0.06, 0.06, d.size, d.color, g);
    }
    floorGlow(d.cx, Y0 + 0.02, d.cz, d.size * 1.1, d.size * 1.1, d.color, 0.08, g);
    if (d.island) { // v73: ốc đảo bay — khối đá lơ lửng bên dưới
      box(d.cx, -3.2, d.cz, d.size, 3.2, d.size, '#2a2540', g);
      box(d.cx, -5.4, d.cz, d.size - 4, 2.2, d.size - 4, '#211d36', g);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(d.size * 0.42, 9, 6), mat('#1a1730')); tip.rotation.x = Math.PI; tip.position.set(d.cx, -9.9, d.cz); g.add(tip);
      floorGlow(d.cx, -12, d.cz, d.size * 1.6, d.size * 1.6, d.color, 0.25, g);
    }
  }
  const Y = Y0;
  // ================= v89: công trình của WorkStation =================
  const anims = []; // (elapsed, dt) => void
  const PAPER = '#f4f1ea';
  // tờ phiếu trả lời (texture) — lưới ô tô, vài ô đã tô
  const sheetTex = (seedN, dark) => canvasTex(256, 360, (x, w, h) => {
    let s = seedN; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    x.fillStyle = dark ? '#e9efe9' : '#fbfaf6'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#111'; for (const [cx, cy] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) x.fillRect(cx - 8, cy - 8, 16, 16);
    x.fillStyle = '#222'; x.font = '700 15px sans-serif'; x.textAlign = 'center'; x.fillText('PHIẾU TRẢ LỜI', w / 2, 30);
    for (let col = 0; col < 2; col++) for (let row = 0; row < 12; row++) for (let k = 0; k < 4; k++) {
      const bx = 40 + col * 110 + k * 20, by = 66 + row * 22;
      x.beginPath(); x.arc(bx, by, 7, 0, Math.PI * 2); x.strokeStyle = '#666'; x.lineWidth = 1.5; x.stroke();
      if (k === ((r() * 4) | 0) && r() < 0.92) { x.fillStyle = '#1b1b22'; x.fill(); }
    }
  });

  // ---------- Tháp Điều Phối (trung tâm) ----------
  {
    const g = groups.hub, c = D.hub.color;
    cyl(0, Y, 0, 8.5, 0.3, '#3d3868', g, 40);
    const ringPlaza = new THREE.Mesh(new THREE.TorusGeometry(8.5, 0.08, 6, 64), neon(c)); ringPlaza.rotation.x = -Math.PI / 2; ringPlaza.position.y = Y + 0.32; g.add(ringPlaza);
    for (const id of ['bank', 'print', 'grade', 'report']) {
      const t = D[id]; const a = Math.atan2(t.cz, t.cx);
      for (let k = 0; k < 5; k++) { const r = 3.8 + k * 1.05; nbox(Math.cos(a) * r, Y + 0.3, Math.sin(a) * r, 0.5, 0.04, 0.5, t.color, g); }
    }
    // thân tháp vuông bậc thang
    box(0, Y + 0.3, 0, 6.4, 3, 6.4, '#2c2b4c', g); windows(0, Y + 0.3, 0, 6.4, 3, 6.4, 'warm', 0.75);
    box(0, Y + 3.3, 0, 4.8, 10, 4.8, '#302e52', g); windows(0, Y + 3.3, 0, 4.8, 10, 4.8, 'warm', 0.7);
    for (const s of [-1, 1]) { nbox(s * 2.43, Y + 3.5, 2.43, 0.1, 9.6, 0.1, c, g); nbox(s * 2.43, Y + 3.5, -2.43, 0.1, 9.6, 0.1, c, g); }
    // tầng điều khiển (kính) + mái
    box(0, Y + 13.3, 0, 6.2, 0.5, 6.2, '#25233f', g);
    const glass = new THREE.Mesh(boxG, neon('#ffe2a6', { transparent: true, opacity: 0.55 })); glass.scale.set(5.6, 2.2, 5.6); glass.position.set(0, Y + 14.9, 0); g.add(glass);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(sx * 2.75, Y + 13.8, sz * 2.75, 0.22, 2.2, 0.22, '#3a3860', g);
    box(0, Y + 16, 0, 6.6, 0.45, 6.6, '#2b2948', g);
    nbox(0, Y + 16.45, 0, 6.6, 0.08, 6.6, c, g);
    glow(0, Y + 14.9, 0, 12, c, g, 0.45);
    // đồng hồ + chữ trên 2 mặt nhìn thấy
    const clockTex = canvasTex(256, 256, (x, w) => { x.fillStyle = '#15121c'; x.beginPath(); x.arc(w / 2, w / 2, 120, 0, 7); x.fill(); x.strokeStyle = c; x.lineWidth = 10; x.stroke(); x.fillStyle = c; for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; x.fillRect(w / 2 + Math.cos(a) * 96 - 5, w / 2 + Math.sin(a) * 96 - 5, 10, 10); } });
    const hands = [];
    for (const [px, pz, ry] of [[0, 2.42, 0], [2.42, 0, Math.PI / 2]]) {
      const f = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), new THREE.MeshBasicMaterial({ map: clockTex })); f.position.set(px, Y + 10.6, pz); f.rotation.y = ry; g.add(f);
      const hh = new THREE.Group(); hh.position.copy(f.position); hh.rotation.y = ry; g.add(hh);
      const h1 = nbox(0, 0, 0.03, 0.14, 1.0, 0.03, '#fff1c8', hh); h1.geometry = boxG; h1.position.set(0, 0.45, 0.03);
      const piv1 = new THREE.Group(); piv1.position.z = 0.04; hh.add(piv1); piv1.add(h1);
      const h2 = new THREE.Mesh(boxG, neon(c)); h2.scale.set(0.1, 1.4, 0.03); h2.position.set(0, 0.65, 0.05);
      const piv2 = new THREE.Group(); hh.add(piv2); piv2.add(h2);
      hands.push([piv1, piv2]);
    }
    anims.push(() => { const now = new Date(); const m = now.getMinutes() + now.getSeconds() / 60, h = ((now.getUTCHours() + 7) % 12) + m / 60; for (const [p1, p2] of hands) { p1.rotation.z = -h / 12 * Math.PI * 2; p2.rotation.z = -m / 60 * Math.PI * 2; } });
    const s1 = signPlane('WORKSTATION', 5.4, 1.0, c, '#15121c', g); s1.position.set(0, Y + 7.4, 2.43);
    const s2 = signPlane('WORKSTATION', 5.4, 1.0, c, '#15121c', g); s2.position.set(2.43, Y + 7.4, 0); s2.rotation.y = Math.PI / 2;
    // ăng-ten + đèn báo + bánh răng quay
    cyl(0, Y + 16.5, 0, 0.12, 5, '#9a98b5', g, 8);
    blinkers.push(nbox(0, Y + 21.5, 0, 0.45, 0.45, 0.45, '#ff4a5a', g));
    glow(0, Y + 21.6, 0, 4, '#ff4a5a', g, 0.7);
    const gear = new THREE.Group(); gear.position.set(0, Y + 18.2, 0); g.add(gear);
    const tor = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.3, 6, 20), neon(c)); gear.add(tor);
    for (let i = 0; i < 8; i++) { const t = new THREE.Mesh(boxG, neon(c)); t.scale.set(0.55, 0.6, 0.32); const a = i / 8 * Math.PI * 2; t.position.set(Math.cos(a) * 1.95, Math.sin(a) * 1.95, 0); t.rotation.z = a; gear.add(t); }
    spinners.push({ o: gear, ax: 'y', v: 0.6 }); spinners.push({ o: tor, ax: 'z', v: 0.8 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2 + 0.26; if (i % 3 === 1) lamp(Math.cos(a) * 7.4, Y + 0.3, Math.sin(a) * 7.4, '#ffd9a0', g); }
    // 4 bục chỉ đường nhỏ ở 4 góc quảng trường
    for (const id of ['bank', 'print', 'grade', 'report']) { const t = D[id]; const x = Math.sign(t.cx) * 9.6, z = Math.sign(t.cz) * 9.6; cyl(x, Y, z, 1.2, 0.5, '#24223e', g, 16); const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), neon(t.color)); o.position.set(x, Y + 1.6, z); g.add(o); spinners.push({ o, ax: 'y', v: 1.5 }); bobbers.push({ o, y: Y + 1.6, amp: 0.25, ph: x }); glow(x, Y + 1.6, z, 4, t.color, g, 0.35); }
  }

  // ---------- Xưởng Ra Đề (toà văn phòng + chồng đề + 4 thẻ mã đề xoay vòng) ----------
  {
    const d = D.bank, g = groups.bank, x0 = d.cx, z0 = d.cz, c = d.color;
    const bx = x0 + 1, bz = z0 + 1;
    box(bx, Y, bz, 12, 9, 9, '#2a2f4e', g); windows(bx, Y, bz, 12, 9, 9, 'cyan', 0.55);
    box(bx, Y + 9, bz, 12.4, 0.5, 9.4, '#22263f', g); nbox(bx, Y + 9.5, bz, 12.4, 0.08, 9.4, c, g);
    // chồng giấy đề khổng lồ trên mái
    for (let i = 0; i < 9; i++) { const p = box(bx - 2.2 + (rand() - 0.5) * 0.4, Y + 9.5 + i * 0.36, bz - 0.5 + (rand() - 0.5) * 0.4, 5.2, 0.3, 6.8, i % 3 === 2 ? '#e6edf7' : PAPER, g); p.rotation.y = (rand() - 0.5) * 0.25; }
    const top = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: sheetTex(7) })); top.rotation.x = -Math.PI / 2; top.scale.set(4.8, 6.4, 1); top.position.set(bx - 2.2, Y + 12.78, bz - 0.5); g.add(top);
    // bút chì dựng cạnh chồng giấy
    const pen = new THREE.Group(); pen.position.set(bx + 3.4, Y + 9.5, bz + 0.5); pen.rotation.z = 0.35; g.add(pen);
    cyl(0, 0, 0, 0.5, 6.5, '#ffc94a', pen, 6); const wood = new THREE.Mesh(new THREE.ConeGeometry(0.5, 1.3, 6), mat('#f3d2a2')); wood.position.y = 7.15; pen.add(wood);
    const lead = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.45, 6), neon('#3a2f4a')); lead.position.y = 8.0; pen.add(lead);
    cyl(0, -0.7, 0, 0.52, 0.7, '#ff8fb1', pen, 6);
    // 4 thẻ mã đề xoay quanh (xáo đề)
    const orbit = new THREE.Group(); orbit.position.set(bx - 2.2, Y + 16, bz - 0.5); g.add(orbit);
    ['101', '102', '103', '104'].forEach((t, i) => {
      const a = i / 4 * Math.PI * 2;
      const card = signPlane(t, 2.2, 1.1, c, '#0e1428', null); orbit.add(card); card.material.side = THREE.DoubleSide;
      card.position.set(Math.cos(a) * 4.2, Math.sin(a * 2) * 0.5, Math.sin(a) * 4.2); card.rotation.y = -a + Math.PI / 2;
    });
    spinners.push({ o: orbit, ax: 'y', v: 0.45 });
    glow(bx - 2.2, Y + 15, bz - 0.5, 14, c, g, 0.35);
    const s = signPlane('XƯỞNG RA ĐỀ', 7, 1.15, c, '#0e1428', g); s.position.set(bx, Y + 7.3, bz + 4.53);
    const s2 = signPlane('A · B · C · D', 4.6, 0.9, '#ffd27a', '#0e1428', g); s2.position.set(bx + 6.03, Y + 7.3, bz); s2.rotation.y = Math.PI / 2;
    // dấu ? A B C D bay
    for (const [t, qx, qz, qh] of [['?', -9, 9, 6], ['A', 10, -9, 8], ['B', -10, -4, 5], ['C', 9, 9, 7], ['D', -4, -11, 9]]) { const q = textSprite(t, c, 2.2, g); q.position.set(x0 + qx, Y + qh, z0 + qz); bobbers.push({ o: q, y: Y + qh, amp: 0.5, ph: qx }); }
    for (const [px, pz, w, dd, h] of [[-11, -11, 5, 5, 8], [-3.5, -11.5, 4, 4, 5], [11.5, -10.5, 4, 5, 10], [-11.5, -2, 4, 5, 6], [-11, 7, 5, 4, 11], [11.5, 9, 4, 4, 6]])
      bldg(x0 + px, Y, z0 + pz, w, dd, h, c, 'cyan', g);
    for (let i = 0; i < 6; i++) tree(x0 - 7 + i * 3.2, Y, z0 + 12, g);
    lamp(x0 - 3, Y, z0 + 10.3, null, g); lamp(x0 + 6, Y, z0 + 10.3, null, g);
  }

  // ---------- Xưởng In Phiếu (nhà máy mái răng cưa + máy in khổng lồ nhả giấy + ống khói) ----------
  {
    const d = D.print, g = groups.print, x0 = d.cx, z0 = d.cz, c = d.color;
    const fx = x0 + 2, fz = z0 - 2;
    box(fx, Y, fz, 15, 5.5, 10, '#3b3247', g); windows(fx, Y, fz, 15, 5.5, 10, 'warm', 0.7);
    for (let k = 0; k < 5; k++) { const r = box(fx - 6 + k * 3, Y + 5.5, fz, 2.9, 1.6, 10.2, '#4a3f58', g); r.rotation.z = 0.45; nbox(fx - 6.6 + k * 3, Y + 5.8, fz + 5.13, 2.1, 0.9, 0.04, '#ffe6b0', g); }
    const s = signPlane('XƯỞNG IN PHIẾU', 7.6, 1.15, c, '#1a140a', g); s.position.set(fx, Y + 3.9, fz + 5.03);
    // máy in khổng lồ trước xưởng
    const px = x0 - 6, pz = z0 + 6;
    box(px, Y, pz, 7, 3.4, 5.2, '#e6e2da', g); box(px, Y + 3.4, pz - 0.9, 7, 1.2, 3.4, '#cfc9be', g);
    box(px, Y + 4.6, pz - 1.6, 5.4, 0.12, 2.6, PAPER, g); // khay giấy vào
    nbox(px, Y + 2.4, pz + 2.62, 5.6, 0.22, 0.04, '#2a2a33', g); // khe ra giấy
    nbox(px + 2.6, Y + 3.0, pz + 2.62, 0.4, 0.4, 0.04, '#5ee0a0', g); blinkers.push(nbox(px + 2.0, Y + 3.0, pz + 2.62, 0.3, 0.3, 0.04, c, g));
    const outs = [];
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(planeG, new THREE.MeshLambertMaterial({ map: sheetTex(30 + i), side: THREE.DoubleSide })); p.scale.set(4.4, 5.6, 1); g.add(p); outs.push(p); }
    anims.push((t) => { outs.forEach((p, i) => { const k = (t * 0.22 + i / outs.length) % 1; p.position.set(px, Y + 2.4 - k * 2.1, pz + 2.7 + k * 3.6); p.rotation.x = -Math.PI / 2 + (1 - k) * 0.9; p.visible = k < 0.96; }); });
    // chồng ram giấy trên pallet
    for (const [rx, rz] of [[x0 + 6, z0 + 7], [x0 + 9.5, z0 + 7], [x0 + 6, z0 + 10]]) { box(rx, Y, rz, 2.6, 0.3, 2.6, '#8a6a52', g); for (let k = 0; k < 4; k++) box(rx, Y + 0.3 + k * 0.5, rz, 2.2, 0.48, 2.2, k % 2 ? '#e8e2d4' : PAPER, g); }
    // ống khói
    cyl(fx + 6, Y + 5.5, fz - 3, 0.8, 5.5, '#4a3f58', g, 12); nbox(fx + 6, Y + 10.6, fz - 3, 1.8, 0.14, 1.8, c, g);
    const puffs = []; for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(0.8, 10, 8), new THREE.MeshLambertMaterial({ color: '#cfc8d8', transparent: true, opacity: 0.6 })); g.add(sp); puffs.push(sp); }
    anims.push((t) => { puffs.forEach((sp, i) => { const k = (t * 0.2 + i / 4) % 1; sp.position.set(fx + 6 + k * 2.2, Y + 11.3 + k * 6, fz - 3 - k); sp.scale.setScalar(0.6 + k * 1.8); sp.material.opacity = 0.6 * (1 - k); }); });
    glow(px, Y + 3, pz + 3, 10, c, g, 0.35);
    for (const [bx2, bz2, w, dd, h] of [[-11, -11, 5, 4, 9], [-11.5, -3, 4, 5, 6], [12, 2, 4, 5, 8], [-3, -11.5, 4, 4, 5]])
      bldg(x0 + bx2, Y, z0 + bz2, w, dd, h, c, 'warm', g);
    for (let i = 0; i < 4; i++) tree(x0 + 1 + i * 3, Y, z0 + 12.2, g);
    lamp(x0 - 1, Y, z0 + 2.5, null, g);
  }

  // ---------- Phòng Chấm Thi (toà kính + máy scan trên mái + bảng phiếu khổng lồ) ----------
  {
    const d = D.grade, g = groups.grade, x0 = d.cx, z0 = d.cz, c = d.color;
    const bx = x0 - 1, bz = z0 - 2;
    box(bx, Y, bz, 12, 8, 10, '#24413e', g); windows(bx, Y, bz, 12, 8, 10, 'mint', 0.6);
    box(bx, Y + 8, bz, 12.4, 0.4, 10.4, '#1b302d', g);
    // máy scan
    box(bx, Y + 8.4, bz, 9.6, 1.4, 7.6, '#d9dde4', g);
    const glass = new THREE.Mesh(boxG, neon(c, { transparent: true, opacity: 0.45 })); glass.scale.set(8.4, 0.06, 6.4); glass.position.set(bx, Y + 9.83, bz); g.add(glass);
    const doc = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: sheetTex(3) })); doc.rotation.x = -Math.PI / 2; doc.scale.set(4.4, 6.0, 1); doc.position.set(bx - 1, Y + 9.88, bz); g.add(doc);
    const bar = nbox(bx, Y + 9.9, bz, 0.35, 0.25, 6.6, c, g);
    const beam = glow(bx, Y + 10.6, bz, 7, c, g, 0.8);
    anims.push((t) => { const xx = bx + Math.sin(t * 1.3) * 4; bar.position.x = xx; beam.position.x = xx; });
    const s = signPlane('PHÒNG CHẤM THI', 7.4, 1.1, c, '#071512', g); s.position.set(bx, Y + 6.4, bz + 5.03);
    // bảng phiếu khổng lồ với dấu tick
    const bbx = x0 + 9, bbz = z0 + 4;
    for (const s2 of [-1, 1]) box(bbx + s2 * 2.2, Y, bbz, 0.3, 6, 0.3, '#5d5a78', g);
    box(bbx, Y + 5.6, bbz, 5.2, 7, 0.3, '#1d2230', g);
    const big = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: sheetTex(11) })); big.scale.set(4.8, 6.6, 1); big.position.set(bbx, Y + 9.1, bbz + 0.16); g.add(big);
    const tick = textSprite('✓ 9,25', c, 1.8, g); tick.position.set(bbx, Y + 14, bbz); bobbers.push({ o: tick, y: Y + 14, amp: 0.4 });
    glow(bbx, Y + 9, bbz + 1, 10, c, g, 0.3);
    for (const [bx2, bz2, w, dd, h] of [[-11, -11.5, 5, 4, 10], [2, -11.5, 4, 4, 7], [11.5, -10, 4, 5, 6], [-11.5, 8, 4, 5, 8], [-4, 11.5, 4, 4, 5]])
      bldg(x0 + bx2, Y, z0 + bz2, w, dd, h, c, 'mint', g);
    for (let i = 0; i < 4; i++) tree(x0 + 1 + i * 3, Y, z0 + 12, g, 0.9);
    lamp(x0 - 7, Y, z0 + 6, null, g); lamp(x0 + 4, Y, z0 + 9, null, g);
  }

  // ---------- Kho Điểm (nhà kho dữ liệu + biểu đồ cột trên mái + màn hình phổ điểm) ----------
  {
    const d = D.report, g = groups.report, x0 = d.cx, z0 = d.cz, c = d.color;
    const wx = x0 + 1, wz = z0 - 1;
    box(wx, Y, wz, 14, 6, 10, '#34305a', g); windows(wx, Y, wz, 14, 6, 10, 'lav', 0.6);
    for (let k = 0; k < 7; k++) box(wx - 6 + k * 2, Y + 6, wz, 1.9, 0.5 + (k % 2) * 0.3, 10.2, k % 2 ? '#3f3a6a' : '#2f2b52', g);
    box(wx + 4, Y, wz + 5.02, 3.4, 3.4, 0.12, '#8b86b8', g); // cửa cuốn
    const s = signPlane('KHO ĐIỂM', 5.6, 1.1, c, '#110e22', g); s.position.set(wx - 2.4, Y + 4.6, wz + 5.03);
    const bars = [], hs = [2.2, 3.8, 6.2, 7.6, 5.4, 3.2];
    hs.forEach((h, i) => { const b = nbox(wx - 5 + i * 2, Y + 6.8, wz, 1.3, 1, 1.3, i === 3 ? '#ffb547' : c, g); bars.push([b, h]); });
    anims.push((t) => { bars.forEach(([b, h], i) => { const hh = h * (0.8 + 0.2 * Math.sin(t * 1.1 + i * 0.9)); b.scale.y = hh; b.position.y = Y + 6.8 + hh / 2; }); });
    // màn hình phổ điểm đứng ngoài sân
    const scrTex = canvasTex(512, 300, (x, w, h) => {
      x.fillStyle = '#0d0b1c'; x.fillRect(0, 0, w, h); x.fillStyle = c; x.font = '600 30px "Space Grotesk", sans-serif'; x.fillText('Phổ điểm', 24, 44);
      const v = [1, 2, 4, 6, 9, 7, 5, 3, 2, 1]; v.forEach((k, i) => { x.fillStyle = i < 4 ? '#ff6b7a' : '#ffb547'; x.fillRect(30 + i * 46, h - 40 - k * 22, 34, k * 22); });
    });
    const sx = x0 - 8, sz = z0 + 7;
    for (const s2 of [-1, 1]) box(sx + s2 * 3.6, Y, sz, 0.3, 3, 0.3, '#5d5a78', g);
    box(sx, Y + 3, sz, 8, 4.8, 0.4, '#1b1830', g);
    const scr = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: scrTex })); scr.scale.set(7.4, 4.3, 1); scr.position.set(sx, Y + 5.4, sz + 0.22); g.add(scr);
    glow(sx, Y + 5.4, sz + 1, 12, c, g, 0.3);
    const pct = textSprite('83% đạt', '#ffd27a', 1.6, g); pct.position.set(wx, Y + 15, wz); bobbers.push({ o: pct, y: Y + 15, amp: 0.4 });
    for (const [bx2, bz2, w, dd, h] of [[-11, -11.5, 5, 4, 8], [3, -11.5, 5, 4, 11], [11.5, -4, 4, 5, 7], [11.5, 8, 4, 4, 5]])
      bldg(x0 + bx2, Y, z0 + bz2, w, dd, h, c, 'lav', g);
    for (let i = 0; i < 4; i++) tree(x0 + 1 + i * 3, Y, z0 + 12, g);
    lamp(x0 + 3, Y, z0 + 8, '#d6ccff', g);
  }

  // ---------- 2 ốc đảo Lô trống (tây, đông) nối bằng cầu ----------
  for (const id of ['lotW', 'lotE']) {
    const d = D[id], g = groups[id], x0 = d.cx, z0 = d.cz, c = d.color, hs = d.size / 2, sx = Math.sign(x0);
    const x1 = sx * (HALF + 1.5), x2 = x0 - sx * (hs + 0.5), xm = (x1 + x2) / 2, L = Math.abs(x2 - x1);
    box(xm, -0.25, 0, L, 0.35, 4.2, '#2b2846', g);
    for (const sz of [-1, 1]) { nbox(xm, 0.95, sz * 2.05, L, 0.08, 0.08, c, g); for (let t = 0; t <= L; t += 3) cyl(x1 + sx * t, 0.1, sz * 2.05, 0.07, 0.9, '#6b6790', g, 6); }
    const arch = new THREE.Mesh(new THREE.TorusGeometry(2.6, 0.12, 6, 30, Math.PI), neon(c)); arch.rotation.y = Math.PI / 2; arch.position.set(x2 + sx * 0.4, 0.1, 0); g.add(arch);
    // hàng rào công trường sọc vàng đen
    for (let t = -9; t <= 9; t += 2) for (const zz of [-9.5, 9.5]) { box(x0 + t, Y, z0 + zz, 1.8, 1.1, 0.15, (t / 2) % 2 ? '#ffd27a' : '#2b2846', g); }
    // nền móng + cần cẩu
    box(x0 + sx * 2, Y, z0 + 1, 9, 0.5, 7, '#5b5670', g);
    for (let k = 0; k < 4; k++) box(x0 + sx * 2 - 3 + k * 2, Y + 0.5, z0 + 1, 0.3, 3 + (k % 2), 0.3, '#8b8aa6', g);
    const mast = x0 - sx * 5;
    for (let k = 0; k < 7; k++) box(mast, Y + k * 2.2, z0 - 4, 1.1, 2.2, 1.1, k % 2 ? '#ffb547' : '#ffc94a', g);
    const jib = new THREE.Group(); jib.position.set(mast, Y + 15.6, z0 - 4); g.add(jib);
    box(4.5, 0, 0, 13, 0.8, 0.8, '#ffc94a', jib); box(-2.6, -0.2, 0, 3, 1.2, 1.2, '#5d5a78', jib);
    const hook = new THREE.Group(); hook.position.set(7.5, 0, 0); jib.add(hook);
    cyl(0, -6, 0, 0.04, 6, '#d0d4e4', hook, 4); box(0, -7, 0, 1.6, 1, 1.6, '#9d8461', hook);
    blinkers.push(nbox(10.8, 0.6, 0, 0.3, 0.3, 0.3, '#ff4a5a', jib));
    anims.push((t) => { jib.rotation.y = Math.sin(t * 0.25 + sx) * 0.9; });
    const sg = signPlane('LÔ TRỐNG · SẮP XÂY', 7, 1.1, '#ffd27a', '#15121c', g); sg.position.set(x0, Y + 2.1, z0 + 9.62);
    tree(x0 + 8, Y, z0 + 6, g, 1.1); tree(x0 - 8, Y, z0 + 6, g, 1.1);
  }

  // ================= khu phố nền giữa các khu =================
  const FILL = new THREE.Group(); scene.add(FILL);
  for (const [ax, s, side] of [['x', 1, 1], ['x', 1, -1], ['x', -1, 1], ['x', -1, -1], ['z', 1, 1], ['z', 1, -1], ['z', -1, 1], ['z', -1, -1]]) {
    for (let t = 21; t < 55; t += 5.6) {
      const a = t * s, b = side * (3.8 + rand() * 0.6);
      const w = 3 + rand() * 1.6, dd = 3 + rand() * 1.6, h = 1.6 + rand() * 3.6;
      for (const k of [0, 1]) {
        const off = b + side * k * 6.2;
        if (Math.abs(off) > 16.5) continue;
        const x = ax === 'x' ? a : off, z = ax === 'x' ? off : a;
        box(x, 0, z, w + 1.2, 0.2, dd + 1.2, '#2a2b44', FILL, true);
        if (rand() < 0.38) { tree(x, 0.2, z, FILL); tree(x + 1, 0.2, z + 1, FILL, 0.8); continue; }
        bldg(x, 0.2, z, w, dd, h + k * 1.2, rand() < 0.2 ? pick(['#7ee8ff', '#ff8fb1', '#c6bfff', '#5ee0a0']) : null, 'warm', FILL);
      }
    }
  }

  // ================= xe chạy (đường vành đai + trục) =================
  const cars = [];
  function makeCar(col) {
    const g = new THREE.Group();
    box(0, 0.1, 0, 1.5, 0.55, 0.8, col, g); box(-0.1, 0.65, 0, 0.8, 0.35, 0.7, '#22243a', g);
    nbox(0.76, 0.3, 0.22, 0.04, 0.12, 0.16, '#fff3c8', g); nbox(0.76, 0.3, -0.22, 0.04, 0.12, 0.16, '#fff3c8', g);
    nbox(-0.76, 0.3, 0.22, 0.04, 0.12, 0.16, '#ff4a5a', g); nbox(-0.76, 0.3, -0.22, 0.04, 0.12, 0.16, '#ff4a5a', g);
    scene.add(g); return g;
  }
  const loopPath = (pts) => { const seg = []; let L = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push({ a, b, l, s: L }); L += l; } return { seg, L }; };
  const r1 = RING - 1.1, r2 = RING + 1.1;
  const PATHS = [loopPath([[-r1, -r1], [r1, -r1], [r1, r1], [-r1, r1]]), loopPath([[r2, -r2], [-r2, -r2], [-r2, r2], [r2, r2]])];
  for (const [ax, s] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]]) {
    const p = (t, o) => (ax === 'x' ? [t * s, o] : [o, t * s]);
    PATHS.push(loopPath([p(RING + 2.5, -1.1), p(HALF - 1.5, -1.1), p(HALF - 1.5, 1.1), p(RING + 2.5, 1.1)]));
  }
  const CAR_C = ['#ff8fb1', '#7ee8ff', '#ffd27a', '#c6bfff', '#e9e6f5', '#5ee0a0', '#ff8f6b'];
  PATHS.forEach((P, pi) => { const n = pi < 2 ? 4 : 2; for (let i = 0; i < n; i++) cars.push({ g: makeCar(pick(CAR_C)), P, s: (i / n) * P.L + rand() * 3, v: 5 + rand() * 3 }); });
  function placeCar(c) {
    const { seg, L } = c.P; c.s = (c.s + L) % L;
    const sg = seg.find((q) => c.s >= q.s && c.s < q.s + q.l) || seg[0];
    const f = (c.s - sg.s) / sg.l; const x = sg.a[0] + (sg.b[0] - sg.a[0]) * f, z = sg.a[1] + (sg.b[1] - sg.a[1]) * f;
    c.g.position.set(x, 0.06, z); c.g.rotation.y = -Math.atan2(sg.b[1] - sg.a[1], sg.b[0] - sg.a[0]);
  }

  // ================= mây khối quanh thành phố =================
  const clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: '#3a3a5e' });
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group(); const n = 2 + ((rand() * 3) | 0);
    for (let k = 0; k < n; k++) box(k * 3.4 - n * 1.6, rand() * 1.4, (rand() - 0.5) * 3, 4 + rand() * 3, 2.4 + rand() * 1.6, 3.5 + rand() * 2, cloudMat, g, true);
    const a = i / 9 * Math.PI * 2 + rand() * 0.4, r = 78 + rand() * 18;
    g.position.set(Math.cos(a) * r, -6 + rand() * 26, Math.sin(a) * r); scene.add(g); clouds.push({ g, a, r, v: 0.006 + rand() * 0.008 });
  }

  // ================= v71: Lumi lái máy bay bay vòng quanh thành phố =================
  // Vài khối hộp + 1 sprite Lumi, không đổ bóng -> rất nhẹ. Bay vòng tròn hơi lượn, nghiêng cánh khi rẽ.
  const lumiPlane = (() => {
    const g = new THREE.Group(); g.rotation.order = 'YXZ';
    const body = new THREE.Group(); g.add(body); // mũi hướng +x
    box(0, -0.7, 0, 5.2, 1.4, 1.5, '#ff8f6b', body, true); // thân
    box(0.2, -0.15, 0, 5.0, 0.22, 1.54, '#fff4e0', body, true); // sọc
    box(2.9, -0.55, 0, 0.7, 1.1, 1.2, '#ffd27a', body, true); // mũi
    box(-2.6, -0.4, 0, 0.9, 0.9, 1.1, '#ff7a8a', body, true); // đuôi
    box(-2.8, 0.4, 0, 0.8, 1.5, 0.22, '#ff7a8a', body, true); // cánh đuôi đứng
    box(-2.7, -0.15, 0, 0.8, 0.18, 3.0, '#e0566b', body, true); // cánh đuôi ngang
    box(0.3, -0.75, 0, 1.6, 0.22, 8.2, '#e0566b', body, true); // cánh chính
    box(1.4, 0.65, 0, 0.12, 0.6, 1.1, neon('#cdeaff', { transparent: true, opacity: 0.55 }), body, true); // kính chắn gió
    nbox(0.3, -0.72, 4.15, 0.3, 0.25, 0.12, '#5ee0a0', body); nbox(0.3, -0.72, -4.15, 0.3, 0.25, 0.12, '#ff4a5a', body); // đèn mút cánh
    const prop = new THREE.Group(); prop.position.set(3.3, 0, 0); body.add(prop);
    box(0, -0.12, 0, 0.1, 0.24, 3.0, '#3a3157', prop, true); box(0, -1.5, 0, 0.1, 3.0, 0.24, '#3a3157', prop, true);
    const ptex = new THREE.CanvasTexture(document.createElement('canvas'));
    const im = new Image();
    im.onload = () => { const c = document.createElement('canvas'); c.width = 200; c.height = 224; c.getContext('2d').drawImage(im, 0, 0, 200, 224); ptex.image = c; ptex.needsUpdate = true; spr.visible = true; };
    im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(lumiStaticSvg({ mood: 'happy' }))}`;
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: ptex, transparent: true, depthWrite: false }));
    spr.scale.set(2.4, 2.7, 1); spr.position.set(0.2, 0.9, 0); spr.visible = false; spr.renderOrder = 2; body.add(spr);
    scene.add(g);
    return { g, body, prop, a: rand() * Math.PI * 2 };
  })();
  function moveLumiPlane(dt, m) {
    const P = lumiPlane; P.a += dt * 0.16 * m;
    const a = P.a, r = 46 + Math.sin(a * 2) * 6, y = 24 + Math.sin(a * 1.5 + 1) * 3;
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    const vx = -Math.sin(a) * r + Math.cos(a) * 12 * Math.cos(a * 2), vz = Math.cos(a) * r + Math.sin(a) * 12 * Math.cos(a * 2);
    P.g.position.set(x, y, z);
    P.g.rotation.y = -Math.atan2(vz, vx);
    P.g.rotation.x = -0.28 + Math.sin(a * 2) * 0.08; // nghiêng cánh vào tâm vòng
    P.body.position.y = Math.sin(elapsed * 2) * 0.25;
    P.prop.rotation.x += dt * 30;
  }

  // ================= màu cửa sổ =================
  winMesh.instanceMatrix.needsUpdate = true;
  winMesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(WIN_MAX * 3), 3);
  const GLASS_DAY = new THREE.Color('#8ea2b6'), wtmp = new THREE.Color();
  let N = 1; // 1 = đêm, 0 = ban ngày
  const paintWin = (i) => winMesh.setColorAt(i, wtmp.copy(GLASS_DAY).lerp(winLit[i] ? winCol[i] : DIM, N));
  for (let i = 0; i < winMesh.count; i++) paintWin(i);
  winMesh.instanceColor.needsUpdate = true;

  // ================= v69: thời gian & thời tiết thật =================
  // Bảng màu giống Knoworld City (TP.HCM: bình minh ~5:40, hoàng hôn ~17:55).
  const NIGHT = { top: '#04051a', bot: '#1d1a46', hs: '#8d8fd8', hg: '#211d38', hi: 0.75, si: 0, sc: '#ffb07a', n: 1 };
  const DAY = { top: '#4f9ee6', bot: '#cbe7f8', hs: '#dbe8fb', hg: '#5e5a62', hi: 0.8, si: 0.95, sc: '#fff1da', n: 0 };
  const KF = [
    [0, NIGHT], [5.0, NIGHT],
    [5.8, { top: '#2b2d6b', bot: '#c9837e', hs: '#9c89c8', hg: '#2a1f2a', hi: 0.7, si: 0.25, sc: '#ff9a6b', n: 0.85 }],
    [6.6, { top: '#6a9ad8', bot: '#f7c39a', hs: '#ffd2b0', hg: '#5a4a4a', hi: 0.85, si: 0.85, sc: '#ffc08a', n: 0.22 }],
    [8.2, DAY], [15.8, DAY],
    [17.2, { top: '#5a7fc8', bot: '#f6b080', hs: '#ffd0a8', hg: '#5a4848', hi: 0.85, si: 0.95, sc: '#ff9f5e', n: 0.25 }],
    [18.0, { top: '#2f2766', bot: '#e07a6a', hs: '#9a72b0', hg: '#2a1d2a', hi: 0.7, si: 0.28, sc: '#ff7a55', n: 0.82 }],
    [18.9, NIGHT], [24, NIGHT],
  ];
  const RAIN_TOP = new THREE.Color('#4b5260'), RAIN_BOT = new THREE.Color('#8a929c');
  const cb = new THREE.Color();
  function envAt(h, rain) {
    let i = 0; while (i < KF.length - 2 && KF[i + 1][0] <= h) i++;
    const [h0, A] = KF[i], [h1, B] = KF[i + 1];
    const t = h1 === h0 ? 0 : Math.min(1, Math.max(0, (h - h0) / (h1 - h0)));
    const col = (k) => new THREE.Color(A[k]).lerp(cb.set(B[k]), t);
    const num = (k) => A[k] + (B[k] - A[k]) * t;
    const e = { top: col('top'), bot: col('bot'), hs: col('hs'), hg: col('hg'), sc: col('sc'), hi: num('hi'), si: num('si'), n: num('n') };
    const mix = rain * (0.8 - 0.5 * e.n);
    e.top.lerp(RAIN_TOP.clone().multiplyScalar(1 - 0.7 * e.n), mix); e.bot.lerp(RAIN_BOT.clone().multiplyScalar(1 - 0.6 * e.n), mix);
    e.si *= 1 - 0.8 * rain; e.hi *= 1 - 0.25 * rain;
    return e;
  }
  // ban ngày: thân nhà sáng lên (màu đêm -> màu pastel), đêm giữ tông tím than như cũ
  const PASTEL = new THREE.Color('#c9c4e0');
  const matBase = Object.values(mats).filter((m) => m !== cloudMat).map((m) => {
    const hsl = {}; m.color.getHSL(hsl);
    return { m, night: m.color.clone(), day: m.color.clone().lerp(PASTEL, hsl.l > 0.45 ? 0.08 : 0.38) }; // màu sáng (đường, nền) giữ gần như cũ
  });
  const CLOUD_NIGHT = new THREE.Color('#3a3a5e'), CLOUD_DAY = new THREE.Color('#ffffff'), CLOUD_RAIN = new THREE.Color('#6d7482');

  // mưa
  const DROPS = small ? 700 : 1800;
  const rainPos = new Float32Array(DROPS * 6);
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#b9d2ea', transparent: true, opacity: 0 });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat); rainLines.frustumCulled = false; rainLines.visible = false; scene.add(rainLines);
  function seedDrop(i, anyY) {
    const x = controls.target.x + (Math.random() - 0.5) * 140, z = controls.target.z + (Math.random() - 0.5) * 140;
    const y = anyY ? Math.random() * 46 : 44 + Math.random() * 4;
    rainPos.set([x, y, z, x + 0.25, y + 1.4, z + 0.1], i * 6);
  }
  for (let i = 0; i < DROPS; i++) seedDrop(i, true);

  const fmtVN = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit', month: 'numeric', hour12: false });
  function vnNow() {
    const p = {}; for (const x of fmtVN.formatToParts(new Date())) p[x.type] = x.value;
    return { h: (+p.hour % 24) + (+p.minute) / 60 + (+p.second) / 3600, month: +p.month };
  }
  const VN_MONTH = vnNow().month;
  const autoRain = (h) => (VN_MONTH >= 5 && VN_MONTH <= 11 && h >= 14.5 && h <= 16.8 ? 1 : 0);
  let live = null, rainNow = 0, flash = 0, boltT = 4, hours = vnNow().h;
  {
    let on = true;
    const pull = () => fetchLiveWeather().then((w) => { if (on && w) live = w; }).catch(() => {});
    pull(); const wxT = setInterval(pull, 10 * 60 * 1000); cleanups.push(() => { on = false; clearInterval(wxT); });
  }
  const host = root.parentElement;
  const wxEl = $('wx');
  let lastWx = '';
  function applyEnv(dt) {
    hours = vnNow().h;
    const target = live ? live.rain : autoRain(hours);
    rainNow += (target - rainNow) * Math.min(1, dt * 0.7);
    if (rainNow < 0.001) rainNow = 0;
    flash = Math.max(0, flash - dt * 5);
    const thunder = live ? live.thunder : true;
    if (!reduce && rainNow > 0.85 && thunder) { boltT -= dt; if (boltT <= 0) { flash = 1; boltT = 3 + Math.random() * 6; } }
    const e = envAt(hours, rainNow);
    hemi.color.copy(e.hs); hemi.groundColor.copy(e.hg); hemi.intensity = e.hi + flash * 1.4;
    amb.intensity = 0.35 * (0.6 + 0.4 * e.n);
    sun.color.copy(e.sc); sun.intensity = e.si;
    const a = Math.min(Math.PI, Math.max(0, (hours - 5.7) / (17.95 - 5.7) * Math.PI));
    sun.position.set(-Math.cos(a) * 70, Math.max(Math.sin(a), 0.15) * 80 + 8, 30);
    sun.castShadow = !small && e.si > 0.15;
    moon.intensity = 0.75 * e.n * (1 - 0.6 * rainNow);
    moon.castShadow = !small && !sun.castShadow;
    const n = Math.max(e.n, rainNow * 0.45);
    if (Math.abs(n - N) > 0.004) {
      N = n;
      for (let i = 0; i < winMesh.count; i++) paintWin(i);
      winMesh.instanceColor.needsUpdate = true;
      for (const b of matBase) b.m.color.copy(b.day).lerp(b.night, n);
    }
    warm.intensity = 1.2 * n;
    for (const g of glows) g.m.opacity = g.o * (0.18 + 0.82 * n);
    cloudMat.color.copy(CLOUD_DAY).lerp(e.sc, 0.25 * (1 - e.n)).lerp(CLOUD_NIGHT, e.n).lerp(CLOUD_RAIN, rainNow * 0.75);
    rainMat.opacity = rainNow * 0.7;
    // bầu trời (nền CSS phía sau canvas trong suốt)
    if (host) {
      const st = host.style;
      st.setProperty('--ccsky-top', `#${e.top.getHexString()}`);
      st.setProperty('--ccsky-bot', `#${e.bot.getHexString()}`);
      st.setProperty('--ccstar', String(Math.max(0, e.n - 0.25) * (1 - rainNow) * 1.2));
      st.setProperty('--ccmoon', String(e.n * (1 - 0.8 * rainNow)));
      st.setProperty('--ccsun', String((1 - e.n) * (1 - 0.85 * rainNow)));
      st.setProperty('--ccflash', String(flash * 0.5));
      host.dataset.daylight = e.n < 0.5 ? 'day' : 'night';
    }
    // nhãn giờ & thời tiết
    const hh = Math.floor(hours) % 24, mm = Math.floor((hours % 1) * 60);
    const night = e.n > 0.6;
    let wx;
    if (live) {
      const k = live.kind, tC = live.temp != null ? ` ${Math.round(live.temp)}°C` : '';
      wx = (k === 'storm' ? '⛈ Giông' : k === 'rain' ? '🌧 Mưa' : k === 'drizzle' ? '🌦 Mưa phùn' : k === 'fog' ? '🌫 Sương mù'
        : k === 'overcast' ? '☁️ Nhiều mây' : k === 'cloudy' ? (night ? '☁️ Có mây' : '⛅ Ít mây') : night ? '🌙 Trời quang' : '☀️ Nắng') + tC;
    } else wx = rainNow > 0.35 ? '🌧 Mưa rào' : night ? '🌙 Trời quang' : '☀️ Nắng';
    const txt = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · ${wx}`;
    if (txt !== lastWx) { lastWx = txt; wxEl.textContent = txt; wxEl.title = 'Giờ và thời tiết thật ở TP.HCM'; }
  }
  let envT = 1;

  // ================= nhãn khu, chọn, bay tới =================
  const labelsEl = $('labels'), tip = $('tip');
  const LBL_Y = { hub: 24, bank: 21.5, print: 13.5, grade: 16, report: 17.5, lotW: 18.5, lotE: 18.5 };
  const v3 = new THREE.Vector3();
  for (const d of DL) {
    const l = document.createElement('button'); l.type = 'button'; l.className = 'ccx-lbl' + (d.id === 'hub' ? ' hub' : '') + (d.empty ? ' empty' : '');
    l.innerHTML = `${d.step != null ? `<span class="num" style="background:${d.color}">${d.step + 1}</span>` : `<span class="dot" style="background:${d.color}"></span>`}<span class="nm">${d.name}</span>`;
    l.setAttribute('aria-label', d.name);
    l.addEventListener('click', () => select(d.id));
    labelsEl.appendChild(l); d.lbl = l;
  }
  function placeLabels() {
    const w = RW(), h = RH();
    for (const d of DL) {
      v3.set(d.cx, Y + LBL_Y[d.id], d.cz);
      v3.project(camera);
      d.lbl.style.left = ((v3.x + 1) / 2 * w) + 'px';
      d.lbl.style.top = ((1 - v3.y) / 2 * h) + 'px';
      d.lbl.classList.toggle('on', selected === d.id || hovered === d.id);
    }
  }
  let selected = null, hovered = null, fly = null;
  // chừa chỗ cho thẻ thông tin (phải trên máy tính / dưới trên điện thoại) để khu đang xem không bị che
  const pad = { right: 0, bottom: 0 };
  const camUp = new THREE.Vector3(), camRight = new THREE.Vector3();
  function flyTo(t, z) {
    const ppu = RH() * z / vBase; // pixel trên mỗi đơn vị thế giới
    camUp.set(0, 1, 0).applyQuaternion(camera.quaternion); camRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
    t = t.clone().addScaledVector(camRight, pad.right / 2 / ppu).addScaledVector(camUp, -pad.bottom / 2 / ppu);
    fly = { t: 0, t0: performance.now(), fromT: controls.target.clone(), toT: t, fromZ: camera.zoom, toZ: z, fromP: camera.position.clone(), toP: t.clone().add(CAM_DIR) };
  }
  function focus(id, notify) {
    const d = D[id];
    selected = d ? d.id : null;
    if (!d) flyTo(HOME_T.clone(), homeZoom());
    else flyTo(new THREE.Vector3(d.cx, d.id === 'hub' ? 4 : d.basement ? LAB_Y + 4 : 1, d.cz), Math.min(vBase * aspect / ((d.size + 10) * 1.5), vBase / ((d.size + 10) * 1.05)) * (d.id === 'hub' ? 0.7 : 1));
    if (notify !== false) opts.onSelect?.(selected);
  }
  const select = (id) => focus(id, true);
  const pickables = Object.values(groups);
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function hit(e) {
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const h = ray.intersectObjects(pickables, true).find((q) => q.object.type !== 'Sprite');
    let o = h && h.object; while (o && !o.userData.key) o = o.parent;
    return o ? o.userData.key : null;
  }
  const cv = renderer.domElement; cv.style.cursor = 'grab';
  let down = null;
  const onMove = (e) => {
    if (e.pointerType !== 'mouse' || down) return;
    const k = hit(e); hovered = k; cv.style.cursor = k ? 'pointer' : 'grab';
    if (k) {
      const d = D[k]; tip.hidden = false; tip.innerHTML = `<b>${d.name}</b><span>Bấm để xem</span>`;
      const rr = root.getBoundingClientRect();
      tip.style.left = Math.min(e.clientX - rr.left + 14, RW() - 190) + 'px'; tip.style.top = (e.clientY - rr.top + 14) + 'px';
    } else tip.hidden = true;
  };
  cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerleave', () => { hovered = null; tip.hidden = true; });
  cv.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY }; tip.hidden = true; fly = null; });
  cv.addEventListener('pointerup', (e) => {
    if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y); down = null;
    if (moved > 6) return;
    const k = hit(e); if (k) select(k);
  });

  // ================= vòng lặp =================
  const clock = new THREE.Clock();
  let alive = true, raf = 0, onScreen = true, elapsed = 0, flickT = 0;
  const io = new IntersectionObserver(([en]) => { onScreen = en.isIntersecting; }); io.observe(root); cleanups.push(() => io.disconnect());
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function tick() {
    if (!alive) return;
    raf = requestAnimationFrame(tick);
    if (!onScreen || document.hidden) { clock.getDelta(); return; }
    const dt = Math.min(clock.getDelta(), 0.05); elapsed += dt;
    const m = reduce ? 0.3 : 1;
    for (const c of cars) { c.s += c.v * dt * m; placeCar(c); }
    for (const f of anims) f(elapsed * m, dt);
    for (const s of spinners) s.o.rotation[s.ax] += dt * s.v * m;
    for (const b of bobbers) {
      if (b.pulse) { const k = 14 + Math.sin(elapsed * 2.2) * 2.5; b.o.scale.set(k, k, 1); continue; }
      b.o.position.y = b.y + Math.sin(elapsed * 1.6 + (b.ph || 0)) * b.amp * m;
    }
    for (const b of blinkers) b.visible = Math.sin(elapsed * 4) > -0.2;
    for (const c of clouds) { c.a += c.v * dt * m; c.g.position.x = Math.cos(c.a) * c.r; c.g.position.z = Math.sin(c.a) * c.r; }
    moveLumiPlane(dt, m);
    envT += dt; if (envT > 0.25 || flash > 0) { applyEnv(envT); envT = 0; }
    if (rainNow > 0.01) {
      const fall = 32 * dt;
      for (let i = 0; i < DROPS; i++) {
        const o = i * 6; rainPos[o + 1] -= fall; rainPos[o + 4] -= fall; rainPos[o] -= fall * 0.18; rainPos[o + 3] -= fall * 0.18;
        if (rainPos[o + 1] < -8) seedDrop(i, false);
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    rainLines.visible = rainNow > 0.01;
    flickT += dt;
    if (!reduce && flickT > 0.12) { flickT = 0; for (let k = 0; k < 6; k++) { const i = (Math.random() * winMesh.count) | 0; winLit[i] = !winLit[i]; paintWin(i); } winMesh.instanceColor.needsUpdate = true; }
    if (fly) {
      fly.t = Math.min(1, (performance.now() - fly.t0) / 1000); const e = ease(fly.t);
      controls.target.lerpVectors(fly.fromT, fly.toT, e);
      camera.position.lerpVectors(fly.fromP, fly.toP, e);
      camera.zoom = fly.fromZ + (fly.toZ - fly.fromZ) * e; camera.updateProjectionMatrix();
      if (fly.t >= 1) fly = null;
    }
    controls.update();
    placeLabels();
    renderer.render(scene, camera);
  }

  fit();
  camera.zoom = homeZoom(); camera.updateProjectionMatrix();
  const ro = new ResizeObserver(() => fit()); ro.observe(root); cleanups.push(() => ro.disconnect());
  controls.update(); placeLabels(); applyEnv(1);
  raf = requestAnimationFrame(tick);

  return {
    focus: (id) => focus(id, false),
    home: () => focus(null, false),
    setPad(p) { pad.right = p.right || 0; pad.bottom = p.bottom || 0; focus(selected, false); },
    destroy() {
      alive = false; cancelAnimationFrame(raf);
      if (host) ['--ccsky-top', '--ccsky-bot', '--ccstar', '--ccmoon', '--ccsun', '--ccflash'].forEach((k) => host.style.removeProperty(k));
      cleanups.forEach((f) => f());
      controls.dispose(); renderer.dispose(); renderer.forceContextLoss();
      root.innerHTML = '';
    },
  };
}
