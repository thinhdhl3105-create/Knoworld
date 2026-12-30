// v132: TỦ ĐỒ 3D trong căn phòng ấm — một bộ giao diện cho ba nơi:
//   mode 'reg'  : người mới đăng ký tạo cư dân (vài mục cơ bản, bỏ qua được)
//   mode 'grad' : sinh viên tạo nhân vật trước khi vào phim tốt nghiệp (đủ trang phục, không có Sao / nhiệm vụ)
//   mode 'home' : trang My Characters (tủ đồ đầy đủ + bạn nhỏ, nhiệm vụ, đồ mùa, bạn ghé, chụp thẻ)
// mountDressup(host, { mode, cfg, name, state, onChange({cfg, state}), onDone({cfg, photo}), onSkip, exitHref }) → { destroy, … }
import * as THREE from 'three-r160';
import { buildChar, newPoser, applyPose, V, clamp, lerp, REST, SITF } from './character';
import { dressingRoom, envScene, canvasTex } from './room';
import { ACTS, FIDGET, POSES, idle, idleFace } from './acts';
import { buildPet } from './pet';
import { COL, OPT as O, GENDERS, looksOf, suits, sortFor, genderPatch, HAT_COLORED as HATC, CFG_KEYS, WEAR_KEYS, DEF_CFG as DEF, SEASON, MISS, seasonStatus, normCfg, worn } from './data';
import MARKUP from './dressupMarkup';
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
// tab: id, tên, icon, khóa, hành động, khung phóng
const TABS = [
  ['look', 'Bộ phối', I('M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.700 19.400l1.200-6L3.400 9.300l6-.7z'), 'full'],
  ['body', 'Dáng', I('M12 7.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5zM7 11c1.500-1.200 3-1.500 5-1.500s3.500.3 5 1.500M9.500 10v11M14.500 10v11M12 15v6'), 'full'],
  ['hair', 'Tóc', I('M5 13c-1-6 2.500-10 7-10s8 4 7 10c-1.500-1-2-3-2.200-4.500C14 9.500 10 9.300 7.500 8 7.300 10 6.500 12 5 13zM7 13c0 4.500 2 7 5 7s5-2.500 5-7'), 'head'],
  ['face', 'Mặt', I('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9 10v1M15 10v1M8.500 14.500c2 2.300 5 2.300 7 0'), 'head'],
  ['hat', 'Mũ', I('M2.500 16.500c5 2.300 14 2.300 19 0M6 16.500C6 9 8 5.500 12 5.500s6 3.500 6 11M6.300 13.500c3.500 1.300 7.900 1.300 11.400 0'), 'head'],
  ['top', 'Áo', I('M8.500 4L3.500 7l1.700 4.500L7 11v9h10v-9l1.800.5L20.500 7l-5-3c-1.500 2.300-5.500 2.300-7 0z'), 'torso'],
  ['bottom', 'Quần váy', I('M7 4h10l1.500 16h-4.700L12 10l-1.800 10H5.500zM7 7.500h10'), 'legs'],
  ['shoeStyle', 'Giày', I('M4 7v10h16.500c.5-3-2-4-5-4.500C12.500 12 11 10 10.500 7M4 14.500h16M10.500 10.500l2-1M12.500 12.500l1.700-1'), 'feet'],
  ['acc', 'Phụ kiện', I('M7 13.500a3.500 3.500 0 1 0 0-.1zM10.500 13c1-1 2-1 3 0M13.500 13.500a3.500 3.500 0 1 0 7 0 3.500 3.500 0 0 0-7 0M3.500 13L5 7.500M20.500 13L19 7.500'), 'torso'],
];
const REG = ['look', 'body', 'hair', 'face', 'hat'];
const LIFE = [
  ['care', 'Chăm sóc', I('M12 20C5 15.5 3 12 3 8.800A4.600 4.600 0 0 1 12 7a4.600 4.600 0 0 1 9 1.800C21 12 19 15.500 12 20z'), 'full'],
  ['pet', 'Bạn nhỏ', I('M8 20c-2 0-3-1.500-2.300-3.200C6.800 14.300 9 12.500 12 12.500s5.200 1.800 6.300 4.300C19 18.500 18 20 16 20c-1.500 0-2.500-.7-4-.7s-2.500.7-4 .7zM5.500 10.500a1.600 2 0 1 0 0-.1M18.500 10.500a1.600 2 0 1 0 0-.1M9.500 6.500a1.600 2 0 1 0 0-.1M14.500 6.500a1.600 2 0 1 0 0-.1'), 'full'],
  ['season', 'Theo mùa', I('M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7C10 2.500 5.500 3.500 7.500 7M12 7c2-4.500 6.500-3.500 4.500 0'), 'full'],
  ['friends', 'Bạn ghé', I('M9 11a3.200 3.200 0 1 0 0-6.400A3.200 3.200 0 0 0 9 11zM3 19.500c.4-4 2.600-6 6-6s5.600 2 6 6M16 11.200a2.700 2.700 0 1 0-1-5.200M17 13.800c2.400.4 3.700 2.200 4 5.200'), 'full'],
  ['photo', 'Chụp thẻ', I('M4 8h4l1.500-2.500h5L16 8h4v11H4zM12 16.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600z'), 'full'],
];
const ALL = [...TABS, ...LIFE];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const vnDay = (d = new Date()) => d.toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400000);
const isOnline = (n) => Date.now() - Date.parse(n.seen_at) < 10 * 60 * 1000;
const ago = (s) => { const m = Math.max(1, Math.round((Date.now() - Date.parse(s)) / 60000)); if (m < 60) return `${m} phút trước`; const h = Math.round(m / 60); return h < 24 ? `${h} giờ trước` : `${Math.round(h / 24)} ngày trước`; };

export function mountDressup(host, opts = {}) {
host.innerHTML = MARKUP; const root = host.firstElementChild; const $ = (s) => root.querySelector(s.replace(/#(?=[a-z])/g, '#dx-')), $$ = (s) => root.querySelectorAll(s.replace(/#(?=[a-z])/g, '#dx-'));
const PI = Math.PI, reduce = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches || innerWidth < 760, PH = .12;
let dead = false, raf = 0; const offs = [], timers = []; const on = (t, e, f) => { t.addEventListener(e, f); offs.push(() => t.removeEventListener(e, f)); }; const later = (f, ms) => { const h = setTimeout(() => { if (!dead) f(); }, ms); timers.push(h); return h; };
const mode = opts.mode || 'home', today = vnDay(); root.classList.add('m-' + mode);

const s0 = opts.state || {};
let cfg = normCfg({ ...(opts.cfg || {}), ...(opts.name ? { name: opts.name } : {}) }), tab = 'look', group = 'wear', snd = false;
let sao = s0.sao ?? 20, unlocked = s0.unlocked || [], owned = s0.owned || [], claimed = s0.claimed || {}, visitDays = s0.visitDays || 0, joined = s0.joined || today, lastSeen = s0.lastSeen || null;
// 3 bộ đã lưu kiểu cũ (slots) được chuyển thành bộ yêu thích
let favs = s0.favs || (s0.slots || []).map((s) => ({ n: s.n, c: s.c })), resident = opts.resident || null, progress = null, neighbors = [], evening = false, stance = '', sleeping = false, preview = null;
if (mode === 'home') { if (lastSeen && dayDiff(lastSeen, today) >= 3 && cfg.name) sleeping = true; if (lastSeen !== today) { visitDays += 1; lastSeen = today; } }
const pickKeys = (o, ks) => { const r = {}; ks.forEach((k) => { if (o[k] !== undefined) r[k] = o[k]; }); return r; };
const stateObj = () => ({ sao, unlocked, owned, claimed, favs, lastSeen, visitDays, joined });
const save = () => { cfg.lantern = cfg.held === 'lantern'; opts.onChange?.({ cfg: pickKeys(cfg, CFG_KEYS), state: stateObj() }); };
const petDays = () => Math.max(visitDays, progress?.activeDays || 0), locked = (k, v, p) => !!p && !unlocked.includes(`${k}:${v}`);

/* ---------- âm thanh ---------- */
let AC; const tone = (f, d = .16, g = .05, w = 'sine', at = 0) => { if (!snd) return; try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); const o = AC.createOscillator(), v = AC.createGain(), t = AC.currentTime + at; o.type = w; o.frequency.setValueAtTime(f, t); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(v).connect(AC.destination); o.start(t); o.stop(t + d); } catch { /* */ } };
const popS = () => { tone(520, .12, .06, 'triangle'); tone(1040, .2, .04, 'sine', .06); tone(1560, .22, .025, 'sine', .12); };

/* ---------- three ---------- */
const cv = $('#c'), R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.02; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.autoClear = false; let DPR = Math.min(devicePixelRatio || 1, touch ? 1.75 : 2);
const mkEnv = (r, eve) => { const p = new THREE.PMREMGenerator(r), t = p.fromScene(envScene(eve ? .3 : 1), .03).texture; p.dispose(); return t; };
const ENV = mkEnv(R), ENV_E = mkEnv(R, 1);
const quadG = new THREE.PlaneGeometry(2, 2), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}';
const dofM = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, toneMapped: true, defines: { STEP: '1.0' }, uniforms: { t: { value: null }, d: { value: null }, px: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(.1, 60) }, focus: { value: 5 }, range: { value: .5 }, k: { value: 30 }, mx: { value: 16 }, vig: { value: 0 } }, fragmentShader: `
varying vec2 vUv;uniform sampler2D t,d;uniform vec2 px,nf;uniform float focus,range,k,mx,vig;
float ld(vec2 u){float z=texture2D(d,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}
float coc(float z){return clamp(max(0.,abs(z-focus)-range)/z*k,0.,mx);}
void main(){float cd=ld(vUv),cs=coc(cd);vec3 c=min(texture2D(t,vUv).rgb,vec3(6.));float tot=1.,r=STEP;
for(float a=0.;a<4000.;a+=2.39996323){if(r>=mx)break;vec2 u=vUv+vec2(cos(a),sin(a))*px*r;vec3 sc=min(texture2D(t,u).rgb,vec3(6.));float sd=ld(u),s=coc(sd);if(sd>cd)s=clamp(s,0.,cs*2.);float m=smoothstep(r-.5,r+.5,s);c+=mix(c/tot,sc,m);tot+=1.;r+=STEP/r;}
c/=tot;vec2 q=vUv-.5;c*=1.-vig*dot(q,q);gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
const dofS = new THREE.Scene(); dofS.add(new THREE.Mesh(quadG, dofM));
const bgM = new THREE.ShaderMaterial({ vertexShader: VS, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, r: { value: new THREE.Vector4(0, 0, 1, 1) } }, fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform vec4 r;void main(){vec2 u=vUv*r.zw+r.xy;vec2 q=vUv-.5;gl_FragColor=vec4(texture2D(t,u).rgb*(1.-.35*dot(q,q)),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` }); const bgS = new THREE.Scene(); bgS.add(new THREE.Mesh(quadG, bgM));
const mkRT = (w, h, depth, s = 4) => { const t = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: s }); if (depth) { t.depthTexture = new THREE.DepthTexture(w, h); t.depthTexture.type = THREE.UnsignedIntType; } return t; };

/* ---------- phòng thay đồ ---------- */
const room = dressingRoom(PH); room.environment = ENV;
const ST = new THREE.Scene(); ST.environment = ENV;
const cam = new THREE.PerspectiveCamera(26, 1, .1, 60); cam.position.set(0, 1.3, 6.6); cam.lookAt(0, 1.02, 0);
ST.add(new THREE.HemisphereLight('#fff2df', '#d08a5c', .72));
const key = new THREE.DirectionalLight('#ffd6a4', 2.15); key.position.set(-2.6, 3.6, 3.6); key.target.position.set(0, .8, 0); key.castShadow = true; key.shadow.mapSize.setScalar(touch ? 1024 : 2048); key.shadow.normalBias = .012; key.shadow.radius = 4; Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 1.7, bottom: -1.5, near: .5, far: 9 }); ST.add(key, key.target);
const rim = new THREE.DirectionalLight('#ffb77a', 1.7); rim.position.set(2.6, 2.6, -3); ST.add(rim); const fill = new THREE.DirectionalLight('#ffe9dc', .45); fill.position.set(3, 1.5, 4); ST.add(fill);
const FY = PH + .042, catcher = new THREE.Mesh(new THREE.CircleGeometry(.79, 60), new THREE.ShadowMaterial({ color: '#5a2512', opacity: .34 })); catcher.rotation.x = -PI / 2; catcher.position.y = FY; catcher.receiveShadow = true; ST.add(catcher);
const blobT = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(70,26,12,.75)'); q.addColorStop(.5, 'rgba(70,26,12,.32)'); q.addColorStop(1, 'rgba(70,26,12,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
const blob = new THREE.Mesh(new THREE.PlaneGeometry(.78, .6), new THREE.MeshBasicMaterial({ map: blobT, transparent: true, depthWrite: false })); blob.rotation.x = -PI / 2; blob.position.y = FY + .002; ST.add(blob);
const holder = new THREE.Group(); holder.position.y = FY; ST.add(holder);
// bụi nắng + lấp lánh
const dotT = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.25, 'rgba(255,255,255,.8)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
const dust = (() => { const n = 46, p = new Float32Array(n * 3), s = []; for (let i = 0; i < n; i++) { s.push([Math.random() * 4.4 - 2.2, Math.random() * 2.6, Math.random() * 2.4 - 1, Math.random() * 9]); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: dotT, size: .026, color: '#ffe0a0', transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending })); m.frustumCulled = false; m.userData.s = s; return m; })(); ST.add(dust);
const NS = 70, sp = { p: [], g: new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0).scale(.55, 1, .55), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .4, emissive: '#ffffff', emissiveIntensity: .12 }), NS) }; sp.g.frustumCulled = false; ST.add(sp.g); const dmy = new THREE.Object3D(); for (let i = 0; i < NS; i++) { sp.p.push({ l: 0 }); dmy.scale.setScalar(0); dmy.updateMatrix(); sp.g.setMatrixAt(i, dmy.matrix); sp.g.setColorAt(i, new THREE.Color(['#ffd36e', '#ff9d7a', '#fff3da', '#8fd0c2', '#f7a8c4'][i % 5])); } let spi = 0;
function burst(y, n = 16, sprd = 1) { for (let i = 0; i < n; i++) { const a = (i / n) * PI * 2 + Math.random(), q = sp.p[spi++ % NS], v = .7 + Math.random() * .8; Object.assign(q, { x: Math.cos(a) * .22, y: FY + y, z: Math.sin(a) * .22, vx: Math.cos(a) * v * sprd, vy: .5 + Math.random() * 1.2, vz: Math.sin(a) * v * sprd, l: 1, s: .016 + Math.random() * .017, r: Math.random() * 6 }); } }

/* ---------- nhân vật trên bục ---------- */
let rig = null, pose = newPoser(), T = 0, act = null, nextF = 4, yaw = .0, yawV = 0, yawT = null, pops = [], face = {};
const eyeKeep = (f) => { const o = { ...f }; for (const k in o) if (o[k] === undefined) delete o[k]; return o; };
let pet = null, petKey = ''; function putPet() { const k = mode === 'home' ? cfg.pet + (petDays() < 5 ? 0 : petDays() < 15 ? 1 : 2) : 'none'; if (k === petKey) return; petKey = k; if (pet) ST.remove(pet.g); pet = buildPet(mode === 'home' ? cfg.pet : 'none', petDays()); pet.g.position.set(.5, FY, .32); pet.g.rotation.y = -.45; ST.add(pet.g); }
let friends = []; const label = (txt, on_) => { const t = canvasTex(320, 72, (g) => { g.font = '700 30px "Baloo 2","Be Vietnam Pro",sans-serif'; const w = Math.min(300, g.measureText(txt).width + 56), x = (320 - w) / 2; g.fillStyle = '#fff6e6'; g.beginPath(); g.arc(x + 26, 36, 26, PI / 2, PI * 1.5); g.arc(x + w - 26, 36, 26, -PI / 2, PI / 2); g.fill(); g.fillStyle = on_ ? '#2f9a6a' : '#b99a82'; g.beginPath(); g.arc(x + 24, 36, 7, 0, 7); g.fill(); g.fillStyle = '#4a2b20'; g.fillText(txt, x + 38, 47, w - 50); }); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthWrite: false, toneMapped: false })); s.scale.set(.8, .18, 1); return s; };
function setFriends(on_) { friends.forEach((f) => { ST.remove(f.g); f.r.dispose(); }); friends = []; if (!on_) return; neighbors.slice(0, 2).forEach((n, i) => { const x = i ? .84 : -.84, r = buildChar(worn(normCfg(n.cfg)), { faceW: 512 }), g = new THREE.Group(); g.position.set(x, .03, -1.15); g.rotation.y = -x * .3; g.add(r.root); const l = label(n.name || 'Cư dân', isOnline(n)); l.position.set(0, 1.98, 0); g.add(l); const b = new THREE.Mesh(blob.geometry, blob.material.clone()); b.rotation.x = -PI / 2; b.position.y = .004; g.add(b); ST.add(g); friends.push({ g, r, st: newPoser(), ph: 3 + i * 4 }); }); }
const zz = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(64, 64, (g) => { g.font = '800 50px "Baloo 2",sans-serif'; g.fillStyle = '#fff'; g.fillText('z', 16, 48); }), transparent: true, depthWrite: false })); s.visible = false; ST.add(s); return s; });
let lamps = []; function skyLamp() { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(.1, 20, 14).scale(1, 1.25, 1), new THREE.MeshStandardMaterial({ color: '#ffb04a', emissive: '#ff9a3c', emissiveIntensity: 1.5 })), s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotT, color: '#ffb45a', transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(.5); g.add(m, s); g.position.set(.34, 1.05, .35); ST.add(g); lamps.push({ g, t: 0, d: (Math.random() - .5) * .16 }); popS(); }
function rebuild() { if (rig) { holder.remove(rig.root); rig.dispose(); } rig = buildChar(worn(cfg, preview || undefined)); holder.add(rig.root); putPet(); pops = []; rig.setFace(face); applyPose(rig, pose, pose.p, .001, 0); }
const PART = { hat: ['hat'], hair: ['hair'], glasses: ['glasses'], shoes: ['shoes'], scarf: ['scarf'], bag: ['bag'] };
function pop(names, kind) { const l = []; names.forEach((n) => (rig.parts[n] || []).forEach((g) => { if (!g.isSkinnedMesh) l.push({ g, y: g.position.y, z: g.position.z }); })); if (kind === 'held' && rig.held) l.push({ g: rig.held }); pops.push({ t: 0, kind, l }); }
const bounce = (t) => { const n = 7.5625, d = 2.75; if (t < 1 / d) return n * t * t; if (t < 2 / d) return n * (t -= 1.5 / d) * t + .75; if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + .9375; return n * (t -= 2.625 / d) * t + .984375; };
const back = (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
function doSwap() { if (!act || !act.swap) return; const s = act.swap; act.swap = null; s(); }
function play(name, swap, fx = {}) { if (act && act.swap) doSwap(); if (reduce && swap) { swap(); burst(1, 6); act = null; return; } act = { n: name, t: 0, swap, fx }; if (swap) yawT = 0; nextF = T + 5.5; }
function change(patch, name, partNames, y) { const next = { ...cfg, ...patch }; cfg = next; save(); play(name, () => { rebuild(); if (partNames) pop(partNames, name); burst(y ?? .8, name === 'look' ? 30 : 14); popS(); }); renderSel(); }

const flip = (p) => ({ ...p, ax: -p.bx, ay: p.by, az: p.bz, bx: -p.ax, by: p.ay, bz: p.az, nroll: -p.nroll, nyaw: -p.nyaw });
function sim(dt) {
  T += dt; let p = idle(T), f = idleFace(T); if (sleeping) { p = POSES.sleep(T); f = { closed: true, mouth: 'smile' }; } else if (stance) { p = POSES[stance](T, p); if (stance !== 'sit') f = { eyes: 'smile', mouth: 'laugh' }; }
  if (act) { const A = ACTS[act.n]; act.t += dt; if (act.swap && act.t >= A.sw) doSwap(); if (act.t >= A.d) act = null; else { p = A.f(act.t, p); if (rig.held && ['glasses', 'scratch', 'hair'].includes(act.n)) p = flip(p); f = { ...f, ...eyeKeep(A.face(act.t)) }; } }
  else if (T > nextF && !reduce && !sleeping && !stance) { play(FIDGET[(Math.random() * FIDGET.length) | 0]); nextF = T + 7 + Math.random() * 5; }
  face = f; rig.setFace(f); applyPose(rig, pose, p, dt, act ? 17 : 9);
  if (yawT !== null && !drag) { let d = ((yawT - yaw + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI; yaw += d * (1 - Math.exp(-7 * dt)); if (Math.abs(d) < .004) yawT = null; } else if (!drag) { yaw += yawV * dt; yawV *= Math.exp(-4 * dt); } holder.rotation.y = yaw;
  pops = pops.filter((q) => { q.t += dt; q.l.forEach((o) => { if (q.kind === 'hat') { const k = clamp(q.t / .5); o.g.position.y = o.y + (1 - bounce(k)) * .42; o.g.scale.setScalar(clamp(q.t / .12, .3, 1)); } else if (q.kind === 'glasses') { const k = back(clamp(q.t / .4)); o.g.position.z = o.z + (1 - k) * .25; } else if (q.kind === 'shoes' || q.kind === 'held' || q.kind === 'bag') o.g.scale.setScalar(Math.max(.05, back(clamp(q.t / .38)))); else if (q.kind === 'hair') { const k = back(clamp(q.t / .42)); o.g.scale.setScalar(.72 + .28 * k); } else if (q.kind === 'scarf') { const k = back(clamp(q.t / .42)); o.g.scale.set(1.5 - .5 * k, 1, 1.5 - .5 * k); } }); return q.t < .6; });
  const s = dust.userData.s, dp = dust.geometry.attributes.position; s.forEach((q, i) => dp.setXYZ(i, q[0] + Math.sin(T * .3 + q[3]) * .2, (q[1] + T * .05 + q[3]) % 2.7, q[2] + Math.cos(T * .25 + q[3]) * .15)); dp.needsUpdate = true;
  sp.p.forEach((q, i) => { if (q.l <= 0) return; q.l -= dt * 1.15; q.vy -= 3.1 * dt; q.vx *= .97; q.vz *= .97; q.x += q.vx * dt; q.y = Math.max(FY + .02, q.y + q.vy * dt); q.z += q.vz * dt; dmy.position.set(q.x, q.y, q.z); dmy.rotation.set(q.r + T * 3, q.r, T * 2); dmy.scale.setScalar(q.s * clamp(q.l * 2.4)); dmy.updateMatrix(); sp.g.setMatrixAt(i, dmy.matrix); }); sp.g.instanceMatrix.needsUpdate = true;
  friends.forEach((q) => { applyPose(q.r, q.st, idle(T, q.ph), dt, 9); q.r.setFace(idleFace(T + q.ph)); });
  if (pet) pet.tick(T, sleeping, FY); zz.forEach((s, i) => { s.visible = sleeping; if (sleeping) { const k = (T * .5 + i / 3) % 1; s.position.set(.26 + k * .3, FY + 1.05 + k * .5, .3); s.scale.setScalar(.1 + k * .1); s.material.opacity = 1 - k; } });
  lamps = lamps.filter((l) => { l.t += dt; l.g.position.y += dt * .3; l.g.position.x += (l.d + Math.sin(l.t * 1.3) * .05) * dt; if (l.t > 9) { ST.remove(l.g); return false; } return true; });
  blob.scale.setScalar(1 - pose.p.jump * 1.4); blob.material.opacity = 1 - pose.p.jump * 2.2;
  const Zt = zoomTarget(); for (let i = 0; i < 3; i++) Z[i] = lerp(Z[i], Zt[i], 1 - Math.exp(-4.2 * dt));
}

/* ---------- khung hình: nền dựng một lần rồi làm mờ, nhân vật vẽ mỗi khung ---------- */
let W = 1, H = 1, base = { x: 0, y: 0 }, rtA = null, rtB = null; const Z = [0, 0, 1];
let clean = false; /* ẩn bảng khi chụp thẻ */ const portrait = () => W / H < .95;
function size() {
  W = host.clientWidth || innerWidth; H = host.clientHeight || innerHeight; if (!W || !H) return; R.setPixelRatio(DPR); R.setSize(W, H, false); const P = portrait(); cam.aspect = W / H; const top = P ? H * .5 : H, vis = P ? 2.42 / .5 : 2.42; cam.fov = THREE.MathUtils.radToDeg(2 * Math.atan(vis / 2 / 6.6)); if (P && W / H < .5) cam.fov *= 1.06;
  const pw = P || clean ? 0 : Math.min(W * .47, 560) + 24; base = clean ? { x: 0, y: P ? 0 : -H * .012 } : { x: P ? 0 : pw / 2 * (W < 1000 ? 1 : .92), y: P ? H * .258 : -H * .012 };
  cam.setViewOffset(W, H, base.x, base.y, W, H); const s = Math.min(DPR, touch ? 1.4 : 1.7), w = Math.round(W * s), h = Math.round(H * s);
  rtA?.dispose(); rtA?.depthTexture?.dispose(); rtB?.dispose(); rtA = mkRT(w, h, true); rtB = mkRT(w, h, false, 0); R.setRenderTarget(rtA); R.clear(); R.render(room, cam);
  const u = dofM.uniforms; u.t.value = rtA.texture; u.d.value = rtA.depthTexture; u.px.value.set(1 / w, 1 / h); u.nf.value.set(cam.near, cam.far); u.focus.value = 6.5; u.range.value = .75; const visH = P ? h * .5 : h; u.k.value = visH * .058; u.mx.value = visH * .021; u.vig.value = 0; dofM.defines.STEP = '.6'; dofM.needsUpdate = true;
  R.setRenderTarget(rtB); R.clear(); R.render(dofS, ortho); R.setRenderTarget(null); rtA.dispose(); rtA.depthTexture.dispose(); rtA = null; bgM.uniforms.t.value = rtB.texture;
}
const ZF = { full: [0, .0, 1], head: [1.28, .24, .62], torso: [.95, 0, .84], legs: [.84, 0, .86], feet: [.74, 0, .82] };
const tv = V();
function zoomTarget() { const t = ALL.find((x) => x[0] === tab), f = ZF[t ? t[3] : 'full'], s = f[2]; if (s === 1 || (portrait() && t[3] !== 'head')) return [0, 0, 1]; cam.setViewOffset(W, H, base.x, base.y, W, H); cam.updateMatrixWorld(); tv.set(0, FY + f[0] * (cfg.height || 1), 0).project(cam); const cx = tv.x * .5 + .5, cy = .5 - tv.y * .5, P = portrait(), ax = cx, ay = P ? .24 : .5; return [clamp(cx - ax * s, 0, 1 - s), clamp(cy - ay * s, 0, 1 - s), s]; }
function drawRoom() { const [x, y, s] = Z; cam.setViewOffset(W, H, base.x + x * W, base.y + y * H, W * s, H * s); bgM.uniforms.r.value.set(x, 1 - y - s, s, s); R.setRenderTarget(null); R.clear(); R.render(bgS, ortho); R.render(ST, cam); }

/* ---------- ảnh món đồ ---------- */
const TS = 176, tcv = document.createElement('canvas'), TR = new THREE.WebGLRenderer({ canvas: tcv, antialias: true, alpha: true, preserveDrawingBuffer: true }); TR.setSize(TS, TS, false); TR.toneMapping = THREE.ACESFilmicToneMapping; const tS = new THREE.Scene(); tS.environment = mkEnv(TR); tS.add(new THREE.HemisphereLight('#fff6ea', '#d9a67c', 1.3)); { const l = new THREE.DirectionalLight('#fff0dc', 2.1); l.position.set(-2, 3, 4); tS.add(l); } const tC = new THREE.PerspectiveCamera(20, 1, .1, 20);
const TF = { hat: [1.62, 1.22, ['hat'], .16, -.35], hair: [1.36, 1.2, ['hair', 'skin'], 0, -.35], eyes: [1.27, .56, null, .0, 0], mouth: [1.16, .3, null, .0, 0], top: [.7, .86, ['top'], .08, -.3], bottom: [.36, .84, ['bottom'], .1, -.35], shoeStyle: [.08, .5, ['shoes'], .32, -.65], scarf: [.87, .52, ['scarf'], .1, -.3], glasses: [1.26, .74, ['glasses'], .05, -.3], bag: [.67, .62, ['bag'], .1, -.35 + PI], look: [.9, 1.84, 0, .06, -.25], height: [.82, 1.98, 0, .04, 0], lantern: [.3, .52, ['held'], .1, 0], camera: [.45, .36, ['held'], .1, -.3], boba: [.5, .36, ['held'], .1, 0], book: [.47, .36, ['held'], .1, -.35] };
const tq = []; if (mode !== 'home') { TF.look = [.9, 1.84, 0, .06, -.25]; } let tCache = new Map();
function thumb(el, kind, c, keyx) { const key = kind + keyx; if (tCache.has(key)) { el.getContext('2d').clearRect(0, 0, TS, TS); el.getContext('2d').drawImage(tCache.get(key), 0, 0); return; } tq.push({ el, kind, c, key }); }
function runThumb() { let j; do { j = tq.shift(); } while (j && !j.el.isConnected); if (!j) return; if (j.kind === 'pet') { const q = buildPet(j.c, petDays()); q.g.rotation.y = -.4; tS.add(q.g); tC.position.set(0, .45, 1.65); tC.lookAt(0, .2, 0); TR.render(tS, tC); tS.remove(q.g); const g = j.el.getContext('2d'); g.clearRect(0, 0, TS, TS); g.drawImage(tcv, 0, 0); return; } const F = TF[j.kind], k = buildChar(j.c, { faceW: 512 }), st = newPoser(); const P = { ...REST }; if (j.kind === 'top') { P.ax = -.36; P.bx = .36; P.ay = P.by = -.02; } if (j.kind === 'bottom') { P.lx = -.11; P.rx = .11; } applyPose(k, st, P, 1, 1e3); k.setFace(j.kind === 'look' ? { eyes: 'smile' } : {}); k.sway.forEach((s) => s.g.rotation.set(0, 0, s.b || 0));
  if (F[2]) { const walk = (o, pn) => { const p = o.userData.part || pn; if (o.isMesh) { const skinHead = F[2].includes('skin') && p === 'body' && o.parent.parent === k.head; o.visible = F[2].includes(p) || skinHead; } o.children.forEach((x) => walk(x, p)); }; walk(k.root, ''); }
  let x = 0; if (F[2] && F[2][0] === 'held') { x = k.held.position.x; }
  k.root.rotation.y = F[4]; if (x) { k.root.rotation.y = 0; k.held.rotation.y = F[4]; } if (F[2] && F[2][0] === 'bag') k.root.position.z = 0; tS.add(k.root); const d = F[1] / 2 / Math.tan(THREE.MathUtils.degToRad(10)); tC.position.set(x, F[0] + Math.sin(F[3]) * d, Math.cos(F[3]) * d); tC.lookAt(x, F[0], 0); TR.render(tS, tC); tS.remove(k.root);
  const o = document.createElement('canvas'); o.width = o.height = TS; o.getContext('2d').drawImage(tcv, 0, 0); if (tCache.size > 260) tCache.clear(); tCache.set(j.key, o); const g = j.el.getContext('2d'); g.clearRect(0, 0, TS, TS); g.drawImage(o, 0, 0); j.el.classList.add('in'); k.dispose(); }

/* ---------- giao diện ---------- */
const tile = (k, v, l, on_, p) => `<button type="button" class="tile${on_ ? ' on' : ''}" data-k="${k}" data-v="${v}" aria-pressed="${!!on_}"${p ? ` data-p="${p}"` : ''}><canvas width="${TS}" height="${TS}"></canvas><span>${esc(l)}</span>${p ? `<em>★ ${p}</em>` : ''}</button>`;
const sw = (k, lab) => `<div class="cl"><b>${lab}</b><div>${COL[k].map((c, i) => `<button type="button" class="dot${cfg[k] === c ? ' on' : ''}" data-c="${k}" data-v="${c}" style="--c:${c}" aria-label="${lab} ${i + 1}" aria-pressed="${cfg[k] === c}"></button>`).join('')}</div></div>`;
const price = (k, v, p) => (mode === 'grad' ? 0 : locked(k, v, p) ? p : 0), show = (l, k) => sortFor(cfg.gender, k, mode === 'reg' ? l.filter(([v, , p]) => !locked(k, v, p)) : l);
const grid = (k, l) => `<div class="grid">${show(l, k).map(([v, n, p]) => tile(k, v, n, String(cfg[k] ?? '') === String(v), price(k, v, p))).join('')}</div>`;
const petName = () => (O.pet.find((p) => p[0] === cfg.pet) || [null, 'Không'])[1];
function mission(m) { const p = progress; if (!m.daily && (!p || !p.available)) return ''; const done = m.daily ? claimed.daily === today : !!claimed[m.id], ok = m.daily || m.ok(p), pr = m.prog && p ? m.prog(p) : null; return `<div class="row"><span>${m.t}</span>${done ? '<i>Đã nhận</i>' : ok ? `<button type="button" class="mini go" data-miss="${m.id}">+${m.r} ★</button>` : m.href ? `<a class="mini" href="${m.href}">Đi làm${pr ? ` ${pr[0]}/${pr[1]}` : ''}</a>` : `<i>${pr ? `${pr[0]}/${pr[1]}` : ''}</i>`}</div>`; }
const sexBtns = () => GENDERS.map(([v, n]) => `<button type="button" data-sex="${v}" aria-pressed="${cfg.gender === v}">${v === 'm' ? I('M10 20a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM14.300 9.700L20 4M15 4h5v5') : I('M12 14.500a5.700 5.700 0 1 0 0-11.400 5.700 5.700 0 0 0 0 11.400zM12 14.500V21M9 18h6')}${n}</button>`).join('');
const residentLabel = () => (resident ? `#${String(resident).padStart(4, '0')}` : 'mới');
const VIEW = {
  look: () => (favs.length ? `<h3>Bộ yêu thích</h3><div class="grid">${favs.map((f, i) => tile('fav', i, f.n || `Bộ ${i + 1}`)).join('')}</div>` : '') + `<h3>Bộ phối sẵn</h3><div class="grid">${looksOf(cfg.gender).map(([n, o], i) => tile('look', i, n, Object.keys(o).every((k) => (cfg[k] ?? null) === (o[k] ?? null)))).join('')}</div>`,
  body: () => (mode === 'home' ? `<h3>Giới tính</h3><div class="sex" role="group" aria-label="Giới tính nhân vật">${sexBtns()}</div>` : '') + sw('skin', 'Làn da') + '<h3>Chiều cao</h3>' + grid('height', O.height) + `<div class="chips"><button type="button" class="chip${cfg.blush ? ' on' : ''}" data-t="blush">Má hồng</button><button type="button" class="chip${cfg.freckles ? ' on' : ''}" data-t="freckles">Tàn nhang</button></div>`,
  hair: () => sw('hairColor', 'Màu tóc') + grid('hair', O.hair), face: () => sw('eyeColor', 'Màu mắt') + '<h3>Đôi mắt</h3>' + grid('eyes', O.eyes) + '<h3>Khuôn miệng</h3>' + grid('mouth', O.mouth),
  hat: () => (HATC.includes(cfg.hat) ? sw('hatColor', 'Màu mũ') : '') + grid('hat', O.hat), top: () => sw('topColor', 'Màu áo') + grid('top', O.top) + (['shirt', 'vest', 'sport', 'sweater', 'tee', 'jacket', 'dress'].includes(cfg.top) && !cfg.scarf ? sw('scarfColor', 'Màu điểm nhấn') : ''),
  bottom: () => (['dress', 'aodai'].includes(cfg.top) ? `<p class="note">${cfg.top === 'dress' ? 'Đầm liền' : 'Áo dài'} đã đi kèm phần dưới. Chọn quần hoặc váy sẽ đổi sang áo thun.</p>` : '') + sw('bottomColor', 'Màu quần, váy') + grid('bottom', O.bottom), shoeStyle: () => sw('shoes', 'Màu giày') + grid('shoeStyle', O.shoeStyle),
  acc: () => `<div class="grid">${show(O.acc, 'acc').map(([v, n, p]) => tile('acc', v, n, cfg[v], price('acc', v, p))).join('')}</div>` + (cfg.scarf ? sw('scarfColor', 'Màu khăn') : '') + '<h3>Cầm trên tay</h3>' + grid('held', O.held),
  care: () => `<div class="card two"><div><small>Sao đang có</small><b class="big">★ ${sao}</b></div><div><small>Streak</small><b class="big">${progress?.available ? `${progress.streak.current} ngày` : '–'}</b></div></div>`
    + `<div class="card"><h3>Tâm trạng</h3><p>${sleeping ? 'Nhân vật đang ngủ gật chờ bạn. Chạm vào nhân vật để đánh thức.' : 'Nhân vật đang vui. Vắng từ 3 ngày thì nhân vật sẽ ngủ gật chờ bạn, không mất gì cả.'}</p>${sleeping ? '<button type="button" class="mini go" data-act="wake">Đánh thức</button>' : ''}</div>`
    + `<div class="card"><h3>Nhiệm vụ khám phá</h3>${MISS.map(mission).join('')}${progress && !progress.available ? '<p>Nhiệm vụ học sẽ hiện khi bạn bắt đầu khám phá Knoworld.</p>' : ''}<p>Sao dùng để mở mũ nồi, tai nghe, nón lá, vương miện, kính và Cá Sao trong tủ đồ.</p></div>`,
  pet: () => { const d = petDays(); return grid('pet', O.pet) + `<div class="card"><h3>${cfg.pet === 'none' ? 'Chưa có bạn nhỏ' : `${petName()} · ${d < 5 ? 'Trứng' : d < 15 ? 'Bé con' : 'Trưởng thành'}`}</h3><div class="bar"><i style="width:${Math.min(100, (d / 15) * 100)}%"></i></div><p>${d} ngày đã ghé. Trứng nở sau 5 ngày, lớn hẳn sau 15 ngày. Bạn nhỏ không bao giờ biến mất.</p></div>`; },
  season: () => `<div class="grid wide">${Object.entries(SEASON).map(([id, s]) => { const q = seasonStatus(s, today), own = owned.includes(id), wear = cfg.season === id; return `<div class="tile sea${wear ? ' on' : ''}" data-k="season" data-v="${id}"><canvas width="${TS}" height="${TS}"></canvas><span>${s.t}</span><small>${own && !q.open ? 'Đã sưu tầm' : q.label}</small>${own ? `<button type="button" class="mini${wear ? '' : ' go'}" data-wear="${id}">${wear ? 'Cởi ra' : 'Mặc'}</button>` : q.open ? `<button type="button" class="mini go" data-claim="${id}">Nhận</button>` : `<button type="button" class="mini" data-try="${id}">${preview === id ? 'Thôi thử' : 'Thử'}</button>`}</div>`; }).join('')}</div><p class="note" style="margin-top:12px">Mỗi món chỉ nhận được trong dịp lễ đó rồi thành đồ sưu tầm. Ngoài dịp lễ chỉ có thể thử.</p>`,
  friends: () => `<div class="card"><h3>Cư dân ghé chơi</h3>${neighbors.length ? neighbors.slice(0, 3).map((n) => `<div class="row"><span>${esc(n.name)}</span><i>${isOnline(n) ? 'đang online' : `ghé ${ago(n.seen_at)}`}</i></div>`).join('') : '<p>Chưa có cư dân nào khác. Rủ bạn cùng lớp vào My Characters tạo nhân vật nhé.</p>'}</div><button type="button" class="btn" data-act="lamp">Thả đèn trời</button>`,
  photo: () => `<h3>Ánh sáng</h3><div class="chips"><button type="button" class="chip${evening ? '' : ' on'}" data-eve="0">Nắng chiều</button><button type="button" class="chip${evening ? ' on' : ''}" data-eve="1">Đêm sao</button></div><h3>Tư thế</h3><div class="chips">${[['', 'Đứng'], ['wave', 'Vẫy tay'], ['sit', 'Ngồi'], ['cheer', 'Ăn mừng']].map(([k, l]) => `<button type="button" class="chip${stance === k ? ' on' : ''}" data-st="${k}">${l}</button>`).join('')}</div><button type="button" class="btn go" style="margin-top:18px;width:100%" data-act="photo">Chụp thẻ cư dân</button><p class="note" style="margin-top:12px">Kéo nhân vật để chọn góc trước khi chụp.</p>`,
};
const NO = I('M6 6l12 12M18 6L6 18');
function fillThumbs() {
  tq.length = 0; const B = { ...cfg, ...pickKeys(DEF, []), hat: 'none', scarf: false, glasses: false, bag: false, held: '', lantern: false, season: null }, J = JSON.stringify, me = pickKeys(cfg, ['gender', 'height', 'skin', 'hair', 'hairColor', 'eyes', 'eyeColor', 'mouth', 'blush', 'freckles']);
  $$('#body .tile').forEach((b) => { const k = b.dataset.k, v = b.dataset.v, el = b.querySelector('canvas'); if ((['hat', 'pet'].includes(k) && v === 'none') || (k === 'held' && !v)) { b.classList.add('no'); el.outerHTML = NO; return; }
    let c, kind = k, id;
    if (k === 'look') c = { ...DEF, ...me, ...looksOf(cfg.gender)[v][1] }; else if (k === 'fav') { c = normCfg({ ...DEF, ...me, held: '', ...favs[v].c }); kind = 'look'; } else if (k === 'season') { c = worn({ ...DEF, ...me, ...looksOf(cfg.gender)[0][1], scarf: false, hat: 'none' }, v); kind = 'look'; } else if (k === 'height') c = { ...cfg, height: +v }; else if (k === 'pet') { c = v; id = petDays() < 5 ? 0 : petDays() < 15 ? 1 : 2; id = v + id; }
    else if (k === 'hat') { c = { ...B, hat: v }; id = v + (HATC.includes(v) ? cfg.hatColor : '') + cfg.scarfColor; } else if (k === 'hair') { c = { ...B, hair: v, eyes: 'dot' }; id = v + cfg.gender + cfg.hairColor + cfg.skin + cfg.scarfColor; } else if (k === 'eyes' || k === 'mouth') { c = { ...B, [k]: v }; id = v + cfg.gender + cfg.skin + cfg.eyeColor + cfg.hairColor + cfg.hair + cfg.eyes + cfg.mouth; }
    else if (k === 'top') { c = { ...B, top: v, hair: 'short', bottom: 'shorts' }; id = v + cfg.topColor + cfg.scarfColor + (v === 'overall' ? cfg.bottomColor : ''); } else if (k === 'bottom') { c = { ...B, top: 'tee', bottom: v }; id = v + cfg.bottomColor; } else if (k === 'shoeStyle') { c = { ...B, top: 'tee', bottom: 'shorts', shoeStyle: v }; id = v + cfg.shoes + cfg.skin; } else if (k === 'acc') { c = { ...B, [v]: true }; kind = v; id = cfg.scarfColor; } else { c = { ...B, held: v }; kind = v; id = ''; }
    thumb(el, kind, c, id ?? J(c)); });
}
const TITLE = { reg: 'Tạo cư dân mới', grad: 'Tạo nhân vật của em' };
function render(keep) {
  const tabs = mode === 'reg' ? TABS.filter((t) => REG.includes(t[0])) : mode === 'home' && group === 'life' ? LIFE : TABS; if (!tabs.some((t) => t[0] === tab)) tab = tabs[0][0];
  $('#title').textContent = opts.title || TITLE[mode] || 'My Characters'; $('#sao').textContent = `★ ${sao}`;
  if (mode !== 'home') $('#sex').innerHTML = `<b>Giới tính</b>${sexBtns()}`;
  $$('#group button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.g === group));
  $('#tabs').innerHTML = tabs.map((t) => `<button type="button" role="tab" aria-selected="${t[0] === tab}" data-tab="${t[0]}" title="${t[1]}">${t[2]}<span>${t[1]}</span></button>`).join(''); $('#tabs [aria-selected=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const b = $('#body'), y = keep ? b.scrollTop : 0; b.innerHTML = VIEW[tab](); b.scrollTop = y; fillThumbs();
}
const renderSel = () => render(true);
let tt; const toast = (m) => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = later(() => e.classList.remove('on'), 2800); };
function goTab(t) { if (tab === 'photo' && t !== 'photo') stance = ''; if (preview) { preview = null; rebuild(); } tab = t; setFriends(t === 'friends'); render(); }
$('#tabs').onclick = (e) => { const b = e.target.closest('button'); if (b) goTab(b.dataset.tab); };
$('#group').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; group = b.dataset.g; goTab(group === 'life' ? 'care' : 'look'); };
const ACTOF = { hair: ['hair', ['hair'], 1.3], eyes: ['face', null, 1.2], mouth: ['face', null, 1.2], hat: ['hat', ['hat'], 1.6], top: ['top', null, .8], bottom: ['bottom', null, .4], shoeStyle: ['shoes', ['shoes'], .15], height: ['body', null, .8], held: ['held', null, .7] };
const COLOF = { skin: 'body', hairColor: 'hair', eyeColor: 'face', topColor: 'top', bottomColor: 'bottom', shoes: 'shoes', hatColor: 'hat', scarfColor: 'scarf' };
const wake = () => { if (!sleeping) return; sleeping = false; play('stretch'); popS(); if (tab === 'care') renderSel(); };
// v142: đổi giới tính, nhớ kiểu tóc / đồ của bên kia để bấm qua lại không mất
const memo = {}, SEXK = ['hair', 'top', 'bottom', 'hat', 'eyes', 'shoeStyle'];
function setSex(g) { if (g === cfg.gender) return; wake(); if (act && act.swap) doSwap(); const p = genderPatch(cfg, g), ks = SEXK.filter((k) => p[k] !== undefined); if (cfg.gender) memo[cfg.gender] = { from: pickKeys(cfg, ks), to: pickKeys(p, ks) };
  const m = memo[g]; if (m) for (const k in m.from) if (cfg[k] === m.to[k]) p[k] = m.from[k]; change(p, 'look', ['hair', 'hat']); }
$('#sex').onclick = (e) => { const b = e.target.closest('[data-sex]'); if (b) { setSex(b.dataset.sex); $(`#sex [data-sex="${b.dataset.sex}"]`)?.focus({ preventScroll: true }); } };
$('#body').onclick = (e) => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.sex) { setSex(d.sex); return; } if (!d.act && !d.eve && !d.st) wake();
  // thay đồ thì tạm cởi món theo mùa để thấy ngay món vừa chọn
  const off = cfg.season && ['hat', 'top', 'acc'].includes(d.k) ? { season: null } : {};
  if (d.t) { change({ [d.t]: !cfg[d.t] }, 'face', null, 1.2); return; }
  if (d.c) { const n = d.c === 'scarfColor' && !cfg.scarf ? 'top' : COLOF[d.c]; change({ [d.c]: d.v }, n, n === 'hat' || n === 'hair' ? [n] : null, { hat: 1.6, hair: 1.3, face: 1.2, bottom: .4, shoes: .15 }[n]); return; }
  if (d.p) { const key = `${d.k}:${d.v}`, p = +d.p; if (sao < p) { toast(`Cần thêm ${p - sao} Sao. Làm nhiệm vụ ở Nhà tôi, mục Chăm sóc nhé`); return; } sao -= p; unlocked = [...unlocked, key]; toast(`Đã mở khóa bằng ${p} Sao`); }
  if (d.k === 'look') { change(looksOf(cfg.gender)[d.v][1], 'look', ['hat']); return; } if (d.k === 'fav') { change({ season: null, ...favs[d.v].c }, 'look', ['hat']); return; }
  if (d.k === 'acc') { change({ [d.v]: !cfg[d.v], ...off }, d.v, [d.v], d.v === 'glasses' ? 1.25 : .9); return; }
  if (d.k === 'pet') { cfg = { ...cfg, pet: d.v }; save(); putPet(); play('cheer'); popS(); renderSel(); return; }
  if (d.k) { const [n, parts, y] = ACTOF[d.k], patch = { [d.k]: d.k === 'height' ? +d.v : d.v, ...off }; if (d.k === 'bottom' && ['dress', 'aodai'].includes(cfg.top)) patch.top = 'tee'; change(patch, n, parts, y); return; }
  if (d.miss) { const m = MISS.find((x) => x.id === d.miss); claimed = { ...claimed, [m.id]: m.daily ? today : true }; sao += m.r; save(); popS(); play('cheer'); toast(`+${m.r} Sao`); renderSel(); return; }
  if (d.wear) { change({ season: cfg.season === d.wear ? null : d.wear }, 'look', ['hat']); return; }
  if (d.claim) { owned = [...owned, d.claim]; change({ season: d.claim }, 'look', ['hat']); toast(`Đã nhận ${SEASON[d.claim].t}`); return; }
  if (d.try) { preview = preview === d.try ? null : d.try; play('look', () => { rebuild(); pop(['hat'], 'look'); burst(.8, 20); }); renderSel(); return; }
  if (d.eve) { evening = d.eve === '1'; setEvening(); renderSel(); return; } if (d.st !== undefined) { stance = d.st; sleeping = false; act = null; renderSel(); return; }
  if (d.act === 'wake') wake(); if (d.act === 'lamp') { skyLamp(); toast('Đèn trời đã bay lên'); } if (d.act === 'photo') photo();
};
function setEvening() { room.userData.evening(evening); key.intensity = evening ? 1.15 : 2.15; key.color.set(evening ? '#ffc98c' : '#ffd6a4'); rim.color.set(evening ? '#9fb0ff' : '#ffb77a'); ST.children[0].intensity = evening ? .38 : .72; fill.intensity = evening ? .2 : .45; ST.environment = evening ? ENV_E : ENV; room.environment = ST.environment; size(); }
const pick = (l) => l[(Math.random() * l.length) | 0], free = (k) => O[k].filter(([v, , p]) => mode === 'grad' || !locked(k, v, p));
function randomize() { const o = { ...pick(looksOf(cfg.gender))[1] }, fit = (k, l) => pick(l.filter(([v]) => suits(cfg.gender, k, v)))[0]; if (mode !== 'reg') { o.top = fit('top', O.top); o.bottom = fit('bottom', O.bottom); o.topColor = pick(COL.topColor); o.bottomColor = pick(COL.bottomColor); } o.hat = fit('hat', free('hat')); o.hatColor = pick(COL.hatColor); o.hair = fit('hair', O.hair); o.hairColor = pick(COL.hairColor); o.season = null; sleeping = false; change(o, 'look', ['hat']); }
$('#rand').onclick = randomize;
$('#fav').onclick = () => { favs = [{ n: '', c: pickKeys(cfg, WEAR_KEYS) }, ...favs].slice(0, 5).map((f, i) => ({ ...f, n: f.n || `Bộ ${i + 1}` })); save(); toast('Đã lưu vào Bộ yêu thích'); play('cheer'); if (tab === 'look') renderSel(); };
// ảnh chân dung nền trong suốt (thẻ cư dân 2D dùng)
function portraitPng() { const c = document.createElement('canvas'); tq.length = 0; const k = buildChar(worn(cfg)), st = newPoser(); applyPose(k, st, { ...REST }, 1, 1e3); k.setFace({}); k.root.rotation.y = -.2; tS.add(k.root); const d = .62 / Math.tan(THREE.MathUtils.degToRad(10)); TR.setSize(320, 320, false); tC.position.set(0, 1.3, d); tC.lookAt(0, 1.22, 0); TR.render(tS, tC); tS.remove(k.root); k.dispose(); c.width = c.height = 320; c.getContext('2d').drawImage(tcv, 0, 0); TR.setSize(TS, TS, false); return c.toDataURL('image/png'); }
let ending = false;
function finish(skip) {
  if (ending) return; if (act && act.swap) doSwap(); const nm = $('#name').value.trim(); if (mode === 'reg' && !skip && !nm) { toast('Đặt tên cho cư dân đã nhé'); $('#name').focus(); return; } if (mode === 'reg') cfg.name = nm || cfg.name || 'Cư dân mới'; ending = true; sleeping = false; save(); let photoUrl = null; try { photoUrl = portraitPng(); } catch { /* không có ảnh thì thẻ dùng hình cũ */ }
  if (!skip) { play('cheer'); burst(1.5, 40, 1.6); popS(); toast(mode === 'reg' ? `Chào ${cfg.name}!` : mode === 'grad' ? 'Đang mở cổng trường…' : 'Đã lưu nhân vật'); }
  if (mode === 'home') { ending = false; return; } later(() => opts.onDone?.({ cfg: pickKeys(cfg, CFG_KEYS), photo: photoUrl }), skip ? 50 : 1500);
}
$('#done').onclick = () => finish(false); $('#skip').onclick = () => { if (!opts.keepOnSkip) { cfg = { ...cfg, ...pick(looksOf(cfg.gender))[1], hair: pick(O.hair.filter(([v]) => suits(cfg.gender, 'hair', v)))[0] }; rebuild(); } finish(true); };
$('#done').textContent = { reg: 'Vào Knoworld', grad: 'Vào trường' }[mode] || 'Lưu'; $('#who').hidden = mode === 'grad'; $('#sex').hidden = mode === 'home'; $('#skip').hidden = mode === 'home'; $('#fav').hidden = mode !== 'home'; $('#group').hidden = $('#sao').hidden = $('#exit').hidden = mode !== 'home'; if (opts.exitHref) $('#exit').href = opts.exitHref;
$('#name').value = cfg.name; $('#name').oninput = (e) => { cfg.name = e.target.value.slice(0, 24); clearTimeout(nameT); nameT = later(save, 500); }; let nameT = 0;
$('#snd').onclick = (e) => { snd = !snd; e.currentTarget.setAttribute('aria-pressed', snd); $('#snd').textContent = snd ? 'Tắt tiếng' : 'Bật tiếng'; popS(); };
$$('[data-rot]').forEach((b) => { b.onclick = () => { yawT = null; yawV = +b.dataset.rot * 3.4; }; });
/* chụp thẻ cư dân */
async function photo() {
  try { await document.fonts?.ready; } catch { /* */ } if (dead) return; const z0 = [...Z]; clean = true; size(); Z.splice(0, 3, 0, 0, 1); drawRoom(); const src = R.domElement, w = src.width, h = src.height, side = Math.min(w, h * (portrait() ? .62 : 1)), o = document.createElement('canvas'); o.width = 720; o.height = 1010; const g = o.getContext('2d'); g.fillStyle = '#fff6e6'; g.fillRect(0, 0, 720, 1010);
  g.save(); g.beginPath(); if (g.roundRect) g.roundRect(40, 104, 640, 660, 36); else g.rect(40, 104, 640, 660); g.clip(); g.drawImage(src, (w - side) / 2, (h - side) / 2, side, side * (660 / 640) > h ? h : side, 30, 104, 660, 660); g.restore(); clean = false; size(); Z.splice(0, 3, ...z0); drawRoom();
  g.fillStyle = '#c9502a'; g.font = '700 26px "Be Vietnam Pro",sans-serif'; g.fillText('Knoworld City · Thẻ cư dân', 42, 68); g.fillStyle = '#4a2b20'; g.font = '800 64px "Baloo 2",sans-serif'; g.fillText(cfg.name || 'Cư dân mới', 40, 846, 640); const [yy, mm, dd] = joined.split('-'); g.fillStyle = '#8a6350'; g.font = '500 26px "Be Vietnam Pro",sans-serif'; g.fillText(`Cư dân ${residentLabel()} · Nhập cư ${dd}/${mm}/${yy}`, 42, 896, 640); g.fillText(`${progress?.available ? `Streak ${progress.streak.current} ngày · ` : ''}Bạn nhỏ: ${petName()}`, 42, 936, 640);
  const url = o.toDataURL('image/png'), f = `the-cu-dan-${(cfg.name || 'knoworld').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-')}.png`, m = $('#modal'); m.hidden = false; m.innerHTML = `<div><img src="${url}" alt="Thẻ cư dân của ${esc(cfg.name)}"><p><a class="btn go" href="${url}" download="${f}">Tải ảnh</a><button type="button" class="btn" data-x="1">Đóng</button></p></div>`; m.onclick = (e) => { if (e.target === m || e.target.dataset.x) m.hidden = true; };
}
let drag = null; cv.onpointerdown = (e) => { drag = { x: e.clientX, x0: e.clientX, y0: e.clientY, t: performance.now() }; cv.setPointerCapture(e.pointerId); yawT = null; }; cv.onpointermove = (e) => { if (!drag) return; const d = (e.clientX - drag.x) * .011; yaw += d; yawV = d * 50; drag.x = e.clientX; }; cv.onpointerup = (e) => { if (!drag) return; if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 6 && performance.now() - drag.t < 350) { yawV = 0; if (sleeping) wake(); else if (!act && !stance) { play(pick(['wave', 'cheer', 'lookself'])); if (pet) pet.jump = T; } } drag = null; }; cv.onpointercancel = () => { drag = null; };
let rz; const ro = new ResizeObserver(() => { clearTimeout(rz); rz = later(size, 100); }); ro.observe(host);

/* ---------- vòng lặp ---------- */
let last = 0, slow = 0, frames = 0;
function frame(now) { if (dead) return; raf = requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; if (document.hidden) return; const dt = clamp(raw, .001, .05); frames++; if (frames > 40 && raw > .034 && !tq.length) slow++; else slow = Math.max(0, slow - 1); if (slow > 60 && DPR > 1) { DPR = Math.max(1, DPR * .75); slow = 0; size(); }
  sim(dt); drawRoom(); if (frames % 3 === 0) runThumb(); }
rebuild(); size(); render(); Z.splice(0, 3, ...zoomTarget()); if (sleeping) later(() => toast('Nhân vật ngủ gật chờ bạn đó. Chạm vào để đánh thức.'), 900); else play('wave'); raf = requestAnimationFrame(frame);
return {
  // dữ liệu từ máy chủ về sau khi đã mở trang
  sync(rec) { if (dead || !rec) return; resident = rec.id || resident; const s = rec.state; if (s) { sao = s.sao ?? sao; unlocked = s.unlocked || unlocked; owned = s.owned || owned; claimed = s.claimed || claimed; favs = s.favs || (s.slots && !favs.length ? s.slots.map((x) => ({ n: x.n, c: x.c })) : favs); joined = s.joined || joined; visitDays = Math.max(visitDays, s.visitDays || 0); if (s.lastSeen && s.lastSeen !== today && dayDiff(s.lastSeen, today) >= 3) sleeping = true; } if (rec.cfg) { cfg = normCfg({ ...rec.cfg, name: rec.name || rec.cfg.name }); $('#name').value = cfg.name; } rebuild(); render(true); if (cfg.name) save(); },
  setResident(id) { resident = id || resident; }, setProgress(p) { if (dead) return; progress = p; putPet(); if (LIFE.some((t) => t[0] === tab)) render(true); }, setNeighbors(n) { if (dead) return; neighbors = n || []; if (tab === 'friends') { setFriends(true); render(true); } },
  _test: { adv(s) { for (let i = 0; i < s * 60; i++) sim(1 / 60); }, draw: () => drawRoom(), thumbs() { while (tq.length) runThumb(); }, get cfg() { return cfg; }, R, stop() { cancelAnimationFrame(raf); } },
  destroy() { dead = true; cancelAnimationFrame(raf); timers.forEach(clearTimeout); ro.disconnect(); offs.forEach((f) => f()); try { AC?.close(); } catch { /* */ } rig?.dispose(); friends.forEach((f) => f.r.dispose()); [room, ST].forEach((s) => s.traverse((o) => { if (o.geometry) o.geometry.dispose(); })); rtB?.dispose(); [R, TR].forEach((r) => { r.dispose(); r.forceContextLoss?.(); }); host.innerHTML = ''; },
};
}
