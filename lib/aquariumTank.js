// ---------------------------------------------------------------------------
// v84: AQUARIUM ISLAND — bể cá trên canvas 2D (màn chiếu và trang xem bể).
// createTank(wrap, canvas, { onSelect, onEat }) -> API điều khiển bể. Chỉ chạy trên trình duyệt.
// ---------------------------------------------------------------------------
import { AQ_SPECIES } from './aquariumArt';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rnd = (a, b) => a + Math.random() * (b - a);
const easeBack = (p) => { const s = 1.6; p -= 1; return p * p * ((s + 1) * p + s) + 1; };
// v87: cỡ nhỏ lại cho bể thoáng. MAX_SIZE = cỡ lớn nhất khi cho ăn (trước là 1.6), SCALE = hệ số chung theo loài.
const MAX_SIZE = 1.3, GROW = 0.012, SCALE = 0.7;

export function createTank(wrap, sea, opts = {}) {
  const g = sea.getContext('2d');
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let AW = 800, AH = 450, ws = 0.8, floorY = 380, weeds = [], pebbles = [];
  const creatures = [], pellets = [], parts = [];
  let topId = null, selected = null, whirlUntil = 0, whale = null, callUntil = 0, called = null, lightMode = 0, showNames = true, now = 0, raf = 0, alive = true;

  const E = (x, y, rx, ry) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); };
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1); AW = wrap.clientWidth || 800; AH = wrap.clientHeight || 450;
    sea.width = AW * dpr; sea.height = AH * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    ws = Math.max(AW / 1000, 0.5); floorY = AH * 0.86;
    weeds = []; const n = Math.round(AW / 70);
    for (let i = 0; i < n; i++) weeds.push({ x: rnd(0, AW), h: rnd(0.18, 0.42) * AH, seed: rnd(0, 9), front: Math.random() < 0.3, c: Math.random() < 0.5 ? 0 : 1 });
    pebbles = []; for (let i = 0; i < Math.round(AW / 40); i++) pebbles.push({ x: rnd(0, AW), y: rnd(floorY + 10 * ws, AH - 6), r: rnd(3, 9) * ws });
    for (const c of creatures) { c.x = clamp(c.x, 0, AW); c.y = clamp(c.y, 0, AH); }
  }
  const ro = new ResizeObserver(resize); ro.observe(wrap); resize();

  const spec = (c) => AQ_SPECIES[c.species] || AQ_SPECIES.fish;
  const mv = (c) => AQ_SPECIES[c.move] || AQ_SPECIES.fish;
  // càng đông con thì mỗi con càng nhỏ đi một chút (đến 55%), để cả bể vẫn nhìn rõ từng con
  let crowd = 1, labels = [];
  const updCrowd = () => { crowd = clamp(Math.sqrt(10 / Math.max(10, creatures.length)), 0.55, 1); };
  function dims(c) {
    const S = c.sprite, k0 = SCALE * crowd * c.size * ws;
    let dw, dh;
    if (c.species === 'free') { const k = AQ_SPECIES.free.base * k0 / Math.sqrt(S.width * S.height); dw = S.width * k; dh = S.height * k; }
    else { dw = spec(c).base * k0; dh = dw * S.height / S.width; }
    const cap = Math.min(AW * 0.16, AH * 0.26), f = Math.max(dw, dh) > cap ? cap / Math.max(dw, dh) : 1; // không con nào chiếm quá lớn
    return { dw: dw * f, dh: dh * f };
  }
  // v87: chọn điểm bơi tới ở chỗ còn trống (xa các con khác) để cả đàn tản đều khắp bể
  function spot(c) {
    let best = null, bs = -1;
    for (let k = 0; k < 7; k++) {
      const x = rnd(0.07, 0.93) * AW, y = c.move === 'jelly' ? rnd(0.12, 0.5) * AH : rnd(0.14, 0.74) * AH;
      let m = Infinity;
      for (const o of creatures) { if (o === c) continue; m = Math.min(m, Math.hypot(o.x - x, o.y - y), Math.hypot(o.tx - x, o.ty - y) * 1.2); }
      if (m > bs) { bs = m; best = [x, y]; }
    }
    return best;
  }
  function newTarget(c) { c.tt = rnd(5, 10); [c.tx, c.ty] = spot(c); }
  function burst(x, y, n) { for (let i = 0; i < n; i++) parts.push({ t: 'b', x: x + rnd(-30, 30) * ws, y: y + rnd(-20, 20) * ws, vx: rnd(-15, 15), vy: -rnd(30, 80), r: rnd(2, 6) * ws, life: rnd(1.2, 2.4) }); }

  function add(o, { fresh = false } = {}) {
    if (!o?.sprite || creatures.some((c) => c.id === o.id)) return null;
    const c = {
      id: o.id, species: o.species, move: o.move || o.species, sprite: o.sprite, name: o.name, owner: o.owner || '', mine: !!o.mine,
      size: clamp(Number(o.size) || 1, 0.6, MAX_SIZE), eat: o.eat || 0, hearts: o.hearts || 0, born: fresh ? now : -10, phase: rnd(0, 6), orbit: rnd(0, TAU), orbitR: rnd(0.16, 0.36),
      x: rnd(0.15, 0.85) * AW, y: rnd(0.2, 0.6) * AH, vx: 0, vy: 0, face: Math.random() < 0.5 ? 1 : -1, tx: 0, ty: 0, tt: 0, glowUntil: fresh ? now + 4 : 0,
    };
    [c.x, c.y] = spot(c); // thả vào chỗ còn trống
    if (c.move === 'crab') c.y = floorY;
    creatures.push(c); updCrowd(); newTarget(c); if (fresh) burst(c.x, c.y, 14);
    return c;
  }
  function remove(id) { const i = creatures.findIndex((c) => c.id === id); if (i >= 0) { if (creatures[i] === selected) select(null); creatures.splice(i, 1); updCrowd(); } }
  // v87: học sinh chỉnh lại con vật -> đổi hình/tên/kiểu bơi, giữ nguyên vị trí và số lần ăn
  function patch(id, o) {
    const c = creatures.find((x) => x.id === id); if (!c) return null;
    if (o.sprite) c.sprite = o.sprite;
    if (o.name) c.name = o.name;
    if (o.owner != null) c.owner = o.owner;
    if (o.move && o.move !== c.move) { c.move = o.move; if (c.move === 'crab') c.y = floorY; newTarget(c); }
    c.born = now; c.glowUntil = now + 4; burst(c.x, c.y, 10);
    return c;
  }
  const get = (id) => creatures.find((c) => c.id === id) || null;
  function dropFood(x, y, n, spread) { for (let i = 0; i < n; i++) pellets.push({ x: clamp(x + rnd(-spread, spread), 8, AW - 8), y: y + rnd(-10, 10), vy: rnd(20, 35), wob: rnd(0, 6), rest: 0 }); }
  function select(c) { selected = c; opts.onSelect?.(c); }

  function update(dt) {
    const t = now;
    for (let i = pellets.length - 1; i >= 0; i--) {
      const p = pellets[i];
      if (p.y < floorY - 4) { p.y += p.vy * ws * dt; p.x += Math.sin(t * 2 + p.wob) * 10 * dt; } else { p.y = floorY - 4; p.rest += dt; if (p.rest > 9) pellets.splice(i, 1); }
    }
    let wx = 0, wy = 0;
    if (whale) { const p = (t - whale.start) / whale.dur; if (p > 1) whale = null; else { wx = -0.35 * AW + p * 1.7 * AW; wy = AH * 0.36 + Math.sin(p * 6) * AH * 0.03; whale.x = wx; whale.y = wy; } }
    for (const p of pellets) p.ch = 0; // mỗi viên mồi chỉ 2 con tranh, các con khác đi tìm viên khác
    for (const c of creatures) {
      const { dw, dh } = dims(c); let maxV = mv(c).speed * ws, tx, ty;
      if (called === c && callUntil > t) { tx = AW / 2; ty = AH * 0.45; maxV *= 1.8; }
      else if (whirlUntil > t) { const a = c.orbit + t * 0.9; tx = AW / 2 + Math.cos(a) * AW * c.orbitR; ty = AH * 0.45 + Math.sin(a) * AH * c.orbitR * 1.1; maxV = Math.max(maxV, 60 * ws) * 1.7; }
      else {
        let best = null, bd = 240 * ws;
        for (const p of pellets) { if (p.ch >= 2 || (c.move === 'crab' && p.y < floorY - 40)) continue; const d = Math.hypot(p.x - c.x, p.y - c.y); if (d < bd) { bd = d; best = p; } }
        if (best) {
          best.ch++; tx = best.x; ty = best.y; maxV *= 1.7;
          if (bd < Math.max(dw * 0.32, 14)) {
            pellets.splice(pellets.indexOf(best), 1); c.eat++; c.size = Math.min(MAX_SIZE, c.size + GROW);
            for (let i = 0; i < 6; i++) parts.push({ t: 's', x: best.x, y: best.y, vx: rnd(-40, 40), vy: rnd(-50, 10), r: rnd(1.5, 3), life: rnd(0.4, 0.8) });
            opts.onEat?.(c);
          }
        } else { c.tt -= dt; if (c.tt <= 0 || Math.hypot(c.tx - c.x, c.ty - c.y) < 20 * ws) newTarget(c); tx = c.tx; ty = c.ty; }
      }
      const dx = tx - c.x, dy = ty - c.y, d = Math.hypot(dx, dy) || 1, sp = Math.min(maxV, d * 1.6);
      c.vx += (dx / d * sp - c.vx) * Math.min(1, dt * 2); c.vy += (dy / d * sp - c.vy) * Math.min(1, dt * 2);
      // v87: giữ khoảng cách — hai con lại quá gần thì đẩy nhẹ ra, không chụm thành một cục
      if (whirlUntil <= t) {
        for (const o of creatures) {
          if (o === c || (o.move === 'crab') !== (c.move === 'crab')) continue;
          const od = dims(o), R = (Math.max(dw, dh) + Math.max(od.dw, od.dh)) * 0.62 + 26 * ws, ex = c.x - o.x, ey = c.y - o.y, ed = Math.hypot(ex, ey);
          if (ed < R && ed > 0.01) { const f = (1 - ed / R) * 420 * ws * dt; c.vx += ex / ed * f; c.vy += ey / ed * f * (c.move === 'crab' ? 0 : 1); }
          else if (ed <= 0.01) c.vx += rnd(-20, 20) * ws * dt;
        }
      }
      if (whale) { const fx = c.x - wx, fy = c.y - wy, fd = Math.hypot(fx, fy) || 1; if (fd < 320 * ws) { c.vx += fx / fd * 500 * ws * dt; c.vy += fy / fd * 500 * ws * dt; } }
      if (c.move === 'crab') { c.vy = 0; c.y = floorY - dh * 0.38; }
      c.x = clamp(c.x + c.vx * dt, dw * 0.3, AW - dw * 0.3);
      if (c.move !== 'crab') c.y = clamp(c.y + c.vy * dt, AH * 0.06 + dh * 0.4, floorY - dh * 0.35);
      if (c.vx > 6 * ws) c.face = 1; else if (c.vx < -6 * ws) c.face = -1;
      c.phase += dt * (2.2 + Math.hypot(c.vx, c.vy) / (ws * 25));
    }
    if (Math.random() < dt * 4) parts.push({ t: 'b', x: rnd(0, AW), y: AH, vx: 0, vy: -rnd(25, 55), r: rnd(1.5, 5) * ws, life: 12 });
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.life -= dt; p.x += p.vx * dt + (p.t === 'b' ? Math.sin(t * 3 + i) * 6 * dt : 0); p.y += p.vy * dt;
      if (p.t === 's') p.vy += 60 * dt; if (p.life <= 0 || p.y < -10) parts.splice(i, 1);
    }
  }

  function isNight() { if (lightMode === 1) return false; if (lightMode === 2) return true; const h = new Date().getHours(); return h >= 18 || h < 6; }
  function drawBg(t, night) {
    const gr = g.createLinearGradient(0, 0, 0, AH);
    if (night) { gr.addColorStop(0, '#0e2c56'); gr.addColorStop(0.5, '#071a38'); gr.addColorStop(1, '#030c1d'); }
    else { gr.addColorStop(0, '#2aa3d8'); gr.addColorStop(0.5, '#0f6299'); gr.addColorStop(1, '#083660'); }
    g.fillStyle = gr; g.fillRect(0, 0, AW, AH);
    g.save(); g.globalCompositeOperation = 'lighter';
    if (!night) {
      for (let i = 0; i < 6; i++) {
        const x = AW * (0.04 + i * 0.18) + Math.sin(t * 0.3 + i) * 30 * ws; g.fillStyle = 'rgba(255,255,255,0.045)';
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 70 * ws, 0); g.lineTo(x + 240 * ws, floorY); g.lineTo(x + 120 * ws, floorY); g.closePath(); g.fill();
      }
    } else {
      const rg = g.createRadialGradient(AW * 0.78, -20, 10, AW * 0.78, -20, AH * 0.8);
      rg.addColorStop(0, 'rgba(170,210,255,0.22)'); rg.addColorStop(1, 'rgba(170,210,255,0)'); g.fillStyle = rg; g.fillRect(0, 0, AW, AH);
    }
    g.restore();
    g.strokeStyle = night ? 'rgba(180,220,255,0.15)' : 'rgba(255,255,255,0.28)'; g.lineWidth = 2; g.beginPath();
    for (let x = 0; x <= AW; x += 12) { const y = 6 + Math.sin(x * 0.03 + t * 1.5) * 3; if (x) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke();
    g.fillStyle = night ? '#0a1f35' : '#0b4a73'; g.beginPath(); g.moveTo(0, floorY);
    for (let x = 0; x <= AW; x += 20) g.lineTo(x, floorY - 30 * ws - Math.abs(Math.sin(x * 0.006)) * 60 * ws - Math.sin(x * 0.021) * 12 * ws);
    g.lineTo(AW, floorY); g.closePath(); g.fill();
  }
  function drawWeeds(t, night, front) {
    for (const w of weeds) {
      if (w.front !== front) continue;
      g.strokeStyle = night ? (w.c ? '#1b6b5e' : '#165a4a') : (w.c ? '#2fbf86' : '#22996a'); g.lineWidth = (front ? 11 : 8) * ws; g.lineCap = 'round'; g.beginPath();
      for (let j = 0; j <= 9; j++) { const y = floorY + 12 * ws - w.h * j / 9, x = w.x + Math.sin(t * 1.1 + w.seed + j * 0.55) * j * 2.6 * ws; if (j) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
  }
  function drawSand(night) {
    g.fillStyle = night ? '#47465a' : '#d9bb7d'; g.beginPath(); g.moveTo(0, AH);
    for (let x = 0; x <= AW; x += 16) g.lineTo(x, floorY + Math.sin(x * 0.012) * 7 * ws + Math.sin(x * 0.033) * 3 * ws);
    g.lineTo(AW, AH); g.closePath(); g.fill();
    g.fillStyle = night ? '#5b5a70' : '#c4a466'; for (const p of pebbles) { E(p.x, p.y, p.r * 1.4, p.r); g.fill(); }
  }
  function drawWhale(night) {
    if (!whale) return; const L = AW * 0.5;
    g.save(); g.translate(whale.x, whale.y); g.globalAlpha = 0.92; g.fillStyle = night ? '#183a5c' : '#24577f';
    g.beginPath(); g.moveTo(L * 0.5, 0); g.bezierCurveTo(L * 0.45, -L * 0.2, -L * 0.2, -L * 0.2, -L * 0.42, -L * 0.02); g.lineTo(-L * 0.42, L * 0.04); g.bezierCurveTo(-L * 0.2, L * 0.18, L * 0.45, L * 0.18, L * 0.5, 0); g.fill();
    g.beginPath(); g.moveTo(-L * 0.4, 0); g.quadraticCurveTo(-L * 0.52, -L * 0.06, -L * 0.62, -L * 0.13); g.quadraticCurveTo(-L * 0.55, 0, -L * 0.62, L * 0.12); g.quadraticCurveTo(-L * 0.52, L * 0.06, -L * 0.4, L * 0.02); g.fill();
    g.fillStyle = night ? '#2c5578' : '#79aed2'; g.beginPath(); g.moveTo(L * 0.48, L * 0.03); g.bezierCurveTo(L * 0.4, L * 0.15, -L * 0.05, L * 0.15, -L * 0.2, L * 0.08); g.bezierCurveTo(0, L * 0.06, L * 0.35, L * 0.06, L * 0.48, L * 0.03); g.fill();
    g.fillStyle = '#0b1d2e'; E(L * 0.34, -L * 0.02, L * 0.012, L * 0.012); g.fill();
    g.restore();
  }
  function drawCreature(c, t, night) {
    const S = c.sprite, { dw, dh } = dims(c), k = dw / S.width, ap = reduced ? 1 : easeBack(clamp((t - c.born) / 0.8, 0, 1));
    g.save(); g.translate(c.x, c.y); g.scale(ap, ap);
    const hi = c === selected || c.glowUntil > t;
    if (hi || night) {
      const R = Math.max(dw, dh) * 0.75, rg = g.createRadialGradient(0, 0, 0, 0, 0, R);
      rg.addColorStop(0, hi ? 'rgba(255,230,140,0.55)' : 'rgba(120,220,255,0.18)'); rg.addColorStop(1, 'rgba(120,220,255,0)'); g.fillStyle = rg; g.fillRect(-R, -R, R * 2, R * 2);
    }
    if (c.move === 'fish' || c.move === 'turtle') {
      g.scale(c.face, 1); g.rotate(clamp(Math.atan2(c.vy, Math.abs(c.vx) + 1), -0.5, 0.5) * 0.6 + (c.move === 'turtle' ? Math.sin(c.phase * 0.6) * 0.05 : 0));
      const N = 22, sw = S.width / N, amp = (c.move === 'fish' ? 0.09 : 0.035) * S.height;
      for (let i = 0; i < N; i++) { const sx = i * sw, tt = 1 - (sx + sw / 2) / S.width, dy = Math.sin(c.phase - i * 0.42) * amp * tt * tt; g.drawImage(S, sx, 0, sw, S.height, -dw / 2 + sx * k, -dh / 2 + dy * k, sw * k + 0.7, dh); }
    } else if (c.move === 'jelly' || c.move === 'octopus') {
      const pl = Math.sin(c.phase * 0.8); g.scale(1 + 0.05 * pl, 1 - 0.05 * pl);
      const N = 22, sh = S.height / N, amp = (c.move === 'jelly' ? 0.045 : 0.06) * S.width, w0 = c.move === 'jelly' ? 0.3 : 0.42;
      for (let j = 0; j < N; j++) { const sy = j * sh, tt = (sy + sh / 2) / S.height, f = Math.max(0, (tt - w0) / (1 - w0)), dx = Math.sin(c.phase * 1.2 + j * 0.45) * amp * f; g.drawImage(S, 0, sy, S.width, sh, -dw / 2 + dx * k, -dh / 2 + sy * k, dw, sh * k + 0.7); }
    } else {
      g.translate(0, -Math.abs(Math.sin(c.phase * 1.5)) * 4 * ws); g.rotate(Math.sin(c.phase * 1.5) * 0.04);
      const N = 18, sh = S.height / N;
      for (let j = 0; j < N; j++) { const sy = j * sh, tt = (sy + sh / 2) / S.height, f = Math.max(0, (tt - 0.55) / 0.45), dx = Math.sin(c.phase * 3 + j * 0.8) * 0.02 * S.width * f; g.drawImage(S, 0, sy, S.width, sh, -dw / 2 + dx * k, -dh / 2 + sy * k, dw, sh * k + 0.7); }
    }
    g.restore();
    const isTop = c.id === topId;
    if (showNames || hi || c.mine || isTop) {
      const fs = Math.max(11, 13 * ws / 0.8 * (crowd < 0.8 ? 0.85 : 1)); g.font = `600 ${fs}px "Be Vietnam Pro", system-ui, sans-serif`; g.textAlign = 'center';
      const label = `${isTop ? '♛ ' : ''}${c.name}${c.hearts ? `  ♥ ${c.hearts}` : ''}`;
      const ty = c.y - dh * 0.55 * ap - 6;
      // v87: tên đè lên tên khác thì tạm ẩn (tên con đang chọn / vương miện / của mình được ưu tiên)
      const lw = g.measureText(label).width, box = [c.x - lw / 2 - 3, ty - fs, c.x + lw / 2 + 3, ty + 4];
      if (!(hi || isTop || c.mine) && labels.some((b) => box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1])) return;
      labels.push(box); g.lineWidth = 3.5; g.strokeStyle = 'rgba(4,20,36,0.75)'; g.strokeText(label, c.x, ty);
      g.fillStyle = hi || isTop ? '#ffd166' : (c.mine ? '#7ff0c2' : 'rgba(234,246,255,0.9)'); g.fillText(label, c.x, ty);
    }
  }
  function render(t) {
    const night = isNight();
    let best = 0, n = 0; for (const c of creatures) { if (c.hearts > best) { best = c.hearts; n = 1; } else if (c.hearts === best) n++; }
    topId = best > 0 && n === 1 ? creatures.find((c) => c.hearts === best).id : null;
    drawBg(t, night); drawWeeds(t, night, false); drawWhale(night); drawSand(night);
    for (const p of pellets) { const r = 3.6 * ws / 0.8; g.fillStyle = '#ffc46b'; E(p.x, p.y, r, r); g.fill(); g.fillStyle = '#fff0c9'; E(p.x - 1, p.y - 1, 1.4, 1.4); g.fill(); }
    const order = creatures.slice().sort((a, b) => (a.move === 'crab') - (b.move === 'crab'));
    // tên ưu tiên vẽ trước để giữ chỗ: con đang chọn, vương miện, đang phát sáng
    labels = []; const pri = (c) => (c === selected || c.id === topId || c.glowUntil > t || c.mine ? 0 : 1);
    for (const c of order.slice().sort((a, b) => pri(a) - pri(b))) if (pri(c) === 0) { const d = dims(c); labels.push([c.x - 40 * ws, c.y - d.dh * 0.55 - 6 - 16 * ws, c.x + 40 * ws, c.y - d.dh * 0.55 - 2]); }
    for (const c of order) drawCreature(c, t, night);
    drawWeeds(t, night, true);
    for (const p of parts) {
      if (p.t === 'b') { g.strokeStyle = `rgba(255,255,255,${night ? 0.25 : 0.4})`; g.lineWidth = 1.2; E(p.x, p.y, p.r, p.r); g.stroke(); }
      else { g.fillStyle = `rgba(255,220,120,${clamp(p.life * 1.5, 0, 1)})`; E(p.x, p.y, p.r, p.r); g.fill(); }
    }
  }
  let last = performance.now();
  function loop(ts) { if (!alive) return; const dt = Math.min(0.05, (ts - last) / 1000); last = ts; now = ts / 1000; update(dt); render(now); raf = requestAnimationFrame(loop); }
  raf = requestAnimationFrame(loop);

  function hit(x, y) { for (let i = creatures.length - 1; i >= 0; i--) { const c = creatures[i], { dw, dh } = dims(c); if (Math.abs(x - c.x) < dw * 0.5 && Math.abs(y - c.y) < dh * 0.5) return c; } return null; }
  const onDown = (e) => {
    const r = sea.getBoundingClientRect(), x = (e.clientX - r.left) * AW / r.width, y = (e.clientY - r.top) * AH / r.height, c = hit(x, y);
    if (c) select(c); else { dropFood(x, y, 4, 14 * ws); if (selected) select(null); }
  };
  sea.addEventListener('pointerdown', onDown);

  return {
    add, remove, update: patch, get, has: (id) => creatures.some((c) => c.id === id), count: () => creatures.length, list: () => creatures.slice(),
    select: (id) => select(id ? get(id) : null),
    feedCreature(id) { const c = get(id); if (c) dropFood(c.x, Math.max(AH * 0.06, c.y - 120 * ws), 6, 26 * ws); },
    feedAll() { for (let i = 0; i < 34; i++) pellets.push({ x: rnd(0.04, 0.96) * AW, y: rnd(0, 0.12) * AH, vy: rnd(20, 35), wob: rnd(0, 6), rest: 0 }); },
    call(id) { const c = get(id); if (!c) return; called = c; callUntil = now + 4; c.glowUntil = now + 4; },
    glow(id, s = 4) { const c = get(id); if (c) c.glowUntil = now + s; },
    whirl() { whirlUntil = now + 7; },
    whale() { if (!whale) whale = { start: now, dur: 10, x: 0, y: 0 }; return !!whale; },
    setLight(m) { lightMode = m; },
    setHearts(id, n) { const c = get(id); if (c) c.hearts = Math.max(0, n | 0); },
    top(k = 3) { return creatures.filter((c) => c.hearts > 0).sort((a, b) => b.hearts - a.hearts).slice(0, k); },
    setNames(b) { showNames = !!b; },
    destroy() { alive = false; cancelAnimationFrame(raf); ro.disconnect(); sea.removeEventListener('pointerdown', onDown); },
  };
}
