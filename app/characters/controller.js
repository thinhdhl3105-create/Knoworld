// v92: MY CHARACTERS — Đồi Sao. Tạo nhân vật chibi 3D trên ngọn đồi đêm sao, rồi về "Nhà Tôi" để thay đồ,
// chụp thẻ cư dân, chăm bạn đồng hành (lớn theo số ngày ghé Knoworld), mặc đồ theo mùa và ngắm sao cùng cư dân khác.
// Viết bằng JS thuần + three r128 (giống WorkStation), trang page.js chỉ gắn vào. Trả về hàm dọn dẹp.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { loadCharacter, saveCharacter, localCharacter, pingCharacter, fetchNeighbors, fetchCharacterProgress } from '@/lib/characters';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const vnDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);

const DEF = { name: '', height: 1, skin: '#fdd3b3', hair: 'messy', hairColor: '#c2362f', eyes: 'round', eyeColor: '#2b2140', blush: true, mouth: 'smile', freckles: false, top: 'overall', topColor: '#f4efe6', bottom: 'pants', bottomColor: '#4d6fa8', shoes: '#6b4a3a', hat: 'none', hatColor: '#e86f6f', scarf: true, scarfColor: '#e9b86a', glasses: false, bag: false, lantern: true, pet: 'bunny', season: null };
const DEF_SLOTS = [
  { n: 'Đi học', c: { top: 'overall', topColor: '#f4efe6', bottom: 'pants', bottomColor: '#4d6fa8', hat: 'none', scarf: true, scarfColor: '#e9b86a', bag: true, season: null } },
  { n: 'Đi chơi', c: { top: 'hoodie', topColor: '#f6c8d8', bottom: 'shorts', bottomColor: '#3b3f58', hat: 'beanie', hatColor: '#8fb3ff', scarf: false, bag: false, season: null } },
  { n: 'Lễ hội', c: { top: 'coat', topColor: '#c9a27a', bottom: 'skirt', bottomColor: '#a77bd6', hat: 'none', scarf: true, scarfColor: '#e86f6f', bag: false, season: null } },
];
const CFG_KEYS = Object.keys(DEF);

// Đồ theo mùa: mở theo ngày thật (giờ Việt Nam). [tháng, ngày] bắt đầu – kết thúc.
const SEASON = {
  noel: { t: 'Mũ Noel + tuyết rơi', d: 'Giáng sinh · 24/12', ic: '#d9534f', win: [[[12, 15], [12, 26]]], o: { hat: 'noel' } },
  tet: { t: 'Áo dài đỏ ngày Tết', d: 'Tết Nguyên đán', ic: '#d8262e', win: [[[1, 15], [2, 25]]], o: { top: 'aodai', topColor: '#d8262e', scarf: false, hat: 'none' } },
  women: { t: 'Cài tóc hoa hồng', d: '8/3 & 20/10', ic: '#ff8fb1', win: [[[3, 1], [3, 9]], [[10, 15], [10, 21]]], o: { flower: true } },
  victory: { t: 'Áo đỏ sao vàng', d: '30/4 – 1/5', ic: '#e53935', win: [[[4, 25], [5, 2]]], o: { top: 'sweater', topColor: '#e53935', star: true } },
  teacher: { t: 'Khăn hoa tri ân', d: 'Nhà giáo Việt Nam · 20/11', ic: '#f6a5c0', win: [[[11, 15], [11, 21]]], o: { scarf: true, scarfColor: '#f6a5c0', flower: true } },
};
function seasonStatus(s, today) {
  const [, m, d] = today.split('-').map(Number); const v = m * 100 + d;
  for (const [[m1, d1], [m2, d2]] of s.win) { if (v >= m1 * 100 + d1 && v <= m2 * 100 + d2) return { open: true, label: `Đang mở đến ${String(d2).padStart(2, '0')}/${String(m2).padStart(2, '0')}` }; }
  const [[m1, d1], [m2, d2]] = s.win[0];
  return { open: false, label: `Mở ${String(d1).padStart(2, '0')}/${String(m1).padStart(2, '0')} – ${String(d2).padStart(2, '0')}/${String(m2).padStart(2, '0')}` };
}

const OPT = {
  height: [[0.9, 'Nhỏ xíu'], [1, 'Vừa vặn'], [1.12, 'Cao ráo']],
  skin: ['#ffe6d2', '#fdd3b3', '#f1ba91', '#d99c70', '#ad7550', '#7b5036'],
  hair: [['messy', 'Rối nghịch ngợm'], ['fluffy', 'Xù như mây'], ['bob', 'Bob tròn'], ['long', 'Dài mượt'], ['twin', 'Buộc hai bên'], ['bun', 'Búi củ hành']],
  hairColor: ['#2a1f1d', '#5a3a2b', '#b4532a', '#c2362f', '#ece8f3', '#f2c96b', '#7b6cf0', '#ff9ec7'],
  eyes: [['round', 'Tròn xoe'], ['smile', 'Cười híp'], ['sleepy', 'Lim dim'], ['sparkle', 'Long lanh'], ['wink', 'Nháy mắt'], ['lashes', 'Mi cong'], ['dot', 'Mắt chấm'], ['cool', 'Ngầu'], ['star', 'Mắt sao'], ['heart', 'Mắt tim']],
  mouth: [['smile', 'Cười mỉm'], ['grin', 'Cười tươi'], ['cat', 'Miệng mèo'], ['tongue', 'Lè lưỡi'], ['o', 'Ngạc nhiên'], ['smirk', 'Nhếch mép'], ['flat', 'Bình thản']],
  eyeColor: ['#2b2140', '#3561c9', '#2e8b57', '#8b4a2b', '#8e4fd0'],
  top: [['overall', 'Sơ mi + yếm'], ['tee', 'Áo thun'], ['shirt', 'Sơ mi + cà vạt'], ['hoodie', 'Hoodie'], ['sweater', 'Áo len'], ['cardigan', 'Cardigan'], ['jacket', 'Bomber'], ['vest', 'Vest'], ['sport', 'Áo thể thao'], ['coat', 'Áo khoác dài'], ['raincoat', 'Áo mưa'], ['dress', 'Đầm liền']],
  topColor: ['#f4efe6', '#ffffff', '#f6c8d8', '#ffe08a', '#9fd3c7', '#b7f07e', '#8fb3ff', '#a77bd6', '#c9a27a', '#ff8f6b', '#4b4f6b', '#2a2a33', '#d9534f'],
  bottom: [['pants', 'Quần dài'], ['jeans', 'Quần jean'], ['cargo', 'Quần túi hộp'], ['shorts', 'Quần short'], ['skirt', 'Váy xòe'], ['pleated', 'Váy xếp ly'], ['longskirt', 'Váy dài']],
  bottomColor: ['#4d6fa8', '#6b8cc4', '#3b3f58', '#2a2a33', '#7a5c45', '#e5d5b8', '#f4efe6', '#a77bd6', '#d9534f', '#4f8a5b'],
  shoes: ['#6b4a3a', '#2f2b3a', '#f2efe9', '#d9534f', '#e3a64f'],
  hat: [['none', 'Không'], ['beanie', 'Mũ len'], ['cap', 'Mũ lưỡi trai'], ['bucket', 'Mũ bucket'], ['bow', 'Nơ to'], ['catears', 'Tai mèo'], ['bunnyears', 'Tai thỏ'], ['flowercrown', 'Vòng hoa'], ['beret', 'Mũ nồi', 15], ['headphones', 'Tai nghe', 15], ['nonla', 'Nón lá', 25], ['crown', 'Vương miện', 30]],
  hatColor: ['#e86f6f', '#f6c8d8', '#8fb3ff', '#ffe08a', '#9fd3c7', '#f4efe6', '#e5d5b8', '#4b4f6b', '#2f2b3a'],
  scarfColor: ['#e9b86a', '#e86f6f', '#8fb3ff', '#f6c8d8', '#9fd3c7', '#f4efe6'],
  pet: [['none', 'Không'], ['bunny', 'Thỏ Mây'], ['cat', 'Mèo Cam'], ['chick', 'Gà Bông'], ['fish', 'Cá Sao', 40]],
};
// v95: những mũ đổi được màu
const HAT_COLORED = ['beanie', 'beret', 'cap', 'bucket', 'bow', 'catears', 'bunnyears', 'headphones'];
// v95: bộ phối sẵn — chạm một lần là thay cả bộ
const LOOKS = [
  ['Đồng phục', { top: 'shirt', topColor: '#f4efe6', bottom: 'pleated', bottomColor: '#3b3f58', hat: 'none', scarf: false, bag: true }],
  ['Công sở', { top: 'vest', topColor: '#4b4f6b', bottom: 'pants', bottomColor: '#2a2a33', hat: 'none', scarf: false, bag: false }],
  ['Thể thao', { top: 'sport', topColor: '#8fb3ff', bottom: 'shorts', bottomColor: '#2a2a33', hat: 'cap', hatColor: '#f4efe6', scarf: false, bag: false }],
  ['Dạo phố', { top: 'jacket', topColor: '#4f8a5b', bottom: 'jeans', bottomColor: '#4d6fa8', hat: 'bucket', hatColor: '#e5d5b8', scarf: false, bag: true }],
  ['Dự tiệc', { top: 'dress', topColor: '#a77bd6', hat: 'bow', hatColor: '#f6c8d8', scarf: false, bag: false }],
  ['Ngày mưa', { top: 'raincoat', topColor: '#ffe08a', bottom: 'pants', bottomColor: '#3b3f58', hat: 'none', scarf: false, bag: false }],
  ['Ấm áp', { top: 'cardigan', topColor: '#c9a27a', bottom: 'longskirt', bottomColor: '#7a5c45', hat: 'flowercrown', scarf: true, scarfColor: '#e86f6f', bag: false }],
  ['Năng động', { top: 'tee', topColor: '#2a2a33', bottom: 'cargo', bottomColor: '#7a5c45', hat: 'catears', hatColor: '#2f2b3a', scarf: false, bag: true }],
];
const TOG = [['scarf', 'Khăn quàng'], ['bag', 'Balo da'], ['lantern', 'Đèn lồng'], ['glasses', 'Kính tròn', 20]];
const SHOP = [['hat', 'beret', 'Mũ nồi', 15], ['hat', 'headphones', 'Tai nghe', 15], ['acc', 'glasses', 'Kính tròn', 20], ['hat', 'nonla', 'Nón lá', 25], ['hat', 'crown', 'Vương miện', 30], ['pet', 'fish', 'Cá Sao bay lơ lửng', 40]];
const MISS = [
  { id: 'daily', t: 'Ghé Đồi Sao hôm nay', r: 2, daily: true, ok: () => true },
  { id: 'case1', t: 'Xem 1 case study', r: 5, ok: (p) => p.cases_viewed >= 1, href: '/videos' },
  { id: 'concept5', t: 'Khám phá 5 concept', r: 5, ok: (p) => p.concepts_explored >= 5, prog: (p) => [p.concepts_explored, 5], href: '/knowledge-hub' },
  { id: 'heart1', t: 'Thả tim 1 nội dung', r: 3, ok: (p) => p.hearts_given >= 1, href: '/students' },
  { id: 'ask1', t: 'Đặt 1 câu hỏi ở Discussion', r: 5, ok: (p) => p.questions >= 1, href: '/discussion' },
  { id: 'streak3', t: 'Giữ streak 3 ngày', r: 8, ok: (p) => p.streak.best >= 3, prog: (p) => [Math.min(3, p.streak.current), 3] },
  { id: 'streak7', t: 'Giữ streak 7 ngày', r: 15, ok: (p) => p.streak.best >= 7, prog: (p) => [Math.min(7, p.streak.current), 7] },
];
const STAR_SVG = '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z"/></svg>';

const HTML = `
<div class="kwch">
  <canvas class="kwch-c"></canvas>
  <header class="kwch-top">
    <div class="kwch-brand"><i></i><div><b>My Characters</b><small>Đồi Sao · Knoworld</small></div></div>
    <div class="kwch-seg" data-r="seg"><button data-mode="create">Tạo nhân vật</button><button data-mode="home">Nhà Tôi</button></div>
    <div class="kwch-sao" title="Sao">★ <b data-r="sao">0</b></div>
    <button class="kwch-icon" data-r="snd" aria-label="Bật âm thanh" title="Âm thanh"></button>
    <a class="kwch-back" href="/">← Knoworld</a>
  </header>
  <aside class="kwch-panel" data-r="panel"></aside>
  <div class="kwch-hint" data-r="hint">Kéo để xoay 360° · cuộn để phóng to · chạm nhân vật để vẫy tay</div>
  <div class="kwch-welcome" data-r="welcome" hidden></div>
  <div class="kwch-toast" data-r="toast" hidden></div>
  <div class="kwch-modal" data-r="modal" hidden></div>
</div>`;

export function mountCharacters(host) {
  host.innerHTML = HTML;
  const root = host.firstElementChild;
  const R = (k) => root.querySelector(`[data-r="${k}"]`);
  const panel = R('panel');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mobile = () => innerWidth < 820;
  let dead = false;
  const timers = [];
  const later = (fn, ms) => { const h = setTimeout(fn, ms); timers.push(h); return h; };

  /* ---------------- state ---------------- */
  const local = localCharacter();
  let cfg = { ...DEF, ...(local?.cfg || {}), name: local?.name || local?.cfg?.name || '' };
  const st0 = local?.state || {};
  let sao = st0.sao ?? 20, unlocked = st0.unlocked || [], owned = st0.owned || [], claimed = st0.claimed || {}, slots = st0.slots || DEF_SLOTS;
  let lastSeen = st0.lastSeen || null, visitDays = st0.visitDays || 0, joined = st0.joined || vnDay();
  let resident = local?.id || null, remoteOK = null, progress = null, neighbors = [];
  let mode = cfg.name ? 'home' : 'create', step = 0, homeTab = 'wardrobe', pose = 'stand', sky = 'night', sleeping = false, preview = null, friendsOn = false, welcomeOn = false;
  const today = vnDay();
  if (lastSeen && dayDiff(lastSeen, today) >= 3 && cfg.name) sleeping = true;
  if (lastSeen !== today) { visitDays += 1; lastSeen = today; }

  const stateObj = () => ({ sao, unlocked, owned, claimed, slots, lastSeen, visitDays, joined });
  let saveT = 0;
  const save = () => {
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      if (!cfg.name && mode === 'create') return; // chưa đặt tên thì chưa lưu lên máy chủ
      const c = {}; CFG_KEYS.forEach((k) => { c[k] = cfg[k]; });
      const r = await saveCharacter({ name: cfg.name, cfg: c, state: stateObj() });
      if (dead) return;
      if (r.ok) { remoteOK = true; if (r.id && r.id !== resident) { resident = r.id; render(); } }
      else if (remoteOK === null) remoteOK = false;
    }, 700);
  };

  /* ---------------- sound ---------------- */
  let sndOn = false; try { sndOn = localStorage.getItem('kw_mychar_snd') === '1'; } catch { /* ignore */ }
  let actx = null, cricketT = 0;
  const audio = () => { if (!actx) { try { actx = new (window.AudioContext || window.webkitAudioContext)(); } catch { actx = null; } } return actx; };
  const blip = (f = 1320, d = 0.18, g = 0.07, type = 'sine') => { if (!sndOn) return; const a = audio(); if (!a) return; const o = a.createOscillator(), v = a.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(g, a.currentTime); v.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + d); o.connect(v).connect(a.destination); o.start(); o.stop(a.currentTime + d + 0.02); };
  const ting = () => { blip(1320, 0.22, 0.06); setTimeout(() => blip(1760, 0.18, 0.04), 70); };
  const chirp = () => { if (!sndOn || dead) return; const a = audio(); if (a) { for (let i = 0; i < 3; i++) { const t = a.currentTime + i * 0.07; const o = a.createOscillator(), v = a.createGain(); o.frequency.value = 4300 + Math.random() * 400; v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(0.012, t + 0.01); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(v).connect(a.destination); o.start(t); o.stop(t + 0.06); } } cricketT = setTimeout(chirp, 700 + Math.random() * 1600); };
  const sndBtn = R('snd');
  const drawSnd = () => { sndBtn.innerHTML = sndOn ? '<svg width="18" height="18" viewBox="0 0 24 24"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4zM14 3.2v2.1a7 7 0 0 1 0 13.4v2.1a9 9 0 0 0 0-17.6z"/></svg>' : '<svg width="18" height="18" viewBox="0 0 24 24"><path fill="currentColor" d="M3 9v6h4l5 5V4L7 9zm13.6 3 2.7-2.7-1.4-1.4-2.7 2.7-2.7-2.7-1.4 1.4 2.7 2.7-2.7 2.7 1.4 1.4 2.7-2.7 2.7 2.7 1.4-1.4z"/></svg>'; sndBtn.setAttribute('aria-label', sndOn ? 'Tắt âm thanh' : 'Bật âm thanh'); };
  drawSnd();
  sndBtn.onclick = () => { sndOn = !sndOn; try { localStorage.setItem('kw_mychar_snd', sndOn ? '1' : '0'); } catch { /* ignore */ } drawSnd(); clearTimeout(cricketT); if (sndOn) { audio()?.resume?.(); chirp(); ting(); } };

  /* ---------------- three setup ---------------- */
  const canvas = root.querySelector('.kwch-c');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  const DPR = Math.min(window.devicePixelRatio || 1, mobile() ? 1.6 : 2);
  renderer.setPixelRatio(DPR);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x3a2c6e, 0.022);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400);
  const HOME_CAM = () => (mobile() ? [0, 1.3, 6.6] : [0, 1.2, 5.0]);
  camera.position.set(...HOME_CAM());
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, 0.8, 0); controls.enablePan = false; controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.minDistance = 2.1; controls.maxDistance = 9.5; controls.maxPolarAngle = 1.62; controls.minPolarAngle = 0.45;
  const useBloom = !mobile() && !reduce;
  let composer = null, bloom = null;
  if (useBloom) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.6, 0.45, 0.96);
    composer.addPass(bloom);
  }

  const gd = new Uint8Array([100, 100, 100, 255, 155, 155, 155, 255, 205, 205, 205, 255, 240, 240, 240, 255]); // đỉnh < 1 để chỉ đèn, trăng, đom đóm mới toả sáng (bloom)
  const grad = new THREE.DataTexture(gd, 4, 1, THREE.RGBAFormat); grad.minFilter = grad.magFilter = THREE.NearestFilter; grad.needsUpdate = true;
  const radial = (stops) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, col]) => r.addColorStop(o, col)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); };
  const GLOW = radial([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,.75)'], [0.5, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]);
  const SHADOW = radial([[0, 'rgba(10,6,30,.55)'], [0.55, 'rgba(10,6,30,.25)'], [1, 'rgba(10,6,30,0)']]);
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // bầu trời
  const skyU = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, bot: { value: new THREE.Color() } };
  const skyM = new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'uniform vec3 top;uniform vec3 mid;uniform vec3 bot;varying vec3 vP;void main(){float h=vP.y;vec3 c=h<0.14?mix(bot,mid,smoothstep(-0.06,0.14,h)):mix(mid,top,smoothstep(0.14,0.62,h));gl_FragColor=vec4(c,1.0);}',
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(160, 32, 16), skyM));

  function pts(n, fn, size, op) {
    const p = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const [x, y, z, c] = fn(i); p.set([x, y, z], i * 3); const cc = new THREE.Color(c); col.set([cc.r, cc.g, cc.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size, map: GLOW, vertexColors: true, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const o = new THREE.Points(g, m); scene.add(o); return o;
  }
  const onSky = (r) => { const th = rnd() * Math.PI * 2, y = 0.03 + rnd() * 0.95, q = Math.sqrt(1 - y * y); return [Math.cos(th) * q * r, y * r, Math.sin(th) * q * r]; };
  const stars1 = pts(1600, () => [...onSky(130), rnd() < 0.15 ? '#ffe7c4' : '#ffffff'], 1.3, 0.9);
  const stars2 = pts(300, () => [...onSky(128), rnd() < 0.3 ? '#cfe0ff' : '#ffffff'], 2.6, 0.9);
  const bn = new THREE.Vector3(0.35, 0.55, 0.76).normalize(), bu = new THREE.Vector3(1, 0, 0).cross(bn).normalize(), bv = bn.clone().cross(bu).normalize();
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const bandPt = () => { let v; do { const a = rnd() * Math.PI * 2; v = bu.clone().multiplyScalar(Math.cos(a)).add(bv.clone().multiplyScalar(Math.sin(a))).add(bn.clone().multiplyScalar(gauss() * 0.13)).normalize(); } while (v.y < 0.04); return v; };
  const milky = pts(3600, () => { const v = bandPt().multiplyScalar(126); return [v.x, v.y, v.z, ['#ffd6f0', '#c8b6ff', '#9fc0ff', '#ffffff', '#ffb3d9'][Math.floor(rnd() * 5)]]; }, 1.1, 0.6);
  const nebula = new THREE.Group(); scene.add(nebula);
  for (let i = 0; i < 30; i++) { const a = rnd() * Math.PI * 2; const v = bu.clone().multiplyScalar(Math.cos(a)).add(bv.clone().multiplyScalar(Math.sin(a))).normalize(); if (v.y < 0.05) continue; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: ['#b46bff', '#ff7ac8', '#6b8cff'][i % 3], transparent: true, opacity: 0.12 + rnd() * 0.1, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.position.copy(v.multiplyScalar(120)); s.scale.setScalar(26 + rnd() * 30); nebula.add(s); }
  const moonDir = new THREE.Vector3(-0.55, 0.42, -0.72).normalize();
  const sprite = (color, op, scale, pos) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); s.scale.setScalar(scale); s.position.copy(pos); scene.add(s); return s; };
  sprite('#d9e2ff', 0.85, 46, moonDir.clone().multiplyScalar(120));
  sprite('#ffffff', 1, 11, moonDir.clone().multiplyScalar(119));

  const hemi = new THREE.HemisphereLight(0x9aa6ff, 0x2a4a2a, 0.8); scene.add(hemi);
  const moonL = new THREE.DirectionalLight(0xe3e8ff, 0.9); moonL.position.copy(moonDir.clone().multiplyScalar(10)); scene.add(moonL);
  const fill = new THREE.DirectionalLight(0xffe2c4, 0.3); fill.position.set(2, 2.5, 5); scene.add(fill);

  /* materials + helpers */
  const mats = {};
  const M = (c, ds) => { const k = c + (ds ? 'd' : ''); return mats[k] || (mats[k] = new THREE.MeshToonMaterial({ color: new THREE.Color(c), gradientMap: grad, side: ds ? THREE.DoubleSide : THREE.FrontSide })); };
  const olc = {};
  const flatC = {};
  const FLAT = (c) => flatC[c] || (flatC[c] = new THREE.MeshToonMaterial({ color: new THREE.Color(c), gradientMap: grad, flatShading: true }));
  const shapeC = {};
  const starGeo = (ro, ri, dp = 0.01) => { const k = `s${ro}_${ri}`; if (shapeC[k]) return shapeC[k]; const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? ri : ro; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } return (shapeC[k] = new THREE.ExtrudeGeometry(sh, { depth: dp, bevelEnabled: false })); };
  const heartGeo = (sz) => { const k = `h${sz}`; if (shapeC[k]) return shapeC[k]; const h = new THREE.Shape(); h.moveTo(0, 0.3 * sz); h.bezierCurveTo(0, 0.62 * sz, -0.6 * sz, 0.66 * sz, -0.6 * sz, 0.2 * sz); h.bezierCurveTo(-0.6 * sz, -0.15 * sz, -0.22 * sz, -0.36 * sz, 0, -0.6 * sz); h.bezierCurveTo(0.22 * sz, -0.36 * sz, 0.6 * sz, -0.15 * sz, 0.6 * sz, 0.2 * sz); h.bezierCurveTo(0.6 * sz, 0.66 * sz, 0, 0.62 * sz, 0, 0.3 * sz); return (shapeC[k] = new THREE.ExtrudeGeometry(h, { depth: 0.008, bevelEnabled: false })); };
  const numTex = {};
  const jerseyNum = (n, col) => { const k = n + col; if (numTex[k]) return numTex[k]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.font = '800 104px "Baloo 2", Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(20,14,40,.85)'; g.strokeText(n, 64, 70); g.fillStyle = col; g.fillText(n, 64, 70); return (numTex[k] = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); };
  const OL = (w) => { w = Math.round(w * 1000) / 1000; return olc[w] || (olc[w] = new THREE.ShaderMaterial({ uniforms: { w: { value: w } }, side: THREE.BackSide, vertexShader: 'uniform float w;void main(){vec3 p=position+normal*w;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}', fragmentShader: 'void main(){gl_FragColor=vec4(0.12,0.08,0.22,1.0);}' })); };
  const SPH = new THREE.SphereGeometry(1, 30, 20);
  const capCache = {};
  const capsule = (r, len) => { const k = `${r}_${len}`; if (capCache[k]) return capCache[k]; const p = [], n = 10; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + (i / n) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r - len / 2)); } for (let i = 1; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push(new THREE.Vector2(Math.max(1e-4, Math.cos(a) * r), Math.sin(a) * r + len / 2)); } return (capCache[k] = new THREE.LatheGeometry(p, 18)); };
  const TORSO = new THREE.LatheGeometry([[0.001, 0], [0.17, 0], [0.205, 0.05], [0.215, 0.2], [0.205, 0.36], [0.17, 0.46], [0.1, 0.51], [0.001, 0.53]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  function mesh(geo, mat, o = {}) {
    const m = new THREE.Mesh(geo, typeof mat === 'string' ? M(mat, o.ds) : mat);
    if (o.p) m.position.set(...o.p);
    let avg = 1;
    if (o.s != null) { if (Array.isArray(o.s)) { m.scale.set(...o.s); avg = (o.s[0] + o.s[1] + o.s[2]) / 3; } else { m.scale.setScalar(o.s); avg = o.s; } }
    if (o.r) m.rotation.set(...o.r);
    if (o.ol !== false) m.add(new THREE.Mesh(geo, OL(0.011 / avg)));
    if (o.to) o.to.add(m);
    return m;
  }
  const basicC = {};
  const basic = (c, op) => { const k = c + (op ?? ''); return basicC[k] || (basicC[k] = new THREE.MeshBasicMaterial({ color: c, transparent: op != null, opacity: op == null ? 1 : op })); };
  const shade = (c, k) => { const x = new THREE.Color(c); x.offsetHSL(0, 0, k); return `#${x.getHexString()}`; };
  const shadowMat = new THREE.MeshBasicMaterial({ map: SHADOW, transparent: true, depthWrite: false });
  const blob = (size) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), shadowMat); m.rotation.x = -Math.PI / 2; m.position.y = 0.012; return m; };

  /* ground, hills, grass, flowers, fireflies, snow */
  const GR = 40; const gy = (x, z) => Math.sqrt(GR * GR - x * x - z * z) - GR;
  const ground = mesh(new THREE.SphereGeometry(GR, 72, 36), '#3f8a4a', { p: [0, -GR, 0], ol: false }); scene.add(ground);
  [[-48, -62, 24, 9, '#3b2f6e'], [-8, -75, 30, 12, '#33285f'], [34, -60, 22, 8, '#3d3273'], [62, -30, 20, 7, '#3b2f6e'], [-70, -20, 22, 8, '#33285f'], [20, -95, 40, 16, '#2d2457']].forEach(([x, z, r, h, c]) => { const m = mesh(new THREE.ConeGeometry(r, h, 7), c, { p: [x, h / 2 - 2, z], ol: false }); m.rotation.y = rnd() * 3; scene.add(m); });
  const uTime = { value: 0 };
  const bladeG = new THREE.ConeGeometry(0.02, 0.2, 3); bladeG.translate(0, 0.1, 0);
  const grassM = new THREE.MeshLambertMaterial({ color: 0xffffff });
  grassM.onBeforeCompile = (sh) => { sh.uniforms.uT = uTime; sh.vertexShader = `uniform float uT;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*1.7+instanceMatrix[3].z*1.3;transformed.x+=sin(uT*1.6+ph)*0.35*position.y;transformed.z+=cos(uT*1.2+ph)*0.2*position.y;\n#endif')}`; };
  const NG = mobile() ? 5000 : 9000;
  const grass = new THREE.InstancedMesh(bladeG, grassM, NG);
  { const d = new THREE.Object3D(), gc = ['#3f9a4c', '#5bbf5a', '#2f7a40', '#79cf66', '#4aa852'].map((c) => new THREE.Color(c)); for (let i = 0; i < NG; i++) { const r = Math.sqrt(rnd()) * 11, a = rnd() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; d.position.set(x, gy(x, z) - 0.01, z); d.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5); const s = r < 0.45 ? 0.3 : 0.5 + rnd() * 0.6; d.scale.set(s, s * (0.8 + rnd() * 0.6), s); d.updateMatrix(); grass.setMatrixAt(i, d.matrix); grass.setColorAt(i, gc[Math.floor(rnd() * gc.length)]); } }
  scene.add(grass);
  const flowerGeo = new THREE.SphereGeometry(0.045, 10, 6);
  const flowers = (n, col, emi) => { const m = new THREE.InstancedMesh(flowerGeo, new THREE.MeshLambertMaterial({ color: col, emissive: emi }), n); const d = new THREE.Object3D(); for (let i = 0; i < n; i++) { const r = 0.7 + Math.sqrt(rnd()) * 8, a = rnd() * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; d.position.set(x, gy(x, z) + 0.1 + rnd() * 0.08, z); d.scale.set(1, 0.45, 1); d.rotation.set(rnd() * 0.4, 0, rnd() * 0.4); d.updateMatrix(); m.setMatrixAt(i, d.matrix); } scene.add(m); };
  flowers(190, '#ffd84a', '#4a3300'); flowers(60, '#c9a4ff', '#24124a'); flowers(45, '#ffffff', '#2a2a3a');
  const NF = 90;
  const flyBase = Array.from({ length: NF }, () => [rnd() * 6.28, 0.6 + rnd() * 4.5, 0.2 + rnd() * 1.6, 0.3 + rnd() * 0.7]);
  const fly = pts(NF, (i) => [Math.cos(flyBase[i][0]) * flyBase[i][1], flyBase[i][2], Math.sin(flyBase[i][0]) * flyBase[i][1], '#ffe28a'], 0.16, 1);
  const NS = 700; const snow = pts(NS, () => [(rnd() - 0.5) * 16, rnd() * 9, (rnd() - 0.5) * 14, '#ffffff'], 0.13, 0.9); snow.visible = false; snow.material.blending = THREE.NormalBlending;

  /* ---------------- character ---------------- */
  const eff = () => { const c = { ...cfg }; const s = preview || cfg.season; if (s && SEASON[s]) Object.assign(c, SEASON[s].o); if (sleeping) c.eyes = 'sleepy'; return c; };

  function buildChar(c, opt = {}) {
    const h = c.height, root3 = new THREE.Group(), body = new THREE.Group(); root3.add(body);
    const sway = [];
    const legLen = 0.3 * h, hipY = legLen + 0.07, torsoH = 0.46 * (0.92 + 0.08 * h), torsoTop = hipY - 0.03 + torsoH, headY = torsoTop + 0.34;
    const T = c.top, onePiece = T === 'aodai' || T === 'dress', B = onePiece ? null : c.bottom;
    const pantsCol = T === 'aodai' ? '#fbf7f0' : T === 'dress' ? c.topColor : c.bottomColor, sleeve = c.topColor;
    const longLeg = T === 'aodai' || B === 'pants' || B === 'jeans' || B === 'cargo';
    const shortSleeve = T === 'tee' || T === 'sport' || T === 'dress';
    const legs = [];
    [-1, 1].forEach((sd) => {
      const g = new THREE.Group(); g.position.set(0.095 * sd, hipY, 0); body.add(g);
      const lc = longLeg ? pantsCol : c.skin;
      mesh(capsule(0.072, legLen - 0.06), lc, { p: [0, -legLen / 2 + 0.02, 0], to: g });
      if (B === 'shorts') mesh(capsule(0.088, 0.07), c.bottomColor, { p: [0, -0.04, 0], to: g });
      if (B === 'jeans') { mesh(new THREE.TorusGeometry(0.073, 0.02, 8, 18), shade(c.bottomColor, 0.12), { p: [0, -legLen + 0.075, 0], r: [Math.PI / 2, 0, 0], ol: false, to: g }); mesh(new THREE.BoxGeometry(0.006, legLen - 0.12, 0.006), basic('#e8c27a'), { p: [0.07 * sd, -legLen / 2 + 0.03, 0.01], ol: false, to: g }); }
      if (B === 'cargo') { mesh(new THREE.BoxGeometry(0.03, 0.085, 0.09), shade(c.bottomColor, -0.05), { p: [0.072 * sd, -legLen / 2 + 0.03, 0], to: g }); mesh(new THREE.BoxGeometry(0.032, 0.02, 0.092), shade(c.bottomColor, -0.12), { p: [0.073 * sd, -legLen / 2 + 0.07, 0], ol: false, to: g }); }
      mesh(SPH, c.shoes, { p: [0, -legLen, 0.035], s: [0.085, 0.065, 0.12], to: g });
      mesh(SPH, shade(c.shoes, 0.12), { p: [0, -legLen + 0.03, 0.09], s: [0.05, 0.02, 0.04], ol: false, to: g });
      legs.push(g);
    });
    const upper = new THREE.Group(); body.add(upper);
    if (B === 'skirt') { const sk = mesh(new THREE.CylinderGeometry(0.2, 0.32, 0.27, 28), c.bottomColor, { p: [0, hipY - 0.04, 0], to: upper }); sway.push({ m: sk, ax: 'z', b: 0, a: 0.03, f: 2.2 }); }
    else if (B === 'pleated') { const sk = mesh(new THREE.CylinderGeometry(0.205, 0.33, 0.26, 18), FLAT(c.bottomColor), { p: [0, hipY - 0.035, 0], to: upper }); sway.push({ m: sk, ax: 'z', b: 0, a: 0.03, f: 2.2 }); mesh(new THREE.TorusGeometry(0.205, 0.02, 8, 26), shade(c.bottomColor, -0.1), { p: [0, hipY + 0.09, 0], r: [Math.PI / 2, 0, 0], ol: false, to: upper }); }
    else if (B === 'longskirt') { const L2 = legLen + 0.16; const sk = mesh(new THREE.CylinderGeometry(0.2, 0.28, L2, 28), c.bottomColor, { p: [0, hipY + 0.09 - L2 / 2, 0], to: upper }); sway.push({ m: sk, ax: 'z', b: 0, a: 0.02, f: 1.8 }); mesh(new THREE.TorusGeometry(0.278, 0.018, 8, 30), shade(c.bottomColor, 0.1), { p: [0, hipY + 0.09 - L2 + 0.03, 0], r: [Math.PI / 2, 0, 0], ol: false, to: upper }); }
    else if (T === 'dress') { const sk = mesh(new THREE.CylinderGeometry(0.2, 0.36, 0.34, 28), c.topColor, { p: [0, hipY - 0.07, 0], to: upper }); sway.push({ m: sk, ax: 'z', b: 0, a: 0.03, f: 2 }); mesh(new THREE.TorusGeometry(0.36, 0.022, 8, 30), shade(c.topColor, 0.14), { p: [0, hipY - 0.23, 0], r: [Math.PI / 2, 0, 0], ol: false, to: upper }); }
    else mesh(SPH, pantsCol, { p: [0, hipY + 0.02, 0], s: [0.215, 0.12, 0.185], to: upper });
    mesh(TORSO, c.topColor, { p: [0, hipY - 0.03, 0], s: [1, torsoH / 0.53, 0.92], to: upper });
    if (T === 'overall') {
      mesh(SPH, c.bottomColor, { p: [0, hipY + 0.13, 0.135], s: [0.15, 0.14, 0.07], to: upper });
      mesh(SPH, shade(c.bottomColor, -0.06), { p: [0, hipY + 0.14, 0.19], s: [0.06, 0.045, 0.02], ol: false, to: upper });
      [-1, 1].forEach((sd) => { mesh(capsule(0.022, 0.24), c.bottomColor, { p: [0.09 * sd, hipY + 0.29, 0.16], r: [-0.25, 0, 0], to: upper }); mesh(SPH, '#ffd56b', { p: [0.09 * sd, hipY + 0.2, 0.2], s: 0.022, to: upper }); });
      mesh(new THREE.TorusGeometry(0.1, 0.025, 8, 20), shade(c.topColor, -0.05), { p: [0, torsoTop - 0.02, 0.02], r: [Math.PI / 2 - 0.2, 0, 0], to: upper });
    }
    if (T === 'hoodie') {
      mesh(new THREE.TorusGeometry(0.14, 0.07, 10, 22), c.topColor, { p: [0, torsoTop - 0.04, -0.1], r: [1.0, 0, 0], to: upper });
      mesh(SPH, shade(c.topColor, -0.06), { p: [0, hipY + 0.1, 0.165], s: [0.13, 0.07, 0.04], to: upper });
      [-1, 1].forEach((sd) => { const s = mesh(capsule(0.012, 0.1), '#ffffff', { p: [0.05 * sd, torsoTop - 0.12, 0.175], to: upper }); sway.push({ m: s, ax: 'z', b: 0, a: 0.12, f: 2.6 + sd }); });
    }
    if (T === 'coat') {
      const tail = mesh(new THREE.CylinderGeometry(0.215, 0.3, 0.34, 28, 1, true), c.topColor, { p: [0, hipY - 0.1, 0], ds: true, to: upper }); sway.push({ m: tail, ax: 'x', b: 0, a: 0.025, f: 1.8 });
      mesh(new THREE.TorusGeometry(0.11, 0.04, 8, 20), shade(c.topColor, -0.08), { p: [0, torsoTop - 0.03, 0], r: [Math.PI / 2, 0, 0], to: upper });
      [0, 1, 2].forEach((i) => mesh(SPH, '#3b2a20', { p: [0, hipY + 0.06 + i * 0.1, 0.2], s: 0.02, to: upper }));
      [-1, 1].forEach((sd) => mesh(SPH, shade(c.topColor, -0.07), { p: [0.13 * sd, hipY + 0.06, 0.16], s: [0.05, 0.035, 0.02], ol: false, to: upper }));
    }
    if (T === 'sweater') {
      mesh(new THREE.TorusGeometry(0.2, 0.028, 8, 26), shade(c.topColor, -0.08), { p: [0, hipY, 0], r: [Math.PI / 2, 0, 0], to: upper });
      mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20), shade(c.topColor, -0.08), { p: [0, torsoTop - 0.03, 0], r: [Math.PI / 2, 0, 0], to: upper });
      if (!c.star) mesh(new THREE.TorusGeometry(0.214, 0.018, 8, 26), c.scarfColor, { p: [0, hipY + 0.22, 0], r: [Math.PI / 2, 0, 0], ol: false, to: upper });
    }
    // v95: thêm 8 kiểu áo
    if (T === 'tee' || T === 'sport') {
      mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 20), T === 'sport' ? c.scarfColor : shade(c.topColor, -0.08), { p: [0, torsoTop - 0.025, 0.01], r: [Math.PI / 2 - 0.2, 0, 0], ol: false, to: upper });
      if (T === 'tee') { mesh(SPH, c.scarfColor, { p: [0, hipY + 0.25, 0.192], s: [0.08, 0.08, 0.014], ol: false, to: upper }); mesh(starGeo(0.045, 0.019), basic('#ffffff'), { p: [0, hipY + 0.245, 0.204], ol: false, to: upper }); }
      else { const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.16), jerseyNum('7', '#ffffff')); pl.position.set(0, hipY + 0.22, 0.207); upper.add(pl); [-1, 1].forEach((sd) => mesh(new THREE.BoxGeometry(0.02, torsoH * 0.7, 0.02), c.scarfColor, { p: [0.205 * sd, hipY + torsoH * 0.42, 0], ol: false, to: upper })); }
    }
    if (T === 'shirt') {
      [-1, 1].forEach((sd) => mesh(new THREE.BoxGeometry(0.09, 0.05, 0.02), shade(c.topColor, 0.04), { p: [0.05 * sd, torsoTop - 0.05, 0.135], r: [-0.5, 0.3 * sd, 0.55 * sd], to: upper }));
      mesh(SPH, c.bottomColor, { p: [0, torsoTop - 0.085, 0.165], s: 0.025, to: upper });
      mesh(new THREE.BoxGeometry(0.045, 0.17, 0.015), c.bottomColor, { p: [0, torsoTop - 0.19, 0.198], r: [-0.12, 0, 0], to: upper });
      mesh(new THREE.TorusGeometry(0.205, 0.016, 8, 26), '#3a2a24', { p: [0, hipY + 0.04, 0], r: [Math.PI / 2, 0, 0], ol: false, to: upper });
      mesh(SPH, shade(c.topColor, -0.06), { p: [-0.12, hipY + 0.29, 0.17], s: [0.04, 0.035, 0.012], ol: false, to: upper });
    }
    if (T === 'jacket' || T === 'cardigan') {
      const rib = shade(c.topColor, -0.1);
      mesh(new THREE.TorusGeometry(0.205, 0.028, 8, 26), rib, { p: [0, hipY + 0.01, 0], r: [Math.PI / 2, 0, 0], to: upper });
      mesh(new THREE.BoxGeometry(0.075, torsoH * 0.78, 0.012), T === 'jacket' ? '#f4efe6' : c.scarfColor, { p: [0, hipY + torsoH * 0.42, 0.197], ol: false, to: upper });
      if (T === 'jacket') {
        mesh(new THREE.TorusGeometry(0.11, 0.035, 8, 20), rib, { p: [0, torsoTop - 0.03, 0], r: [Math.PI / 2, 0, 0], to: upper });
        [-1, 1].forEach((sd) => { mesh(new THREE.BoxGeometry(0.006, torsoH * 0.78, 0.006), basic('#d9d9e3'), { p: [0.04 * sd, hipY + torsoH * 0.42, 0.205], ol: false, to: upper }); mesh(new THREE.BoxGeometry(0.06, 0.012, 0.012), rib, { p: [0.12 * sd, hipY + 0.12, 0.18], r: [0, 0, 0.6 * sd], ol: false, to: upper }); });
        mesh(SPH, '#ffd56b', { p: [-0.12, hipY + 0.3, 0.165], s: [0.03, 0.03, 0.01], ol: false, to: upper });
      } else {
        [0, 1, 2, 3].forEach((i) => mesh(SPH, '#f4efe6', { p: [0.052, hipY + 0.06 + i * 0.085, 0.198], s: 0.016, ol: false, to: upper }));
        [-1, 1].forEach((sd) => mesh(new THREE.BoxGeometry(0.075, 0.06, 0.012), rib, { p: [0.12 * sd, hipY + 0.09, 0.175], r: [0, 0.5 * sd, 0], ol: false, to: upper }));
      }
    }
    if (T === 'vest') {
      mesh(new THREE.ConeGeometry(0.075, 0.2, 3), '#ffffff', { p: [0, torsoTop - 0.11, 0.18], r: [Math.PI, 0, 0], s: [1, 1, 0.3], ol: false, to: upper });
      mesh(new THREE.BoxGeometry(0.03, 0.13, 0.012), c.bottomColor === c.topColor ? '#d9534f' : c.bottomColor, { p: [0, torsoTop - 0.13, 0.205], ol: false, to: upper });
      [-1, 1].forEach((sd) => mesh(new THREE.BoxGeometry(0.06, 0.2, 0.016), shade(c.topColor, -0.07), { p: [0.06 * sd, torsoTop - 0.13, 0.19], r: [-0.15, 0.25 * sd, -0.35 * sd], to: upper }));
      [0, 1].forEach((i) => mesh(SPH, '#2a2030', { p: [0, hipY + 0.08 + i * 0.08, 0.2], s: 0.017, ol: false, to: upper }));
      mesh(new THREE.BoxGeometry(0.05, 0.025, 0.01), c.scarfColor, { p: [-0.12, hipY + 0.29, 0.175], r: [0, -0.4, 0], ol: false, to: upper });
      const tail = mesh(new THREE.CylinderGeometry(0.212, 0.25, 0.16, 28, 1, true), c.topColor, { p: [0, hipY - 0.02, 0], ds: true, to: upper }); sway.push({ m: tail, ax: 'x', b: 0, a: 0.015, f: 1.8 });
    }
    if (T === 'raincoat') {
      mesh(new THREE.TorusGeometry(0.15, 0.075, 10, 22), c.topColor, { p: [0, torsoTop - 0.04, -0.1], r: [1.0, 0, 0], to: upper });
      const tail = mesh(new THREE.CylinderGeometry(0.215, 0.32, 0.3, 28, 1, true), c.topColor, { p: [0, hipY - 0.08, 0], ds: true, to: upper }); sway.push({ m: tail, ax: 'x', b: 0, a: 0.02, f: 1.6 });
      [0, 1, 2].forEach((i) => mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.012, 12), '#3b3f58', { p: [0.03, hipY + 0.06 + i * 0.1, 0.2], r: [Math.PI / 2, 0, 0], ol: false, to: upper }));
      mesh(new THREE.BoxGeometry(0.006, torsoH * 0.85, 0.006), basic(shade(c.topColor, -0.2)), { p: [0, hipY + torsoH * 0.42, 0.203], ol: false, to: upper });
    }
    if (T === 'dress') {
      mesh(new THREE.TorusGeometry(0.205, 0.026, 8, 26), c.scarfColor, { p: [0, hipY + 0.12, 0], r: [Math.PI / 2, 0, 0], ol: false, to: upper });
      [-1, 1].forEach((sd) => mesh(SPH, c.scarfColor, { p: [0.06 * sd, hipY + 0.12, -0.215], s: [0.06, 0.04, 0.025], r: [0, 0, 0.4 * sd], to: upper }));
      mesh(new THREE.TorusGeometry(0.1, 0.022, 8, 20), shade(c.topColor, 0.12), { p: [0, torsoTop - 0.02, 0.01], r: [Math.PI / 2 - 0.25, 0, 0], ol: false, to: upper });
    }
    if (T === 'aodai') {
      [1, -1].forEach((sd) => { const pnl = mesh(new THREE.BoxGeometry(0.3, 0.6, 0.02), c.topColor, { p: [0, hipY - 0.26, 0.13 * sd], to: upper }); sway.push({ m: pnl, ax: 'x', b: 0, a: 0.03 * sd, f: 1.7 }); });
      mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.07, 18), '#f2c14e', { p: [0, torsoTop, 0], to: upper });
      [[0.06, 0.18], [-0.05, 0.26], [0.08, 0.32]].forEach(([x, y]) => mesh(SPH, '#f2c14e', { p: [x, hipY + y, 0.2], s: 0.022, ol: false, to: upper }));
    }
    if (c.star) {
      const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.035 : 0.085; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: false }), '#ffd84a', { p: [0, hipY + 0.25, 0.2], ol: false, to: upper });
    }
    const arms = [];
    [-1, 1].forEach((sd) => {
      const g = new THREE.Group(); g.position.set(0.215 * sd, torsoTop - 0.09, 0); g.rotation.z = 0.12 * sd; upper.add(g);
      if (shortSleeve) {
        mesh(capsule(0.05, 0.24), c.skin, { p: [0, -0.15, 0], to: g });
        if (T === 'dress') mesh(SPH, sleeve, { p: [0, -0.04, 0], s: [0.085, 0.08, 0.085], to: g });
        else { mesh(capsule(0.064, 0.06), sleeve, { p: [0, -0.06, 0], to: g }); mesh(new THREE.TorusGeometry(0.064, 0.012, 8, 18), T === 'sport' ? c.scarfColor : shade(sleeve, -0.08), { p: [0, -0.115, 0], r: [Math.PI / 2, 0, 0], ol: false, to: g }); }
      } else {
        mesh(capsule(0.058, 0.24), sleeve, { p: [0, -0.15, 0], to: g });
        mesh(new THREE.TorusGeometry(0.058, 0.014, 8, 18), shade(sleeve, -0.08), { p: [0, -0.255, 0], r: [Math.PI / 2, 0, 0], ol: false, to: g });
      }
      mesh(SPH, c.skin, { p: [0, -0.32, 0], s: 0.064, to: g });
      arms.push(g);
    });
    mesh(capsule(0.06, 0.05), c.skin, { p: [0, torsoTop + 0.03, 0], to: upper });
    const head = new THREE.Group(); head.position.set(0, headY, 0); upper.add(head);
    mesh(SPH, c.skin, { s: [0.42, 0.39, 0.4], to: head });
    [-1, 1].forEach((sd) => mesh(SPH, c.skin, { p: [0.405 * sd, -0.03, 0], s: [0.06, 0.075, 0.05], to: head }));
    const eyes = new THREE.Group(); head.add(eyes);
    [-1, 1].forEach((sd) => {
      const g = new THREE.Group(); g.position.set(0.14 * sd, -0.04, 0.368); g.rotation.y = 0.36 * sd; eyes.add(g);
      const E = c.eyes === 'wink' ? (sd === 1 ? 'smile' : 'round') : c.eyes;
      if (E === 'star' || E === 'heart') {
        mesh(E === 'star' ? starGeo(0.068, 0.03) : heartGeo(0.12), basic(E === 'star' ? '#ffcf3a' : '#ff4f7b'), { p: [0, 0, 0.004], ol: false, to: g });
        mesh(SPH, basic('#ffffff'), { p: [0.018, 0.022, 0.016], s: 0.012, ol: false, to: g });
      } else if (E === 'dot') {
        mesh(SPH, basic('#1a1230'), { s: [0.026, 0.036, 0.014], ol: false, to: g });
        mesh(SPH, basic('#ffffff'), { p: [0.009, 0.012, 0.012], s: 0.008, ol: false, to: g });
      } else if (E === 'round' || E === 'sparkle' || E === 'lashes' || E === 'cool') {
        const big = E === 'sparkle' ? 1.18 : 1;
        mesh(SPH, basic(c.eyeColor), { s: [0.05 * big, 0.07 * big, 0.022], ol: false, to: g });
        mesh(SPH, basic('#120c24'), { p: [0, -0.008, 0.012], s: [0.03 * big, 0.04 * big, 0.014], ol: false, to: g });
        mesh(SPH, basic(shade(c.eyeColor, 0.25)), { p: [0, -0.04 * big, 0.012], s: [0.032 * big, 0.016, 0.01], ol: false, to: g });
        mesh(SPH, basic('#ffffff'), { p: [0.016, 0.026, 0.02], s: 0.016 * big, ol: false, to: g });
        if (E === 'sparkle') mesh(SPH, basic('#ffffff'), { p: [-0.014, -0.02, 0.02], s: 0.009, ol: false, to: g });
        if (E === 'lashes') [0, 1, 2].forEach((i) => mesh(capsule(0.006, 0.03), basic('#1a1230'), { p: [sd * (0.03 + i * 0.016), 0.06 - i * 0.012, 0.012], r: [0, 0, -sd * (0.5 + i * 0.35)], ol: false, to: g }));
        if (E === 'cool') { mesh(new THREE.BoxGeometry(0.13, 0.055, 0.03), c.skin, { p: [0, 0.048, 0.012], r: [0, 0, -0.12 * sd], ol: false, to: g }); mesh(new THREE.BoxGeometry(0.12, 0.011, 0.03), basic('#22183d'), { p: [0, 0.02, 0.022], r: [0, 0, -0.12 * sd], ol: false, to: g }); }
      } else {
        const t = mesh(new THREE.TorusGeometry(0.042, 0.011, 8, 16, Math.PI), basic('#22183d'), { ol: false, to: g });
        if (E === 'sleepy') { t.rotation.z = Math.PI; t.position.y = 0.02; }
      }
      const brow = mesh(new THREE.TorusGeometry(0.04, 0.008, 6, 12, Math.PI * 0.7), basic(shade(c.hairColor, -0.1)), { p: [0, 0.095, 0], r: [0, 0, Math.PI * 0.15], ol: false, to: g });
      brow.visible = c.hair !== 'messy' && c.hair !== 'fluffy';
    });
    // v95: nhiều kiểu miệng
    const MO = c.mouth || 'smile', lip = basic('#7a3040');
    if (MO === 'smile' || MO === 'tongue') mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 12, Math.PI), lip, { p: [0, -0.15, 0.37], r: [0, 0, Math.PI], ol: false, to: head });
    if (MO === 'tongue') mesh(SPH, basic('#ff7a93'), { p: [0.008, -0.178, 0.36], s: [0.018, 0.022, 0.012], ol: false, to: head });
    if (MO === 'grin') { const gm = new THREE.Mesh(new THREE.CircleGeometry(0.045, 18, Math.PI, Math.PI), lip); gm.position.set(0, -0.14, 0.374); head.add(gm); mesh(SPH, basic('#ff8fa3'), { p: [0, -0.168, 0.372], s: [0.024, 0.012, 0.006], ol: false, to: head }); mesh(new THREE.BoxGeometry(0.06, 0.012, 0.004), basic('#ffffff'), { p: [0, -0.146, 0.377], ol: false, to: head }); }
    if (MO === 'o') mesh(SPH, lip, { p: [0, -0.16, 0.366], s: [0.022, 0.03, 0.01], ol: false, to: head });
    if (MO === 'cat') [-1, 1].forEach((sd) => mesh(new THREE.TorusGeometry(0.02, 0.008, 8, 12, Math.PI), lip, { p: [0.02 * sd, -0.15, 0.37], r: [0, 0, Math.PI], ol: false, to: head }));
    if (MO === 'smirk') mesh(new THREE.TorusGeometry(0.032, 0.009, 8, 12, Math.PI * 0.7), lip, { p: [0.025, -0.152, 0.369], r: [0, 0, Math.PI + 0.5], ol: false, to: head });
    if (MO === 'flat') mesh(capsule(0.008, 0.035), lip, { p: [0, -0.155, 0.369], r: [0, 0, Math.PI / 2], ol: false, to: head });
    if (c.freckles) [-1, 1].forEach((sd) => [[0.19, -0.065], [0.225, -0.08], [0.2, -0.095], [0.245, -0.06]].forEach(([x, y]) => mesh(SPH, basic('#b0705a'), { p: [x * sd, y, 0.338], s: 0.0085, ol: false, to: head })));
    if (c.blush) [-1, 1].forEach((sd) => mesh(SPH, basic('#ff8fae', 0.55), { p: [0.23 * sd, -0.11, 0.322], s: [0.06, 0.034, 0.012], r: [0, 0.62 * sd, 0], ol: false, to: head }));
    buildHair(c, head, sway);
    if (c.hat === 'beanie') { mesh(new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), c.hatColor, { p: [0, 0.06, -0.01], s: [0.465, 0.44, 0.46], r: [-0.22, 0, 0], to: head }); mesh(new THREE.TorusGeometry(0.43, 0.05, 10, 30), shade(c.hatColor, -0.08), { p: [0, 0.08, 0], r: [Math.PI / 2 - 0.22, 0, 0], to: head }); const pom = mesh(SPH, '#ffffff', { p: [0, 0.5, -0.1], s: 0.08, to: head }); sway.push({ m: pom, ax: 'z', b: 0, a: 0.06, f: 2 }); }
    if (c.hat === 'nonla') { mesh(new THREE.ConeGeometry(0.68, 0.32, 36), '#ead9a0', { p: [0, 0.5, -0.02], r: [-0.12, 0, 0], to: head }); [0.4, 0.27, 0.15].forEach((r, i) => mesh(new THREE.TorusGeometry(r, 0.006, 6, 40), '#c9b57a', { p: [0, 0.43 + i * 0.065, -0.012 - i * 0.008], r: [Math.PI / 2 - 0.12, 0, 0], ol: false, to: head })); }
    if (c.hat === 'beret') { mesh(SPH, c.hatColor, { p: [0.05, 0.37, -0.03], s: [0.43, 0.11, 0.43], r: [0, 0, -0.25], to: head }); mesh(capsule(0.015, 0.03), c.hatColor, { p: [0, 0.49, -0.03], to: head }); }
    if (c.hat === 'noel') { mesh(new THREE.ConeGeometry(0.36, 0.55, 26), '#d93b3b', { p: [0, 0.52, -0.05], r: [-0.5, 0, 0], to: head }); mesh(new THREE.TorusGeometry(0.38, 0.07, 10, 30), '#ffffff', { p: [0, 0.29, 0], r: [Math.PI / 2 - 0.2, 0, 0], to: head }); mesh(SPH, '#ffffff', { p: [0, 0.76, -0.18], s: 0.075, to: head }); }
    // v95: thêm mũ / phụ kiện đầu
    if (c.hat === 'cap') { mesh(new THREE.SphereGeometry(1, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2), c.hatColor, { p: [0, 0.1, -0.01], s: [0.45, 0.4, 0.45], r: [-0.12, 0, 0], to: head }); mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.035, 26, 1, false, -Math.PI / 2, Math.PI), shade(c.hatColor, -0.08), { p: [0, 0.13, 0.3], s: [1, 1, 1.15], r: [0.38, 0, 0], to: head }); mesh(SPH, shade(c.hatColor, -0.1), { p: [0, 0.5, -0.06], s: 0.03, to: head }); }
    if (c.hat === 'bucket') { mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.24, 28), c.hatColor, { p: [0, 0.36, -0.02], r: [-0.1, 0, 0], to: head }); mesh(new THREE.CylinderGeometry(0.46, 0.6, 0.06, 32), shade(c.hatColor, -0.05), { p: [0, 0.23, 0], r: [-0.1, 0, 0], to: head }); mesh(new THREE.TorusGeometry(0.43, 0.02, 8, 30), shade(c.hatColor, -0.15), { p: [0, 0.27, -0.005], r: [Math.PI / 2 - 0.1, 0, 0], ol: false, to: head }); }
    if (c.hat === 'bow') { const bw = new THREE.Group(); bw.position.set(0.22, 0.4, 0.1); bw.rotation.z = -0.35; bw.scale.setScalar(1.25); head.add(bw); [-1, 1].forEach((sd) => mesh(SPH, c.hatColor, { p: [0.09 * sd, 0, 0], s: [0.1, 0.07, 0.04], r: [0, 0, 0.3 * sd], to: bw })); mesh(SPH, shade(c.hatColor, -0.1), { s: [0.04, 0.045, 0.045], to: bw }); sway.push({ m: bw, ax: 'z', b: -0.35, a: 0.05, f: 2 }); }
    if (c.hat === 'catears') [-1, 1].forEach((sd) => { mesh(new THREE.ConeGeometry(0.12, 0.22, 4), c.hatColor, { p: [0.25 * sd, 0.4, -0.02], r: [0, 0.8, -0.45 * sd], to: head }); mesh(new THREE.ConeGeometry(0.065, 0.13, 4), '#ffb3c6', { p: [0.245 * sd, 0.39, 0.03], r: [0, 0.8, -0.45 * sd], ol: false, to: head }); });
    if (c.hat === 'bunnyears') { mesh(new THREE.TorusGeometry(0.41, 0.022, 8, 30, Math.PI), c.hatColor, { p: [0, 0.05, 0.02], r: [-0.3, 0, 0], to: head }); [-1, 1].forEach((sd) => { const e = new THREE.Group(); e.position.set(0.15 * sd, 0.4, 0); e.rotation.z = -0.25 * sd; head.add(e); mesh(capsule(0.055, 0.26), c.hatColor, { p: [0, 0.16, 0], s: [1, 1, 0.55], to: e }); mesh(capsule(0.03, 0.2), '#ffb3c6', { p: [0, 0.16, 0.025], s: [1, 1, 0.4], ol: false, to: e }); sway.push({ m: e, ax: 'z', b: -0.25 * sd, a: 0.06, f: 1.7 + sd * 0.3 }); }); }
    if (c.hat === 'flowercrown') { mesh(new THREE.TorusGeometry(0.36, 0.018, 8, 30), '#4f8a5b', { p: [0, 0.27, -0.02], r: [Math.PI / 2 - 0.25, 0, 0], ol: false, to: head }); for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; mesh(SPH, ['#ff8fb1', '#ffe08a', '#ffffff', '#c9a4ff'][i % 4], { p: [Math.cos(a) * 0.36, 0.27 + Math.sin(a) * 0.36 * Math.sin(0.25), -0.02 + Math.sin(a) * 0.36 * Math.cos(0.25)], s: 0.04, to: head }); } }
    if (c.hat === 'crown') { const cr = new THREE.Group(); cr.position.set(0, 0.4, -0.04); cr.rotation.x = -0.18; head.add(cr); mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 24, 1, true), '#ffc93a', { ds: true, to: cr }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; mesh(new THREE.ConeGeometry(0.035, 0.09, 6), '#ffc93a', { p: [Math.cos(a) * 0.2, 0.08, Math.sin(a) * 0.2], to: cr }); mesh(SPH, basic(['#ff4f7b', '#5ec8ff', '#7ee08a'][i % 3]), { p: [Math.cos(a) * 0.205, 0, Math.sin(a) * 0.205], s: 0.022, ol: false, to: cr }); } }
    if (c.hat === 'headphones') { mesh(new THREE.TorusGeometry(0.45, 0.03, 8, 30, Math.PI), c.hatColor, { p: [0, 0, -0.02], to: head }); [-1, 1].forEach((sd) => { mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.07, 22), c.hatColor, { p: [0.44 * sd, -0.04, -0.02], r: [0, 0, Math.PI / 2], to: head }); mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 20), '#2a2030', { p: [0.48 * sd, -0.04, -0.02], r: [0, 0, Math.PI / 2], ol: false, to: head }); }); }
    if (c.flower) { const f = new THREE.Group(); f.position.set(0.27, 0.27, 0.2); head.add(f); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; mesh(SPH, '#ff8fb1', { p: [Math.cos(a) * 0.045, Math.sin(a) * 0.045, 0], s: [0.035, 0.035, 0.02], to: f }); } mesh(SPH, '#ffd84a', { s: 0.025, ol: false, to: f }); }
    if (c.glasses) { [-1, 1].forEach((sd) => mesh(new THREE.TorusGeometry(0.075, 0.012, 8, 22), basic('#3a2a24'), { p: [0.14 * sd, -0.04, 0.39], r: [0, 0.3 * sd, 0], ol: false, to: head })); mesh(capsule(0.009, 0.05), basic('#3a2a24'), { p: [0, -0.03, 0.41], r: [0, 0, Math.PI / 2], ol: false, to: head }); }
    if (c.scarf) {
      mesh(new THREE.TorusGeometry(0.15, 0.066, 10, 26), c.scarfColor, { p: [0, torsoTop, 0], r: [Math.PI / 2, 0, 0], to: upper });
      const tailG = new THREE.Group(); tailG.position.set(0.1, torsoTop - 0.03, 0.15); upper.add(tailG);
      mesh(capsule(0.05, 0.17), c.scarfColor, { p: [0, -0.12, 0.02], r: [0.2, 0, 0.15], to: tailG });
      mesh(new THREE.BoxGeometry(0.09, 0.02, 0.03), shade(c.scarfColor, -0.12), { p: [0.012, -0.23, 0.04], r: [0.2, 0, 0.15], ol: false, to: tailG });
      sway.push({ m: tailG, ax: 'z', b: 0, a: 0.09, f: 1.6 }, { m: tailG, ax: 'x', b: 0, a: 0.06, f: 1.1 });
    }
    if (c.bag) { mesh(SPH, '#c98b5a', { p: [0, hipY + 0.24, -0.22], s: [0.17, 0.2, 0.09], to: upper }); mesh(SPH, '#a86c42', { p: [0, hipY + 0.35, -0.235], s: [0.17, 0.09, 0.09], to: upper }); [-1, 1].forEach((sd) => mesh(capsule(0.016, 0.26), '#a86c42', { p: [0.12 * sd, hipY + 0.28, 0.02], r: [0.1, 0, 0], to: upper })); }
    let lantern = null;
    if (c.lantern) {
      lantern = new THREE.Group(); lantern.position.set(0, -0.38, 0.05); arms[1].add(lantern);
      mesh(capsule(0.006, 0.1), basic('#3b2a20'), { p: [0, -0.04, 0], ol: false, to: lantern });
      const on = opt.lanternOn !== false;
      mesh(SPH, on ? basic('#ffd27a') : '#8a6a3a', { p: [0, -0.16, 0], s: [0.07, 0.085, 0.07], to: lantern });
      mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.025, 12), '#5a3a22', { p: [0, -0.08, 0], to: lantern });
      mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.025, 12), '#5a3a22', { p: [0, -0.245, 0], to: lantern });
      if (on) {
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ffb44a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(0, -0.16, 0); s.scale.setScalar(0.75); lantern.add(s);
        if (!opt.noLight) { const pl = new THREE.PointLight(0xffa64a, 0.55, 1.6, 2); pl.position.set(0, -0.16, 0.05); lantern.add(pl); }
      }
      sway.push({ m: lantern, ax: 'x', b: 0, a: 0.12, f: 1.9 });
    }
    root3.add(blob(0.9));
    return { root: root3, body, upper, legs, arms, head, eyes, hipY, lantern, sway, sit: 0, jump: -9, waveUntil: -9 };
  }
  function buildHair(c, head, sway) {
    const col = c.hairColor, H = c.hair;
    mesh(new THREE.SphereGeometry(1, 30, 16, 0, Math.PI * 2, 0, 1.8), col, { s: [0.452, 0.43, 0.442], r: [-0.42, 0, 0], to: head });
    [-1, 1].forEach((sd) => { const lock = mesh(SPH, col, { p: [0.355 * sd, -0.04, 0.13], s: [0.075, 0.19, 0.08], r: [0, 0, 0.12 * sd], to: head }); sway.push({ m: lock, ax: 'z', b: 0.12 * sd, a: 0.04, f: 1.5 + sd * 0.2 }); });
    const bang = (n, w, y) => { for (let i = 0; i < n; i++) { const k = n === 1 ? 0 : (i / (n - 1)) * 2 - 1; mesh(SPH, col, { p: [k * w, y - Math.abs(k) * 0.05, 0.33 - Math.abs(k) * 0.07], s: [0.115, 0.17, 0.08], r: [0.38, 0, -k * 0.4 + (i % 2 ? 0.12 : -0.08)], to: head }); } };
    if (H === 'messy') { bang(5, 0.25, 0.15); [[0, 0.42, -0.02, 0], [0.14, 0.38, -0.1, -0.4], [-0.15, 0.37, -0.12, 0.45], [0, 0.33, -0.28, 0]].forEach(([x, y, z, r]) => mesh(new THREE.ConeGeometry(0.08, 0.2, 10), col, { p: [x, y, z], r: [-0.7, 0, r], to: head })); }
    if (H === 'fluffy') { for (let i = 0; i < 26; i++) { const a = i * 2.4, y = 0.95 - (i / 26) * 1.15, q = Math.sqrt(Math.max(0, 1 - y * y)); const v = new THREE.Vector3(Math.cos(a) * q, y, Math.sin(a) * q); if (v.z > 0.55 && v.y < 0.45) continue; v.multiplyScalar(0.42); mesh(SPH, col, { p: [v.x, v.y, v.z - 0.02], s: 0.12 + ((i * 37) % 5) * 0.008, to: head }); } [-0.2, -0.07, 0.07, 0.2].forEach((x) => mesh(SPH, col, { p: [x, 0.24 - Math.abs(x) * 0.2, 0.3], s: [0.1, 0.12, 0.08], r: [0.5, 0, 0], to: head })); }
    if (H === 'bob' || H === 'long') {
      [-1, 1].forEach((sd) => mesh(SPH, col, { p: [0.34 * sd, -0.12, -0.02], s: [0.13, 0.27, 0.3], to: head }));
      mesh(SPH, col, { p: [0, -0.08, -0.2], s: [0.4, 0.32, 0.25], to: head });
      mesh(SPH, col, { p: [0, 0.2, 0.29], s: [0.34, 0.11, 0.1], r: [0.45, 0, 0], to: head });
      if (H === 'long') { const g = new THREE.Group(); g.position.set(0, -0.12, -0.22); head.add(g); mesh(SPH, col, { p: [0, -0.34, 0], s: [0.33, 0.52, 0.14], to: g }); sway.push({ m: g, ax: 'x', b: 0, a: 0.05, f: 1.3 }, { m: g, ax: 'z', b: 0, a: 0.03, f: 1.7 }); }
    }
    if (H === 'twin') { bang(3, 0.17, 0.2); [-1, 1].forEach((sd) => { const g = new THREE.Group(); g.position.set(0.42 * sd, -0.02, -0.12); head.add(g); mesh(SPH, col, { p: [0.04 * sd, -0.2, 0], s: [0.11, 0.24, 0.11], r: [0, 0, -0.3 * sd], to: g }); mesh(SPH, c.scarfColor, { s: 0.045, to: g }); sway.push({ m: g, ax: 'z', b: 0, a: 0.12, f: 2.1 + sd * 0.3 }); }); }
    if (H === 'bun') { bang(3, 0.17, 0.2); mesh(SPH, col, { p: [0, 0.44, -0.14], s: 0.15, to: head }); mesh(new THREE.TorusGeometry(0.1, 0.02, 8, 20), c.scarfColor, { p: [0, 0.35, -0.1], r: [Math.PI / 2 + 0.4, 0, 0], ol: false, to: head }); }
  }
  function buildPet(type, days) {
    const g = new THREE.Group(); if (type === 'none') return { g, type };
    const stage = days < 5 ? 0 : days < 15 ? 1 : 2, s = stage === 1 ? 0.72 : 1;
    const inner = new THREE.Group(); g.add(inner); inner.scale.setScalar(s);
    if (type !== 'fish' || stage === 0) g.add(blob(0.42));
    if (stage === 0) { mesh(SPH, '#fff7e8', { p: [0, 0.13, 0], s: [0.1, 0.13, 0.1], to: inner }); [[0.05, 0.17, 0.07], [-0.06, 0.1, 0.07], [0.02, 0.07, 0.09]].forEach((p) => mesh(SPH, basic(type === 'fish' ? '#6ec6ff' : type === 'cat' ? '#f2a65a' : '#ffb35a'), { p, s: [0.022, 0.022, 0.01], ol: false, to: inner })); return { g, type, stage, inner }; }
    const eye = (x, y, z) => { mesh(SPH, basic('#1a1230'), { p: [x, y, z], s: 0.018, ol: false, to: inner }); mesh(SPH, basic('#fff'), { p: [x + 0.006, y + 0.007, z + 0.012], s: 0.006, ol: false, to: inner }); };
    if (type === 'bunny') { mesh(SPH, '#f7f4ff', { p: [0, 0.11, 0], s: [0.13, 0.11, 0.15], to: inner }); mesh(SPH, '#f7f4ff', { p: [0, 0.24, 0.09], s: 0.1, to: inner }); [-1, 1].forEach((sd) => { mesh(capsule(0.028, 0.12), '#f7f4ff', { p: [0.045 * sd, 0.37, 0.06], r: [0, 0, -0.15 * sd], to: inner }); mesh(SPH, '#ffb35a', { p: [0.056 * sd, 0.46, 0.06], s: 0.032, to: inner }); mesh(SPH, basic('#ffb3c6', 0.7), { p: [0.06 * sd, 0.22, 0.17], s: [0.02, 0.012, 0.005], ol: false, to: inner }); }); eye(0.045, 0.26, 0.18); eye(-0.045, 0.26, 0.18); mesh(SPH, '#f7f4ff', { p: [0, 0.12, -0.15], s: 0.04, to: inner }); }
    if (type === 'cat') { mesh(SPH, '#f2a65a', { p: [0, 0.1, 0], s: [0.11, 0.1, 0.16], to: inner }); mesh(SPH, '#f2a65a', { p: [0, 0.22, 0.1], s: 0.1, to: inner }); [-1, 1].forEach((sd) => mesh(new THREE.ConeGeometry(0.04, 0.07, 4), '#f2a65a', { p: [0.06 * sd, 0.32, 0.1], r: [0, 0, -0.3 * sd], to: inner })); const tail = mesh(capsule(0.022, 0.18), '#e08c3a', { p: [0, 0.2, -0.17], r: [-0.5, 0, 0], to: inner }); tail.userData.wag = 1; eye(0.04, 0.24, 0.19); eye(-0.04, 0.24, 0.19); }
    if (type === 'chick') { mesh(SPH, '#ffd84d', { p: [0, 0.12, 0], s: [0.12, 0.12, 0.12], to: inner }); mesh(new THREE.ConeGeometry(0.025, 0.05, 8), '#ff9a3c', { p: [0, 0.14, 0.13], r: [Math.PI / 2, 0, 0], to: inner }); [-1, 1].forEach((sd) => mesh(SPH, '#ffcb2e', { p: [0.11 * sd, 0.12, 0], s: [0.03, 0.06, 0.07], to: inner })); mesh(SPH, '#ffd84d', { p: [0, 0.255, 0], s: [0.025, 0.04, 0.025], to: inner }); eye(0.045, 0.17, 0.1); eye(-0.045, 0.17, 0.1); }
    if (type === 'fish') { mesh(SPH, '#6ec6ff', { p: [0, 0, 0], s: [0.07, 0.06, 0.12], to: inner }); mesh(new THREE.ConeGeometry(0.06, 0.09, 4), '#ffd84d', { p: [0, 0, -0.15], r: [-Math.PI / 2, 0, 0], to: inner }); mesh(SPH, '#ffd84d', { p: [0, 0.06, 0], s: [0.01, 0.03, 0.04], to: inner }); eye(0.04, 0.015, 0.08); eye(-0.04, 0.015, 0.08); const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#7fd8ff', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); gl.scale.setScalar(0.5); inner.add(gl); }
    return { g, type, stage, inner };
  }

  let rig = null, pet = null, friends = [];
  const petDays = () => Math.max(visitDays, progress?.activeDays || 0);
  function disposeTree(o) { o.traverse((n) => { if (n.isMesh && n.geometry && !n.geometry.parameters?.keep) { /* hình học dùng chung, không xoá */ } }); }
  function rebuild() {
    const keep = rig ? { sit: rig.sit } : null;
    if (rig) { scene.remove(rig.root); disposeTree(rig.root); }
    rig = buildChar(eff()); if (keep) Object.assign(rig, keep); scene.add(rig.root);
    if (pet) scene.remove(pet.g);
    pet = buildPet(cfg.pet, petDays()); pet.g.position.set(0.52, gy(0.52, 0.3), 0.3); pet.g.rotation.y = -0.5; scene.add(pet.g);
    const s = preview || cfg.season; snow.visible = sky === 'snow' || s === 'noel';
  }

  /* hàng xóm cùng ngắm sao */
  function labelSprite(txt, on) {
    const c = document.createElement('canvas'); c.width = 320; c.height = 72; const g = c.getContext('2d'); g.font = '700 30px "Baloo 2", "Be Vietnam Pro", sans-serif';
    const w = Math.min(300, g.measureText(txt).width + 50); const x = (320 - w) / 2;
    g.fillStyle = 'rgba(20,16,50,.78)'; g.beginPath(); g.moveTo(x + 22, 10); g.arcTo(x + w, 10, x + w, 62, 26); g.arcTo(x + w, 62, x, 62, 26); g.arcTo(x, 62, x, 10, 26); g.arcTo(x, 10, x + w, 10, 26); g.fill();
    g.fillStyle = on ? '#ffcf6e' : '#7d779e'; g.beginPath(); g.arc(x + 22, 36, 7, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, x + 36, 47, w - 46);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); s.scale.set(0.9, 0.2, 1); return s;
  }
  const isOnline = (n) => Date.now() - Date.parse(n.seen_at) < 10 * 60 * 1000;
  function setFriends(on) {
    friends.forEach((f) => scene.remove(f.root)); friends = []; friendsOn = on;
    if (!on) return;
    const xs = [-0.85, 0.85, 1.7];
    neighbors.slice(0, 3).forEach((nb, i) => {
      const c = { ...DEF, ...(nb.cfg || {}) }; c.eyes = c.eyes || 'round';
      const r = buildChar(c, { lanternOn: isOnline(nb), noLight: i > 0 }); r.root.position.set(xs[i], 0, -0.05); r.root.rotation.y = -xs[i] * 0.08; r.sit = 1; r.phase = xs[i] * 3; scene.add(r.root);
      const l = labelSprite(nb.name || 'Cư dân', isOnline(nb)); l.position.set(0, 1.82, 0); r.root.add(l); friends.push(r);
    });
  }

  /* zzz, đèn trời, sao băng */
  const zTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.font = '800 50px "Baloo 2", sans-serif'; g.fillStyle = '#fff'; g.fillText('z', 16, 48); return new THREE.CanvasTexture(c); })();
  const zz = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return s; });
  let skyLanterns = [];
  function releaseLantern() { const g = new THREE.Group(); mesh(SPH, basic('#ffb35a'), { s: [0.09, 0.12, 0.09], ol: false, to: g }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: GLOW, color: '#ff9a3c', transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(0.8); g.add(s); g.position.set(0.2, 1.1, 0.2); scene.add(g); skyLanterns.push({ g, t: 0, dx: (Math.random() - 0.5) * 0.25 }); blip(660, 0.5, 0.05, 'triangle'); }
  const streakTex = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 16; const g = c.getContext('2d'); const r = g.createLinearGradient(0, 0, 256, 0); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.85, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = r; g.fillRect(0, 6, 256, 4); return new THREE.CanvasTexture(c); })();
  const shoot = new THREE.Sprite(new THREE.SpriteMaterial({ map: streakTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); shoot.scale.set(16, 1, 1); shoot.visible = false; scene.add(shoot);
  let shootT = -1, nextShoot = 4;

  const SKY = {
    night: { t: '#0a0a2a', m: '#2a2366', b: '#6d4a98', fog: '#3a2c6e', st: 1, mw: 1, hemi: [0x9aa6ff, 0.8], moon: 0.9, gr: '#3f8a4a' },
    dawn: { t: '#2c3d7a', m: '#e58aa6', b: '#ffd5a6', fog: '#d79aa8', st: 0.18, mw: 0, hemi: [0xffd9e0, 1.05], moon: 0.6, gr: '#4f9a50' },
    sunset: { t: '#1e2352', m: '#b2497a', b: '#ffb067', fog: '#a0507a', st: 0.45, mw: 0.2, hemi: [0xffb6a0, 0.95], moon: 0.7, gr: '#468f48' },
    snow: { t: '#16223e', m: '#3d5888', b: '#a3b9d9', fog: '#4f6a99', st: 0.6, mw: 0.3, hemi: [0xcfe0ff, 1], moon: 0.9, gr: '#d9e6f5' },
  };
  function applySky() {
    const s = SKY[sky]; skyU.top.value.set(s.t); skyU.mid.value.set(s.m); skyU.bot.value.set(s.b); scene.fog.color.set(s.fog);
    stars1.material.opacity = 0.9 * s.st; stars2.material.opacity = 0.9 * s.st; milky.material.opacity = 0.6 * s.mw; nebula.children.forEach((n) => { n.visible = s.mw > 0; });
    hemi.color.setHex(s.hemi[0]); hemi.intensity = s.hemi[1]; moonL.intensity = s.moon; ground.material.color.set(s.gr); rebuild();
  }

  /* layout: chừa chỗ cho bảng điều khiển */
  let W = 1, H = 1;
  function layout() {
    W = host.clientWidth || innerWidth; H = host.clientHeight || innerHeight;
    renderer.setSize(W, H, false); composer?.setSize(W, H);
    camera.fov = mobile() ? 40 : 32;
    if (panel.hidden) { camera.aspect = W / H; camera.clearViewOffset(); }
    else if (!mobile()) { const P = 396; camera.aspect = (W + P) / H; camera.setViewOffset(W + P, H, P, 0, W, H); }
    else { const S = Math.min(panel.offsetHeight, H * 0.48) * 0.85; camera.aspect = W / (H + S); camera.setViewOffset(W, H + S, 0, S, W, H); }
    camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(() => layout()); ro.observe(host);

  let tw = null;
  const clock = new THREE.Clock();
  const camTo = (pos, tg, dur = 1.4) => { tw = { p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...tg), s: clock.getElapsedTime(), d: dur }; };

  /* chạm nhân vật */
  const ray = new THREE.Raycaster(), mv = new THREE.Vector2(); let down = null;
  const onDown = (e) => { down = [e.clientX, e.clientY]; };
  const onUp = (e) => {
    if (!down) return; const d = Math.hypot(e.clientX - down[0], e.clientY - down[1]); down = null; if (d > 6) return;
    const r = canvas.getBoundingClientRect(); mv.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(mv, camera);
    const t = clock.getElapsedTime();
    if (ray.intersectObject(rig.root, true).length) { if (sleeping) { wake(); return; } rig.waveUntil = t + 1.8; rig.jump = t; blip(880, 0.15, 0.05); later(() => blip(1100, 0.15, 0.04), 90); }
    else if (pet && ray.intersectObject(pet.g, true).length) { pet.jump = t; blip(1500, 0.12, 0.05); }
  };
  canvas.addEventListener('pointerdown', onDown); canvas.addEventListener('pointerup', onUp);

  /* animation */
  let last = 0, raf = 0;
  const damp = (a, b, k, dt) => a + (b - a) * Math.min(1, k * dt);
  function animRig(r, t, dt, p) {
    r.sit = damp(r.sit, p.sit ? 1 : 0, 6, dt);
    r.legs.forEach((l) => { l.rotation.x = -1.45 * r.sit; });
    let y = -(r.hipY - 0.1) * r.sit;
    const jt = t - r.jump; if (jt >= 0 && jt < 0.5) y += Math.sin((jt / 0.5) * Math.PI) * 0.18;
    if (p.cheer) y += Math.abs(Math.sin(t * 7)) * 0.12 * (1 - r.sit);
    r.body.position.y = y;
    const ph = r.phase || 0;
    r.upper.scale.y = 1 + Math.sin(t * 2.2 + ph) * 0.012;
    r.head.rotation.z = Math.sin(t * 1.1 + ph) * 0.05;
    r.head.rotation.x = damp(r.head.rotation.x, p.sleep ? 0.32 : (r.sit > 0.5 ? -0.18 : 0), 4, dt);
    const waving = t < r.waveUntil || p.wave, sw = Math.sin(t * 1.8 + ph) * 0.05, L = r.arms[0], Rr = r.arms[1];
    let lz = -0.12 - sw, lx = -0.55 * r.sit, rz = 0.12 + sw, rx = -0.55 * r.sit;
    if (r.sit > 0.5 && !waving) { lz = -0.3; rz = 0.3; }
    if (waving) { lz = -2.5 + Math.sin(t * 14) * 0.35; lx = 0; }
    if (p.cheer) { lz = -2.7 + Math.sin(t * 7) * 0.15; rz = 2.7 - Math.sin(t * 7) * 0.15; lx = rx = 0; }
    L.rotation.z = damp(L.rotation.z, lz, 10, dt); L.rotation.x = damp(L.rotation.x, lx, 8, dt);
    Rr.rotation.z = damp(Rr.rotation.z, rz, 10, dt); Rr.rotation.x = damp(Rr.rotation.x, rx, 8, dt);
    r.eyes.scale.y = ((t + ph) % 3.6) < 0.12 ? 0.15 : 1;
    r.sway.forEach((s, i) => { s.m.rotation[s.ax] = s.b + Math.sin(t * s.f + i + ph) * s.a; });
  }
  function tick() {
    if (dead) return; raf = requestAnimationFrame(tick);
    const t = clock.getElapsedTime(), dt = Math.min(0.05, t - last); last = t; uTime.value = t;
    if (tw) { const k = Math.min(1, (t - tw.s) / tw.d), e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; camera.position.lerpVectors(tw.p0, tw.p1, e); controls.target.lerpVectors(tw.t0, tw.t1, e); if (k >= 1) tw = null; }
    controls.update();
    animRig(rig, t, dt, { sit: pose === 'sit' || sleeping || friendsOn || welcomeOn === 'sit', wave: pose === 'wave', cheer: pose === 'cheer' || welcomeOn === 'cheer', sleep: sleeping });
    friends.forEach((f) => animRig(f, t, dt, { sit: true }));
    if (pet && pet.inner) {
      const pg = pet.g, jt = t - (pet.jump || -9); let py = gy(0.52, 0.3);
      if (pet.type === 'fish' && pet.stage) { pg.position.set(0.55 + Math.cos(t * 0.8) * 0.12, 1.0 + Math.sin(t * 2) * 0.06, 0.25 + Math.sin(t * 0.8) * 0.12); pg.rotation.y = -t * 0.8 + Math.PI / 2; }
      else {
        if (pet.stage === 0) pet.inner.rotation.z = Math.sin(t * 6) * 0.08 * (Math.sin(t * 0.9) > 0.6 ? 1 : 0.15);
        else py += Math.abs(Math.sin(t * 3.2)) * 0.05 * (sleeping ? 0 : 1);
        if (jt < 0.5) py += Math.sin((jt / 0.5) * Math.PI) * 0.2;
        pg.position.y = py;
      }
    }
    const fp = fly.geometry.attributes.position;
    for (let i = 0; i < NF; i++) { const [a, r, h, s] = flyBase[i]; const aa = a + t * s * 0.15; fp.setXYZ(i, Math.cos(aa) * r + Math.sin(t * s + i) * 0.2, h + Math.sin(t * s * 1.3 + i) * 0.15, Math.sin(aa) * r); }
    fp.needsUpdate = true;
    fly.material.opacity = 0.65 + Math.sin(t * 2.3) * 0.3; stars2.material.opacity = SKY[sky].st * (0.6 + Math.sin(t * 1.7) * 0.35);
    if (snow.visible) { const sp = snow.geometry.attributes.position; for (let i = 0; i < NS; i++) { let y = sp.getY(i) - dt * (0.35 + (i % 7) * 0.06); if (y < 0) y = 9; sp.setY(i, y); sp.setX(i, sp.getX(i) + Math.sin(t + i) * dt * 0.1); } sp.needsUpdate = true; }
    zz.forEach((s, i) => { s.visible = sleeping; if (sleeping) { const k = (t * 0.5 + i / 3) % 1; s.position.set(0.25 + k * 0.35, rig.body.position.y + rig.hipY + 1.0 + k * 0.6, 0.1); s.scale.setScalar(0.12 + k * 0.12); s.material.opacity = 1 - k; } });
    skyLanterns = skyLanterns.filter((l) => { l.t += dt; l.g.position.y += dt * 0.35; l.g.position.x += l.dx * dt + Math.sin(l.t * 1.3) * 0.002; l.g.position.z -= dt * 0.15; if (l.t > 16) { scene.remove(l.g); return false; } return true; });
    if (SKY[sky].st > 0.3) {
      if (shootT < 0 && t > nextShoot) { shootT = 0; const a = Math.random() * Math.PI * 2; shoot.userData = { p: new THREE.Vector3(Math.cos(a) * 60, 55 + Math.random() * 25, -80 + Math.sin(a) * 20), v: new THREE.Vector3(-30 - Math.random() * 20, -14, 10) }; shoot.material.rotation = Math.atan2(-14, -40) + Math.PI; shoot.visible = true; }
      if (shootT >= 0) { shootT += dt; shoot.position.copy(shoot.userData.p).addScaledVector(shoot.userData.v, shootT); shoot.material.opacity = Math.sin(Math.min(1, shootT / 1.1) * Math.PI); if (shootT > 1.1) { shootT = -1; shoot.visible = false; nextShoot = t + 6 + Math.random() * 8; } }
    }
    if (composer) composer.render(); else renderer.render(scene, camera);
  }

  /* ---------------- UI ---------------- */
  const isLocked = (k, v, p) => p && !unlocked.includes(`${k}:${v}`);
  const chips = (k, lab, list, note = '') => `<div class="field"><div class="lab">${lab}<small>${note}</small></div><div class="chips">${list.map(([v, l, p]) => `<button class="chip ${String(cfg[k]) === String(v) ? 'on' : ''} ${isLocked(k, v, p) ? 'locked' : ''}" data-k="${k}" data-v="${v}" ${p ? `data-p="${p}"` : ''}>${l}${isLocked(k, v, p) ? `<span class="pr">★${p}</span>` : ''}</button>`).join('')}</div></div>`;
  const sws = (k, lab) => `<div class="field"><div class="lab">${lab}</div><div class="sw">${OPT[k].map((c) => `<button aria-label="${c}" class="${cfg[k] === c ? 'on' : ''}" style="background:${c}" data-k="${k}" data-v="${c}"></button>`).join('')}</div></div>`;
  const togs = () => `<div class="field"><div class="lab">Đồ mang theo<small>chọn nhiều</small></div><div class="chips">${TOG.map(([k, l, p]) => `<button class="chip ${cfg[k] ? 'on' : ''} ${isLocked('acc', k, p) ? 'locked' : ''}" data-t="${k}" ${p ? `data-p="${p}"` : ''}>${l}${isLocked('acc', k, p) ? `<span class="pr">★${p}</span>` : ''}</button>`).join('')}</div></div>`;
  // v95
  const faceUI = () => chips('eyes', 'Đôi mắt', OPT.eyes) + sws('eyeColor', 'Màu mắt') + chips('mouth', 'Khuôn miệng', OPT.mouth) + `<div class="field"><div class="chips"><button class="chip ${cfg.blush ? 'on' : ''}" data-t="blush">Má hồng</button><button class="chip ${cfg.freckles ? 'on' : ''}" data-t="freckles">Tàn nhang</button></div></div>`;
  const looksUI = () => `<div class="field"><div class="lab">Bộ phối sẵn<small>chạm để mặc cả bộ</small></div><div class="chips">${LOOKS.map(([n], i) => `<button class="chip" data-look="${i}">${n}</button>`).join('')}</div></div>`;
  const outfitUI = () => chips('top', 'Áo', OPT.top) + sws('topColor', cfg.top === 'dress' ? 'Màu đầm' : 'Màu áo') + (cfg.top === 'dress' || cfg.top === 'aodai' ? '<p class="muted" style="margin:-4px 0 12px">Đầm liền đã gồm phần váy, không cần chọn quần.</p>' : chips('bottom', 'Quần / váy', OPT.bottom) + sws('bottomColor', 'Màu quần / váy'));
  const STEPS = [
    ['Dáng & làn da', 'Chọn chiều cao và màu da cho cư dân mới.', () => chips('height', 'Chiều cao', OPT.height) + sws('skin', 'Làn da') + sws('shoes', 'Đôi giày')],
    ['Mái tóc', 'Kiểu tóc làm nên cá tính đầu tiên.', () => chips('hair', 'Kiểu tóc', OPT.hair) + sws('hairColor', 'Màu tóc')],
    ['Gương mặt', 'Ánh mắt, khuôn miệng và má hồng.', faceUI],
    ['Trang phục', 'Chọn một bộ phối sẵn hoặc tự phối áo và quần.', () => looksUI() + outfitUI()],
    ['Phụ kiện', 'Mũ, khăn và chiếc đèn lồng để đi dạo đêm.', () => chips('hat', 'Mũ / phụ kiện đầu', OPT.hat) + (HAT_COLORED.includes(cfg.hat) ? sws('hatColor', 'Màu mũ') : '') + togs() + (cfg.scarf || ['tee', 'sport', 'dress', 'vest', 'cardigan'].includes(cfg.top) ? sws('scarfColor', 'Màu khăn / điểm nhấn') : '')],
    ['Bạn đồng hành', 'Người bạn nhỏ sẽ lớn lên cùng những ngày bạn ghé Knoworld.', () => `${chips('pet', 'Chọn bạn', OPT.pet, 'bắt đầu từ trứng')}<div class="card muted">Bạn đồng hành nở từ trứng sau 5 ngày ghé Knoworld và lớn hẳn sau 15 ngày. Không bao giờ bị phạt hay biến mất.</div>`],
    ['Đặt tên', 'Tên này hiện trên thẻ cư dân và khi bạn ngắm sao cùng người khác.', () => `<div class="field"><input type="text" id="kwchName" maxlength="24" placeholder="Ví dụ: Sao Nhỏ" value="${esc(cfg.name)}" autocomplete="off"></div><div class="field"><div class="lab">Gợi ý</div><div class="chips">${['Sao Nhỏ', 'Mây Hồng', 'Đom Đóm', 'Bé Trăng', 'Cỏ May'].map((n) => `<button class="chip" data-name="${n}">${n}</button>`).join('')}</div></div>`],
  ];
  const petName = () => (OPT.pet.find((p) => p[0] === cfg.pet) || [null, 'Không'])[1];
  const residentLabel = () => (resident ? `#${String(resident).padStart(4, '0')}` : 'mới');
  function petInfo() {
    const d = petDays(), stg = d < 5 ? 0 : d < 15 ? 1 : 2, names = ['Trứng', 'Bé con', 'Trưởng thành'];
    return `<div class="row"><span>${cfg.pet === 'none' ? 'Chưa có bạn đồng hành' : `${esc(petName())} · <b>${names[stg]}</b>`}</span><span class="muted">${d} ngày đã ghé</span></div><div class="bar"><i style="width:${Math.min(100, (d / 15) * 100)}%"></i></div><div class="stage"><span>Trứng</span><span>5 ngày · <b>nở</b></span><span>15 ngày · <b>lớn</b></span></div>`;
  }
  function missionRow(m) {
    const p = progress;
    if (!m.daily && (!p || !p.available)) return '';
    const done = m.daily ? claimed.daily === today : !!claimed[m.id];
    const ok = m.daily ? true : m.ok(p);
    const pr = m.prog && p ? m.prog(p) : null;
    let btn;
    if (done) btn = `<button class="mini" disabled>Đã nhận</button>`;
    else if (ok) btn = `<button class="mini gold" data-miss="${m.id}">+${m.r} ★</button>`;
    else btn = m.href ? `<a class="mini" href="${m.href}">Đi làm${pr ? ` · ${pr[0]}/${pr[1]}` : ''}</a>` : `<span class="muted">${pr ? `${pr[0]}/${pr[1]}` : ''}</span>`;
    return `<div class="row"><span>${m.t}</span>${btn}</div>`;
  }
  const HOME = {
    wardrobe: () => `<div class="field"><div class="lab">Bộ đồ đã lưu<small>chạm để mặc</small></div><div class="slots">${slots.map((s, i) => `<div class="slot"><b>${esc(s.n)}</b><div class="pal">${[s.c.topColor, s.c.bottomColor, s.c.scarf ? s.c.scarfColor : s.c.hatColor].map((c) => `<i style="background:${c}"></i>`).join('')}</div><button class="mini gold" data-wear="${i}">Mặc</button><button class="mini" data-keep="${i}">Lưu đồ đang mặc</button></div>`).join('')}</div></div>`
      + looksUI() + outfitUI() + chips('hat', 'Mũ / phụ kiện đầu', OPT.hat) + (HAT_COLORED.includes(cfg.hat) ? sws('hatColor', 'Màu mũ') : '') + togs() + (cfg.scarf || ['tee', 'sport', 'dress', 'vest', 'cardigan'].includes(cfg.top) ? sws('scarfColor', 'Màu khăn / điểm nhấn') : '') + sws('hairColor', 'Đổi màu tóc')
      + `<details class="field kwch-face"><summary class="lab">Đổi gương mặt</summary>${faceUI()}</details>`
      + `<div class="field"><button class="btn b2 wide" data-act="recreate">Mở lại trình tạo nhân vật</button></div>`,
    photo: () => `<div class="field"><div class="lab">Bầu trời</div><div class="chips">${[['night', 'Đêm sao'], ['dawn', 'Bình minh'], ['sunset', 'Hoàng hôn'], ['snow', 'Đêm tuyết']].map(([k, l]) => `<button class="chip ${sky === k ? 'on' : ''}" data-sky="${k}">${l}</button>`).join('')}</div></div>
      <div class="field"><div class="lab">Tư thế</div><div class="chips">${[['stand', 'Đứng'], ['wave', 'Vẫy tay'], ['sit', 'Ngồi ngắm sao'], ['cheer', 'Ăn mừng']].map(([k, l]) => `<button class="chip ${pose === k ? 'on' : ''}" data-pose="${k}">${l}</button>`).join('')}</div></div>
      <div class="field"><button class="btn b1 wide" data-act="photo">Chụp thẻ cư dân</button><p class="muted">Kéo để chọn góc máy trước khi chụp.</p></div>`,
    care: () => `<div class="card"><div class="row"><div><div class="muted">Sao đang có</div><div class="big gold">★ ${sao}</div></div><div style="text-align:right"><div class="muted">Streak</div><div class="big">${progress?.available ? `${progress.streak.current} ngày` : '–'}</div></div></div></div>
      <div class="card"><div class="lab">Bạn đồng hành lớn lên</div><div>${petInfo()}</div></div>
      <div class="card"><div class="lab">Tâm trạng</div><p class="muted" style="margin:0 0 10px">${sleeping ? 'Nhân vật ngủ gật chờ bạn dưới trăng. Chạm vào nhân vật để đánh thức.' : 'Nhân vật đang vui. Vắng nhà từ 3 ngày, nhân vật sẽ ngồi ngủ gật chờ bạn, không mất gì cả.'}</p>${sleeping ? '<button class="mini gold" data-act="wake">Đánh thức</button>' : ''}</div>
      <div class="card"><div class="lab">Nhiệm vụ khám phá<small>nhận Sao</small></div>${MISS.map(missionRow).join('')}${progress && !progress.available ? '<p class="muted" style="margin:8px 0 0">Nhiệm vụ khám phá sẽ hiện khi tiến độ học trên Knoworld được bật.</p>' : ''}</div>
      <div class="card"><div class="lab">Cửa hàng</div>${SHOP.map(([k, v, l, p]) => { const own = unlocked.includes(`${k}:${v}`); return `<div class="row"><span>${l}</span><button class="mini ${own ? '' : 'gold'}" data-buy="${k}:${v}" data-p="${p}" ${own ? 'disabled' : ''}>${own ? 'Đã có' : `★ ${p}`}</button></div>`; }).join('')}</div>`,
    season: () => Object.entries(SEASON).map(([id, s]) => {
      const stt = seasonStatus(s, today), own = owned.includes(id), wear = cfg.season === id, pv = preview === id;
      return `<div class="card season"><div class="ic" style="background:${s.ic}">${STAR_SVG}</div><div><b>${s.t}</b><div class="muted">${s.d}</div><span class="tag ${stt.open ? 'open' : ''}">${own && !stt.open ? 'Đã sưu tầm' : stt.label}</span></div><div class="acts">
        ${own ? `<button class="mini ${wear ? '' : 'gold'}" data-wearseason="${id}">${wear ? 'Cởi ra' : 'Mặc'}</button>` : stt.open ? `<button class="mini gold" data-claim="${id}">Nhận</button>` : ''}
        ${!own ? `<button class="mini ${pv ? 'gold' : ''}" data-try="${id}">${pv ? 'Thôi thử' : 'Thử'}</button>` : ''}</div></div>`;
    }).join('') + '<p class="muted" style="margin-top:12px">Mỗi món chỉ nhận được trong dịp lễ đó, sau này thành đồ sưu tầm. Ngoài dịp lễ chỉ có thể thử.</p>',
    friends: () => `<div class="card"><div class="lab">Cư dân ngồi cạnh bạn<small>${neighbors.filter(isOnline).length + 1} đang online</small></div>
      <div class="mem"><i class="dot on"></i><b>${esc(cfg.name || 'Bạn')}</b><span class="muted">đang ngắm sao</span></div>
      ${neighbors.length ? neighbors.slice(0, 3).map((n) => `<div class="mem"><i class="dot ${isOnline(n) ? 'on' : ''}"></i><span>${esc(n.name)}</span><span class="muted">${isOnline(n) ? 'đèn lồng đang sáng' : `ghé ${ago(n.seen_at)}`}</span></div>`).join('') : '<p class="muted" style="margin:8px 0 0">Chưa có cư dân nào khác. Rủ bạn cùng lớp vào My Characters tạo nhân vật để ngồi ngắm sao cùng nhau.</p>'}</div>
      <div class="field"><button class="btn b1 wide" data-act="lantern">Thả đèn trời</button><p class="muted">Ai online thì đèn lồng sáng. Thỉnh thoảng có sao băng bay ngang.</p></div>`,
  };
  const ago = (s) => { const m = Math.round((Date.now() - Date.parse(s)) / 60000); if (m < 60) return `${m} phút trước`; const h = Math.round(m / 60); if (h < 24) return `${h} giờ trước`; return `${Math.round(h / 24)} ngày trước`; };

  function render() {
    R('sao').textContent = sao;
    root.querySelectorAll('[data-r="seg"] button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    if (welcomeOn) { panel.hidden = true; layout(); return; }
    panel.hidden = false;
    const keepScroll = panel.scrollTop;
    if (mode === 'create') {
      const [t, s, f] = STEPS[step];
      panel.innerHTML = `<div class="ph"><div class="dots">${STEPS.map((_, i) => `<i class="${i <= step ? 'on' : ''}"></i>`).join('')}</div><p class="sub" style="margin-top:12px">Bước ${step + 1}/${STEPS.length}</p><h2>${t}</h2><p class="sub">${s}</p></div><div class="pb">${f()}</div>
        <div class="pf">${step ? '<button class="btn b2" data-act="back">Quay lại</button>' : ''}${step < STEPS.length - 1 ? '<button class="btn b1" data-act="next">Tiếp tục</button>' : `<button class="btn b1" data-act="finish" ${cfg.name.trim() ? '' : 'disabled'}>Bước lên Đồi Sao</button>`}</div>`;
      const nm = panel.querySelector('#kwchName');
      if (nm) nm.addEventListener('input', () => { cfg.name = nm.value.slice(0, 24); const b = panel.querySelector('[data-act=finish]'); if (b) b.disabled = !cfg.name.trim(); });
    } else {
      const TABS = [['wardrobe', 'Tủ đồ'], ['photo', 'Chụp ảnh'], ['care', 'Chăm sóc'], ['season', 'Theo mùa'], ['friends', 'Ngắm sao cùng nhau']];
      panel.innerHTML = `<div class="ph"><p class="sub">Nhà Tôi · cư dân ${residentLabel()}</p><h2>${esc(cfg.name || 'Cư dân mới')}</h2><div class="tabs">${TABS.map(([k, l]) => `<button class="${homeTab === k ? 'on' : ''}" data-tab="${k}">${l}</button>`).join('')}</div></div><div class="pb">${HOME[homeTab]()}</div>${remoteOK === false ? '<p class="note">Đang lưu trên máy này. Nhân vật sẽ đồng bộ khi máy chủ sẵn sàng.</p>' : ''}`;
    }
    panel.scrollTop = keepScroll;
    requestAnimationFrame(layout);
  }

  let toastT = 0;
  const toast = (m) => { const t = R('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2400); };
  function trySpend(key, p, ok) { if (unlocked.includes(key)) return ok(); if (sao >= p) { sao -= p; unlocked.push(key); toast(`Đã mở khóa bằng ${p} Sao`); blip(988, 0.3, 0.06, 'triangle'); ok(); } else toast(`Cần thêm ${p - sao} Sao · làm nhiệm vụ ở Nhà Tôi › Chăm sóc`); }
  function setK(k, v) { cfg[k] = k === 'height' ? parseFloat(v) : v; ting(); rebuild(); render(); save(); }
  function wake() { sleeping = false; rebuild(); pose = 'cheer'; ting(); later(() => { if (pose === 'cheer') { pose = 'stand'; render(); } }, 1600); render(); }

  panel.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.k) { const p = +d.p; if (p) trySpend(`${d.k}:${d.v}`, p, () => setK(d.k, d.v)); else setK(d.k, d.v); return; }
    if (d.t) { const p = +d.p; const go = () => { cfg[d.t] = !cfg[d.t]; ting(); rebuild(); render(); save(); }; if (p) trySpend(`acc:${d.t}`, p, go); else go(); return; }
    if (d.name) { cfg.name = d.name; render(); return; }
    if (d.look) { const [n, o] = LOOKS[+d.look]; Object.assign(cfg, o, { season: null }); ting(); rebuild(); render(); save(); toast(`Đã mặc bộ ${n}`); return; }
    if (d.tab) {
      homeTab = d.tab; preview = null; setFriends(false);
      if (homeTab === 'friends') { fetchNeighbors(3).then((n) => { if (dead) return; neighbors = n; if (homeTab === 'friends') { setFriends(true); render(); } }); setFriends(true); camTo(mobile() ? [0.45, 1.7, 9.2] : [0.45, 1.55, 7.4], [0.45, 0.72, 0]); }
      else camTo(HOME_CAM(), [0, 0.8, 0]);
      if (homeTab === 'care') loadProgress();
      rebuild(); render(); return;
    }
    if (d.sky) { sky = d.sky; applySky(); render(); return; }
    if (d.pose) { pose = d.pose; render(); return; }
    if (d.wear) { Object.assign(cfg, slots[+d.wear].c); ting(); rebuild(); render(); save(); toast(`Đã thay bộ ${slots[+d.wear].n}`); return; }
    if (d.keep) { const k = +d.keep; slots = slots.map((s, i) => (i === k ? { ...s, c: { top: cfg.top, topColor: cfg.topColor, bottom: cfg.bottom, bottomColor: cfg.bottomColor, hat: cfg.hat, hatColor: cfg.hatColor, scarf: cfg.scarf, scarfColor: cfg.scarfColor, bag: cfg.bag, season: cfg.season } } : s)); render(); save(); toast(`Đã lưu vào ${slots[k].n}`); return; }
    if (d.miss) { const m = MISS.find((x) => x.id === d.miss); if (m.daily) claimed = { ...claimed, daily: today }; else claimed = { ...claimed, [m.id]: true }; sao += m.r; blip(1046, 0.25, 0.06); later(() => blip(1568, 0.3, 0.05), 110); render(); save(); toast(`+${m.r} Sao`); return; }
    if (d.buy) { const [k, v] = d.buy.split(':'); trySpend(d.buy, +d.p, () => { if (k === 'acc') cfg[v] = true; else cfg[k] = v; rebuild(); render(); save(); }); return; }
    if (d.claim) { owned = [...owned, d.claim]; cfg.season = d.claim; preview = null; ting(); rebuild(); render(); save(); toast(`Đã nhận ${SEASON[d.claim].t}`); return; }
    if (d.wearseason) { cfg.season = cfg.season === d.wearseason ? null : d.wearseason; ting(); rebuild(); render(); save(); return; }
    if (d.try) { preview = preview === d.try ? null : d.try; rebuild(); render(); return; }
    const a = d.act;
    if (a === 'next') { step++; ting(); render(); panel.scrollTop = 0; }
    if (a === 'back') { step--; render(); panel.scrollTop = 0; }
    if (a === 'finish') finish();
    if (a === 'recreate') { mode = 'create'; step = 0; setFriends(false); camTo(HOME_CAM(), [0, 0.8, 0]); render(); }
    if (a === 'photo') photo();
    if (a === 'wake') wake();
    if (a === 'lantern') { releaseLantern(); toast('Đèn trời đã bay lên'); }
  });
  root.querySelector('[data-r="seg"]').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.mode === 'home' && !cfg.name.trim()) { toast('Đặt tên cho nhân vật trước đã (bước cuối)'); mode = 'create'; step = STEPS.length - 1; render(); return; }
    mode = b.dataset.mode; welcomeOn = false; R('welcome').hidden = true;
    if (mode === 'create') setFriends(false); else if (homeTab === 'friends') setFriends(true);
    render();
  });

  function finish() {
    cfg.name = cfg.name.trim().slice(0, 24); if (!cfg.name) return;
    const first = !resident; welcomeOn = 'cheer'; pose = 'stand'; render();
    camTo(mobile() ? [2.2, 1.9, 7.6] : [1.9, 1.8, 6.4], [0, 1.15, 0], 2.4);
    save();
    if (sndOn) { [784, 988, 1175, 1568].forEach((f, i) => later(() => blip(f, 0.35, 0.05, 'triangle'), i * 120)); }
    const w = R('welcome'); w.hidden = false;
    w.innerHTML = `<div class="fade"><p class="kick">${first ? 'Cư dân mới của Knoworld City' : 'Nhân vật đã được cập nhật'}</p><h1>Chào mừng, ${esc(cfg.name)}</h1><p>Đom đóm đã thắp đèn cho bạn. Từ nay nhân vật sẽ đi cùng bạn khắp thành phố.</p><button class="btn b1" data-r="goHome">Vào Nhà Tôi</button></div>`;
    later(() => { if (welcomeOn) welcomeOn = 'sit'; }, 1800);
    w.querySelector('[data-r="goHome"]').onclick = () => { welcomeOn = false; w.hidden = true; mode = 'home'; homeTab = 'wardrobe'; camTo(HOME_CAM(), [0, 0.8, 0]); render(); };
  }

  async function photo() {
    camera.clearViewOffset(); camera.aspect = W / H; camera.updateProjectionMatrix();
    if (composer) composer.render(); else renderer.render(scene, camera);
    const src = renderer.domElement, sw = src.width, sh = src.height, side = Math.min(sw, sh) * 0.92;
    const o = document.createElement('canvas'); o.width = 720; o.height = 1010; const g = o.getContext('2d');
    const bg = g.createLinearGradient(0, 0, 0, 1010); bg.addColorStop(0, '#2a2366'); bg.addColorStop(1, '#120f35'); g.fillStyle = bg; g.fillRect(0, 0, 720, 1010);
    const rr = (x, y, w2, h2, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w2, y, x + w2, y + h2, r); g.arcTo(x + w2, y + h2, x, y + h2, r); g.arcTo(x, y + h2, x, y, r); g.arcTo(x, y, x + w2, y, r); g.closePath(); };
    g.save(); rr(40, 110, 640, 640, 32); g.clip(); g.drawImage(src, (sw - side) / 2, (sh - side) / 2, side, side, 40, 110, 640, 640); g.restore();
    g.strokeStyle = 'rgba(255,207,110,.7)'; g.lineWidth = 3; rr(40, 110, 640, 640, 32); g.stroke();
    try { await document.fonts?.ready; } catch { /* ignore */ }
    g.fillStyle = '#ffcf6e'; g.font = '700 26px "Be Vietnam Pro", sans-serif'; g.fillText('KNOWORLD CITY · THẺ CƯ DÂN', 40, 72);
    g.fillStyle = '#ffffff'; g.font = '800 64px "Baloo 2", sans-serif'; g.fillText(cfg.name || 'Cư dân mới', 40, 830, 640);
    g.fillStyle = '#c9c1ee'; g.font = '500 26px "Be Vietnam Pro", sans-serif';
    const [yy, mm, dd] = joined.split('-');
    g.fillText(`Cư dân ${residentLabel()} · Nhập cư ${dd}/${mm}/${yy}`, 40, 878, 640);
    g.fillText(`${progress?.available ? `Streak ${progress.streak.current} ngày · ` : ''}Bạn đồng hành: ${petName()}`, 40, 918, 640);
    g.fillStyle = '#ffcf6e'; for (let i = 0; i < 30; i++) { g.globalAlpha = 0.3 + Math.random() * 0.6; g.beginPath(); g.arc(Math.random() * 720, Math.random() * 90 + 5, Math.random() * 2 + 0.5, 0, 7); g.fill(); } g.globalAlpha = 1;
    layout(); blip(1800, 0.08, 0.05, 'square');
    const url = o.toDataURL('image/png'); const m = R('modal'); m.hidden = false;
    const fname = `the-cu-dan-${(cfg.name || 'knoworld').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-')}.png`;
    m.innerHTML = `<div class="in"><img src="${url}" alt="Thẻ cư dân"><div class="row"><a class="btn b1" href="${url}" download="${fname}">Tải ảnh</a><button class="btn b2" data-r="closeM">Đóng</button></div></div>`;
    m.querySelector('[data-r="closeM"]').onclick = () => { m.hidden = true; };
    m.onclick = (e) => { if (e.target === m) m.hidden = true; };
  }

  async function loadProgress() {
    const p = await fetchCharacterProgress().catch(() => null); if (dead || !p) return;
    const stagePrev = petDays();
    progress = p;
    if (petDays() !== stagePrev) rebuild();
    if (mode === 'home') render();
  }

  /* ---------------- khởi động ---------------- */
  applySky(); render(); layout(); camTo(HOME_CAM(), [0, 0.8, 0], 0.01); tick();
  if (sleeping) later(() => toast('Nhân vật ngủ gật chờ bạn đó. Chạm vào để đánh thức.'), 900);
  later(() => { const h = R('hint'); h.classList.add('gone'); }, 6000);
  loadCharacter().then(({ rec, remote, missing }) => {
    if (dead) return;
    remoteOK = remote ? true : (missing ? false : null);
    if (rec && rec.cfg) {
      const changed = JSON.stringify(rec.cfg) !== JSON.stringify(local?.cfg);
      resident = rec.id || resident;
      if (rec.state) {
        const s = rec.state;
        sao = s.sao ?? sao; unlocked = s.unlocked || unlocked; owned = s.owned || owned; claimed = s.claimed || claimed; slots = s.slots || slots; joined = s.joined || joined;
        visitDays = Math.max(visitDays, s.visitDays || 0);
        if (s.lastSeen && s.lastSeen !== today && dayDiff(s.lastSeen, today) >= 3) sleeping = true;
      }
      if (changed) { cfg = { ...DEF, ...rec.cfg, name: rec.name || rec.cfg.name || '' }; if (cfg.name && mode === 'create' && step === 0) mode = 'home'; }
      rebuild(); render();
    }
    if (cfg.name) save(); // ghi lastSeen / visitDays của hôm nay
  });
  loadProgress();
  fetchNeighbors(3).then((n) => { if (!dead) neighbors = n; });
  pingCharacter(); const pingI = setInterval(pingCharacter, 60 * 1000);

  return () => {
    dead = true; cancelAnimationFrame(raf); clearInterval(pingI); clearTimeout(saveT); clearTimeout(cricketT); clearTimeout(toastT); timers.forEach(clearTimeout);
    ro.disconnect(); canvas.removeEventListener('pointerdown', onDown); canvas.removeEventListener('pointerup', onUp);
    controls.dispose(); composer?.dispose?.(); renderer.dispose(); try { actx?.close(); } catch { /* ignore */ }
    host.innerHTML = '';
  };
}
