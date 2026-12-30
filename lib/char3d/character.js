// v132: NHÂN VẬT 3D DÙNG CHUNG (đăng ký, My Characters, phim tốt nghiệp). Giữ nguyên khóa cfg cũ của My Characters.
// buildChar(cfg) → rig · newPoser() + applyPose(rig, poser, tư thế, dt) để cử động · setDetail(q) giảm số mặt cho nhân vật phụ.
import * as THREE from 'three-r160';
import { mergeGeometries, roundedBox } from './geo';
const { sin, cos, PI, min, max, abs, sqrt, floor, hypot } = Math;
let Q = 1; export const setDetail = (q) => { Q = q; }; // 1 = đầy đủ, 0.4 = đám đông
const qn = (n, m = 4) => Math.max(m, Math.round(n * Q));
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a = 0, b = 1) => max(a, min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const bump = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
export const shade = (c, k) => { const a = new THREE.Color(c); return '#' + a.lerp(new THREE.Color(k < 0 ? '#1a0f14' : '#ffffff'), abs(k)).getHexString(); };

const shade2 = (c) => '#' + new THREE.Color(c).lerp(new THREE.Color('#ff7a5c'), .22).getHexString();
/* ---------- vật liệu ---------- */
const texC = {};
function tx(kind) {
  if (texC[kind]) return texC[kind];
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, S, S);
  if (kind === 'knit') for (let y = -8; y < S + 8; y += 16) for (let x = 0; x < S; x += 16) { g.lineWidth = 6; g.lineCap = 'round'; for (const s of [-1, 1]) { g.strokeStyle = s < 0 ? '#e8e8e8' : '#d0d0d0'; g.beginPath(); g.moveTo(x + 8 + s * 6, y); g.lineTo(x + 8 + s * 1.5, y + 13); g.stroke(); } g.fillStyle = '#303030'; g.fillRect(x - .8, 0, 1.6, S); }
  if (kind === 'denim') for (let i = -S; i < S * 2; i += 4) { g.strokeStyle = i % 8 ? '#a8a8a8' : '#585858'; g.lineWidth = 2; g.beginPath(); g.moveTo(i, 0); g.lineTo(i + S, S); g.stroke(); }
  if (kind === 'cotton') for (let y = 0; y < S; y += 4) for (let x = 0; x < S; x += 4) { const v = ((x + y) / 4) % 2 ? 150 : 104; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 4, 4); }
  if (kind === 'straw') for (let y = 0; y < S; y += 8) for (let x = 0; x < S; x += 16) { g.fillStyle = (y / 8) % 2 ? '#c8c8c8' : '#a0a0a0'; g.fillRect(x + ((y / 8) % 2 ? 8 : 0), y, 14, 6); }
  if (kind === 'leather') { let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 700; i++) { const v = 90 + r() * 90 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(r() * S, r() * S, 1 + r() * 3, 0, 7); g.fill(); } }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  const R = { knit: [9, 7], denim: [9, 5], cotton: [14, 8], straw: [10, 6], leather: [4, 3] }[kind]; t.repeat.set(...R);
  return (texC[kind] = t);
}
const matC = {};
export function mat(color, kind = 'cotton') {
  const k = color + kind; if (matC[k]) return matC[k];
  const col = new THREE.Color(color), P = (o) => new THREE.MeshPhysicalMaterial({ color: col, ...o });
  const sheen = { sheen: .45, sheenRoughness: .5, sheenColor: col.clone().lerp(new THREE.Color('#fff'), .2) };
  let m;
  if (kind === 'skin') m = P({ roughness: .55, sheen: .35, sheenRoughness: .4, sheenColor: new THREE.Color('#ff8468'), clearcoat: .12, clearcoatRoughness: .5 });
  else if (kind === 'hair') m = P({ roughness: .46, clearcoat: .25, clearcoatRoughness: .42, sheen: .4, sheenRoughness: .4, sheenColor: col.clone().lerp(new THREE.Color('#fff'), .3) });
  else if (kind === 'gloss') m = P({ roughness: .22, clearcoat: .7, clearcoatRoughness: .15 });
  else if (kind === 'rubber') m = P({ roughness: .7 });
  else if (kind === 'metal') m = P({ roughness: .28, metalness: .85 });
  else if (kind === 'glow') m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6 });
  else if (kind === 'fur') m = P({ roughness: 1, ...sheen, sheen: 1 });
  else if (kind === 'leather') m = P({ roughness: .5, bumpMap: tx('leather'), bumpScale: .5, clearcoat: .15, clearcoatRoughness: .5 });
  else m = P({ roughness: .88, bumpMap: tx(kind), bumpScale: { knit: 2.6, denim: 1, cotton: .5, straw: 2 }[kind] || 1, ...sheen });
  m.side = THREE.DoubleSide; m.shadowSide = THREE.FrontSide; m.userData.shared = true;
  return (matC[k] = m);
}

/* ---------- hình học ---------- */
// lưới tham số u,v → điểm; closed: khép vòng theo u
export function surf(nu, nv, fn, closed) {
  if (Q < 1) { nu = Math.min(nu, qn(nu, 6)); nv = Math.min(nv, qn(nv, 3)); }
  const p = [], uv = [], ix = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = fn(i / nu, j / nv); p.push(q.x, q.y, q.z); uv.push(i / nu, j / nv); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  if (closed) { const n = g.attributes.normal, a = V(), b = V(); for (let j = 0; j <= nv; j++) { const i0 = j * (nu + 1), i1 = i0 + nu; a.fromBufferAttribute(n, i0); b.fromBufferAttribute(n, i1); a.add(b).normalize(); n.setXYZ(i0, a.x, a.y, a.z); n.setXYZ(i1, a.x, a.y, a.z); } }
  return g;
}
const prof = (pts) => { const c = new THREE.SplineCurve(pts.map(([y, r]) => new THREE.Vector2(r, y))); return (t) => { const q = c.getPoint(t); return [q.y, max(0.0005, q.x)]; }; };
// thân tròn xoay (u xoay ngược để pháp tuyến hướng ra ngoài)
export function lathe(pts, o = {}) {
  const f = prof(pts), sz = o.sz ?? 1, a0 = o.a0 ?? 0, a1 = o.a1 ?? PI * 2;
  return surf(o.n || 40, o.m || pts.length * 5, (u, v) => { const [y, r0] = f(v), a = lerp(a0, a1, u), r = r0 + (o.wave ? o.wave(a, y, v) : 0); return V(sin(a) * r, y, cos(a) * r * sz); }, !o.a0 && !o.a1);
}
export const ball = (r = 1, sx = 1, sy = 1, sz = 1, d = 26) => new THREE.SphereGeometry(r, qn(d, 7), qn(d * .7, 5)).scale(sx, sy, sz);
export const rbox = (w, h, d, r = .012) => roundedBox(w, h, d, Q < 1 ? 1 : 2, min(r, w / 2.01, h / 2.01, d / 2.01));
const torus = (R, r, arc = PI * 2, n = 40) => new THREE.TorusGeometry(R, r, qn(10, 5), qn(n, 8), arc);
const ring = (R, r, sz = 1) => torus(R, r).rotateX(PI / 2).scale(1, 1, sz);
const tube = (pts, r, n = 24, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), qn(n, 6), r, Q < 1 ? 5 : 8, closed);
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { if (rz) g.rotateZ(rz); if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); return g.translate(x, y, z); };
// đường chỉ may
function stitch(fn, n, len = .014, r = .0024) {
  if (Q < 1) return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)); // nhân vật phụ: bỏ đường chỉ
  const gs = [], q = new THREE.Quaternion(), X = V(1, 0, 0);
  for (let i = 0; i < n; i++) { const a = fn(i / n), b = fn((i + .4) / n), g = new THREE.CapsuleGeometry(r, len, 2, 5).rotateZ(PI / 2); q.setFromUnitVectors(X, b.clone().sub(a).normalize()); g.applyQuaternion(q); g.translate(a.x, a.y, a.z); gs.push(g); }
  return mergeGeometries(gs);
}
const circ = (R, y, sz = 1) => (t) => V(sin(t * PI * 2) * R, y, cos(t * PI * 2) * R * sz);

/* ---------- đầu ---------- */
const HX = .338, HY = .322, HZ = .325;
function hs(az, el, lift = 0) { // điểm trên mặt đầu
  const ce = cos(el), se = sin(el), x = sin(az) * ce, z = cos(az) * ce;
  const ck = 1 + .045 * bump(se, -.42, .4), k = 1 + lift / .33;
  return V(x * HX * ck * k, se * HY * k * (se < 0 ? 1 - .07 * se * se : 1), z * HZ * k * (1 + .015 * bump(se, -.3, .4)));
}
const mkHead = () => surf(56, 36, (u, v) => hs(u * PI * 2, lerp(PI / 2, -PI / 2, v)), true); const headG = mkHead(); let headLo = null;

// một lọn tóc: dải bầu dục thuôn dọc theo đường cong
function lock(pts, w, h, o = {}) {
  const P = pts.map((p) => (p.isVector3 ? p : hs(...p))), c = new THREE.CatmullRomCurve3(P), M = o.m || 14, N = 10, ctr = o.c || V(0, 0, 0), s0 = o.s0 ?? .45, tip = o.tip ?? .08;
  return surf(N, M, (u, v) => {
    const t = clamp(v, 0, 1), q = c.getPoint(t), T = c.getTangent(t), n = q.clone().sub(ctr).normalize(); n.addScaledVector(T, -n.dot(T)).normalize(); const s = V().crossVectors(T, n);
    const pr = t < .35 ? lerp(s0, 1, ss(0, .35, t)) : lerp(1, tip, ss(.35, 1.02, t) ** 1.1), end = v >= 1 || (v <= 0) ? .02 : 1, a = -u * PI * 2;
    return q.addScaledVector(s, cos(a) * w * pr * end).addScaledVector(n, sin(a) * h * pr * end);
  }, true);
}
function capHair(low, th = .05, groove = .006) {
  return surf(72, 20, (u, v) => { const a = u * PI * 2, d = a > PI ? a - PI * 2 : a, e = low(abs(d)); const el = lerp(PI / 2, e, v); return hs(a, el, v > .93 ? lerp(th, -.012, (v - .93) / .07) : th + groove * sin(d * 13) * ss(0, .5, v)); }, true);
}
function seeded(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function buildHair(c, head, part) {
  const H = c.hair, m = mat(c.hairColor, 'hair'), hat = ['beanie', 'cap', 'bucket', 'beret', 'nonla', 'noel', 'straw', 'grad'].includes(c.hat), L = [], r = seeded(11), g = part('hair', head);
  const hl = hat ? .5 : 1, k = (pts) => pts.map((p) => (p.isVector3 ? p : [p[0], p[1], (p[2] ?? .05) * (p[1] > .35 ? hl : 1)]));
  const add = (pts, w, h, o) => L.push(lock(k(pts), w, h, o));
  const crop = H === 'short' && c.gender === 'm', bk = crop ? -.42 : -.62; // v142: tóc ngắn nam cắt gọn quanh tai và gáy
  const low = (d) => (d < .75 ? .52 : d < 1.3 ? lerp(.52, crop ? .16 : .0, ss(.75, 1.3, d)) : lerp(crop ? .16 : .0, bk, ss(1.3, 2.1, d)));
  L.push(capHair(low, hat ? .03 : .052));
  // mái
  const bangs = (list, w = .085) => list.forEach(([a0, a1, e, ww]) => add([[a0 * .55, 1.12, .055], [lerp(a0, a1, .4), .78, .075], [lerp(a0, a1, .8), .5, .066], [a1, e, .03]], ww || w, .036));
  const sides = (e, w = .06) => [-1, 1].forEach((s) => { add([[s * 1.15, .62, .06], [s * 1.3, .22, .06], [s * 1.24, -.12, .045], [s * 1.13, e, .025]], w, .034); add([[s * 1.5, .5, .06], [s * 1.6, .1, .065], [s * 1.52, -.25, .05], [s * 1.42, e - .08, .03]], w * 1.1, .036); });
  const back = (e, n = 9, w = .09, fl = .05) => { for (let i = 0; i < n; i++) { const a = lerp(1.75, PI * 2 - 1.75, i / (n - 1)), j = r() * .12; add([hat ? [a, .28, .0] : [a, .7, .06], [a, hat ? .1 : .2, hat ? .05 : .07], [a, e * .6, .062], [a + (r() - .5) * .16, e - j, fl]], w, .04); } };
  const tufts = (l) => { if (!hat) l.forEach(([a, e, a2, lift, w]) => add([[a, 1.0, .05], [lerp(a, a2, .5), lerp(1, e, .6), .1], [a2, e, lift]], w || .06, .032, { s0: .7 })); };
  if (H === 'messy') {
    bangs([[-.95, -.95, .2], [-.6, -.62, .3], [-.25, -.4, .2], [.1, -.06, .34, .095], [.4, .32, .22], [.75, .72, .28], [1, 1.02, .16]]); sides(-.32); back(-.62, 9, .095, .085);
    tufts([[.4, 1.15, 2.4, .17], [-.8, 1.0, -2.0, .16], [2.6, .85, 3.0, .15], [1.6, .7, 1.75, .14, .055], [-1.7, .75, -1.85, .14, .055]]);
  } else if (H === 'short') {
    bangs([[-.2, -.98, .3, .1], [0, -.6, .32, .1], [.2, -.2, .36, .1], [.45, .2, .4, .1], [.8, .62, .42, .09], [1.05, 1.0, .3, .08]]); if (crop) { sides(.14, .042); back(-.3, 9, .08, .012); tufts([[-.5, 1.12, .5, .085, .07], [-.9, .95, .2, .08, .065]]); } else { sides(-.08, .05); back(-.5, 9, .09, .02); tufts([[.9, 1.1, 1.5, .1, .06]]); }
  } else if (H === 'fluffy') {
    for (let i = 0; i < 62; i++) { const y = 1 - (i / 62) * 1.45, el = Math.asin(clamp(y, -1, 1)), a = i * 2.39996, d = abs(((a + PI) % (PI * 2)) - PI); if (el < -.42 || el < low(d) + (d < 1.2 ? -.06 : .02)) continue; if (hat && el > .45) continue; const q = hs(a, el, .055), s = .078 + r() * .028; L.push(at(ball(s, 1, 1, 1, 14), q.x, q.y, q.z)); L.push(at(torus(s * .55, s * .3, 5, 14), q.x * 1.13, q.y * 1.13, q.z * 1.13, r() * 2, a)); }
    [-.8, -.48, -.16, .16, .48, .8].forEach((a, i) => { const q = hs(a, .4 - (i % 2) * .06, .05); L.push(at(ball(.075, 1, 1, .8, 14), q.x, q.y, q.z)); });
  } else if (H === 'bob') {
    bangs([[-.9, -.9, .24], [-.6, -.6, .22], [-.3, -.3, .21], [0, 0, .2], [.3, .3, .21], [.6, .6, .22], [.9, .9, .24]], .075);
    for (let i = 0; i < 15; i++) { const a = lerp(1.08, PI * 2 - 1.08, i / 14); add([hat ? [a, .3, .0] : [a, .75, .06], [a, hat ? .08 : .2, hat ? .06 : .085], [a, -.45, .115], [a > PI ? a + .06 : a - .06, -.98, .1]], .092, .045, { tip: .35 }); }
  } else if (H === 'long' || H === 'pony' || H === 'twin' || H === 'bun') {
    if (H === 'long') bangs([[.1, -.98, .1, .085], [.12, -.68, .3, .09], [.16, -.3, .42, .085], [.18, .5, .4, .085], [.2, .82, .27, .09], [.2, 1.05, .08, .08]]);
    else bangs([[-.85, -.92, .16], [-.5, -.55, .28], [-.18, -.22, .3], [.16, .14, .28], [.5, .5, .3], [.85, .92, .16]], .08);
    sides(-.5, .052);
    if (H !== 'long') back(-.5, 9, .085, .02);
  }
  const parts = [];
  const sway = (x, y, z, fn, amp = 1) => { const sg = new THREE.Group(); sg.position.set(x, y, z); const G2 = []; fn(G2); sg.add(M3(mergeGeometries(G2), m)); g.add(sg); parts.push({ g: sg, amp }); return sg; };
  if (H === 'long') sway(0, hat ? -.1 : .02, -.12, (G) => { for (let i = 0; i < 9; i++) { const u = (i / 8) * 2 - 1, x = u * .3, z = -.24 + u * u * .17; G.push(lock([V(x * .85, .16, z + .02), V(x * 1.08, -.14, z - .06), V(x * 1.05, -.42, z - .05), V(x * .92, -.64 - (i % 3) * .03, z + .02)], .1, .05, { c: V(0, -.2, .3), tip: .4 })); } }, .6);
  if (H === 'twin') [-1, 1].forEach((s) => { const sg = sway(s * .34, .06, -.12, (G) => { [[0, 0], [.05, .02], [-.045, .03], [.01, -.05]].forEach(([dx, dz], i) => G.push(lock([V(0, .02, 0), V(s * .1 + dx, -.06, dz), V(s * .15 + dx * 1.4, -.24, dz * 1.4), V(s * (.09 + i * .02), -.44 - i * .02, dz)], .07, .055, { c: V(-s * .3, 0, 0), tip: .15 }))); }, 1.2); sg.add(M3(at(torus(.05, .022), 0, 0, 0, 0, PI / 2), mat(c.scarfColor, 'knit'))); });
  if (H === 'pony') { const sg = sway(0, hat ? -.02 : .2, -.3, (G) => { [[0, 0], [.055, .01], [-.055, .01], [0, -.05]].forEach(([dx, dz], i) => G.push(lock([V(0, .02, .02), V(dx, .06, -.14 + dz), V(dx * 1.7, -.16, -.24 + dz), V(dx * .8 + .03, -.46 - i * .02, -.17)], .075, .06, { c: V(0, -.1, .2), tip: .12 }))); }, 1.2); sg.add(M3(at(torus(.055, .024), 0, .03, -.02, .5), mat(c.scarfColor, 'knit'))); }
  if (H === 'bun') { const y = hat ? .02 : .38, z = hat ? -.36 : -.1; L.push(at(ball(.125, 1.1, .92, 1.1), 0, y, z)); for (let i = 0; i < 3; i++) L.push(at(torus(.09 - i * .025, .034), 0, y + .02 + i * .035, z, PI / 2 + .15 * i, 0, .2)); g.add(M3(at(ring(.105, .02), 0, y - .085, z), mat(c.scarfColor, 'knit'))); }
  g.add(M3(mergeGeometries(L), m));
  return parts;
}

/* ---------- mặt vẽ ---------- */
const FA = [-.98, .98], FE = [-.82, .56], FW = 1024, FH = 721;
const mkFace = (a, b) => { const faceG = surf(a, b, (u, v) => hs(lerp(FA[0], FA[1], u), lerp(FE[1], FE[0], v), .0022)); const uv = faceG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i)); return faceG; }; const faceG = mkFace(40, 30); let faceLo = null;
function drawFace(g, c, ex, W) {
  const k = W / FW, S = FW / (FA[1] - FA[0]); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, FW, FH);
  const X = (a) => (a - FA[0]) * S, Y = (e) => (FE[1] - e) * S, ink = '#2a1a1c', lip = '#a8433f';
  g.lineCap = 'round'; g.lineJoin = 'round';
  const blush = (c.blush !== false ? .5 : 0) + (ex.blush || 0);
  if (blush) for (const s of [-1, 1]) { const x = X(s * .68), y = Y(-.36), r = g.createRadialGradient(x, y, 0, x, y, 98); r.addColorStop(0, `rgba(255,112,96,${.75 * blush})`); r.addColorStop(1, 'rgba(255,112,96,0)'); g.fillStyle = r; g.beginPath(); g.ellipse(x, y, 98, 72, 0, 0, 7); g.fill(); }
  if (c.freckles) { g.fillStyle = 'rgba(150,80,50,.6)'; for (const s of [-1, 1]) [[.45, -.18], [.53, -.23], [.6, -.17], [.5, -.12]].forEach(([a, e]) => { g.beginPath(); g.arc(X(s * a), Y(e), 5, 0, 7); g.fill(); }); }
  const E0 = c.eyes, lx = (ex.lx || 0) * 13, ly = (ex.ly || 0) * 11;
  for (const s of [-1, 1]) {
    const x = 0, y = 0; g.save(); g.translate(X(s * .4), Y(-.1)); g.scale(1.58, 1.58); let e = ex.eyes || E0; if (e === 'wink') e = s > 0 ? 'smile' : 'round';
    if (ex.closed && !['smile'].includes(e)) e = 'shut';
    g.strokeStyle = ink; g.fillStyle = ink;
    if (e === 'smile') { g.lineWidth = 13; g.beginPath(); g.arc(x, y + 24, 38, PI * 1.13, PI * 1.87); g.stroke(); }
    else if (e === 'shut') { g.lineWidth = 12; g.beginPath(); g.arc(x, y - 18, 38, PI * .14, PI * .86); g.stroke(); }
    else if (e === 'star' || e === 'heart') { g.save(); g.translate(x + lx, y + ly); g.fillStyle = e === 'star' ? '#e9a227' : '#e0506a'; g.beginPath(); if (e === 'star') for (let i = 0; i < 10; i++) { const a = (i * PI) / 5 - PI / 2, q = i % 2 ? 19 : 42; g.lineTo(cos(a) * q, sin(a) * q); } else { g.moveTo(0, 38); g.bezierCurveTo(-62, -4, -30, -48, 0, -16); g.bezierCurveTo(30, -48, 62, -4, 0, 38); } g.closePath(); g.lineWidth = 8; g.strokeStyle = g.fillStyle; g.stroke(); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-10, -12, 7, 0, 7); g.fill(); g.restore(); }
    else {
      const dot = e === 'dot', rw = dot ? 19 : e === 'sparkle' ? 41 : 36, rh = dot ? 23 : e === 'sparkle' ? 54 : 49, cx = x + lx, cy = y + ly;
      g.save(); if (e === 'sleepy' || e === 'cool') { g.beginPath(); g.rect(x - 90, y - 12, 180, 120); g.clip(); }
      const q = g.createLinearGradient(0, cy - rh, 0, cy + rh); q.addColorStop(0, '#1b1013'); q.addColorStop(.5, dot ? '#1b1013' : shade(c.eyeColor || '#2b2140', -.25)); q.addColorStop(1, dot ? '#1b1013' : shade(c.eyeColor || '#2b2140', .28)); g.fillStyle = q; g.beginPath(); g.ellipse(cx, cy, rw, rh, 0, 0, 7); g.fill();
      if (!dot) { g.fillStyle = '#150c10'; g.beginPath(); g.ellipse(cx, cy - 2, rw * .5, rh * .52, 0, 0, 7); g.fill(); }
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx - rw * .3, cy - rh * .38, rw * .32, rh * .27, 0, 0, 7); g.fill(); g.globalAlpha = .85; g.beginPath(); g.arc(cx + rw * .36, cy + rh * .4, rw * .15, 0, 7); g.fill(); if (e === 'sparkle') { g.beginPath(); g.arc(cx + rw * .3, cy - rh * .3, 6, 0, 7); g.fill(); } g.globalAlpha = 1; g.restore();
      g.lineWidth = 9; g.strokeStyle = ink;
      if (e === 'sleepy' || e === 'cool') { g.lineWidth = 12; g.beginPath(); g.moveTo(x - 42, y - 10 + (e === 'cool' ? s * -8 : 0)); g.lineTo(x + 42, y - 10 + (e === 'cool' ? s * 8 : 0)); g.stroke(); }
      if (e === 'lashes') for (const [a, b, q2, d] of [[30, -36, 52, -50], [36, -18, 60, -24]]) { g.beginPath(); g.moveTo(cx + s * a, cy + b); g.lineTo(cx + s * q2, cy + d); g.stroke(); }
      if (c.gender === 'f' && e !== 'lashes') { g.lineWidth = 8; for (const [a, b, q2, d] of [[.72, -.72, 15, -11], [.95, -.36, 17, -5]]) { g.beginPath(); g.moveTo(cx + s * rw * a, cy + rh * b); g.lineTo(cx + s * (rw * a + q2), cy + rh * b + d); g.stroke(); } } // v142
      if (e === 'lashes') { g.beginPath(); g.ellipse(cx, cy, rw + 2, rh + 2, 0, PI * 1.1, PI * 1.9); g.stroke(); }
    }
    // mày
    const b = ex.brow || 0; g.lineWidth = c.gender === 'm' ? 19 : c.gender === 'f' ? 10 : 13; g.strokeStyle = shade(c.hairColor, -.2); g.globalAlpha = .9; g.beginPath(); g.moveTo(x - s * 28, y - 82 - abs(b) * 16); g.quadraticCurveTo(x, y - 96 - abs(b) * 5, x + s * 32, y - 80 + abs(b) * (b < 0 ? 14 : 8)); g.stroke(); g.globalAlpha = 1; g.restore();
  }
  g.save(); g.translate(X(0), Y(-.41)); g.scale(1.3, 1.3); const x = 0, y = 0; let mo = ex.mouth || c.mouth || 'smile'; g.strokeStyle = '#7a2f30'; g.fillStyle = lip; g.lineWidth = 9;
  const open = (w, h) => { g.beginPath(); g.moveTo(x - w, y - 8); g.quadraticCurveTo(x, y + 2, x + w, y - 8); g.quadraticCurveTo(x + w * .8, y + h, x, y + h); g.quadraticCurveTo(x - w * .8, y + h, x - w, y - 8); g.closePath(); g.fillStyle = '#7d2a2f'; g.fill(); g.save(); g.clip(); g.fillStyle = '#ef7f7a'; g.beginPath(); g.ellipse(x, y + h, w * .7, h * .42, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - w, y - 12, w * 2, h * .3); g.restore(); };
  if (mo === 'smile') { g.beginPath(); g.arc(x, y - 26, 34, PI * .2, PI * .8); g.stroke(); }
  if (mo === 'grin') open(44, 44); if (mo === 'laugh') open(50, 58);
  if (mo === 'cat') { g.beginPath(); g.arc(x - 18, y - 8, 18, 0, PI * .95); g.stroke(); g.beginPath(); g.arc(x + 18, y - 8, 18, PI * .05, PI); g.stroke(); }
  if (mo === 'tongue') { g.fillStyle = '#ef7f7a'; g.beginPath(); g.ellipse(x + 8, y + 12, 16, 21, 0, 0, 7); g.fill(); g.beginPath(); g.arc(x, y - 26, 36, PI * .16, PI * .84); g.stroke(); }
  if (mo === 'o') { g.beginPath(); g.ellipse(x, y, 14, 18, 0, 0, 7); g.fillStyle = '#7d2a2f'; g.fill(); }
  if (mo === 'smirk') { g.beginPath(); g.moveTo(x - 24, y + 2); g.quadraticCurveTo(x + 8, y + 12, x + 30, y - 12); g.stroke(); }
  if (mo === 'flat') { g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x + 20, y); g.stroke(); }
  if (mo === 'shy') { g.lineWidth = 8; g.beginPath(); g.moveTo(x - 20, y + 2); g.quadraticCurveTo(x - 8, y - 9, x, y); g.quadraticCurveTo(x + 9, y + 8, x + 20, y - 2); g.stroke(); }
  g.restore();
}

/* ---------- thân, tay chân ---------- */
export const RIG = { hipY: .5, armL: .44, legL: .43, sh: [.158, .315, 0], hj: [.088, -.01, 0], neck: .4, head: .325 };
const TOR = [[-.13, .176], [-.05, .173], [.06, .165], [.18, .154], [.28, .146], [.345, .112], [.385, .068], [.42, .05]];
const torF = (() => { const f = prof(TOR), a = []; for (let i = 0; i <= 100; i++) a.push(f(i / 100)); return (y) => { let i = a.findIndex((q) => q[0] >= y); if (i < 0) i = 100; if (i === 0) return a[0][1]; const [y0, r0] = a[i - 1], [y1, r1] = a[i]; return lerp(r0, r1, (y - y0) / (y1 - y0 || 1)); }; })();
const TZ = .82;
const fold = (n = 5, amp = .0035) => (a, y) => amp * (sin(a * n + y * 26) + .6 * sin(a * 3 - y * 41 + 1));
const shell = (off, y0, y1, o = {}) => { const a0 = o.gap || 0; return surf(o.n || 48, 16, (u, v) => { const y = lerp(y1, y0, v), a = lerp(a0, PI * 2 - a0, u), r = torF(y) + off + (o.flare || 0) * ss(.2, 1, v) ** 1.5 + (o.puff || 0) * bump(v, .72, .22) + (o.wave ? o.wave(a, y, v) : 0); return V(sin(a) * r, y, cos(a) * r * TZ); }, !a0); };
const fp = (x, y, off) => { const r = torF(y) + off; return V(x, y, sqrt(max(0, r * r - x * x)) * TZ); };
const patch = (x0, x1, y0, y1, off, f) => surf(8, 8, (u, v) => { const y = lerp(y1, y0, v); let a = lerp(x0, x1, u); if (f) a = f(a, v); return fp(a, y, off); });
export const M3x = (g, m) => new THREE.Mesh(g, m); const M3 = M3x;
const ix4 = [], qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), DN = V(0, -1, 0);

function makeLimb(L) {
  const g = new THREE.Group(), b0 = new THREE.Bone(), b1 = new THREE.Bone(); b1.position.y = -L / 2; b0.add(b1); g.add(b0); g.updateMatrixWorld(true);
  const sk = new THREE.Skeleton([b0, b1]), l = { g, b0, b1, L, sk };
  l.skin = (pts, m, part, o = {}) => {
    const geo = lathe(pts.map(([y, r]) => [-y, r]), { n: o.n || 18, m: o.m || 22, sz: o.sz, wave: o.wave }), p = geo.attributes.position, si = [], sw = [];
    for (let i = 0; i < p.count; i++) { const w = ss(L / 2 - .075, L / 2 + .075, -p.getY(i)); si.push(0, 1, 0, 0); sw.push(1 - w, w, 0, 0); }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    const me = new THREE.SkinnedMesh(geo, m); me.frustumCulled = false; me.userData.part = part; g.add(me); me.bind(sk, new THREE.Matrix4()); return me;
  };
  return l;
}
const tA = V(), tB = V(), tE = V(), tP = V();
function solve(l, S, T, pole, maxS = 1.3) {
  const h = l.L / 2, d = tA.copy(T).sub(S); let D = d.length() || 1e-4; const s = clamp(D / (l.L * .998), 1, maxS), len = h * s; if (D > len * 2) { d.multiplyScalar((len * 2) / D); D = len * 2; }
  tP.copy(pole).addScaledVector(d, -pole.dot(d) / (D * D)).normalize();
  tE.copy(S).addScaledVector(d, .5).addScaledVector(tP, sqrt(max(0, len * len - (D * D) / 4)));
  l.g.position.copy(S); tB.copy(tE).sub(S).normalize(); qa.setFromUnitVectors(DN, tB); l.b0.quaternion.copy(qa);
  tB.copy(S).add(d).sub(tE).normalize(); qb.setFromUnitVectors(DN, tB); l.b1.quaternion.copy(qa.invert().multiply(qb)); l.b1.position.y = -len;
}

/* ---------- dựng nhân vật ---------- */
export function buildChar(c0, opt = {}) {
  const c = c0, h = +c.height || 1, root = new THREE.Group(), body = new THREE.Group(), hips = new THREE.Group(), chest = new THREE.Group(), neck = new THREE.Group(), head = new THREE.Group();
  root.add(body); body.add(hips); chest.position.y = .05; hips.add(chest); neck.position.y = RIG.neck; chest.add(neck); head.position.y = RIG.head; neck.add(head); if (c.gender === 'm') { chest.scale.x = 1.06; neck.scale.x = 1 / 1.06; } root.scale.set(.97 + .03 * h, h, .97 + .03 * h);
  const parts = {}, part = (n, to) => { const g = new THREE.Group(); g.userData.part = n; to.add(g); (parts[n] = parts[n] || []).push(g); return g; };
  const put = (g, geo, m) => { const x = M3(geo, m); g.add(x); return x; };
  const skin = mat(c.skin, 'skin'), T = c.top, one = T === 'aodai' || T === 'dress' || T === 'gown', B = one ? (T === 'aodai' || T === 'gown' ? 'pants' : null) : c.bottom;
  const tc = c.topColor, bc = T === 'gown' ? '#2a2a33' : T === 'aodai' ? '#fbf7f0' : T === 'dress' ? tc : c.bottomColor, thr = '#f7ead0';
  /* tay */
  const arms = [-1, 1].map((s) => {
    const l = makeLimb(RIG.armL); chest.add(l.g); l.s = s; const L = l.L, e = part('body', l.b1); e.position.y = -L / 2;
    l.skin([[0, .001], [.0, .035], [.03, .046], [.2, .041], [.36, .037], [L, .034], [L + .005, .001]], skin, 'body');
    put(e, at(ball(.044, .86, 1, 1), 0, -.022, .0), skin); [-.024, -.008, .009, .024].forEach((z, i) => put(e, at(new THREE.CapsuleGeometry(.0155, .02 - abs(i - 1.5) * .005, 5, 12), -s * .008, -.054, z, 0, 0, s * .2), skin)); put(e, at(new THREE.CapsuleGeometry(.0145, .016, 5, 12), -s * .022, -.028, .036, -.5, 0, s * -.3), skin);
    l.hand = new THREE.Group(); l.hand.position.y = -L / 2 - .045; l.b1.add(l.hand); return l;
  });
  /* chân + giày */
  const legs = [-1, 1].map((s) => {
    const l = makeLimb(RIG.legL); body.add(l.g); l.s = s; const L = l.L;
    l.skin([[-.02, .001], [-.02, .06], [.05, .064], [.2, .052], [.36, .045], [L + .03, .043], [L + .035, .001]], skin, 'body');
    l.foot = new THREE.Group(); body.add(l.foot); buildShoe(c, part('shoes', l.foot), put, s);
    const st = c.shoeStyle || 'sneaker'; if (st !== 'sandal' && (!B || !['pants', 'jeans', 'cargo'].includes(B))) l.skin([[L - (st === 'mary' ? .1 : .13), .001], [L - (st === 'mary' ? .1 : .13), .05], [L - .09, .0535], [L - .03, .049], [L + .035, .05]], mat(st === 'mary' ? '#ffffff' : '#f3ece0', 'knit'), 'shoes');
    return l;
  });
  /* đầu */
  const hb = part('body', head); put(hb, Q < 1 ? (headLo = headLo || mkHead()) : headG, skin); put(hb, at(ball(.021, 1.15, .85, .75, 16), 0, -.075, .331), mat(shade2(c.skin), 'skin'));
  [-1, 1].forEach((s) => { put(hb, at(ball(.062, .55, 1, .8, 18), s * .345, -.03, 0, 0, s * .3), skin); });
  put(part('body', chest), lathe([[.3, .06], [.38, .052], [.46, .055]], { n: 20, sz: .95 }), skin);
  const FWp = opt.faceW || 1024, cv = document.createElement('canvas'); cv.width = FWp; cv.height = Math.round((FWp * FH) / FW); const ftex = new THREE.CanvasTexture(cv); ftex.colorSpace = THREE.SRGBColorSpace; ftex.anisotropy = 8;
  const fmat = new THREE.MeshPhysicalMaterial({ map: ftex, transparent: true, roughness: .4, clearcoat: .4, clearcoatRoughness: .3, polygonOffset: true, polygonOffsetFactor: -2 }); const fm = put(hb, Q < .5 ? (faceLo = faceLo || mkFace(30, 22)) : faceG, fmat); fm.userData.keep = 1; fm.renderOrder = 1;
  let fkey = ''; const setFace = (ex) => { const k = [ex.eyes, ex.mouth, ex.closed ? 1 : 0, Math.round((ex.lx || 0) * 3), Math.round((ex.ly || 0) * 3), Math.round((ex.brow || 0) * 4), Math.round((ex.blush || 0) * 4)].join(); if (k === fkey) return; fkey = k; drawFace(cv.getContext('2d'), c, ex, FWp); ftex.needsUpdate = true; }; setFace({});
  const sway = buildHair(c, head, part);
  /* áo quần */
  buildTop(c, { chest, hips, arms, legs, part, put, sway, tc, thr, skin });
  if (B || T === 'dress') buildBottom(c, B, bc, { hips, legs, part, put, sway, thr });
  put(part('body', chest), shell(-.004, -.02, .36), T ? mat(['tee', 'sport'].includes(T) ? tc : '#f6efe4', 'cotton') : skin);
  buildHat(c, { head, part, put, sway });
  buildAcc(c, { head, chest, part, put, sway });
  let held = null; if (c.held || (c.lantern && c.held === undefined)) { held = new THREE.Group(); held.userData.part = 'held'; root.add(held); buildHeld(c.held || 'lantern', held, put, c); }
  /* gộp lưới tĩnh cùng vật liệu để nhẹ máy */
  Object.values(parts).flat().forEach(compact); sway.forEach((s) => compact(s.g)); if (held) compact(held);
  root.traverse((o) => { if (o.isMesh) { o.castShadow = o !== fm && o.material !== GLASS; o.receiveShadow = true; if (o.isSkinnedMesh) (parts[o.userData.part] = parts[o.userData.part] || []).push(o); } });
  return { root, body, hips, chest, neck, head, arms, legs, parts, sway, held, setFace, c, h, dispose() { root.traverse((o) => { if (o.isMesh && o.geometry !== headG && o.geometry !== headLo && o.geometry !== faceG && o.geometry !== faceLo) o.geometry.dispose(); }); ftex.dispose(); fmat.dispose(); } };
}
function compact(g) {
  const by = new Map(); [...g.children].forEach((o) => { if (o.isMesh && !o.isSkinnedMesh && !o.userData.keep) { const a = by.get(o.material) || []; a.push(o); by.set(o.material, a); } });
  by.forEach((l, m) => { l = l.filter((o) => { if (o.geometry.attributes.position.count) return true; g.remove(o); return false; }); if (l.length < 2) return; const gs = l.map((o) => { o.updateMatrix(); return o.geometry.clone().applyMatrix4(o.matrix); }); l.forEach((o) => g.remove(o)); g.add(M3(mergeGeometries(gs), m)); });
}

function buildShoe(c, g, put, s) {
  const col = c.shoes, st = c.shoeStyle || 'sneaker', D = shade(col, -.35), up = (w, h, l, z = .035, y = -.03) => { const q = ball(1, w, h, l, 28), p = q.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -.03) p.setY(i, -.03 + (p.getY(i) + .03) * .15); q.computeVertexNormals(); return at(q, 0, y, z); };
  const sole = (w, h, l, z = .035) => { const x = new THREE.Shape(), r = w; x.absellipse(0, l - r, r, r * 1.02, 0, PI); x.absellipse(0, -l + r * .85, r * .85, r * .85, PI, PI * 2); return at(new THREE.ExtrudeGeometry(x, { depth: h, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 3, curveSegments: 18 }), 0, -.082, z, -PI / 2, PI); };
  const cuff = (y0, y1, r0, r1) => lathe([[y0, r0], [(y0 + y1) / 2, (r0 + r1) / 2 + .003], [y1, r1], [y1 + .008, r1 - .008]], { n: 26, sz: 1.06 });
  if (st === 'sneaker') {
    put(g, sole(.07, .028, .125), mat('#fbf6ec', 'rubber')); put(g, up(.068, .066, .12), mat(col, 'leather')); put(g, up(.072, .04, .06, .102, -.04), mat('#fbf6ec', 'rubber')); put(g, cuff(-.02, .035, .056, .057), mat(col, 'leather')); put(g, at(ring(.055, .011, 1.06), 0, .034, 0), mat(D, 'cotton'));
    for (let i = 0; i < 3; i++) put(g, at(new THREE.CapsuleGeometry(.0052, .046, 3, 8), 0, .03 - i * .013, .058 + i * .019, 0, 0, PI / 2), mat('#fffaf0', 'cotton'));
    [-1, 1].forEach((k) => put(g, at(rbox(.004, .03, .05, .002), k * .066, -.03, .01, 0, 0, k * -.12), mat('#fbf6ec', 'rubber')));
  } else if (st === 'boot') {
    put(g, sole(.074, .034, .128), mat('#3b2a26', 'rubber')); put(g, up(.07, .072, .122), mat(col, 'leather')); { const lp = !c.top || c.top === 'aodai' || (c.top !== 'dress' && ['pants', 'jeans', 'cargo'].includes(c.bottom)); put(g, cuff(-.02, lp ? .04 : .085, .06, lp ? .052 : .062), mat(col, 'leather')); if (!lp) { put(g, at(ring(.06, .014, 1.06), 0, .088, 0), mat(D, 'leather')); put(g, stitch(circ(.0665, .062, 1.06), 26, .009, .0018), mat('#f2d9a8')); } }
    for (let i = 2; i < 4; i++) put(g, at(new THREE.CapsuleGeometry(.0048, .042, 3, 8), 0, .066 - i * .021, .064 + max(0, i - 1) * .015, 0, 0, PI / 2 + (i % 2 ? .25 : -.25)), mat('#f2d9a8', 'cotton')); put(g, stitch((t) => V(sin(t * PI - PI / 2) * .062, -.022 + cos(t * PI - PI / 2) * .012, .09 + cos(t * PI - PI / 2) * .045), 12, .008, .0018), mat('#f2d9a8'));
  } else if (st === 'mary') {
    put(g, sole(.066, .022, .118), mat(D, 'rubber')); put(g, up(.064, .042, .116, .035, -.042), mat(col, 'gloss')); put(g, surf(24, 4, (u, v) => { const a = lerp(-1.75, 1.75, u); return V(sin(a) * .0615, -.012 + cos(a) * .018 + lerp(-.009, .009, v), .025 + cos(a) * .034); }), mat(col, 'gloss')); put(g, at(ball(.0085), s * .06, .0, .034), mat('#e9c46a', 'metal'));
  } else { // sandal
    put(g, sole(.068, .026, .12), mat('#c99a63', 'leather')); put(g, up(.054, .036, .108, .035, -.045), mat(c.skin, 'skin'));
    [[.095, .024, .06], [.045, .044, .062]].forEach(([z, y, w]) => put(g, surf(24, 4, (u, v) => { const a = lerp(-1.7, 1.7, u); return V(sin(a) * w, -.052 + max(0, cos(a)) * (y + .012), z + lerp(-.014, .014, v)); }), mat(col, 'leather'))); put(g, at(ring(.051, .008, 1.05), 0, .008, -.004), mat(col, 'leather'));
  }
}

function sleeves(ctx, o) { // o: kind, len, r, cuff
  const { arms, part, put, tc } = ctx, m = mat(o.color || tc, o.kind); arms.forEach((l) => {
    const r = o.r || .064, e = o.len || .405, short = e < .3; l.skin([[-.012, .001], [-.02, r * .55], [.0, r * .92], [.05, r], [e * .55, r * (short ? 1.06 : .97)], [e - .02, r * (short ? 1.14 : o.puff ? 1.08 : .9)], [e, r * (short ? 1.12 : .8)], [e + .001, r * .5]], m, 'top', { m: 40, wave: (a, y) => (short ? .0012 : .0024) * (sin(y * 50 + a * 1.5) + .6 * sin(y * 95 - a * 2)) * ss(0, .1, -y) });
    if (o.cuff) { const g = part('top', short ? l.b0 : l.b1); g.position.y = short ? -e : -(e - l.L / 2); put(g, at(ring(r * (short ? 1.12 : .74), .011), 0, .004, 0), mat(o.cuff, o.kind === 'knit' ? 'knit' : 'cotton')); if (!short && o.kind === 'knit') put(g, at(ring(r * .72, .012), 0, -.014, 0), mat(o.cuff, 'knit')); }
  });
}
function collar(put, g, m, w = .062, y = .385) { [-1, 1].forEach((s) => put(g, surf(8, 5, (u, v) => { const a = lerp(.06, 2.4, u) * s, r = .066 + v * (.034 + .03 * bump(u, 0, .25)), yy = y + .012 - v * (w * .62 + .03 * bump(u, 0, .3)); return V(sin(a) * r, yy, cos(a) * r * .9 + .004 + .012 * v * (1 - u)); }), m)); }
const button = (put, g, x, y, off, col, r = .0105) => { const p = fp(x, y, off); put(g, at(new THREE.CylinderGeometry(r, r, .006, 16), p.x, p.y, p.z, PI / 2), mat(col, 'gloss')); };

function buildTop(c, ctx) {
  const { chest, hips, part, put, sway, tc, thr } = ctx, T = c.top, g = part('top', chest), dk = shade(tc, -.14), lt = shade(tc, .25), sc = c.scarfColor;
  const skirtTail = (y0, y1, r0, r1, m, o = {}) => { const s = new THREE.Group(); s.userData.part = 'top'; s.position.y = y0; part('top', hips).add(s); s.add(M3(surf(o.n || 72, 14, (u, v) => { const a = lerp(o.gap || 0, PI * 2 - (o.gap || 0), u), r = lerp(r0, r1, v ** .85) + (o.w || .008) * v * sin(a * (o.k || 9)); return V(sin(a) * r, -v * (y0 - y1), cos(a) * r * .88); }, !o.gap), m)); sway.push({ g: s, amp: .35, skirt: 1 }); return s; };
  if (T === 'tee' || T === 'sport') {
    put(g, shell(.014, -.13, .375, { flare: .014, wave: fold() }), mat(tc)); put(g, at(ring(.07, .011, .9), 0, .378, .004), mat(T === 'sport' ? sc : dk, 'knit')); sleeves(ctx, { len: .17, r: .07, cuff: T === 'sport' ? sc : dk }); put(g, stitch((t) => { const a = t * PI * 2, r = torF(-.13) + .029; return V(sin(a) * r, -.112, cos(a) * r * TZ); }, 40, .012), mat(lt));
    if (T === 'sport') { [-1, 1].forEach((s) => put(g, surf(4, 12, (u, v) => { const y = lerp(.28, -.16, v), a = s * (PI / 2 + lerp(-.13, .13, u)), r = torF(y) + .021 + .012 * v; return V(sin(a) * r, y, cos(a) * r * TZ); }), mat(sc))); put(g, patch(-.05, .035, .16, .2, .02), mat('#fffaf0')); put(g, patch(-.012, .03, .02, .165, .02, (x, v) => x + .03 - v * .045), mat('#fffaf0')); }
    else put(g, new THREE.ShapeGeometry(star(.05)).translate(0, 0, 0).applyMatrix4(new THREE.Matrix4().makeTranslation(0, .15, torF(.15) * TZ + .021)), mat(lt === '#ffffff' ? sc : lt));
  }
  if (T === 'shirt' || T === 'overall') {
    const m = mat(tc); put(g, shell(.013, T === 'shirt' ? -.13 : .0, .385, { wave: fold(), puff: T === 'shirt' ? .012 : 0 }), m); collar(put, g, mat(shade(tc, .12))); sleeves(ctx, { len: .4, r: .062, puff: 1, cuff: shade(tc, -.05) });
    if (T === 'shirt') { put(g, patch(-.02, .02, .335, .375, .034), mat(sc)); put(g, patch(-.017, .017, .05, .34, .022, (x, v) => x * (.7 + .85 * v)), mat(sc)); put(g, patch(.045, .1, .15, .21, .02), mat(shade(tc, -.06))); [-.02, -.09].forEach((y) => button(put, g, 0, y, .016, '#fffaf0', .008)); }
    else { const d = mat(c.bottomColor, 'denim'), dd = mat(shade(c.bottomColor, .12), 'denim'); put(g, shell(.024, -.12, .03, { puff: .004 }), d); put(g, patch(-.095, .095, .0, .22, .028, (x, v) => x * (.84 + .16 * v)), d); put(g, patch(-.05, .05, .05, .14, .036), dd); put(g, stitch((t) => fp(lerp(-.045, .045, t), .13, .039), 8, .007, .0018), mat(thr)); put(g, stitch((t) => fp(lerp(-.075, .075, t), .208, .031), 12, .008, .0018), mat(thr));
      [-1, 1].forEach((s) => { put(g, surf(4, 22, (u, v) => { const a = lerp(-.02, PI, v), y0 = .2 + sin(a) * .15, x = s * (.078 + .012 * sin(a)) + lerp(-.017, .017, u), z = cos(a) * (torF(.2) * TZ + .012) * (1 - .0 * v); return V(x, y0 + (v > .75 ? -(v - .75) * .6 : 0), z + (cos(a) > 0 ? .012 : -.008)); }), d); const p = fp(s * .078, .188, .05); put(g, at(new THREE.CylinderGeometry(.014, .014, .008, 18), p.x, p.y, p.z, PI / 2), mat('#e9c46a', 'metal')); }); }
  }
  if (T === 'hoodie' || T === 'raincoat') {
    const k = T === 'hoodie' ? 'cotton' : 'gloss', m = mat(tc, k); put(g, shell(.03, T === 'hoodie' ? -.15 : -.13, .37, { puff: .016, wave: fold(4, .004) }), m); sleeves(ctx, { len: .405, r: .076, puff: 1, kind: k, cuff: dk });
    put(g, at(torus(.108, .04, PI * 1.72, 40), 0, .375, -.02, PI / 2 + .25, 0, PI / 2 + .44), m); put(g, at(ball(.12, 1, .75, .62), 0, .31, -.15, -.35), m); put(g, at(ball(.085, 1, .4, .6), 0, .37, -.115), mat(dk, k));
    if (T === 'hoodie') { put(g, surf(56, 5, (u, v) => { const a = u * PI * 2, y = lerp(-.125, -.17, v), r = torF(-.12) + .033 + .004 * sin(a * 44); return V(sin(a) * r, y, cos(a) * r * TZ); }, true), mat(dk, 'knit')); put(g, patch(-.095, .095, -.09, .05, .052, (x, v) => x * (.68 + .4 * v)), mat(dk)); [-1, 1].forEach((s) => { put(g, tube([V(s * .035, .345, .125), V(s * .042, .27, .152), V(s * .038, .19, .157)], .0062), mat('#fffaf0')); put(g, at(new THREE.CapsuleGeometry(.0085, .016, 3, 8), s * .038, .182, .157), mat('#e9c46a', 'metal')); }); }
    else { skirtTail(-.03, -.27, .192, .26, m, { k: 6 }); put(g, patch(-.012, .012, -.12, .33, .05), mat(dk, k)); [.26, .13, 0, -.1].forEach((y) => button(put, g, .0, y, .056, '#fffaf0', .014)); }
  }
  if (T === 'sweater' || T === 'cardigan') {
    const m = mat(tc, 'knit'), rb = (y, off, gap) => surf(80, 6, (u, v) => { const a = lerp(gap, PI * 2 - gap, u), r = torF(max(-.12, y)) + off + .0035 * sin(a * 46) + .006 * sin(v * PI); return V(sin(a) * r, y - v * .05, cos(a) * r * TZ); }, !gap); sleeves(ctx, { len: .405, r: .072, puff: 1, kind: 'knit', cuff: dk });
    if (T === 'sweater') { put(g, shell(.027, -.14, .375, { puff: .016, wave: fold(3, .003) }), m); put(g, rb(-.125, .033, 0), mat(dk, 'knit')); put(g, at(ring(.082, .022, .92), 0, .378, .002), mat(dk, 'knit')); if (!c.star) { put(g, surf(60, 3, (u, v) => { const a = u * PI * 2, y = .13 + (abs(((u * 14) % 1) - .5) - .25) * .07 - v * .022, r = torF(y) + .031 + .016 * bump((.375 - y) / .515, .72, .22) + .006; return V(sin(a) * r, y, cos(a) * r * TZ); }, true), mat(sc, 'knit')); } else put(g, new THREE.ShapeGeometry(star(.07)).translate(0, .16, torF(.16) * TZ + .036), mat('#ffd84a')); }
    else { put(g, shell(.012, -.12, .38), mat('#fffaf0')); put(g, shell(.032, -.15, .35, { gap: .3, flare: .012, puff: .012, wave: fold(3, .003) }), m); put(g, rb(-.14, .042, .3), mat(dk, 'knit')); [-1, 1].forEach((s) => { put(g, tube([-.18, -.05, .1, .22, .31, .365].map((y, i) => { const r = torF(max(-.12, y)) + .032, a = s * [.3, .29, .29, .34, .55, 1.1][i]; return V(sin(a) * r, y, cos(a) * r * TZ); }), .013, 30), mat(dk, 'knit')); put(g, surf(8, 6, (u, v) => { const a = s * lerp(.62, 1.05, u), y = lerp(-.0, -.085, v), r = torF(y) + .046; return V(sin(a) * r, y, cos(a) * r * TZ); }), mat(dk, 'knit')); }); [.1, .02, -.06, -.14].forEach((y) => button(put, g, .052, y, .043, '#8a5a3b')); }
  }
  if (T === 'jacket' || T === 'vest' || T === 'coat') {
    const k = T === 'jacket' ? 'leather' : 'cotton', m = mat(tc, k); put(g, shell(.01, -.13, .385), mat(T === 'jacket' ? '#fffaf0' : '#fffdf8')); sleeves(ctx, { len: .405, r: T === 'jacket' ? .076 : .066, puff: T === 'jacket', kind: k, cuff: dk }); const gap = T === 'jacket' ? .34 : .2;
    put(g, shell(.03, -.14, .355, { gap, puff: T === 'jacket' ? .018 : .004, wave: fold(3, .003) }), m);
    if (T === 'jacket') { put(g, surf(80, 5, (u, v) => { const a = lerp(gap, PI * 2 - gap, u), r = torF(-.12) + .036 + .004 * sin(a * 44); return V(sin(a) * r, lerp(-.13, -.175, v), cos(a) * r * TZ); }), mat(dk, 'knit')); put(g, at(torus(.088, .02, PI * 1.55, 36), 0, .37, 0, PI / 2 + .1, 0, PI / 2 + .7), mat(dk, 'knit')); [-1, 1].forEach((s) => put(g, tube([-.16, 0, .15, .28, .345].map((y) => { const r = torF(max(-.12, y)) + .036, a = s * gap; return V(sin(a) * r, y, cos(a) * r * TZ); }), .006), mat('#d9d2c4', 'metal'))); const p = fp(.1, .19, .042); put(g, at(ball(.021, 1, 1, .3), p.x, p.y, p.z, 0, .5), mat(sc, 'gloss')); }
    else { collar(put, g, mat('#fffdf8')); put(g, patch(-.015, .015, .08, .35, .017, (x, v) => x * (.75 + .5 * v)), mat(T === 'vest' ? sc : '#6b4a3a')); [-1, 1].forEach((s) => put(g, surf(6, 10, (u, v) => { const y = lerp(.365, .09, v), r = torF(y) + .04, a0 = lerp(.62, .2, v), a = s * (a0 + u * .52 * sin(PI * (.18 + v * .8)) ** .7); return V(sin(a) * r, y, cos(a) * r * TZ); }), mat(dk, k))); if (T === 'vest') { [.04, -.05].forEach((y) => button(put, g, .03, y, .038, '#2a2a33')); const p = patch(.07, .12, .17, .2, .038); put(g, p, mat(sc)); } else { skirtTail(-.05, -.36, .19, .255, m, { gap: .12, k: 5 }); [[.06, .03], [.06, -.06], [-.06, .03], [-.06, -.06]].forEach(([x, y]) => button(put, g, x, y, .038, '#5a3a2b', .013)); put(g, surf(60, 3, (u, v) => { const a = u * PI * 2, r = torF(-.1) + .038; return V(sin(a) * r, lerp(-.09, -.125, v), cos(a) * r * TZ); }, true), mat(dk)); } }
  }
  if (T === 'gown') { // áo cử nhân + dải vàng; c.sit: bản ngồi ghế
    const m = mat(tc), gd = mat('#dcae4e'); put(g, shell(.03, -.15, .375, { flare: .02, wave: fold(4, .004) }), m); collar(put, g, mat('#fffaf0'), .07);
    ctx.arms.forEach((l) => l.skin([[-.012, .001], [-.02, .04], [0, .064], [.06, .076], [.24, .092], [.375, .112], [.378, .1], [.34, .07]], m, 'top', { m: 30, wave: (a, y) => .004 * sin(a * 5) * ss(.1, .35, -y) })); [-1, 1].forEach((s) => put(g, surf(5, 24, (u, v) => { const y = lerp(.385, -.14, v), r = torF(y) + .048 + .012 * v, a = s * lerp(.62, .26, ss(0, .35, v)) + lerp(-.17, .17, u); return V(sin(a) * r, y, cos(a) * r * TZ); }), gd));
    if (c.sit) ctx.legs.forEach((l) => l.skin([[-.05, .001], [-.05, .08], [.04, .1], [.2, .1], [.3, .1], [.33, .096], [.3, .06]], m, 'top'));
    else { const t = skirtTail(-.03, -.37, .2, .275, m, { k: 7, w: .012 }); [-1, 1].forEach((s) => t.add(M3(surf(5, 10, (u, v) => { const a0 = s * .27 + lerp(-.17, .17, u), vv = v * .62, r = lerp(.2, .275, vv ** .85) + .012 * vv * sin(a0 * 7) + .012; return V(sin(a0) * r, -vv * .34, cos(a0) * r * .88); }), gd))); }
  }
  if (T === 'dress' || T === 'aodai') {
    const m = mat(tc); put(g, shell(.014, -.1, .37, { wave: fold(4, .002) }), m);
    if (T === 'dress') { sleeves(ctx, { len: .13, r: .082, cuff: lt }); collar(put, g, mat('#fffaf0'), .07); put(g, surf(60, 3, (u, v) => { const a = u * PI * 2, r = torF(-.06) + .024; return V(sin(a) * r, lerp(-.045, -.085, v), cos(a) * r * TZ); }, true), mat(sc)); skirtTail(-.01, -.27, .178, .335, m, { k: 11, w: .018, n: 110 }); const s2 = skirtTail(.0, -.295, .172, .32, mat('#fffaf0'), { k: 11, w: .016, n: 110 }); s2.scale.setScalar(.985); [-1, 1].forEach((s) => put(g, at(ball(.034, 1.3, .9, .5), s * .04, -.065, -.165, 0, 0, s * .4), mat(sc))); }
    else { sleeves(ctx, { len: .4, r: .056, cuff: '#f2c14e' }); put(g, at(lathe([[0, .07], [.045, .062]], { n: 30, sz: .92 }), 0, .355, .0), mat(tc)); [0, PI].forEach((a) => { const s = new THREE.Group(); s.position.y = -.02; s.userData.part = 'top'; part('top', hips).add(s); s.add(M3(surf(16, 14, (u, v) => { const t = a + lerp(-1.25, 1.25, u), r = lerp(.2, .26, v ** .7); return V(sin(t) * r, -v * .36, cos(t) * r * lerp(.86, 1, v ** .6)); }), m)); sway.push({ g: s, amp: .5, skirt: 1 }); }); }
  }
}
function star(r) { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i * PI) / 5, q = i % 2 ? r * .48 : r; s[i ? 'lineTo' : 'moveTo'](sin(a) * q, cos(a) * q); } s.closePath(); return s; }

function buildBottom(c, B, col, { hips, legs, part, put, sway, thr }) {
  if (!B) { put(part('bottom', hips), lathe([[-.1, .02], [-.08, .1], [0, .155], [.05, .16]], { sz: .85 }), mat(shade(col, .2))); return; }
  const belt = ['jacket', 'coat', 'vest', 'cardigan'].includes(c.top) && B !== 'shorts'; const g = part('bottom', hips), kind = B === 'jeans' ? 'denim' : 'cotton', m = mat(col, kind), dk = mat(shade(col, -.15), kind), L = RIG.legL, sk = ['skirt', 'pleated', 'longskirt'].includes(B);
  put(g, lathe([[-.125, .02], [-.11, .1], [-.05, .146], [0, .16], [.05, .164]], { sz: .85, wave: fold(4, .002) }), m);
  put(g, at(surf(60, 3, (u, v) => { const a = u * PI * 2; return V(sin(a) * (sk ? .18 : .17), lerp(.055, .02, v), cos(a) * (sk ? .152 : .143)); }, true), 0, 0, 0), sk || !belt ? dk : mat('#6b4632', 'leather')); if (belt && !sk) put(g, at(rbox(.036, .034, .01), 0, .037, .147), mat('#e9c46a', 'metal'));
  if (sk) {
    const len = B === 'longskirt' ? .37 : .2, r1 = B === 'longskirt' ? .27 : .31, s = new THREE.Group(); s.position.y = .03; g.add(s); const pl = B === 'pleated', n = pl ? 24 : 10;
    s.add(M3(surf(pl ? 192 : 100, 12, (u, v) => { const a = u * PI * 2, saw = ((u * n) % 1), r = lerp(.174, r1, v ** (pl ? 1 : B === 'longskirt' ? 1.3 : .8)) + (pl ? (saw - .5) * .034 * (.3 + v) : .016 * v * sin(a * n)); return V(sin(a) * r, -v * len, cos(a) * r * .88); }, true), m)); if (pl) s.add(M3(surf(192, 2, (u, v) => { const a = u * PI * 2, saw = (u * n) % 1, vv = lerp(.8, .9, v), r = lerp(.174, r1, vv) + (saw - .5) * .034 * (.3 + vv) + .003; return V(sin(a) * r, -vv * len, cos(a) * r * .88); }, true), mat('#fffaf0'))); else s.add(M3(stitch((t) => { const a = t * PI * 2, v = .92, r = lerp(.174, r1, v ** (B === 'longskirt' ? 1.3 : .8)) + .016 * v * sin(a * n) + .003; return V(sin(a) * r, -v * len, cos(a) * r * .88); }, 70, .012), mat(shade(col, .4)))); sway.push({ g: s, amp: .4, skirt: 1 }); return;
  }
  const wide = c.top === 'aodai' ? -.014 : B === 'cargo' ? .014 : B === 'pants' ? .004 : 0, sh = B === 'shorts';
  legs.forEach((l) => {
    const e = sh ? .2 : L - .03; l.skin(sh ? [[-.05, .001], [-.05, .06], [.02, .075], [.12, .086], [e, .094], [e + .004, .088], [e - .01, .05]] : [[-.05, .001], [-.05, .06], [.03, .073 + wide], [.2, .067 + wide], [.32, .066 + wide], [e - .01, .069 + wide], [e, .066 + wide], [e - .01, .04]], m, 'bottom', { n: 24, m: 44, wave: (a, y) => .0019 * (sin(y * 46 + a * 1.5) + .7 * sin(y * 90 - a * 2)) * ss(.02, .12, -y) });
    const q = part('bottom', sh ? l.b0 : l.b1), y = sh ? -e : -(e - L / 2);
    if (B === 'jeans') { put(q, at(lathe([[-.02, .066], [-.022, .074], [.018, .075], [.02, .068]], { n: 26 }), 0, y + .012, 0), mat(shade(col, .28), 'denim')); put(q, stitch(circ(.0765, y + .024), 22, .009, .0018), mat('#f0b35a')); } else if (sh) put(q, at(lathe([[-.018, .09], [-.018, .1], [.014, .099], [.016, .09]], { n: 26 }), 0, y + .014, 0), dk);
    if (B === 'cargo') { const p = part('bottom', l.b0); put(p, at(rbox(.028, .085, .08, .012), l.s * .083, -.165, 0), m); put(p, at(rbox(.032, .026, .086, .01), l.s * .085, -.125, 0), dk); }
    if (B === 'jeans' || sh) put(part('bottom', l.b0), stitch((t) => V(l.s * (sh ? .088 : .076), -.02 - t * .17, 0), 12, .008, .0018), mat(B === 'jeans' ? '#f0b35a' : thr));
  });
}

function buildHat(c, { head, part, put, sway }) {
  const H = c.hat; if (!H || H === 'none') { if (c.flower) flower(put, part('hat', head), hs(.75, .55, .09), .05, '#ff8fb1'); return; }
  const g = part('hat', head), col = c.hatColor, dk = shade(col, -.16), lt = shade(col, .4);
  const dome = (y0, k, top = .43, sz = 1) => lathe([[top, .001], [top - .01, .1 * k], [top - .06, .23 * k], [top - .16, .335 * k], [y0 + .03, .382 * k], [y0, .388 * k]], { n: 56, m: 26, sz: .96 * sz });
  g.rotation.x = -.13; g.position.z = -.012;
  if (H === 'beanie' || H === 'noel') {
    const col2 = H === 'noel' ? '#d2352f' : col, m = mat(col2, 'knit'); put(g, surf(96, 24, (u, v) => { const a = u * PI * 2, t = v * PI / 2, r = sin(t) * .4 * (1 + .012 * sin(a * 24)); return V(sin(a) * r, .1 + cos(t) * .36, cos(a) * r * .97); }, true), m);
    put(g, surf(120, 10, (u, v) => { const a = u * PI * 2, r = .4 + .022 * sin(v * PI) ** .6 + (H === 'noel' ? 0 : .006 * sin(a * 40)); return V(sin(a) * r, lerp(.155, .045, v), cos(a) * r * .97); }, true), mat(H === 'noel' ? '#fff6ea' : dk, H === 'noel' ? 'fur' : 'knit'));
    if (H === 'noel') { const s = new THREE.Group(); s.position.set(0, .4, -.02); g.add(s); s.add(M3(lock([V(0, -.06, 0), V(.08, .1, -.05), V(.24, .08, -.08), V(.34, -.06, -.08)], .17, .15, { s0: 1, tip: .25, c: V(0, -1, 0) }), m)); s.add(M3(at(ball(.062), .35, -.09, -.08), mat('#fff6ea', 'fur'))); sway.push({ g: s, amp: 1 }); }
    else { const s = new THREE.Group(); s.position.set(0, .45, 0); g.add(s); const G = []; for (let i = 0; i < 46; i++) { const y = 1 - (i / 45) * 2, r = sqrt(1 - y * y), a = i * 2.4; G.push(at(ball(.03, 1, 1, 1, 8), cos(a) * r * .06, .04 + y * .06, sin(a) * r * .06)); } s.add(M3(mergeGeometries(G), mat(lt, 'fur'))); sway.push({ g: s, amp: 1.3 }); }
  }
  if (H === 'cap') { const m = mat(col, 'cotton'); put(g, dome(.1, 1.04, .46), m); put(g, surf(28, 8, (u, v) => { const a = lerp(-1.08, 1.08, u), r = .395 + v * .2 * cos(a * .8) ** .5; return V(sin(a) * r * (1 - .1 * v), .115 - .05 * v - .1 * sin(a) ** 2 * v, cos(a) * r); }), mat(dk)); [.93, .8].forEach((v) => put(g, stitch((t) => { const a = lerp(-.9, .9, t), r = .395 + v * .2 * cos(a * .8) ** .5; return V(sin(a) * r * (1 - .1 * v), .12 - .05 * v - .1 * sin(a) ** 2 * v, cos(a) * r); }, 30, .012), mat(lt))); for (let i = 0; i < 6; i++) { const a = (i + .5) * PI / 3; put(g, stitch((t) => { const e = lerp(.15, 1.45, t), r = cos(e) * .407; return V(sin(a) * r, .1 + sin(e) * .362, cos(a) * r * .96); }, 18, .012, .002), mat(dk)); } put(g, at(ball(.024, 1, .6, 1), 0, .463, 0), mat(dk)); put(g, new THREE.ShapeGeometry(star(.06)).rotateX(-.35).translate(0, .27, .378), mat(lt)); }
  if (H === 'bucket' || H === 'straw') {
    const s = H === 'straw', m = mat(s ? '#ecd196' : col, s ? 'straw' : 'cotton'), R = s ? .7 : .53, drop = s ? .035 : .12;
    put(g, lathe([[.44, .001], [.438, .2], [.425, .285], [.36, .335], [.2, .39], [.12, .4]], { n: 60, m: 30, sz: .97 }), m);
    put(g, surf(90, 12, (u, v) => { const a = u * PI * 2, r = lerp(.395, R, v); return V(sin(a) * r, .13 - drop * v ** 1.4 + (s ? .035 * cos(a * 2) * v * v : .012 * sin(a * 3) * v), cos(a) * r * .97); }, true), m);
    if (s) { put(g, surf(60, 4, (u, v) => { const a = u * PI * 2, y = lerp(.215, .125, v), r = .398 + .004 * (1 - v); return V(sin(a) * r, y, cos(a) * r * .97); }, true), mat(c.hatColor)); [-1, 1].forEach((k) => put(g, lock([V(.4, .17, -.02), V(.45, .19 + k * .05, .04 * k), V(.44, .17 + k * .07, .1 * k)], .035, .012, { c: V(0, .17, 0), tip: .6 }), mat(c.hatColor))); }
    else { [.25, .5, .75, .96].forEach((v) => put(g, stitch((t) => { const a = t * PI * 2, r = lerp(.395, R, v); return V(sin(a) * r, .134 - drop * v ** 1.4 + .012 * sin(a * 3) * v, cos(a) * r * .97); }, 70 + 24 * v | 0, .014, .002), mat(lt))); put(g, stitch(circ(.292, .43, .97), 50, .014, .002), mat(lt)); put(g, at(rbox(.07, .05, .008, .004), .19, .235, .325, -.12, .53), mat('#fffaf0')); }
  }
  if (H === 'beret') { const m = mat(col, 'fur'); put(g, at(ring(.375, .024, .97), 0, .14, 0), mat(dk, 'knit')); put(g, at(ball(1, .47, .15, .46, 40), .06, .255, -.03, 0, 0, -.16), m); put(g, at(new THREE.CapsuleGeometry(.012, .035, 4, 8), .085, .42, -.03, 0, 0, -.2), m); }
  if (H === 'nonla') { const m = mat('#ecd9a2', 'straw'); put(g, lathe([[.6, .001], [.585, .03], [.35, .36], [.12, .68]], { n: 64, m: 30 }), m); for (let i = 1; i < 9; i++) { const t = i / 8.2; put(g, at(ring(lerp(.03, .68, t), .0042), 0, lerp(.6, .122, t), 0), mat('#c9a766', 'straw')); } put(g, at(ring(.683, .011), 0, .12, 0), mat('#c9a766', 'straw')); put(g, tube([V(-.36, .2, 0), V(-.38, -.1, .06), V(-.24, -.31, .12), V(0, -.375, .13), V(.24, -.31, .12), V(.38, -.1, .06), V(.36, .2, 0)], .011, 50), mat(c.scarfColor)); }
  if (H === 'crown') { const m = mat('#f0c04c', 'metal'); g.position.set(0, .06, -.02); put(g, surf(80, 8, (u, v) => { const a = u * PI * 2, z = abs(((u * 6) % 1) - .5) * 2, y = lerp(.33, .43 + .13 * z, 1 - v), r = .2 + .03 * (1 - v); return V(sin(a) * r, y, cos(a) * r); }, true), m); put(g, at(ring(.202, .016), 0, .335, 0), m); for (let i = 0; i < 6; i++) { const a = i * PI / 3; put(g, at(ball(.021), sin(a) * .232, .575, cos(a) * .232), m); put(g, at(ball(.02, 1, 1, .6), sin(a + PI / 6) * .213, .375, cos(a + PI / 6) * .213), mat(['#e2596b', '#5b9be0', '#58b58a'][i % 3], 'gloss')); } put(g, at(ball(.19, 1, .6, 1), 0, .36, 0), mat('#a83a4a', 'fur')); }
  if (H === 'headphones') { g.rotation.x = -.06; put(g, at(torus(.425, .024, PI * .94, 50), 0, .02, 0, 0, 0, PI * .03), mat(dk, 'gloss')); put(g, at(torus(.418, .034, PI * .5, 40).scale(1, 1, 1.4), 0, .02, 0, 0, 0, PI * .25), mat(col, 'leather')); [-1, 1].forEach((s) => { put(g, at(new THREE.CylinderGeometry(.092, .1, .05, 36), s * .425, -.02, 0, 0, 0, PI / 2), mat(col, 'gloss')); put(g, at(torus(.072, .03), s * .388, -.02, 0, 0, PI / 2), mat('#3a2f35', 'leather')); put(g, at(new THREE.CylinderGeometry(.055, .055, .01, 30), s * .455, -.02, 0, 0, 0, PI / 2), mat(lt, 'gloss')); }); }
  if (H === 'grad') { if (!c.nocap) gradCap(put, g); return; }
  if (H === 'bow') { const s = part('hat', head); s.position.set(0, -.045, 0); const m = mat(col); [-1, 1].forEach((k) => { put(s, at(lock([V(0, 0, 0), V(k * .1, .05, 0), V(k * .21, .045, 0)], .1, .05, { s0: .35, tip: .9, c: V(0, 0, -2) }), .0, .42, -.02), m); put(s, at(lock([V(0, 0, 0), V(k * .07, -.07, -.03), V(k * .12, -.17, -.05)], .05, .012, { s0: .5, tip: .9, c: V(0, 0, -2) }), 0, .42, -.05), mat(dk)); }); put(s, at(ball(.042, 1, 1.1, 1), 0, .425, .0), mat(dk)); }
  if (H === 'catears' || H === 'bunnyears') { put(g, at(torus(.405, .014, PI * .9, 50), 0, .02, 0, 0, 0, PI * .05), mat(dk, 'gloss')); const cat = H === 'catears'; [-1, 1].forEach((s) => { const e = new THREE.Group(); e.position.set(s * (cat ? .23 : .13), cat ? .34 : .4, 0); e.rotation.z = -s * (cat ? .38 : .16); g.add(e); const f = (k, z) => surf(20, 12, (u, v) => { const a = u * PI * 2, w = cat ? (1 - v) ** .8 * .105 : (.042 + .032 * sin(v * PI * .85)) * (1 - v ** 6), y = v * (cat ? .19 : .4); return V(sin(a) * w * k, y * (k < 1 ? .86 : 1) + (k < 1 ? .015 : 0), cos(a) * w * (cat ? .45 : .4) * k + z - (cat ? 0 : .06 * v * v)); }, true); e.add(M3(f(1, 0), mat(col, 'fur')), M3(f(.66, cat ? .026 : .018), mat('#ffb9c0', 'fur'))); sway.push({ g: e, amp: .7, b: e.rotation.z }); }); }
  if (H === 'flowercrown') { put(g, at(ring(.385, .013, .97), 0, .2, 0), mat('#5d8a4c', 'leather')); for (let i = 0; i < 17; i++) { const a = (i / 17) * PI * 2, p = V(sin(a) * .39, .205 + (i % 2) * .018, cos(a) * .378); if (i % 3 === 2) put(g, at(ball(.04, .55, 1, .3), p.x, p.y, p.z, .3, a, .7), mat('#6f9f56', 'leather')); else flower(put, g, p, i % 2 ? .046 : .056, ['#fff4e6', '#f7a8b8', '#ffcf70', '#c7a5e8'][i % 4]); } }
}
export function gradCap(put, g) { const m = mat('#33427c'), q = mat('#e3b04f'); put(g, lathe([[.1, .395], [.2, .4], [.33, .37], [.36, .001]], { n: 44, sz: .97 }), m); put(g, at(rbox(.7, .035, .7, .015), 0, .385, 0, 0, PI / 4), m); put(g, at(ball(.028, 1, .6, 1), 0, .41, 0), q); put(g, tube([V(0, .41, 0), V(.17, .412, .12), V(.3, .4, .23), V(.325, .3, .24), V(.325, .2, .24)], .009), q); put(g, at(lathe([[0, .03], [.09, .02], [.11, .012]], { n: 14 }), .325, .09, .24), q); }
function flower(put, g, p, r, col) { const n = p.clone().setY(p.y * .4).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n); for (let i = 0; i < 5; i++) { const a = (i * PI * 2) / 5; put(g, ball(r * .5, 1, 1, .4, 12).translate(cos(a) * r * .55, sin(a) * r * .55, 0).applyQuaternion(q).translate(p.x, p.y, p.z), mat(col)); } put(g, ball(r * .32, 1, 1, .6, 12).translate(0, 0, r * .2).applyQuaternion(q).translate(p.x, p.y, p.z), mat('#e8a33b', 'fur')); }

function buildAcc(c, { head, chest, part, put, sway }) {
  if (c.glasses) { const g = part('glasses', head), m = mat('#5b3626', 'gloss'); [-1, 1].forEach((s) => { const p = hs(s * .4, -.1, .03); put(g, at(torus(.105, .0105, PI * 2, 44), p.x, p.y, p.z + .012, 0, s * .28), m); put(g, tube([V(p.x + s * .095, p.y + .015, p.z - .02), V(s * .355, p.y + .02, .12), V(s * .368, p.y + .01, -.02)], .008), m); const q = put(g, at(new THREE.CircleGeometry(.102, 32), p.x, p.y, p.z + .012, 0, s * .28), GLASS); q.userData.keep = 1; q.renderOrder = 3; }); put(g, tube([V(-.03, -.045, .352), V(0, -.033, .364), V(.03, -.045, .352)], .009, 10), m); }
  if (c.scarf) { const g = part('scarf', chest), m = mat(c.scarfColor, 'knit'), y = .372; [0, 1].forEach((i) => put(g, surf(60, 14, (u, v) => { const a = u * PI * 2, b = v * PI * 2, R = .118 - i * .012, r = .044 * (1 + .05 * sin(b * 7)); return V(sin(a) * (R + cos(b) * r), y + i * .04 + sin(b) * r * .85 + .012 * sin(a * 2 + i * 2) - .016 * cos(a), cos(a) * (R + cos(b) * r) * .95 + .006); }, true), m)); [[.045, .2, .1], [-.005, .13, -.18]].forEach(([x, l, rz], i) => { const s = new THREE.Group(); s.position.set(x, y - .005, .158 + i * .01); s.rotation.z = rz; g.add(s); s.add(M3(surf(20, 12, (u, v) => { const a = u * PI * 2; return V(sin(a) * .04 * (.75 + .3 * v), -v * l, cos(a) * .013 + .012 * sin(v * 3)); }, true), m)); const F = []; for (let k = -3; k <= 3; k++) F.push(at(new THREE.CapsuleGeometry(.0048, .024, 3, 6), k * .0115, -l - .013, .004)); s.add(M3(mergeGeometries(F), mat(shade(c.scarfColor, .3)))); sway.push({ g: s, amp: .5, b: rz }); }); }
  if (c.bag) { const g = part('bag', chest), m = mat('#a5663c', 'leather'), d = mat('#7c4729', 'leather'); put(g, at(rbox(.27, .3, .13, .05), 0, .12, -.235), m); put(g, at(rbox(.2, .13, .05, .024), 0, .05, -.31), d); put(g, at(rbox(.275, .11, .14, .045), 0, .235, -.24), d); put(g, at(torus(.035, .009), 0, .3, -.22), d); [-1, 1].forEach((s) => put(g, surf(3, 26, (u, v) => { const a = lerp(-.25, PI + .5, v); const w = lerp(-.017, .017, u); return V(s * (.102 + .012 * sin(a)) + w, .19 + sin(a) * .178, cos(a) * .165 + .016); }), m)); }
}
const GLASS = new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: .13, roughness: .05, clearcoat: 1, depthWrite: false });
function buildHeld(k, g, put, c) {
  if (k === 'lantern') { put(g, tube([V(-.05, -.09, 0), V(-.04, -.015, 0), V(0, .005, 0), V(.04, -.015, 0), V(.05, -.09, 0)], .005), mat('#5a3a22', 'metal')); put(g, at(lathe([[0, .04], [.02, .07], [.075, .088], [.13, .07], [.15, .04]], { n: 30, wave: (a) => .003 * cos(a * 14) }), 0, -.25, 0), mat('#ffb04a', 'glow')); [-.1, -.255].forEach((y) => put(g, at(new THREE.CylinderGeometry(.046, .046, .016, 24), 0, y, 0), mat('#5a3a22', 'gloss'))); put(g, at(ball(.02), 0, -.28, 0), mat('#c8433a')); }
  if (k === 'camera') { put(g, at(rbox(.17, .11, .07, .018), 0, -.03, .03), mat('#3a3136', 'leather')); put(g, at(rbox(.172, .03, .072, .012), 0, .02, .03), mat('#d8d2c8', 'metal')); put(g, at(rbox(.06, .03, .05, .01), 0, .045, .03), mat('#3a3136', 'leather')); put(g, at(new THREE.CylinderGeometry(.043, .047, .05, 32), 0, -.03, .085, PI / 2), mat('#26202a', 'gloss')); put(g, at(ball(.034, 1, 1, .35), 0, -.03, .108), mat('#38507a', 'gloss')); put(g, at(new THREE.CylinderGeometry(.012, .012, .014, 16), .055, .042, .03), mat('#d9534f', 'gloss')); }
  if (k === 'boba') { put(g, at(new THREE.CylinderGeometry(.05, .038, .12, 28), 0, -.0, 0), mat('#c8946a', 'gloss')); put(g, at(new THREE.CylinderGeometry(.052, .052, .012, 28), 0, .064, 0), mat('#fffaf0', 'gloss')); put(g, at(new THREE.CylinderGeometry(.0085, .0085, .16, 12), .012, .11, 0, 0, 0, -.15), mat('#e2596b', 'gloss')); for (let i = 0; i < 12; i++) put(g, at(ball(.0095, 1, 1, 1, 8), sin(i * 2.4) * .04, -.048 + (i % 3) * .013, cos(i * 2.4) * .04), mat('#2d1b18', 'gloss')); }
  if (k === 'book') { put(g, at(rbox(.15, .19, .035, .008), 0, .02, .02), mat('#4e7d74', 'leather')); put(g, at(rbox(.14, .175, .037, .004), .006, .02, .02), mat('#fffaf0')); put(g, at(rbox(.09, .035, .038, .003), 0, .06, .021), mat('#f1c56c')); }
}

/* ---------- tư thế ---------- */
export const REST = { hx: 0, hy: 0, hz: 0, hyaw: 0, hroll: 0, hpitch: 0, cyaw: 0, croll: 0, cpitch: 0, nyaw: 0, nroll: 0, npitch: 0, ax: -.255, ay: -.095, az: .045, bx: .255, by: -.095, bz: .045, lx: -.098, ly: .088, lz: 0, lp: 0, lyw: -.16, rx: .098, ry: .088, rz: 0, rp: 0, ryw: .16, spin: 0, sq: 0, jump: 0 };
const KEYS = Object.keys(REST);
export const mix = (a, b, w) => { const o = { ...a }; for (const k in b) if (k in o) o[k] = lerp(a[k], b[k], w); return o; };
export function newPoser() { return { p: { ...REST }, v: 0, py: 0, sw: 0, sv: 0, wp: 0, wv: 0 }; }
const S0 = V(), T0 = V(), P0 = V(), eu = new THREE.Euler();
export function applyPose(r, st, target, dt, k = 14) {
  const p = st.p, f = 1 - Math.exp(-k * dt), y0 = p.hyaw + p.nyaw + p.cyaw + p.spin, h0 = p.hy + p.jump;
  for (const q of KEYS) p[q] = q === 'spin' ? target[q] : lerp(p[q], target[q], f);
  const w = clamp((p.hyaw + p.nyaw + p.cyaw + p.spin - y0) / (dt || .016), -9, 9), vy = clamp((p.hy + p.jump - h0) / (dt || .016), -3, 3);
  st.sv += (-w * .06 - st.sw) * 90 * dt - st.sv * 9 * dt; st.sw += st.sv * dt; st.wv += (-vy * .12 - st.wp) * 110 * dt - st.wv * 9 * dt; st.wp += st.wv * dt; st.sw = clamp(st.sw, -.7, .7); st.wp = clamp(st.wp, -.4, .4);
  r.body.rotation.y = p.spin; r.body.position.y = p.jump; const sq = 1 - p.sq; r.body.scale.set(1 + p.sq * .5, sq, 1 + p.sq * .5);
  r.hips.position.set(p.hx, RIG.hipY + p.hy, p.hz); r.hips.rotation.set(p.hpitch, p.hyaw, p.hroll); r.chest.rotation.set(p.cpitch, p.cyaw, p.croll); r.neck.rotation.set(p.npitch, p.nyaw, p.nroll);
  r.arms.forEach((l, i) => { const s = l.s; S0.set(s * RIG.sh[0], RIG.sh[1], 0); T0.set(i ? p.bx : p.ax, i ? p.by : p.ay, i ? p.bz : p.az); const up = ss(.1, .5, T0.y); P0.set(s * lerp(.45, 1, up), lerp(-.1, -.5, up), lerp(-1, -.05, up)); solve(l, S0, T0, P0); });
  r.legs.forEach((l, i) => { const s = l.s, L = i ? 'r' : 'l'; eu.set(p.hpitch, p.hyaw, p.hroll); S0.set(s * RIG.hj[0], RIG.hj[1], 0).applyEuler(eu).add(r.hips.position); T0.set(p[L + 'x'], p[L + 'y'], p[L + 'z']); P0.set(s * .12, 0, 1); solve(l, S0, T0, P0, 1.12); l.foot.position.copy(T0); l.foot.rotation.set(p[L + 'p'], p[L + 'yw'], 0); });
  r.sway.forEach((s) => { const a = s.amp; if (s.skirt) { const e = clamp(abs(w) * .035 + max(0, -vy) * .25, 0, .4); s.e = lerp(s.e || 0, e, 1 - Math.exp(-8 * dt)); s.g.scale.set(1 + s.e * .5, 1 - s.e * .28, 1 + s.e * .5); s.g.rotation.y = st.sw * .25; } else { s.g.rotation.z = (s.b || 0) + st.sw * a * .6; s.g.rotation.x = st.wp * a; s.g.rotation.y = st.sw * a * .5; } });
  if (r.held) { r.root.updateMatrixWorld(true); r.arms[1].hand.getWorldPosition(T0); r.root.worldToLocal(T0); r.held.position.copy(T0); r.held.rotation.set(st.wp * .8, p.spin + p.hyaw + p.cyaw, st.sw * .8 + (r.c.held && r.c.held !== 'lantern' ? .05 : 0)); }
}
export const SITF = { hy: -.345, lx: -.13, ly: .088, lz: .34, rx: .13, ry: .088, rz: .34, lp: -.5, rp: -.5, ax: -.2, ay: .0, az: .24, bx: .2, by: .0, bz: .24 }; // ngồi bệt
export const SEAT = { hy: -.12, hz: .0, lx: -.09, lz: .26, rx: .09, rz: .26, ax: -.15, ay: .2, az: .3, bx: .15, by: .2, bz: .3 };

// nướng một nhân vật (đang ở tư thế hiện tại) thành 1 khối màu theo đỉnh + 1 mặt: dùng cho đám đông vẽ bằng InstancedMesh
export function bakeChar(r) {
  r.root.updateMatrixWorld(true); const inv = r.root.matrixWorld.clone().invert(), P = [], N = [], C = [], I = [], v = V(), n = V(), m4 = new THREE.Matrix4(), nm = new THREE.Matrix3(), col = new THREE.Color(); let face = null, o = 0;
  r.root.traverse((e) => { if (!e.isMesh || !e.visible || e.material === GLASS) return; const g = e.geometry, p = g.attributes.position; if (!p.count) return; m4.multiplyMatrices(inv, e.matrixWorld); if (e.material.map && e.material.transparent) { face = { geo: g.clone().applyMatrix4(m4), mat: e.material }; return; }
    nm.getNormalMatrix(m4); col.copy(e.material.color); let bn = null; if (e.isSkinnedMesh) { e.skeleton.update(); bn = e.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).multiply(e.skeleton.boneInverses[i])); }
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); n.fromBufferAttribute(g.attributes.normal, i); if (bn) { const w = g.attributes.skinWeight.getX(i), a = v.clone().applyMatrix4(bn[0]), b = v.clone().applyMatrix4(bn[1]); v.copy(b).lerp(a, w); const q = n.clone().transformDirection(bn[0]); n.transformDirection(bn[1]).lerp(q, w).normalize(); } else { v.applyMatrix4(m4); n.applyMatrix3(nm).normalize(); } P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); C.push(col.r, col.g, col.b); }
    if (g.index) for (let i = 0; i < g.index.count; i++) I.push(g.index.getX(i) + o); else for (let i = 0; i < p.count; i++) I.push(i + o); o += p.count; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return { geo: g, face };
}
