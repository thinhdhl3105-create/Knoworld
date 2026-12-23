// v132: tiện ích hình học cho three-r160 (tự viết vì bản mẫu của three lại import 'three' 0.128 của các trang khác).
import * as THREE from 'three-r160';

export function mergeGeometries(list) {
  let nv = 0, ni = 0; const idx = list.some((g) => g.index);
  list.forEach((g) => { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), u = new Float32Array(nv * 2), ix = idx ? new (nv > 65535 ? Uint32Array : Uint16Array)(ni) : null;
  let o = 0, k = 0;
  list.forEach((g) => {
    const a = g.attributes, c = a.position.count;
    p.set(a.position.array.subarray(0, c * 3), o * 3); if (a.normal) n.set(a.normal.array.subarray(0, c * 3), o * 3); if (a.uv) u.set(a.uv.array.subarray(0, c * 2), o * 2);
    if (ix) { if (g.index) { const s = g.index.array; for (let i = 0; i < s.length; i++) ix[k++] = s[i] + o; } else for (let i = 0; i < c; i++) ix[k++] = i + o; }
    o += c;
  });
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(p, 3)); r.setAttribute('normal', new THREE.BufferAttribute(n, 3)); r.setAttribute('uv', new THREE.BufferAttribute(u, 2)); if (ix) r.setIndex(new THREE.BufferAttribute(ix, 1));
  return r;
}

// hộp bo cạnh
export function roundedBox(w, h, d, seg = 2, r = 0.02) {
  const s = seg * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3();
  const bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const x = Math.sign(v.x), y = Math.sign(v.y), z = Math.sign(v.z); v.normalize();
    p.setXYZ(i, bx * x + v.x * r, by * y + v.y * r, bz * z + v.z * r); n.setXYZ(i, v.x, v.y, v.z);
  }
  // mặt phẳng lớn: pháp tuyến thẳng để không bị phồng sáng
  return g;
}
