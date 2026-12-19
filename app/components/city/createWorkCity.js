// v89–v90: WorkStation City — khuôn viên trường đại học, dựng trên cùng bộ máy với Creative City (khối đất lơ lửng, khu phố, xe chạy, mây,
// Lumi lái máy bay, giờ & thời tiết thật ở TP.HCM). createWorkCity(root, { onSelect(id) }) -> { focus(id), home(), setPad(), destroy() }
// Bố cục: một khối đất lơ lửng; Trung tâm Sáng tạo ở giữa (gom toàn bộ hoạt động),
// 4 khu chức năng ở 4 góc nối bằng đường vành đai + 4 trục đường có cổng vòm neon.
import * as THREE_NS from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { fetchLiveWeather } from '@/lib/liveWeather';
import { lumiStaticSvg } from '../onboarding/lumiArt';

const THREE = { ...THREE_NS, OrbitControls };

export const WS_DISTRICTS = [
  { id: 'hub', name: 'Toà Hành Chính', short: 'Hành Chính', color: '#ffb547', cx: 0, cz: 0, size: 26,
    desc: 'Toà hành chính có tháp đồng hồ ở giữa khuôn viên. Nhìn nhanh bài kiểm tra đang mở, số phiếu đã chấm và số phiếu còn chờ thầy duyệt, rồi đi thẳng tới trạm cần làm.' },
  { id: 'bank', name: 'Xưởng Ra Đề', short: 'Ra Đề', color: '#7ee8ff', cx: -34, cz: -34, size: 30, step: 0,
    desc: 'Nhập ngân hàng câu hỏi (dán văn bản hoặc file Excel), chọn số mã đề. Máy xáo thứ tự câu và thứ tự A/B/C/D cho từng mã đề, thầy chỉ giữ một bộ đáp án gốc.' },
  { id: 'print', name: 'Xưởng In Phiếu', short: 'In Phiếu', color: '#ffd27a', cx: 34, cz: -34, size: 30, step: 1,
    desc: 'Tải phiếu trả lời chuẩn (4 ô định vị, tô MSSV và mã đề) cùng đề thi PDF của từng mã đề để mang đi in.' },
  { id: 'grade', name: 'Phòng Chấm Thi', short: 'Chấm Thi', color: '#5ee0a0', cx: 34, cz: 34, size: 30, step: 2,
    desc: 'Tải lên file PDF scan hoặc ảnh chụp phiếu. Máy đọc MSSV, mã đề, đáp án và cho điểm trong vài giây. Phiếu tô mờ, tô hai ô được đánh dấu để thầy duyệt lại.' },
  { id: 'report', name: 'Kho Điểm', short: 'Kho Điểm', color: '#c6bfff', cx: -34, cz: 34, size: 30, step: 3,
    desc: 'Bảng điểm, phổ điểm và phân tích từng câu: câu khó, câu dễ, câu phân loại kém, đáp án nhiễu nào hút sinh viên. Xuất Excel theo lớp.' },
  // v99: ốc đảo phía tây thành Phòng Hội Đồng (trước là công trường "Giảng đường mới (Tây)")
  { id: 'council', name: 'Phòng Hội Đồng', short: 'Hội Đồng', color: '#ff9ec7', tag: '◆', cx: -86, cz: 0, size: 24, island: true,
    desc: 'Hội trường chấm thuyết trình: soạn phiếu chấm dùng chung, nhập danh sách lớp, chấm điểm nhóm và cá nhân (có % đóng góp), in phiếu từng bạn / từng nhóm, và hồ sơ điểm cả lớp QT · GK · CK với thống kê A–F, xuất Excel.' },
  // v91: ốc đảo phía đông thành Kho Chứa Đề (trước là công trường "sắp xây")
  { id: 'archive', name: 'Kho Chứa Đề', short: 'Kho Đề', color: '#f2a65a', tag: '▤', cx: 86, cz: 0, size: 24, island: true,
    desc: 'Kho lưu trữ mọi đề thi, phiếu trả lời và đáp án đã xuất ở Xưởng In Phiếu, xếp theo ngày xuất và môn học. Tải lại đúng file đã in bất cứ lúc nào.' },
  // v116: ốc đảo phía nam — Phòng Lưu Bút (feedback sinh viên qua các kỳ → Teaching Wrapped)
  { id: 'yearbook', name: 'Phòng Lưu Bút', short: 'Lưu Bút', color: '#ffb5d0', tag: '✦', cx: 0, cz: 86, size: 24, island: true,
    desc: 'Ngôi nhà lưu bút giữ mọi lời nhắn sinh viên gửi qua Google Form ở các trường, các kỳ. Nhập file Excel một lần, xem Teaching Wrapped theo trường, theo kỳ hay cả hành trình, và ghim câu hay lên Bảng tri ân ở Knoworld City.' },
  // v122: ốc đảo phía bắc — Phòng Giáo Vụ (điểm danh, cổng chấm công, bảng đèn sĩ số)
  { id: 'giaovu', name: 'Phòng Giáo Vụ', short: 'Giáo Vụ', color: '#9fe870', tag: '✓', cx: 0, cz: -86, size: 24, island: true,
    desc: 'Văn phòng giáo vụ với cổng chấm công và bảng đèn sáng theo sĩ số. Điểm danh từng buổi (có phép, trễ, đầu giờ ★ để cộng điểm), duyệt phiếu xin nghỉ, chiếu QR đổi mã mỗi 20 giây, xem ai đã vào trang điểm danh và đổ điểm sang Phòng Hội Đồng. Sinh viên xem ở /diem-danh.' },
  // v127: ốc đảo góc đông bắc — Hội Trường Tốt Nghiệp (quà tốt nghiệp: phim 3D hành trình đại học, sinh viên xem ở /tot-nghiep)
  { id: 'gradhall', name: 'Hội Trường Tốt Nghiệp', short: 'Tốt Nghiệp', color: '#e7c27a', tag: '❖', cx: 74, cz: -74, size: 22, island: true,
    desc: 'Hội trường đỏ thắm có chiếc mũ cử nhân khổng lồ trên mái. Món quà tốt nghiệp cho cả lớp: mỗi bạn quét QR kèm thư, tự đi qua cổng trường, hành lang các phòng học, vào phòng chiếu Graduation Ceremony chỉ có một ghế và xem bộ phim về hành trình đại học của chính mình. Viết lời riêng cho từng bạn, in thẻ QR, xem ai đã xem và bảng lời nhắn của lớp. Sinh viên vào ở /tot-nghiep.' },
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
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.25 : 1.5)); // v101: bớt điểm ảnh cho mượt
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // v101: bóng tĩnh, chỉ vẽ lại khi mặt trời/mặt trăng đổi — hết giựt
  renderer.shadowMap.needsUpdate = true;
  let shadowKey = '';
  $('stage').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1200);
  const CAM_DIR = new THREE.Vector3(48, 40, 30).normalize().multiplyScalar(300);
  const HOME_T = new THREE.Vector3(0, -2, 0);
  camera.position.copy(HOME_T).add(CAM_DIR);
  let vBase = 100, aspect = 1;
  const homeZoom = () => Math.min(vBase * aspect / 252, vBase / 150) * (RW() < 500 ? 1.35 : 1);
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
  // v90: màu được chọn theo ban ngày (khuôn viên trường); ban đêm tự tối lại ở applyEnv.
  const TREE_C = ['#4f8a4a', '#5f9a52', '#3f7a48', '#6aa35a', '#4a7f5a'];
  function tree(x, y, z, parent, s) {
    s = s || 1;
    cyl(x, y, z, 0.13 * s, 0.8 * s, '#6b4a36', parent, 6);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.8 * s, 0), mat(pick(TREE_C)));
    c.position.set(x, y + 1.35 * s, z); c.castShadow = true; (parent || scene).add(c);
  }
  // cây cao kiểu sao dầu ven đường trường
  function tallTree(x, y, z, parent, s) {
    s = s || 1;
    cyl(x, y, z, 0.16 * s, 2.2 * s, '#6b4a36', parent, 6);
    for (const [dy, r] of [[2.4, 1.1], [3.3, 0.85], [4.0, 0.55]]) { const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r * s, 0), mat(pick(TREE_C))); c.position.set(x, y + dy * s, z); c.castShadow = true; (parent || scene).add(c); }
  }
  const lamps = [];
  function lamp(x, y, z, c, parent) {
    cyl(x, y, z, 0.07, 2.2, '#3d4048', parent, 6);
    nbox(x, y + 2.2, z, 0.3, 0.18, 0.3, c || '#ffe2b0', parent);
    lamps.push(glow(x, y + 2.3, z, 2.2, c || '#ffbf6b', parent, 0.55));
  }
  function bench(x, y, z, ry, parent) { const b = box(x, y + 0.35, z, 1.4, 0.12, 0.45, '#9a6b45', parent); b.rotation.y = ry || 0; const k = box(x, y, z, 1.2, 0.35, 0.3, '#5b5f68', parent); k.rotation.y = ry || 0; }

  // ================= windows (một InstancedMesh) =================
  const WIN_MAX = 9000;
  const winMesh = new THREE.InstancedMesh(boxG, new THREE.MeshBasicMaterial(), WIN_MAX);
  winMesh.count = 0; scene.add(winMesh);
  const winLit = [], winCol = [];
  const DIM = new THREE.Color('#2a2c3e');
  const PAL = { warm: ['#ffd27a', '#ffc76b', '#ffe4a8'], cyan: ['#ffe4a8', '#ffd27a', '#e8f6ff'], pink: ['#ffd9b0', '#ffd27a', '#ffe4a8'], mint: ['#fff1c8', '#ffd27a', '#e8fff4'], lav: ['#ffe8c0', '#ffd27a', '#f0e6ff'] };
  const dummy = new THREE.Object3D();
  function addWin(x, y, z, sx, sy, sz, pal, p) {
    if (winMesh.count >= WIN_MAX) return;
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.updateMatrix();
    const i = winMesh.count++; winMesh.setMatrixAt(i, dummy.matrix);
    winCol[i] = new THREE.Color(pick(PAL[pal] || PAL.warm)); winLit[i] = rand() < p;
  }
  // cửa sổ kiểu trường học: cao, cách đều, mỗi tầng 1.3
  function windows(x, y0, z, w, h, d, pal, p) {
    p = p == null ? 0.6 : p;
    const cols = (len) => Math.max(1, Math.floor((len - 0.6) / 1.1));
    for (let fy = y0 + 0.9; fy + 0.35 < y0 + h - 0.3; fy += 1.3) {
      let n = cols(w), sp = w / n;
      for (let i = 0; i < n; i++) { const xx = x - w / 2 + sp * (i + 0.5); addWin(xx, fy, z + d / 2 + 0.03, 0.5, 0.72, 0.05, pal, p); addWin(xx, fy, z - d / 2 - 0.03, 0.5, 0.72, 0.05, pal, p); }
      n = cols(d); sp = d / n;
      for (let i = 0; i < n; i++) { const zz = z - d / 2 + sp * (i + 0.5); addWin(x + w / 2 + 0.03, fy, zz, 0.05, 0.72, 0.5, pal, p); addWin(x - w / 2 - 0.03, fy, zz, 0.05, 0.72, 0.5, pal, p); }
    }
  }
  const BODY = ['#c0644f', '#b5574b', '#d9cdb4', '#e6dcc6', '#c97b5a', '#d3c2a2'];
  const ROOF = ['#3f6e6a', '#a8493d', '#5b6b8a', '#8a3f37', '#466f5a'];
  // nhà học: thân gạch/kem, viền trắng giữa các tầng, mái dốc màu
  function bldg(x, y, z, w, d, h, cap, pal, parent) {
    const col = pick(BODY);
    box(x, y, z, w, h, d, col, parent);
    windows(x, y, z, w, h, d, pal, 0.55);
    for (let fy = y + 1.3 * 1 + 0.1; fy < y + h - 0.4; fy += 1.3) box(x, fy - 0.08, z, w + 0.08, 0.1, d + 0.08, '#f1ece0', parent, true);
    box(x, y + h, z, w + 0.5, 0.25, d + 0.5, '#f1ece0', parent);
    gable(x, y + h + 0.25, z, w + 0.3, d + 0.3, Math.min(w, d) * 0.38, cap || pick(ROOF), parent);
  }
  // mái hồi (2 mái dốc) bằng BufferGeometry đơn giản
  function gable(x, y, z, w, d, h, col, parent) {
    const alongX = w >= d, hw = w / 2, hd = d / 2;
    const P = alongX
      ? [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd], [-hw, h, 0], [hw, h, 0]]
      : [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd], [0, h, -hd], [0, h, hd]];
    const F = alongX
      ? [[0, 4, 5], [0, 5, 1], [3, 2, 5], [3, 5, 4], [0, 3, 4], [1, 5, 2], [0, 1, 2], [0, 2, 3]]
      : [[0, 4, 1], [3, 2, 5], [0, 3, 5], [0, 5, 4], [1, 4, 5], [1, 5, 2], [0, 1, 2], [0, 2, 3]];
    const pos = []; F.forEach((f) => f.forEach((i) => pos.push(...P[i])));
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: col, side: THREE.DoubleSide }));
    mats['gable' + col] = mats['gable' + col] || m.material; m.material = mats['gable' + col];
    m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; (parent || scene).add(m); return m;
  }
  const blinkers = [], spinners = [], bobbers = [];

  // ================= khối đất lơ lửng: thảm cỏ khuôn viên =================
  const HALF = 58, Y0 = 0.35;
  const LAB_Y = -14;
  box(0, -3.25, 0, HALF * 2, 3.2, HALF * 2, '#8a6a4a'); // v102: hạ đất 0,05 để không trùng mặt với thảm cỏ (hết chớp/giựt)
  box(0, -0.05, 0, HALF * 2, 0.05, HALF * 2, '#79ad5f', null);
  box(0, -4.6, 0, HALF * 2 + 3, 1.6, HALF * 2 + 3, '#6e5238');
  box(0, -7.2, 0, HALF * 2 - 10, 2.6, HALF * 2 - 10, '#5a4330');
  // hàng rào xanh (bụi cây) quanh khuôn viên
  for (const s of [-1, 1]) {
    for (const [ax, from, to] of [['x', -HALF + 1, -3.2], ['x', 3.2, HALF - 1]]) {
      const L = to - from, m = (from + to) / 2;
      box(m, 0, s * (HALF - 0.6), L, 0.7, 0.9, '#3f7a48'); box(s * (HALF - 0.6), 0, m, 0.9, 0.7, L, '#3f7a48');
    }
  }
  floorGlow(0, -9, 0, 170, 170, '#ffd9a0', 0.18);

  // ================= đường nội bộ: vành đai + 4 trục =================
  const RING = 16, RW2 = 2.3;
  const road = (x, z, w, d) => box(x, 0, z, w, 0.06, d, '#5c5f69', null, true);
  const walk = (x, z, w, d) => box(x, 0.01, z, w, 0.06, d, '#d8cfbd', null, true);
  for (const s of [-1, 1]) { road(0, s * RING, RING * 2 + RW2 * 2, RW2 * 2); road(s * RING, 0, RW2 * 2, RING * 2 + RW2 * 2); }
  for (const s of [-1, 1]) { road(s * (RING + HALF) / 2, 0, HALF - RING, RW2 * 2); road(0, s * (RING + HALF) / 2, RW2 * 2, HALF - RING); }
  // vỉa hè lát gạch hai bên đường
  for (const s of [-1, 1]) for (const o of [-1, 1]) {
    walk(s * (RING + HALF) / 2, o * (RW2 + 0.6), HALF - RING, 1.1); walk(o * (RW2 + 0.6), s * (RING + HALF) / 2, 1.1, HALF - RING);
  }
  const dash = (x, z, alongX) => box(x, 0.06, z, alongX ? 0.8 : 0.1, 0.02, alongX ? 0.1 : 0.8, '#f4f1e6', null, true);
  for (let t = -RING + 1.5; t < RING - 1; t += 1.7) for (const s of [-1, 1]) { dash(t, s * RING, true); dash(s * RING, t, false); }
  for (let t = RING + 3; t < HALF - 0.6; t += 1.7) for (const s of [-1, 1]) { dash(s * t, 0, true); dash(0, s * t, false); }
  // vạch qua đường cho sinh viên
  for (const s of [-1, 1]) for (let k = -1.8; k <= 1.8; k += 0.6) { box(s * (RING + 3), 0.07, k, 1.6, 0.02, 0.32, '#f4f1e6', null, true); box(k, 0.07, s * (RING + 3), 0.32, 0.02, 1.6, '#f4f1e6', null, true); }
  // hàng cây cao hai bên 4 trục đường
  for (let t = RING + 5; t < HALF - 2; t += 4.2) for (const s of [-1, 1]) for (const o of [-1, 1]) { tallTree(s * t, 0, o * (RW2 + 1.7), null, 0.8); tallTree(o * (RW2 + 1.7), 0, s * t, null, 0.8); }

  // cổng trường ở cuối trục phía nam (phía trước) + cổng phụ 3 hướng còn lại
  for (const [ax, s] of [['z', 1], ['z', -1], ['x', 1], ['x', -1]]) {
    const main = ax === 'z' && s === 1, gp = HALF - 1.2, wdt = main ? 7 : 5.6;
    const g = new THREE.Group(); scene.add(g);
    if (ax === 'x') { g.position.set(s * gp, 0, 0); g.rotation.y = Math.PI / 2; } else g.position.set(0, 0, s * gp);
    for (const sx of [-1, 1]) { box(sx * wdt / 2, 0, 0, 1.1, main ? 4.6 : 3.4, 1.1, '#e6dcc6', g); box(sx * wdt / 2, main ? 4.6 : 3.4, 0, 1.4, 0.35, 1.4, '#a8493d', g); }
    box(0, main ? 4.1 : 3.0, 0, wdt + 1.1, 0.7, 0.7, '#a8493d', g);
    if (main) { const sg = signPlane('ĐẠI HỌC · WORKSTATION', 6.6, 0.62, '#fff4d6', '#7a2e26'); sg.position.set(0, 4.45, 0.37); g.add(sg); const sb = signPlane('ĐẠI HỌC · WORKSTATION', 6.6, 0.62, '#fff4d6', '#7a2e26'); sb.position.set(0, 4.45, -0.37); sb.rotation.y = Math.PI; g.add(sb); }
  }

  // ================= các khu =================
  const groups = {};
  for (const d of DL) {
    const g = new THREE.Group(); g.userData.key = d.id; scene.add(g); groups[d.id] = g;
    const hs = d.size / 2;
    // sân lát gạch của từng khu, viền đá + một đường viền mảnh màu khu
    box(d.cx, 0, d.cz, d.size, Y0, d.size, '#' + new THREE.Color(d.id === 'hub' ? '#e2d6bd' : '#9cc27e').lerp(new THREE.Color(d.color), 0.06).getHexString(), g);
    for (const s of [-1, 1]) {
      box(d.cx, 0, d.cz + s * (hs + 0.15), d.size + 0.6, Y0 + 0.08, 0.3, '#cfc5b0', g, true);
      box(d.cx + s * (hs + 0.15), 0, d.cz, 0.3, Y0 + 0.08, d.size + 0.6, '#cfc5b0', g, true);
      nbox(d.cx, Y0 + 0.09, d.cz + s * (hs + 0.15), d.size + 0.6, 0.02, 0.08, d.color, g);
      nbox(d.cx + s * (hs + 0.15), Y0 + 0.09, d.cz, 0.08, 0.02, d.size + 0.6, d.color, g);
    }
    if (d.island) {
      box(d.cx, -3.2, d.cz, d.size, 3.2, d.size, '#8a6a4a', g);
      box(d.cx, -5.4, d.cz, d.size - 4, 2.2, d.size - 4, '#6e5238', g);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(d.size * 0.42, 9, 6), mat('#5a4330')); tip.rotation.x = Math.PI; tip.position.set(d.cx, -9.9, d.cz); g.add(tip);
    }
  }
  const Y = Y0;
  // ================= v90: công trình khuôn viên trường =================
  const anims = []; // (elapsed, dt) => void
  const PAPER = '#f4f1ea', BRICK = '#b5574b', CREAM = '#e6dcc6', TRIM = '#f1ece0';
  const sheetTex = (seedN) => canvasTex(256, 360, (x, w, h) => {
    let s = seedN; const r = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, w, h);
    x.fillStyle = '#111'; for (const [cx, cy] of [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]]) x.fillRect(cx - 8, cy - 8, 16, 16);
    x.fillStyle = '#222'; x.font = '700 15px sans-serif'; x.textAlign = 'center'; x.fillText('PHIẾU TRẢ LỜI', w / 2, 30);
    for (let col = 0; col < 2; col++) for (let row = 0; row < 12; row++) for (let k = 0; k < 4; k++) {
      const bx = 40 + col * 110 + k * 20, by = 66 + row * 22;
      x.beginPath(); x.arc(bx, by, 7, 0, Math.PI * 2); x.strokeStyle = '#666'; x.lineWidth = 1.5; x.stroke();
      if (k === ((r() * 4) | 0) && r() < 0.92) { x.fillStyle = '#1b1b22'; x.fill(); }
    }
  });
  // hàng cột trắng trước mặt tiền
  function colonnade(x, y, z, w, h, n, parent, alongX = true) {
    for (let i = 0; i < n; i++) { const t = -w / 2 + (w / (n - 1)) * i; cyl(alongX ? x + t : x, y, alongX ? z : z + t, 0.28, h, TRIM, parent, 10); }
  }
  // tam giác hồi (pediment) trên cột
  function pediment(x, y, z, w, h, d, col, parent, ry = 0) {
    const shape = new THREE.Shape(); shape.moveTo(-w / 2, 0); shape.lineTo(w / 2, 0); shape.lineTo(0, h); shape.lineTo(-w / 2, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false }); geo.translate(0, 0, -d / 2);
    const m = new THREE.Mesh(geo, mat(col)); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; (parent || scene).add(m); return m;
  }
  // sinh viên đi bộ (balo màu) dọc vỉa hè
  const walkers = [];
  const SHIRT = ['#ffffff', '#7ee8ff', '#ffd27a', '#ff8fb1', '#5ee0a0', '#c6bfff', '#2f5aa8'];
  function student(route, phase) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.9, 8), mat(pick(SHIRT))); body.position.y = 0.75; body.castShadow = true; g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), mat('#f1c9a5')); head.position.y = 1.45; g.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat('#2a1f1c')); hair.position.y = 1.5; g.add(hair);
    const pack = new THREE.Mesh(boxG, mat(pick(['#a8493d', '#3f6e6a', '#5b6b8a', '#ffb547']))); pack.scale.set(0.42, 0.5, 0.22); pack.position.set(0, 0.85, -0.3); g.add(pack);
    for (const sx of [-1, 1]) { const leg = new THREE.Mesh(boxG, mat('#2b2f3a')); leg.scale.set(0.12, 0.35, 0.12); leg.position.set(sx * 0.12, 0.18, 0); g.add(leg); }
    scene.add(g); walkers.push({ g, r: route, o: phase, sp: 0.012 + rand() * 0.01 });
  }
  const SIDE = RW2 + 0.6;
  const ROUTES = [];
  for (const s of [-1, 1]) for (const o of [-1, 1]) { ROUTES.push([[RING + 2, o * SIDE, 'x', s], [HALF - 2, o * SIDE, 'x', s]]); ROUTES.push([[o * SIDE, RING + 2, 'z', s], [o * SIDE, HALF - 2, 'z', s]]); }
  for (let i = 0; i < (small ? 14 : 30); i++) student(pick(ROUTES), rand() * 2);
  anims.push((t) => {
    for (const w of walkers) {
      const k = (w.o + t * w.sp) % 2, f = k < 1 ? k : 2 - k, [[a0, b0, ax, s], [a1]] = w.r;
      const along = a0 + (a1 - a0) * f;
      if (ax === 'x') { w.g.position.set(s * along, Math.abs(Math.sin(t * 7 + w.o * 9)) * 0.08, b0); w.g.rotation.y = (k < 1 ? s : -s) > 0 ? Math.PI / 2 : -Math.PI / 2; }
      else { w.g.position.set(a0, Math.abs(Math.sin(t * 7 + w.o * 9)) * 0.08, s * along); w.g.rotation.y = (k < 1 ? s : -s) > 0 ? 0 : Math.PI; }
    }
  });

  // ---------- Toà Hành Chính + tháp đồng hồ (trung tâm) ----------
  {
    const g = groups.hub, c = D.hub.color;
    // quảng trường: đài phun nước + cột cờ
    cyl(0, Y, 6.5, 2.6, 0.5, '#cfc5b0', g, 28);
    cyl(0, Y + 0.5, 6.5, 2.3, 0.05, neon('#9be7ff', { transparent: true, opacity: 0.7 }), g, 28);
    cyl(0, Y + 0.5, 6.5, 0.4, 1.4, '#e6dcc6', g, 10);
    const jet = glow(0, Y + 2.4, 6.5, 4, '#cfefff', g, 0.6); bobbers.push({ o: jet, y: Y + 2.4, amp: 0.2 });
    cyl(5.5, Y, 7.5, 0.08, 9, '#d0d4e4', g, 6);
    const flagTex = canvasTex(96, 64, (x, w, h) => { x.fillStyle = '#da251d'; x.fillRect(0, 0, w, h); x.fillStyle = '#ffde00'; x.beginPath(); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; x.lineTo(w / 2 + Math.cos(a) * 17, h / 2 + Math.sin(a) * 17); } x.fill(); });
    const flag = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: flagTex, side: THREE.DoubleSide })); flag.scale.set(2.1, 1.4, 1); flag.position.set(6.6, Y + 8.2, 7.5); g.add(flag);
    anims.push((t) => { flag.rotation.y = Math.sin(t * 2.2) * 0.18; });
    // thân nhà hành chính
    box(0, Y, -2, 18, 6.6, 8, BRICK, g); windows(0, Y, -2, 18, 6.6, 8, 'warm', 0.7);
    for (const fy of [Y + 2.3, Y + 4.6]) box(0, fy, -2, 18.1, 0.12, 8.1, TRIM, g, true);
    box(0, Y + 6.6, -2, 18.6, 0.3, 8.6, TRIM, g);
    gable(0, Y + 6.9, -2, 18.4, 8.4, 2.6, '#3f6e6a', g);
    // sảnh cột + mái tam giác
    box(0, Y, 2.6, 7, 0.35, 2.4, '#e2d6bd', g);
    colonnade(0, Y + 0.35, 3.3, 6, 4.6, 6, g);
    box(0, Y + 4.95, 2.6, 7.2, 0.4, 2.6, TRIM, g);
    pediment(0, Y + 5.35, 2.6, 7.2, 1.6, 2.6, TRIM, g);
    // tháp đồng hồ
    box(0, Y + 6.9, -2, 4.2, 9, 4.2, CREAM, g);
    for (const fy of [Y + 9.5, Y + 12.5]) box(0, fy, -2, 4.3, 0.15, 4.3, TRIM, g, true);
    windows(0, Y + 6.9, -2, 4.2, 5, 4.2, 'warm', 0.7);
    box(0, Y + 15.9, -2, 4.8, 0.35, 4.8, TRIM, g);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(3.2, 4.6, 4), mat('#3f6e6a')); spire.rotation.y = Math.PI / 4; spire.position.set(0, Y + 18.55, -2); spire.castShadow = true; g.add(spire);
    cyl(0, Y + 20.8, -2, 0.06, 1.6, '#d0d4e4', g, 4); blinkers.push(nbox(0, Y + 22.4, -2, 0.3, 0.3, 0.3, '#ff4a5a', g));
    const clockTex = canvasTex(256, 256, (x, w) => { x.fillStyle = '#fbf7ec'; x.beginPath(); x.arc(w / 2, w / 2, 118, 0, 7); x.fill(); x.strokeStyle = '#2d2a26'; x.lineWidth = 12; x.stroke(); x.fillStyle = '#2d2a26'; x.font = '700 30px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; ['XII', 'III', 'VI', 'IX'].forEach((t, i) => { const a = -Math.PI / 2 + i * Math.PI / 2; x.fillText(t, w / 2 + Math.cos(a) * 86, w / 2 + Math.sin(a) * 86); }); });
    const hands = [];
    for (const [px, pz, ry] of [[0, -2 + 2.12, 0], [2.12, -2, Math.PI / 2]]) {
      const f = new THREE.Mesh(new THREE.CircleGeometry(1.55, 32), new THREE.MeshBasicMaterial({ map: clockTex })); f.position.set(px, Y + 14.2, pz); f.rotation.y = ry; g.add(f);
      glow(px, Y + 14.2, pz + (ry ? 0 : 0.4), 4.5, '#fff1c8', g, 0.35);
      const hh = new THREE.Group(); hh.position.copy(f.position); hh.rotation.y = ry; g.add(hh);
      const mk = (l, wd, col) => { const p = new THREE.Group(); p.position.z = 0.03; hh.add(p); const m = new THREE.Mesh(boxG, neon(col)); m.scale.set(wd, l, 0.03); m.position.y = l / 2 - 0.1; p.add(m); return p; };
      hands.push([mk(0.8, 0.12, '#2d2a26'), mk(1.2, 0.08, '#a8493d')]);
    }
    anims.push(() => { const now = new Date(); const m = now.getMinutes() + now.getSeconds() / 60, h = ((now.getUTCHours() + 7) % 12) + m / 60; for (const [p1, p2] of hands) { p1.rotation.z = -h / 12 * Math.PI * 2; p2.rotation.z = -m / 60 * Math.PI * 2; } });
    const s1 = signPlane('TOÀ HÀNH CHÍNH', 6, 0.8, '#7a2e26', '#f6efe0', g); s1.position.set(0, Y + 5.75, 3.92);
    // bồn hoa + cây quanh quảng trường
    for (const [fx, fz] of [[-7.5, 6], [7.5, 6], [-9, -8], [9, -8]]) { cyl(fx, Y, fz, 1.3, 0.45, '#cfc5b0', g, 16); for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; const fl = new THREE.Mesh(new THREE.SphereGeometry(0.28, 6, 6), mat(pick(['#ff8fb1', '#ffd27a', '#ff6b7a', '#ffffff']))); fl.position.set(fx + Math.cos(a) * 0.7, Y + 0.6, fz + Math.sin(a) * 0.7); g.add(fl); } tree(fx, Y + 0.45, fz, g, 0.9); }
    for (const [bx, bz] of [[-3.5, 9.5], [3.5, 9.5]]) bench(bx, Y, bz, 0, g);
    for (const [lx, lz] of [[-5, 10], [5, 10], [-10, 2], [10, 2]]) lamp(lx, Y, lz, '#ffe2b0', g);
  }

  // ---------- Xưởng Ra Đề = Toà Giảng Viên (bảng đen câu hỏi + giá sách) ----------
  {
    const d = D.bank, g = groups.bank, x0 = d.cx, z0 = d.cz, c = d.color;
    const bx = x0 + 1, bz = z0 - 2;
    box(bx, Y, bz, 14, 7.8, 8, CREAM, g); windows(bx, Y, bz, 14, 7.8, 8, 'cyan', 0.6);
    for (let fy = Y + 2.6; fy < Y + 7.6; fy += 2.6) box(bx, fy, bz, 14.1, 0.12, 8.1, BRICK, g, true);
    box(bx, Y + 7.8, bz, 14.5, 0.3, 8.5, TRIM, g);
    gable(bx, Y + 8.1, bz, 14.3, 8.3, 3, '#a8493d', g);
    box(bx, Y, bz + 4.2, 4, 3.2, 0.6, BRICK, g); nbox(bx, Y + 0.1, bz + 4.52, 2, 2.4, 0.04, '#ffe9b8', g);
    const s = signPlane('TOÀ GIẢNG VIÊN · RA ĐỀ', 7.2, 0.8, '#0e3a46', '#f6efe0', g); s.position.set(bx, Y + 3.6, bz + 4.53);
    // bảng đen lớn ngoài sân
    const boardTex = canvasTex(512, 300, (x, w, h) => {
      x.fillStyle = '#25423a'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a6a4a'; x.lineWidth = 16; x.strokeRect(0, 0, w, h);
      x.fillStyle = '#f2f2e8'; x.font = '600 30px "Segoe Print","Comic Sans MS",cursive'; x.fillText('Câu 1. Marketing mix 4P gồm…', 28, 62);
      ['A. Product, Price, Place, Promotion', 'B. Product, People, Process, Price', 'C. Price, Promotion, Packaging…', 'D. Place, Partnership, Product…'].forEach((t, i) => { x.font = '24px "Segoe Print","Comic Sans MS",cursive'; x.fillText(t, 48, 112 + i * 42); });
      x.strokeStyle = '#ffd27a'; x.lineWidth = 4; x.beginPath(); x.ellipse(62, 104, 22, 18, 0, 0, 7); x.stroke();
      x.fillStyle = '#9be7ff'; x.font = '700 26px sans-serif'; x.fillText('Mã đề 101 · 102 · 103 · 104', 260, 280);
    });
    const ex = x0 - 6, ez = z0 + 8;
    for (const sx of [-1, 1]) box(ex + sx * 4, Y, ez, 0.3, 3.6, 0.3, '#6b4a36', g);
    box(ex, Y + 3.4, ez, 8.6, 5.2, 0.35, '#6b4a36', g);
    const board = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: boardTex })); board.scale.set(8.2, 4.8, 1); board.position.set(ex, Y + 6, ez + 0.19); g.add(board);
    // chồng sách + 4 thẻ mã đề bay quanh nóc
    for (let i = 0; i < 6; i++) { const bk = box(x0 + 7, Y + i * 0.55, z0 + 8, 2.6 - (i % 2) * 0.3, 0.5, 1.8, pick(['#a8493d', '#3f6e6a', '#5b6b8a', '#ffb547', '#2f5aa8']), g); bk.rotation.y = (rand() - 0.5) * 0.5; }
    const orbit = new THREE.Group(); orbit.position.set(bx, Y + 14, bz); g.add(orbit);
    ['101', '102', '103', '104'].forEach((t, i) => { const a = i / 4 * Math.PI * 2; const card = signPlane(t, 2.1, 1.05, '#0e3a46', '#ffffff', null); card.material.side = THREE.DoubleSide; orbit.add(card); card.position.set(Math.cos(a) * 4.4, Math.sin(a * 2) * 0.4, Math.sin(a) * 4.4); card.rotation.y = -a + Math.PI / 2; });
    spinners.push({ o: orbit, ax: 'y', v: 0.45 });
    for (const [px, pz, w, dd, h] of [[-10.5, -10.5, 6, 5, 5.2], [11, -10.5, 5, 5, 3.9], [11.5, 4, 4, 6, 3.9], [-11.5, -1.5, 4, 6, 3.9]])
      bldg(x0 + px, Y, z0 + pz, w, dd, h, null, 'cyan', g);
    for (let i = 0; i < 5; i++) tree(x0 - 12 + i * 2.6, Y, z0 + 12.5, g);
    bench(x0 + 1, Y, z0 + 11, 0, g); lamp(x0 + 3.5, Y, z0 + 10.5, null, g);
  }

  // ---------- Xưởng In Phiếu = Phòng In Ấn (máy in nhả phiếu + xe đẩy chở đề) ----------
  {
    const d = D.print, g = groups.print, x0 = d.cx, z0 = d.cz, c = d.color;
    const fx = x0 + 3, fz = z0 - 3;
    box(fx, Y, fz, 12, 5.2, 8, '#c97b5a', g); windows(fx, Y, fz, 12, 5.2, 8, 'warm', 0.7);
    box(fx, Y + 2.6, fz, 12.1, 0.12, 8.1, TRIM, g, true);
    box(fx, Y + 5.2, fz, 12.5, 0.3, 8.5, TRIM, g);
    gable(fx, Y + 5.5, fz, 12.3, 8.3, 2.6, '#5b6b8a', g);
    const s = signPlane('PHÒNG IN ẤN', 5, 0.8, '#7a4a12', '#f6efe0', g); s.position.set(fx, Y + 3.9, fz + 4.03);
    // máy in lớn ngoài sân, phiếu bay ra
    const px = x0 - 6, pz = z0 + 4;
    box(px, Y, pz, 6.4, 3, 4.6, '#e6e2da', g); box(px, Y + 3, pz - 0.8, 6.4, 1.1, 3, '#cfc9be', g);
    box(px, Y + 4.1, pz - 1.4, 4.8, 0.12, 2.4, PAPER, g);
    nbox(px, Y + 2.1, pz + 2.32, 5, 0.2, 0.04, '#2a2a33', g);
    nbox(px + 2.4, Y + 2.6, pz + 2.32, 0.35, 0.35, 0.04, '#5ee0a0', g); blinkers.push(nbox(px + 1.9, Y + 2.6, pz + 2.32, 0.3, 0.3, 0.04, c, g));
    const outs = [];
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(planeG, new THREE.MeshLambertMaterial({ map: sheetTex(30 + i), side: THREE.DoubleSide })); p.scale.set(4, 5.2, 1); g.add(p); outs.push(p); }
    anims.push((t) => { outs.forEach((p, i) => { const k = (t * 0.22 + i / outs.length) % 1; p.position.set(px, Y + 2.1 - k * 1.9, pz + 2.4 + k * 3.2); p.rotation.x = -Math.PI / 2 + (1 - k) * 0.9; p.visible = k < 0.96; }); });
    // ram giấy
    for (const [rx, rz] of [[x0 + 7, z0 + 6], [x0 + 10, z0 + 6], [x0 + 7, z0 + 9]]) { box(rx, Y, rz, 2.4, 0.3, 2.4, '#8a6a52', g); for (let k = 0; k < 4; k++) box(rx, Y + 0.3 + k * 0.48, rz, 2, 0.46, 2, k % 2 ? '#e8e2d4' : PAPER, g); }
    // xe đẩy chở xấp đề chạy qua lại trong sân
    const cart = new THREE.Group(); g.add(cart);
    box(0, 0.35, 0, 1.8, 0.2, 1.1, '#5b6b8a', cart); for (const [wx, wz] of [[-0.7, -0.45], [0.7, -0.45], [-0.7, 0.45], [0.7, 0.45]]) cyl(wx, 0, wz, 0.18, 0.12, '#2b2f3a', cart, 8);
    for (let k = 0; k < 3; k++) box(0, 0.55 + k * 0.32, 0, 1.4, 0.3, 0.9, PAPER, cart);
    cyl(-0.95, 0.35, 0, 0.05, 1.2, '#3d4048', cart, 4);
    anims.push((t) => { const k = (Math.sin(t * 0.4) + 1) / 2; cart.position.set(x0 - 8 + k * 16, Y, z0 + 11); cart.rotation.y = Math.cos(t * 0.4) > 0 ? 0 : Math.PI; });
    for (const [bx2, bz2, w, dd, h] of [[-10.5, -10.5, 6, 5, 3.9], [-11.5, -2.5, 4, 5, 5.2], [12, 3, 4, 5, 3.9]])
      bldg(x0 + bx2, Y, z0 + bz2, w, dd, h, null, 'warm', g);
    for (let i = 0; i < 3; i++) tree(x0 + 4 + i * 3, Y, z0 + 12.6, g);
    lamp(x0 - 1, Y, z0 + 2, null, g);
  }

  // ---------- Phòng Chấm Thi = Hội Trường Thi (mái vòm + máy chấm + bảng phiếu) ----------
  {
    const d = D.grade, g = groups.grade, x0 = d.cx, z0 = d.cz, c = d.color;
    const hx = x0 - 1, hz = z0 - 2;
    box(hx, Y, hz, 15, 6, 10, CREAM, g); windows(hx, Y, hz, 15, 6, 10, 'mint', 0.6);
    box(hx, Y + 3, hz, 15.1, 0.12, 10.1, BRICK, g, true);
    box(hx, Y + 6, hz, 15.5, 0.3, 10.5, TRIM, g);
    const vault = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 15, 24, 1, false, 0, Math.PI), mat('#466f5a')); vault.rotation.z = Math.PI / 2; vault.rotation.y = Math.PI / 2; vault.rotation.set(0, 0, Math.PI / 2); vault.position.set(hx, Y + 6.3, hz); vault.scale.set(0.55, 1, 1); vault.castShadow = true; g.add(vault);
    // sảnh kính + chữ
    box(hx, Y, hz + 5.4, 7, 4.4, 1, '#cfd9e2', g); nbox(hx, Y + 0.2, hz + 5.92, 6.4, 3.8, 0.04, '#bfe9ff', g);
    const s = signPlane('HỘI TRƯỜNG THI', 6.4, 0.8, '#0d4a35', '#f6efe0', g); s.position.set(hx, Y + 4.9, hz + 5.93);
    // máy chấm (scanner) ngoài sân với tia quét
    const mx = x0 + 7, mz = z0 + 6;
    box(mx, Y, mz, 4.6, 2.2, 3.4, '#d9dde4', g);
    const glass = new THREE.Mesh(boxG, neon(c, { transparent: true, opacity: 0.45 })); glass.scale.set(4, 0.06, 2.8); glass.position.set(mx, Y + 2.23, mz); g.add(glass);
    const doc = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: sheetTex(3) })); doc.rotation.x = -Math.PI / 2; doc.scale.set(2, 2.7, 1); doc.position.set(mx - 0.6, Y + 2.27, mz); g.add(doc);
    const bar = nbox(mx, Y + 2.28, mz, 0.22, 0.16, 2.9, c, g); const beam = glow(mx, Y + 2.8, mz, 4.5, c, g, 0.8);
    anims.push((t) => { const xx = mx + Math.sin(t * 1.4) * 1.9; bar.position.x = xx; beam.position.x = xx; });
    // bảng phiếu lớn
    const bbx = x0 - 9, bbz = z0 + 7;
    for (const sx of [-1, 1]) box(bbx + sx * 2, Y, bbz, 0.25, 4.4, 0.25, '#6b4a36', g);
    box(bbx, Y + 4, bbz, 4.8, 6.4, 0.3, '#3d4048', g);
    const big = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: sheetTex(11) })); big.scale.set(4.4, 6, 1); big.position.set(bbx, Y + 7.2, bbz + 0.16); g.add(big);
    const tick = textSprite('✓ 9,25', '#2e9d6a', 1.6, g); tick.position.set(bbx, Y + 11.8, bbz); bobbers.push({ o: tick, y: Y + 11.8, amp: 0.35 });
    for (const [bx2, bz2, w, dd, h] of [[-11, -11.5, 5, 4, 5.2], [11.5, -10, 4, 6, 3.9]]) bldg(x0 + bx2, Y, z0 + bz2, w, dd, h, null, 'mint', g);
    for (let i = 0; i < 4; i++) tree(x0 - 3 + i * 3, Y, z0 + 12.5, g, 0.9);
    lamp(x0 + 2, Y, z0 + 9, null, g);
  }

  // ---------- Kho Điểm = Thư viện + bảng thông báo điểm ----------
  {
    const d = D.report, g = groups.report, x0 = d.cx, z0 = d.cz, c = d.color;
    const lx = x0 + 1, lz = z0 - 2;
    box(lx, Y, lz, 15, 1, 10, '#e2d6bd', g);
    box(lx, Y + 1, lz, 14, 7, 9, CREAM, g); windows(lx, Y + 1, lz, 14, 7, 9, 'lav', 0.65);
    box(lx, Y + 8, lz, 14.6, 0.4, 9.6, TRIM, g);
    gable(lx, Y + 8.4, lz, 14.4, 9.4, 2.4, '#5b6b8a', g);
    colonnade(lx, Y + 1, lz + 5.1, 11, 6.6, 8, g);
    box(lx, Y + 7.6, lz + 5.1, 12, 0.5, 1.4, TRIM, g);
    pediment(lx, Y + 8.1, lz + 5.1, 12, 2.2, 1.4, TRIM, g);
    for (let k = 0; k < 3; k++) box(lx, Y + k * 0.33, lz + 5.6 + k * 0.5, 9 - k, 0.33, 1.2, '#d8cfbd', g);
    const s = signPlane('THƯ VIỆN · KHO ĐIỂM', 6.4, 0.75, '#3a2f6b', '#f6efe0', g); s.position.set(lx, Y + 8.6, lz + 5.83);
    // bảng thông báo điểm
    const scrTex = canvasTex(512, 320, (x, w, h) => {
      x.fillStyle = '#f6efe0'; x.fillRect(0, 0, w, h); x.fillStyle = '#3a2f6b'; x.font = '700 32px sans-serif'; x.fillText('BẢNG ĐIỂM', 24, 46);
      x.font = '18px sans-serif'; x.fillText('Kiểm tra giữa kỳ · MKT-K21.1', 24, 74);
      const v = [1, 2, 4, 6, 9, 7, 5, 3, 2, 1]; v.forEach((k, i) => { x.fillStyle = i < 4 ? '#e0566b' : '#ffb547'; x.fillRect(30 + i * 46, h - 30 - k * 20, 34, k * 20); });
    });
    const bx = x0 - 8, bz = z0 + 8;
    box(bx, Y, bz, 7.6, 0.3, 1.2, '#cfc5b0', g);
    for (const sx of [-1, 1]) box(bx + sx * 3.4, Y + 0.3, bz, 0.3, 4.8, 0.3, '#6b4a36', g);
    box(bx, Y + 2.2, bz, 7.4, 4.6, 0.3, '#6b4a36', g);
    gable(bx, Y + 6.8, bz, 7.8, 1.2, 0.6, '#a8493d', g);
    const scr = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: scrTex })); scr.scale.set(7, 4.2, 1); scr.position.set(bx, Y + 4.5, bz + 0.17); g.add(scr);
    const pct = textSprite('83% đạt', '#ffb547', 1.6, g); pct.position.set(bx, Y + 9.4, bz); bobbers.push({ o: pct, y: Y + 9.4, amp: 0.35 });
    for (const [bx2, bz2, w, dd, h] of [[-11, -11.5, 5, 4, 5.2], [11.5, -10.5, 4, 5, 3.9], [11.5, 9, 4, 4, 3.9]]) bldg(x0 + bx2, Y, z0 + bz2, w, dd, h, null, 'lav', g);
    for (let i = 0; i < 3; i++) { tree(x0 + 3 + i * 3, Y, z0 + 12.3, g); }
    for (const [bx2, bz2] of [[x0 + 4, z0 + 9.6], [x0 + 8, z0 + 9.6]]) bench(bx2, Y, bz2, 0, g);
  }

  // ---------- 2 ốc đảo: công trường giảng đường mới ----------
  for (const id of ['council', 'archive']) {
    const d = D[id], g = groups[id], x0 = d.cx, z0 = d.cz, hs = d.size / 2, sx = Math.sign(x0);
    const x1 = sx * (HALF + 1.5), x2 = x0 - sx * (hs + 0.5), xm = (x1 + x2) / 2, L = Math.abs(x2 - x1);
    box(xm, -0.25, 0, L, 0.35, 4.2, '#cfc5b0', g);
    for (const sz of [-1, 1]) { box(xm, 0.1, sz * 2.05, L, 0.7, 0.12, TRIM, g); for (let t = 0; t <= L; t += 3) cyl(x1 + sx * t, 0.1, sz * 2.05, 0.12, 1.0, CREAM, g, 6); }
    if (id === 'archive') { buildArchive(d, g); continue; }
    if (id === 'council') { buildCouncil(d, g); continue; }
    for (let t = -9; t <= 9; t += 2) for (const zz of [-9.5, 9.5]) box(x0 + t, Y, z0 + zz, 1.8, 1.1, 0.15, (t / 2) % 2 ? '#ffd27a' : '#3d4048', g);
    box(x0 + sx * 2, Y, z0 + 1, 9, 0.5, 7, '#9a9aa5', g);
    for (let k = 0; k < 4; k++) box(x0 + sx * 2 - 3 + k * 2, Y + 0.5, z0 + 1, 0.3, 3 + (k % 2), 0.3, '#8b8aa6', g);
    const mast = x0 - sx * 5;
    for (let k = 0; k < 7; k++) box(mast, Y + k * 2.2, z0 - 4, 1.1, 2.2, 1.1, k % 2 ? '#ffb547' : '#ffc94a', g);
    const jib = new THREE.Group(); jib.position.set(mast, Y + 15.6, z0 - 4); g.add(jib);
    box(4.5, 0, 0, 13, 0.8, 0.8, '#ffc94a', jib); box(-2.6, -0.2, 0, 3, 1.2, 1.2, '#5d5a78', jib);
    const hook = new THREE.Group(); hook.position.set(7.5, 0, 0); jib.add(hook);
    cyl(0, -6, 0, 0.04, 6, '#d0d4e4', hook, 4); box(0, -7, 0, 1.6, 1, 1.6, '#c0644f', hook);
    blinkers.push(nbox(10.8, 0.6, 0, 0.3, 0.3, 0.3, '#ff4a5a', jib));
    anims.push((t) => { jib.rotation.y = Math.sin(t * 0.25 + sx) * 0.9; });
    const sg = signPlane('GIẢNG ĐƯỜNG MỚI · SẮP XÂY', 7.4, 1, '#ffd27a', '#2b2f3a', g); sg.position.set(x0, Y + 2.1, z0 + 9.62);
    tree(x0 + 8, Y, z0 + 6, g, 1.1); tree(x0 - 8, Y, z0 + 6, g, 1.1);
  }

  // ---------- v116: Phòng Lưu Bút = nhà gỗ mái hồng + cuốn sổ lưu bút khổng lồ + tường ảnh polaroid ----------
  {
    const d = D.yearbook, g = groups.yearbook, x0 = d.cx, z0 = d.cz, hs = d.size / 2, c = d.color;
    // cầu nối từ cổng nam khuôn viên ra đảo
    const z1 = HALF + 1.5, z2 = z0 - hs - 0.5, zm = (z1 + z2) / 2, L = z2 - z1;
    box(0, -0.25, zm, 4.2, 0.35, L, '#cfc5b0', g);
    for (const sx of [-1, 1]) { box(sx * 2.05, 0.1, zm, 0.12, 0.7, L, TRIM, g); for (let t = 0; t <= L; t += 3) cyl(sx * 2.05, 0.1, z1 + t, 0.12, 1.0, CREAM, g, 6); }
    // nhà lưu bút: thân kem, mái hồng, cửa sổ ấm
    const hx = x0 - 3.5, hz = z0 - 3.5;
    box(hx, Y, hz, 11, 0.4, 8.5, CREAM, g);
    box(hx, Y + 0.4, hz, 10, 4.6, 7.4, '#f6e7dc', g); windows(hx, Y + 0.4, hz, 10, 4.6, 7.4, 'warm', 0.55);
    gable(hx, Y + 5, hz, 10.8, 8.2, 2.6, '#d9638f', g);
    box(hx, Y + 0.4, hz + 3.72, 2.2, 3.2, 0.2, '#7a3a52', g, true);
    glow(hx, Y + 2.2, hz + 4, 3, c, g, 0.4);
    const sg = signPlane('PHÒNG LƯU BÚT', 5.6, 0.62, '#5a1230', '#ffe3ee', g); sg.position.set(hx, Y + 4.55, hz + 3.73);
    // cuốn sổ lưu bút khổng lồ mở trên bục
    const bx = x0 + 6, bz = z0 + 3;
    box(bx, Y, bz, 4.6, 1.1, 3.4, '#9a6b45', g); box(bx, Y + 1.1, bz, 4.9, 0.12, 3.7, '#b8875a', g, true);
    const page = canvasTex(256, 320, (x, w, h) => {
      x.fillStyle = '#fffaf2'; x.fillRect(0, 0, w, h);
      x.strokeStyle = '#f0c9d8'; x.lineWidth = 2; for (let yy = 40; yy < h; yy += 26) { x.beginPath(); x.moveTo(16, yy); x.lineTo(w - 16, yy); x.stroke(); }
      x.fillStyle = '#c2417e'; x.font = 'italic 700 22px serif'; x.fillText('Cảm ơn thầy!', 22, 64);
      x.fillStyle = '#6b5a66'; x.font = 'italic 17px serif'; ['Thầy dạy dễ hiểu', 'Lớp vui lắm ạ', 'Giảng chậm xíu', 'nha thầy :))'].forEach((t, i) => x.fillText(t, 22, 116 + i * 52));
      x.fillStyle = '#ff6fa3'; x.font = '26px serif'; x.fillText('♥', w - 50, h - 30);
    });
    for (const sx of [-1, 1]) {
      const leaf = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: page, side: THREE.DoubleSide }));
      leaf.scale.set(2, 2.6, 1); leaf.position.set(bx + sx * 1.02, Y + 1.55, bz); leaf.rotation.set(-Math.PI / 2 + 0.25, 0, sx * 0.18); g.add(leaf);
    }
    const flip = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: page, side: THREE.DoubleSide })); flip.scale.set(2, 2.6, 1);
    const hinge = new THREE.Group(); hinge.position.set(bx, Y + 1.6, bz); g.add(hinge); flip.position.set(1, 0, 0); flip.rotation.x = -Math.PI / 2; hinge.add(flip);
    anims.push((t) => { hinge.rotation.z = (Math.sin(t * 0.7) + 1) * 0.5 * Math.PI * 0.92; });
    // tường ảnh polaroid các lớp
    const wx = x0 + 6.5, wz = z0 - 6.5;
    box(wx, Y, wz, 7, 3.8, 0.3, '#7a5a3c', g);
    const POL = ['#ff9ec7', '#7ee8ff', '#ffd27a', '#5ee0a0', '#c6bfff', '#f2a65a'];
    for (let r = 0; r < 2; r++) for (let k = 0; k < 5; k++) { const p = box(wx - 2.6 + k * 1.3, Y + 0.6 + r * 1.55, wz + 0.2, 1, 1.15, 0.05, '#fbfaf6', g, true); p.rotation.z = ((k + r) % 3 - 1) * 0.08; box(wx - 2.6 + k * 1.3, Y + 0.82 + r * 1.55, wz + 0.24, 0.8, 0.78, 0.03, POL[(k + r * 2) % POL.length], g, true); }
    // hòm thư góp ý + sinh viên đang viết lưu bút
    box(x0 - 8.5, Y, z0 + 6.5, 0.25, 1.4, 0.25, '#5b5f68', g); box(x0 - 8.5, Y + 1.4, z0 + 6.5, 1.3, 0.9, 0.9, '#e8586e', g);
    box(x0 - 2.5, Y, z0 + 6.5, 3.4, 0.85, 1.2, '#9a6b45', g); box(x0 - 2.5, Y + 0.85, z0 + 6.5, 3.6, 0.1, 1.4, '#b8875a', g, true);
    [-1, 1].forEach((o, i) => { const p = person(x0 - 2.5 + o * 0.9, z0 + 7.6, ['#ffd27a', '#7ee8ff'][i], g); p.rotation.y = Math.PI; p.scale.setScalar(0.9); });
    // lời nhắn bay lơ lửng
    [['Cảm ơn thầy!', -1, 11.5], ['Iu thầy ♥', 5, 9.5], ['Chậm xíu nha', -7, 8.5]].forEach(([t, ox, oy], i) => { const sp = textSprite(t, ['#ff9ec7', '#ffd27a', '#7ee8ff'][i], 1.1, g); sp.position.set(x0 + ox, Y + oy, z0 + (i - 1) * 2); bobbers.push({ o: sp, y: Y + oy, amp: 0.35 + i * 0.1 }); });
    tree(x0 + 9.5, Y, z0 + 8.5, g, 1.1); tree(x0 - 9.6, Y, z0 - 8.5, g, 1.1); tree(x0 + 1.5, Y, z0 - 9.5, g, 0.9);
    lamp(x0 + 2.2, Y, z0 + 9.8, null, g); bench(x0 + 9.5, Y, z0 - 1.5, Math.PI / 2, g);
  }

  // ---------- v122: Phòng Giáo Vụ = văn phòng + bảng đèn sĩ số + cổng chấm công quẹt thẻ + màn chiếu QR ----------
  {
    const d = D.giaovu, g = groups.giaovu, x0 = d.cx, z0 = d.cz, hs = d.size / 2, c = d.color;
    // cầu nối từ cổng bắc khuôn viên ra đảo
    const z1 = -(HALF + 1.5), z2 = z0 + hs + 0.5, zm = (z1 + z2) / 2, L = z1 - z2;
    box(0, -0.25, zm, 4.2, 0.35, L, '#cfc5b0', g);
    for (const sx of [-1, 1]) { box(sx * 2.05, 0.1, zm, 0.12, 0.7, L, TRIM, g); for (let t = 0; t <= L; t += 3) cyl(sx * 2.05, 0.1, z1 - t, 0.12, 1.0, CREAM, g, 6); }
    // văn phòng: thân xanh rêu nhạt, mái xanh, mặt tiền quay về khuôn viên (phía nam)
    const hx = x0, hz = z0 - 4.5;
    box(hx, Y, hz, 16, 0.4, 9, CREAM, g);
    box(hx, Y + 0.4, hz, 15, 5.2, 7.6, '#e3ecd9', g); windows(hx, Y + 0.4, hz, 15, 5.2, 7.6, 'warm', 0.5);
    gable(hx, Y + 5.6, hz, 15.8, 8.4, 2.4, '#3f7a4e', g);
    box(hx - 4.5, Y + 0.4, hz + 3.82, 2, 3, 0.2, '#2f4a3a', g, true);
    const sg = signPlane('PHÒNG GIÁO VỤ', 6, 0.62, '#0f2a18', '#e9ffd8', g); sg.position.set(hx - 3.6, Y + 5.15, hz + 3.83);
    // bảng đèn sĩ số trên mặt tiền: ô xanh = có mặt, vàng = trễ, hồng = có phép, đỏ = vắng
    const bx = hx + 3.2, by = Y + 1.2, bz = hz + 3.86, COLS = 8, ROWS = 4, PAL = ['#4fe0a0', '#4fe0a0', '#4fe0a0', '#4fe0a0', '#ffcf5a', '#ff9ec7', '#ff6b7a', '#20283f'];
    box(bx, by - 0.25, bz - 0.06, 6.6, 3.6, 0.12, '#0b0f20', g, true);
    nbox(bx, by + 3.32, bz, 6.6, 0.06, 0.04, c, g);
    const tiles = [];
    for (let r = 0; r < ROWS; r++) for (let k = 0; k < COLS; k++) { const t = box(bx - 2.8 + k * 0.8, by + r * 0.78, bz + 0.02, 0.6, 0.5, 0.04, neon(pick(PAL), {}), g, true); tiles.push(t); }
    let nextFlip = 0;
    anims.push((t) => { if (t < nextFlip) return; nextFlip = t + 0.7; const tl = pick(tiles); tl.material.color.set(pick(PAL)); });
    glow(bx, by + 1.4, bz + 0.6, 7, c, g, 0.22);
    // cổng chấm công (2 cửa xoay) + sinh viên xếp hàng quẹt thẻ
    const gx = x0 - 4, gz = z0 + 5;
    for (const o of [-1.6, 1.6]) { box(gx + o, Y, gz, 0.5, 1.1, 1.6, '#8b93a8', g); nbox(gx + o, Y + 1.1, gz + 0.55, 0.3, 0.06, 0.3, c, g); }
    box(gx, Y, gz, 0.5, 1.1, 1.6, '#8b93a8', g);
    const arms = [-0.8, 0.8].map((o) => { const a = new THREE.Group(); a.position.set(gx + o, Y + 0.85, gz); g.add(a); box(0, 0, 0, 0.08, 0.08, 1.2, '#d0d4e4', a, true); return a; });
    anims.push((t) => { arms.forEach((a, i) => { a.rotation.y = Math.sin(t * 1.6 + i * 1.5) > 0.6 ? 1.2 : 0; }); });
    const queue = [0, 1, 2].map((i) => { const p = person(gx - 0.8, gz + 1.6 + i * 1.2, pick(['#ffd27a', '#7ee8ff', '#ff9ec7', '#5ee0a0']), g); p.rotation.y = Math.PI; p.scale.setScalar(0.85); return p; });
    anims.push((t) => { queue.forEach((p, i) => { const ph = (t * 0.35 + i / 3) % 1; p.position.z = gz + 3.8 - ph * 5.4; p.position.x = gx - 0.8; p.visible = ph < 0.95; }); });
    // màn chiếu QR trên chân đứng
    const qx = x0 + 6.5, qz = z0 + 5.5;
    box(qx, Y, qz, 0.2, 2, 0.2, '#5b5f68', g); box(qx, Y + 2, qz, 3, 2.2, 0.16, '#1b2036', g);
    const qr = canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#111'; let sd = 7; const r = () => { sd = (sd * 9301 + 49297) % 233280; return sd / 233280; };
      for (let yy = 0; yy < 16; yy++) for (let xx = 0; xx < 16; xx++) if (r() < 0.45) x.fillRect(8 + xx * 7, 8 + yy * 7, 7, 7);
      for (const [cx, cy] of [[8, 8], [85, 8], [8, 85]]) { x.fillStyle = '#111'; x.fillRect(cx, cy, 35, 35); x.fillStyle = '#fff'; x.fillRect(cx + 5, cy + 5, 25, 25); x.fillStyle = '#111'; x.fillRect(cx + 10, cy + 10, 15, 15); } });
    const qm = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: qr })); qm.scale.set(1.8, 1.8, 1); qm.position.set(qx, Y + 3.1, qz + 0.09); g.add(qm);
    blinkers.push(nbox(qx + 1.2, Y + 4.05, qz + 0.09, 0.2, 0.2, 0.04, '#ffb547', g));
    const sp = textSprite('✓ 24/25', c, 1.2, g); sp.position.set(bx, Y + 7.6, hz + 2); bobbers.push({ o: sp, y: Y + 7.6, amp: 0.3 });
    tree(x0 + 9.5, Y, z0 + 9, g, 1.1); tree(x0 - 9.6, Y, z0 - 9.5, g, 1.1); tree(x0 + 9.6, Y, z0 - 9.5, g, 0.9);
    lamp(x0 + 2.2, Y, z0 + 9.8, null, g); bench(x0 - 9.5, Y, z0 + 3.5, Math.PI / 2, g);
  }

  // ---------- v127: Hội Trường Tốt Nghiệp = hội trường đỏ thắm + mũ cử nhân khổng lồ xoay trên mái + màn LED tân cử nhân + thảm đỏ ----------
  {
    const d = D.gradhall, g = groups.gradhall, x0 = d.cx, z0 = d.cz, c = d.color;
    // cầu chéo từ góc đông bắc khuôn viên ra đảo
    const bxm = (HALF + x0 - d.size / 2) / 2 + 0.5, bzm = -bxm, BL = Math.hypot(x0 - d.size / 2 - HALF, x0 - d.size / 2 - HALF) + 4;
    const br = box(bxm, -0.25, bzm, BL, 0.35, 4.2, '#cfc5b0', g); br.rotation.y = Math.PI / 4;
    for (const sz of [-1, 1]) { const r = box(bxm + sz * 1.45, 0.1, bzm + sz * 1.45, BL, 0.7, 0.12, TRIM, g); r.rotation.y = Math.PI / 4; }
    // thảm đỏ từ cầu tới cửa hội trường
    const cp = box(x0 - 4.6, Y + 0.01, z0 + 4.6, 12.5, 0.04, 2, '#a3192b', g, true); cp.rotation.y = Math.PI / 4;
    // thân hội trường
    const hx = x0 - 1, hz = z0 - 3.2, RED = '#8a1c2c', GOLD = '#d9b45a';
    box(hx, Y, hz + 0.4, 15, 0.45, 11, CREAM, g); box(hx, Y + 0.45, hz + 0.2, 14, 0.4, 10.2, TRIM, g);
    box(hx, Y + 0.85, hz - 0.6, 12, 6.2, 7.6, RED, g); windows(hx, Y + 0.85, hz - 0.6, 12, 6.2, 7.6, 'warm', 0.65);
    for (let k = 0; k < 6; k++) { cyl(hx - 5 + k * 2, Y + 0.85, hz + 3.7, 0.34, 5.8, '#f1e3c4', g, 12); box(hx - 5 + k * 2, Y + 6.55, hz + 3.7, 0.9, 0.25, 0.9, GOLD, g); }
    box(hx, Y + 6.8, hz + 0.8, 13.4, 0.55, 9.4, '#6a1220', g);
    nbox(hx, Y + 6.8, hz + 5.52, 13.4, 0.08, 0.04, c, g);
    gable(hx, Y + 7.35, hz + 0.8, 13.4, 9.4, 2.2, '#2a1630', g);
    // biển Graduation Ceremony + màn LED tân cử nhân trên mặt tiền
    const sg = signPlane('GRADUATION CEREMONY', 7.4, 0.7, '#f3d796', '#0e1430', g); sg.position.set(hx, Y + 7.07, hz + 5.53);
    const led = canvasTex(512, 256, (x, w, h) => {
      const rg = x.createRadialGradient(w * 0.35, h * 0.5, 10, w * 0.4, h * 0.5, w * 0.7); rg.addColorStop(0, '#5a0f1a'); rg.addColorStop(1, '#14040a'); x.fillStyle = rg; x.fillRect(0, 0, w, h);
      x.strokeStyle = 'rgba(231,194,122,.4)'; x.lineWidth = 3; for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(-40, h + 30, 120 + i * 34, -1.2, -0.2); x.stroke(); }
      x.fillStyle = '#e7c27a'; x.font = '600 22px serif'; x.fillText('LỄ TỐT NGHIỆP', 26, 58);
      x.font = 'italic 700 44px serif'; x.fillText('Tân Cử Nhân', 26, 116);
      x.fillStyle = '#fff'; x.font = '700 28px "Space Grotesk", sans-serif'; x.fillText('HOA SEN UNIVERSITY', 26, 170);
      x.fillStyle = '#15151c'; x.beginPath(); x.moveTo(330, 96); x.lineTo(410, 66); x.lineTo(490, 96); x.lineTo(410, 126); x.closePath(); x.fill();
      x.fillStyle = '#f1c9a5'; x.beginPath(); x.arc(410, 150, 42, 0, 7); x.fill(); x.fillStyle = '#1b2557'; x.beginPath(); x.ellipse(410, 260, 80, 70, 0, Math.PI, 0); x.fill();
      x.fillStyle = '#e7c27a'; x.fillRect(470, 96, 4, 40);
    });
    const lm = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: led })); lm.scale.set(6.4, 3.2, 1); lm.position.set(hx, Y + 4.1, hz + 3.25); g.add(lm);
    // màn LED thứ hai + biển ở mặt đông (mặt nhìn rõ nhất từ góc máy)
    const lm2 = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: led })); lm2.scale.set(6.4, 3.2, 1); lm2.rotation.y = Math.PI / 2; lm2.position.set(hx + 6.06, Y + 3.6, hz - 0.6); g.add(lm2);
    nbox(hx + 6.04, Y + 1.85, hz - 0.6, 0.06, 0.08, 6.8, c, g); nbox(hx + 6.04, Y + 5.35, hz - 0.6, 0.06, 0.08, 6.8, c, g);
    const sg2 = signPlane('GRADUATION CEREMONY', 7.4, 0.7, '#f3d796', '#0e1430', g); sg2.rotation.y = Math.PI / 2; sg2.position.set(hx + 6.72, Y + 7.07, hz + 0.8);
    box(hx, Y + 0.85, hz + 3.12, 2.4, 2.2, 0.2, '#3a0a14', g, true); glow(hx, Y + 1.9, hz + 3.6, 3.4, c, g, 0.45);
    // mũ cử nhân khổng lồ xoay trên mái
    const cap = new THREE.Group(); cap.position.set(hx, Y + 10.2, hz + 0.8); g.add(cap);
    cyl(0, -1.1, 0, 1.6, 1.1, '#1d1d26', cap, 16, 1.4);
    const top = box(0, 0, 0, 5, 0.3, 5, '#15151c', cap); top.rotation.y = Math.PI / 4;
    nbox(0, 0.3, 0, 0.5, 0.18, 0.5, GOLD, cap);
    const tas = new THREE.Group(); tas.position.set(0, 0.3, 0); cap.add(tas); box(1.7, -0.02, 0, 3.4, 0.08, 0.08, GOLD, tas, true); box(3.4, -1.6, 0, 0.22, 1.6, 0.22, GOLD, tas, true);
    anims.push((t) => { cap.rotation.y = t * 0.35; cap.position.y = Y + 10.2 + Math.sin(t * 1.2) * 0.25; tas.rotation.y = Math.sin(t * 0.9) * 0.3; });
    glow(hx, Y + 10.4, hz + 0.8, 9, c, g, 0.25);
    // tân cử nhân trước sân, mũ nhỏ tung lên rồi rơi xuống
    const tossed = [];
    [[-4.5, 6.6], [-3, 7.4], [2.6, 6.8], [4, 7.6], [5.4, 6.4], [-6, 5.4]].forEach(([ox, oz], i) => {
      const p = person(x0 + ox, z0 + oz, '#1b2557', g); p.rotation.y = Math.PI * 0.85 + (i % 3) * 0.3; p.scale.setScalar(0.85);
      const mc = box(x0 + ox, Y + 1.62, z0 + oz, 0.62, 0.08, 0.62, '#15151c', g, true); mc.rotation.y = Math.PI / 4; tossed.push({ m: mc, y: Y + 1.62, ph: i * 0.9 });
    });
    anims.push((t) => { tossed.forEach((o) => { const k = (t * 0.45 + o.ph) % 3; const up = k < 1.2 ? Math.sin((k / 1.2) * Math.PI) * 3.2 : 0; o.m.position.y = o.y + up; o.m.rotation.x = up > 0 ? t * 6 : 0; }); });
    // pháo giấy lơ lửng + chữ
    [['Chúc mừng!', -2, 14.2], ['Tân cử nhân', 5, 12.2]].forEach(([t, ox, oy], i) => { const sp = textSprite(t, ['#e7c27a', '#ff9ec7'][i], 1.05, g); sp.position.set(x0 + ox, Y + oy, z0 + 2 + i * 2); bobbers.push({ o: sp, y: Y + oy, amp: 0.3 + i * 0.1 }); });
    const CONF = ['#d0202e', '#e7c27a', '#ffffff', '#3b6fe0', '#f6c6d6'];
    for (let i = 0; i < 22; i++) { const f = nbox(x0 - 8 + rand() * 16, Y + 8 + rand() * 6, z0 - 6 + rand() * 14, 0.18, 0.28, 0.04, pick(CONF), g); bobbers.push({ o: f, y: f.position.y, amp: 0.6 + rand() * 0.6, ph: rand() * 6 }); spinners.push({ o: f, ax: "y", v: 1 + rand() * 2 }); }
    for (const sx of [-1, 1]) { const fl = cyl(x0 - 1 + sx * 3.4, Y, z0 + 2.6, 0.45, 0.5, '#d9d2c4', g, 10); fl.castShadow = false; for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat(['#f6c6d6', '#ffffff', '#e98aa8'][k % 3])); b.position.set(x0 - 1 + sx * 3.4 + Math.sin(k * 1.3) * 0.25, Y + 0.7 + (k % 2) * 0.15, z0 + 2.6 + Math.cos(k * 1.3) * 0.25); g.add(b); } }
    tree(x0 + 9, Y, z0 + 8.5, g, 1.1); tree(x0 + 9.2, Y, z0 - 8.6, g, 1.1); tree(x0 - 9, Y, z0 - 8.6, g, 0.9);
    lamp(x0 - 3.2, Y, z0 + 9.2, '#ffe2b0', g); lamp(x0 + 1.4, Y, z0 + 9.2, '#ffe2b0', g); bench(x0 + 8.4, Y, z0 + 2, Math.PI / 2, g);
  }

  // ---------- v99: Phòng Hội Đồng = hội trường cột cổ điển + sân khấu thuyết trình + bàn hội đồng giám khảo ----------
  function person(x, z, col, parent) {
    const p = new THREE.Group(); p.position.set(x, Y, z); parent.add(p);
    cyl(0, 0, 0, 0.32, 1.05, col, p, 8, 0.26);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), mat('#f1c9a5')); head.position.y = 1.35; head.castShadow = true; p.add(head);
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat('#2b2230')); hair.position.y = 1.4; p.add(hair);
    return p;
  }
  function buildCouncil(d, g) {
    const x0 = d.cx, z0 = d.cz, c = d.color;
    const hx = x0 - 1, hz = z0 - 4;
    // bậc thềm + thân hội trường
    box(hx, Y, hz + 0.5, 15, 0.45, 11.5, CREAM, g); box(hx, Y + 0.45, hz + 0.2, 14, 0.45, 10.6, TRIM, g);
    box(hx, Y + 0.9, hz - 1, 12, 5.6, 7.2, '#eadfca', g); windows(hx, Y + 0.9, hz - 1, 12, 5.6, 7.2, 'warm', 0.5);
    // hàng cột mặt tiền + diềm mái + trán tường tam giác
    for (let k = 0; k < 6; k++) { cyl(hx - 5 + k * 2, Y + 0.9, hz + 3.6, 0.36, 5.6, TRIM, g, 12); box(hx - 5 + k * 2, Y + 0.9, hz + 3.6, 0.95, 0.25, 0.95, CREAM, g); }
    box(hx, Y + 6.5, hz + 0.6, 13.4, 0.6, 9.6, TRIM, g);
    nbox(hx, Y + 6.5, hz + 5.42, 13.4, 0.08, 0.04, c, g);
    gable(hx, Y + 7.1, hz + 0.6, 13.4, 9.6, 2.3, '#9c4a6a', g);
    const s = signPlane('PHÒNG HỘI ĐỒNG', 6.2, 0.62, '#4a1230', '#ffe3f0', g); s.position.set(hx, Y + 6.8, hz + 5.43);
    box(hx, Y + 0.9, hz + 2.62, 3, 3.6, 0.2, '#5b3346', g, true); // cửa lớn
    glow(hx, Y + 2.6, hz + 2.9, 3.2, c, g, 0.35);
    // sân khấu ngoài trời: bục + màn chiếu slide + người đang thuyết trình
    const sx = x0 + 4.5, sz = z0 + 6.2;
    box(sx, Y, sz, 7, 0.55, 3.8, '#7a5a3c', g); box(sx, Y + 0.55, sz, 7.2, 0.08, 4, '#9a6b45', g, true);
    box(sx, Y + 0.6, sz - 1.7, 5.6, 3.4, 0.2, '#2b2f3a', g);
    const slide = canvasTex(320, 190, (x, w, h) => {
      x.fillStyle = '#fff7fb'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#c2417e'; x.font = '700 22px sans-serif'; x.fillText('THUYẾT TRÌNH NHÓM', 18, 34);
      x.fillStyle = '#7a6a78'; x.font = '15px sans-serif'; x.fillText('Chiến dịch & giải pháp', 18, 58);
      [70, 110, 90, 140].forEach((v, i) => { x.fillStyle = ['#ff9ec7', '#7ee8ff', '#ffd27a', '#5ee0a0'][i]; x.fillRect(30 + i * 66, h - 18 - v, 44, v); });
    });
    const sp = new THREE.Mesh(planeG, new THREE.MeshBasicMaterial({ map: slide })); sp.scale.set(5.2, 3.05, 1); sp.position.set(sx, Y + 2.35, sz - 1.58); g.add(sp);
    const presenter = person(sx, sz, c, g); presenter.position.y = Y + 0.63;
    anims.push((t) => { presenter.position.x = sx + Math.sin(t * 0.55) * 2; presenter.rotation.y = Math.cos(t * 0.55) * 0.6; });
    // bàn hội đồng + 3 giám khảo + điểm nổi
    const jx = x0 - 5.5, jz = z0 + 7.4;
    box(jx, Y, jz, 5.2, 0.9, 1.3, '#9a6b45', g); box(jx, Y + 0.9, jz, 5.4, 0.1, 1.5, '#b8875a', g, true);
    nbox(jx, Y + 0.55, jz + 0.66, 5.2, 0.12, 0.04, c, g);
    [-1.7, 0, 1.7].forEach((o, i) => { const j = person(jx + o, jz - 1.1, ['#5b6b8a', '#7a5a8c', '#3f6e6a'][i], g); j.rotation.y = 0.5; box(jx + o, Y + 1, jz - 0.2, 0.7, 0.05, 0.5, '#f4f1ea', g, true); });
    const sc = textSprite('8,5 · A', c, 1.3, g); sc.position.set(jx, Y + 4.2, jz - 1); bobbers.push({ o: sc, y: Y + 4.2, amp: 0.3 });
    // ghế khán giả (sinh viên)
    for (let r = 0; r < 2; r++) for (let k = 0; k < 4; k++) box(sx - 2.6 + k * 1.75, Y, sz + 3.2 + r * 1.4, 1.2, 0.55, 0.6, r ? '#5b6b8a' : '#8fa0c4', g);
    for (let k = 0; k < 3; k++) { const p = person(sx - 1.7 + k * 1.75, sz + 3.2, ['#ffd27a', '#7ee8ff', '#5ee0a0'][k], g); p.position.y = Y + 0.15; p.scale.setScalar(0.85); p.rotation.y = Math.PI; }
    tree(x0 + 9.5, Y, z0 - 8.5, g, 1.1); tree(x0 - 9.6, Y, z0 - 8, g, 1.1); tree(x0 - 9.6, Y, z0 + 2.5, g, 0.9);
    lamp(x0 + 0.5, Y, z0 + 9.8, null, g); bench(x0 + 9.5, Y, z0 + 1.5, Math.PI / 2, g);
  }

  // ---------- v91: Kho Chứa Đề = nhà kho lưu trữ mái vòm + kệ hồ sơ theo ngày + xe nâng chở thùng đề ----------
  function buildArchive(d, g) {
    const x0 = d.cx, z0 = d.cz, c = d.color;
    const hx = x0 + 1.5, hz = z0 - 3;
    // thân kho gạch + mái vòm
    box(hx, Y, hz, 13, 5.2, 9, BRICK, g); windows(hx, Y, hz, 13, 5.2, 9, 'warm', 0.55);
    box(hx, Y + 5.2, hz, 13.4, 0.3, 9.4, TRIM, g);
    const roof = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.7, 13.4, 24, 1, false, 0, Math.PI), mat('#7a5a3c'));
    roof.rotation.set(0, 0, Math.PI / 2); roof.position.set(hx, Y + 5.5, hz); roof.scale.set(0.5, 1, 1); roof.castShadow = true; g.add(roof);
    // cửa cuốn lớn mở hé thấy kệ hồ sơ bên trong
    box(hx - 1.5, Y, hz + 4.55, 6, 4, 0.2, '#2b2f3a', g, true);
    const BIND = ['#7ee8ff', '#ffd27a', '#5ee0a0', '#c6bfff', '#ff8fb1', '#f2a65a'];
    for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) box(hx - 4 + k * 0.64, Y + 0.35 + r * 1.25, hz + 4.62, 0.5, 0.95, 0.1, BIND[(k + r * 2) % BIND.length], g, true);
    for (let r = 0; r < 4; r++) box(hx - 1.5, Y + 0.25 + r * 1.25, hz + 4.66, 6, 0.08, 0.12, '#cfc5b0', g, true);
    const shutter = box(hx - 1.5, Y + 3.3, hz + 4.7, 6.2, 0.9, 0.12, '#9aa3b5', g, true);
    anims.push((t) => { shutter.scale.y = 0.9 + Math.sin(t * 0.5) * 0.25; });
    const s = signPlane('KHO CHỨA ĐỀ', 3.8, 0.8, '#5a2e0b', '#fbe3c4', g); s.position.set(hx + 4.2, Y + 4.2, hz + 4.62);
    // tủ hồ sơ nhiều ngăn (mỗi ngăn một ngày) đứng ngoài sân
    const cx2 = x0 - 7.5, cz2 = z0 + 5;
    box(cx2, Y, cz2, 3.6, 5.4, 2, '#5b6b8a', g);
    for (let r = 0; r < 4; r++) for (let k = 0; k < 2; k++) {
      box(cx2 - 0.85 + k * 1.7, Y + 0.4 + r * 1.25, cz2 + 1.02, 1.5, 1.05, 0.08, '#8fa0c4', g, true);
      nbox(cx2 - 0.85 + k * 1.7, Y + 0.85 + r * 1.25, cz2 + 1.08, 0.5, 0.1, 0.04, r === 3 && k === 0 ? c : '#f6efe0', g);
    }
    const drawer = box(cx2 - 0.85, Y + 4.15, cz2 + 1.1, 1.5, 1.05, 1.2, '#a7b6d6', g, true);
    anims.push((t) => { drawer.position.z = cz2 + 1.1 + (Math.sin(t * 0.8) + 1) * 0.35; });
    // chồng đề + thùng hồ sơ trên pallet
    for (const [px, pz] of [[x0 + 6.5, z0 + 6], [x0 + 9, z0 + 6]]) {
      box(px, Y, pz, 2.2, 0.25, 2.2, '#b08a5a', g);
      for (let k = 0; k < 3; k++) box(px, Y + 0.25 + k * 0.9, pz, 1.8 - k * 0.15, 0.85, 1.8 - k * 0.15, k % 2 ? '#d8b98a' : '#c9a273', g);
    }
    // xe nâng nhỏ chở thùng đề chạy qua lại
    const fork = new THREE.Group(); g.add(fork);
    box(0, 0.3, 0, 1.8, 0.9, 1.2, '#ffb547', fork); box(-0.3, 1.2, 0, 0.9, 0.9, 1.1, '#2b2f3a', fork, true);
    for (const [wx, wz] of [[-0.6, -0.62], [0.6, -0.62], [-0.6, 0.62], [0.6, 0.62]]) { const w = cyl(wx, 0, wz, 0.3, 0.2, '#2b2f3a', fork, 10); w.rotation.x = Math.PI / 2; w.position.y = 0.3; }
    box(1.05, 0.2, 0, 0.12, 2.2, 1, '#3d4048', fork); box(1.5, 0.35, 0, 0.9, 0.7, 0.9, '#d8b98a', fork);
    anims.push((t) => { const k = (Math.sin(t * 0.45) + 1) / 2; fork.position.set(x0 - 3 + k * 10, Y, z0 + 9.2); fork.rotation.y = Math.cos(t * 0.45) > 0 ? 0 : Math.PI; });
    // nhãn nổi: đề hôm nay
    const tag = textSprite('Đề hôm nay', c, 1.5, g); tag.position.set(hx, Y + 10.6, hz); bobbers.push({ o: tag, y: Y + 10.6, amp: 0.35 });
    glow(cx2 - 0.85, Y + 4.7, cz2 + 1.5, 2.6, c, g, 0.5);
    tree(x0 + 9.5, Y, z0 - 8.5, g, 1.1); tree(x0 - 9.5, Y, z0 - 8.5, g, 1.1); tree(x0 - 9.5, Y, z0 + 9.5, g, 0.9);
    lamp(x0 + 3, Y, z0 + 7.5, null, g); bench(x0 - 3.5, Y, z0 + 10.5, 0, g);
  }

  // ================= v90: khuôn viên giữa các khu — nhà học thấp mái dốc, bãi cỏ, sân bóng, sân bóng rổ =================
  const FILL = new THREE.Group(); scene.add(FILL);
  // sân bóng đá có đường chạy (phía bắc trục đông)
  {
    const fx = 36, fz = -10.5;
    box(fx, 0, fz, 26, 0.08, 11.5, '#c0644f', FILL, true);
    box(fx, 0.02, fz, 23, 0.1, 9, '#5fa35a', FILL, true);
    for (let k = 0; k < 6; k++) box(fx - 9.6 + k * 3.85, 0.03, fz, 1.9, 0.1, 9, '#6cb064', FILL, true);
    nbox(fx, 0.14, fz, 0.08, 0.02, 9, '#ffffff', FILL);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.4, 0.05, 4, 32), neon('#ffffff')); ring.rotation.x = -Math.PI / 2; ring.position.set(fx, 0.15, fz); FILL.add(ring);
    for (const s of [-1, 1]) { nbox(fx + s * 11.4, 0.14, fz, 0.08, 0.02, 9, '#ffffff', FILL); box(fx + s * 11.6, 0, fz, 0.15, 1.3, 2.6, '#ffffff', FILL); }
    for (let k = 0; k < 3; k++) box(fx, k * 0.4, fz + 6.4 + k * 0.5, 18, 0.4, 0.6, k % 2 ? '#3f6e6a' : '#5b6b8a', FILL); // khán đài
  }
  // sân bóng rổ (phía nam trục tây)
  {
    const fx = -34, fz = 10;
    box(fx, 0, fz, 14, 0.08, 8.5, '#3f6e8a', FILL, true);
    box(fx, 0.02, fz, 12.5, 0.08, 7, '#d0743f', FILL, true);
    nbox(fx, 0.12, fz, 0.06, 0.02, 7, '#ffffff', FILL);
    for (const s of [-1, 1]) { cyl(fx + s * 6.4, 0, fz, 0.08, 2.6, '#d0d4e4', FILL, 6); box(fx + s * 6.2, 2.4, fz, 0.06, 0.9, 1.2, '#ffffff', FILL); }
  }
  const busy = (x, z) => (x > 22 && x < 50 && z > -17 && z < -4) || (x > -42 && x < -26 && z > 5 && z < 15);
  for (const [ax, s, side] of [['x', 1, 1], ['x', 1, -1], ['x', -1, 1], ['x', -1, -1], ['z', 1, 1], ['z', 1, -1], ['z', -1, 1], ['z', -1, -1]]) {
    for (let t = 22; t < 55; t += 6.4) {
      const a = t * s;
      for (const k of [0, 1]) {
        const off = side * (6.2 + k * 6.4);
        if (Math.abs(off) > 16.5) continue;
        const x = ax === 'x' ? a : off, z = ax === 'x' ? off : a;
        if (busy(x, z)) continue;
        const r = rand();
        if (r < 0.32) { tree(x - 1, 0, z, FILL, 1.1); tree(x + 1.2, 0, z + 1, FILL, 0.9); tree(x, 0, z - 1.5, FILL, 0.8); continue; }
        if (r < 0.42) { bench(x, 0, z, ax === 'x' ? 0 : Math.PI / 2, FILL); tree(x + 1.5, 0, z, FILL); continue; }
        const w = ax === 'x' ? 4.6 : 3.6, dd = ax === 'x' ? 3.6 : 4.6;
        bldg(x, 0, z, w, dd, rand() < 0.5 ? 2.6 : 3.9, null, 'warm', FILL);
      }
    }
  }

  // ================= xe chạy (đường vành đai + trục) =================
  const cars = [];
  function makeCar(col) {
    const g = new THREE.Group();
    if (col === 'bus') { // v90: xe buýt đưa đón sinh viên
      box(0, 0.12, 0, 3.4, 1.2, 1.0, '#f5c21b', g); box(0, 1.32, 0, 3.3, 0.12, 0.95, '#f1ece0', g);
      for (let k = 0; k < 5; k++) for (const sz of [-1, 1]) nbox(-1.3 + k * 0.62, 0.95, sz * 0.51, 0.45, 0.32, 0.02, '#cfe6ff', g);
      nbox(1.71, 0.4, 0.3, 0.04, 0.14, 0.18, '#fff3c8', g); nbox(1.71, 0.4, -0.3, 0.04, 0.14, 0.18, '#fff3c8', g);
      scene.add(g); return g;
    }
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
  PATHS.forEach((P, pi) => { const n = pi < 2 ? 4 : 2; for (let i = 0; i < n; i++) { const bus = (pi < 2 && i === 0) || (pi >= 2 && i === 0 && pi % 2); cars.push({ g: makeCar(bus ? 'bus' : pick(CAR_C)), P, s: (i / n) * P.L + rand() * 3, v: bus ? 3.6 : 5 + rand() * 3 }); } });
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
  // v90: khuôn viên tô màu theo ban ngày; đêm: tối lại và ngả xanh tím như Knoworld City
  const NIGHT_TINT = new THREE.Color('#1d2250');
  const matBase = Object.values(mats).filter((m) => m !== cloudMat).map((m) => ({ m, day: m.color.clone(), night: m.color.clone().multiplyScalar(0.42).lerp(NIGHT_TINT, 0.3) }));
  for (const b of matBase) b.m.color.copy(b.night); // khớp N = 1 lúc khởi tạo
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
    const sk = (sun.castShadow ? 's' : 'm') + Math.round(a * 120);
    if (sk !== shadowKey) { shadowKey = sk; renderer.shadowMap.needsUpdate = true; }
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
  const LBL_Y = { hub: 24, bank: 17, print: 10, grade: 10.5, report: 12.5, council: 13.5, archive: 12.5, yearbook: 14, giaovu: 12, gradhall: 15.5 };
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

  // v101: vật đang chuyển động (xe, người, cần cẩu, máy bay, mây…) không đổ bóng, để bóng tĩnh chỉ cần vẽ một lần
  (function freezeShadows() {
    const objs = []; scene.traverse((o) => objs.push(o));
    const snap = () => objs.map((o) => [o.position.x, o.position.y, o.position.z, o.rotation.x, o.rotation.y, o.rotation.z, o.scale.x, o.scale.y, o.scale.z, o.visible ? 1 : 0].join(','));
    const a = snap(); for (const f of anims) f(3.7, 0.016); for (const f of anims) f(11.3, 0.016); const b = snap();
    const dyn = new Set(); objs.forEach((o, i) => { if (a[i] !== b[i]) dyn.add(o); });
    cars.forEach((c) => dyn.add(c.g)); walkers.forEach((w) => dyn.add(w.g)); clouds.forEach((c) => dyn.add(c.g));
    spinners.forEach((x) => dyn.add(x.o)); bobbers.forEach((x) => dyn.add(x.o)); dyn.add(lumiPlane.g);
    dyn.forEach((o) => o.traverse((x) => { x.castShadow = false; }));
    for (const f of anims) f(0, 0);
    renderer.shadowMap.needsUpdate = true;
  })();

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
