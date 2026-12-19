// ---------------------------------------------------------------------------
// v93: PARTY ISLANDS LIVE — chơi trên điện thoại.
// Màn chiếu (giảng viên) mở phòng có mã PIN + QR. Sinh viên quét QR → chọn / đăng kí nhóm → mỗi nhóm
// một điện thoại đại diện → chơi trò đang mở ngay trên máy mình (mỗi trò một kiểu thao tác khác nhau).
// Đồng bộ bằng Supabase Realtime Broadcast (kênh kwparty-<PIN>), màn chiếu giữ "luật chơi" (host-authoritative):
//   màn chiếu → điện thoại: event "st" (toàn bộ trạng thái công khai)
//   điện thoại → màn chiếu: event "act" ({ tok, a, ... })  ·  "hi" khi vừa vào / mất kết nối
// Không cần bảng SQL mới. Phòng được lưu trên máy chiếu (localStorage) nên tải lại trang vẫn giữ nhóm đã vào.
// Nhóm chưa có ai quét sẽ do máy chơi hộ, nên thứ tự cuối luôn đủ mọi nhóm.
// ---------------------------------------------------------------------------
import QRCode from 'qrcode';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { COLORS, GAMES, ZONES } from './partyMeta';
import { gameMusic, musicButton, GAME_STYLE } from './gameMusic'; // v124: nhạc nền trên màn chiếu (điện thoại không phát nhạc)

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const range = (n) => Array.from({ length: n }, (_, i) => i);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const tokHash = (t) => { let h = 5381; const s = String(t || ''); for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
const ROOM_KEY = 'kw_party_room';
const MAX_GROUPS = 16;

// Cách chơi trên điện thoại — mỗi trò một thao tác riêng
export const PHONE_HOW = {
  gacha: 'Xoay tay quay trên điện thoại 2 vòng, viên nang rơi ra số thứ tự của nhóm.',
  lixi: 'Chạm chọn một bao lì xì (ai nhanh tay chọn trước). Khi thầy mở, vuốt lên để xé bao.',
  bomb: 'Bom nhảy sang máy nhóm nào, máy đó rung đỏ: vuốt lên thật nhanh để ném đi.',
  duck: 'Bấm luân phiên hai chân Trái · Phải thật nhanh, vịt nhóm em bơi trên màn chiếu.',
  react: 'Màn hình đỏ là chờ, chuyển xanh là chạm. Chạm sớm là phạm quy.',
  claw: 'Canh móc đang đung đưa rồi bấm Thả. Mỗi nhóm 3 lần gắp, thú nào mang số nấy.',
  fish: 'Chạm vào cá để móc câu, rồi bấm liên tục để kéo cá lên trước khi cá giãy thoát.',
  auction: 'Đặt giá kín bằng 100 xu. Giá cao chọn suất trước, đến lượt thì chọn suất trên máy.',
  chooser: 'Lắc điện thoại để đổ xúc xắc, chọn suất theo điểm, rồi dùng thẻ quyền năng.',
};

export const partyLink = (origin, code) => `${origin}/party?r=${encodeURIComponent(code)}`;
const randomPin = () => String(100000 + Math.floor(Math.random() * 900000));

/* ---------------- kênh realtime ---------------- */
function openChannel(code, on) {
  if (!isSupabaseConfigured || !supabase || typeof supabase.channel !== 'function') return null;
  let ready = false; const queue = []; let dead = false;
  const ch = supabase.channel(`kwparty-${code}`, { config: { broadcast: { self: false, ack: false } } });
  ['st', 'act', 'hi', 'fx'].forEach((ev) => ch.on('broadcast', { event: ev }, (m) => { if (!dead) on[ev]?.(m?.payload || {}); }));
  ch.subscribe((s) => {
    const was = ready; ready = s === 'SUBSCRIBED';
    on.status?.(s);
    if (ready && !was) { on.ready?.(); queue.splice(0).forEach(([e, p]) => ch.send({ type: 'broadcast', event: e, payload: p }).catch(() => {})); }
  });
  return {
    send(ev, payload) { if (dead) return; if (ready) ch.send({ type: 'broadcast', event: ev, payload }).catch(() => {}); else { queue.push([ev, payload]); if (queue.length > 30) queue.shift(); } },
    get ready() { return ready; },
    close() { dead = true; try { supabase.removeChannel(ch); } catch { /* ignore */ } },
  };
}

/* ---------------- âm thanh nhỏ ---------------- */
function makeSound(key) {
  let on = true; try { on = localStorage.getItem(key) !== '0'; } catch { /* ignore */ }
  let ctx = null;
  const blip = (f = 880, d = 0.15, g = 0.06, type = 'sine') => { if (!on) return; try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); const o = ctx.createOscillator(), v = ctx.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(g, ctx.currentTime); v.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d); o.connect(v).connect(ctx.destination); o.start(); o.stop(ctx.currentTime + d + 0.02); } catch { /* ignore */ } };
  return {
    blip,
    fanfare: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, 0.06, 'triangle'), i * 120)),
    boom: () => { blip(110, 0.5, 0.12, 'sawtooth'); blip(70, 0.6, 0.1, 'square'); },
    get on() { return on; },
    toggle() { on = !on; try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* ignore */ } return on; },
    close() { try { ctx?.close(); } catch { /* ignore */ } },
  };
}

/* ---------------- hình nhỏ dùng chung ---------------- */
const plush = (c, n) => `<svg viewBox="0 0 70 70"><circle cx="18" cy="16" r="9" fill="${c}" stroke="#1d2142" stroke-width="2.5"/><circle cx="52" cy="16" r="9" fill="${c}" stroke="#1d2142" stroke-width="2.5"/><circle cx="35" cy="38" r="28" fill="${c}" stroke="#1d2142" stroke-width="2.5"/><circle cx="26" cy="32" r="3" fill="#1d2142"/><circle cx="44" cy="32" r="3" fill="#1d2142"/><circle cx="35" cy="50" r="12" fill="#fff"/><text x="35" y="56" text-anchor="middle" font-family="'Space Grotesk', Inter, sans-serif" font-weight="700" font-size="17" fill="#1d2142">${n}</text></svg>`;
const fishSvg = (c, n) => `<svg viewBox="0 0 64 40"><path d="M50 20l14-12v24z" fill="${c}" stroke="#1d2142" stroke-width="2"/><ellipse cx="28" cy="20" rx="24" ry="15" fill="${c}" stroke="#1d2142" stroke-width="2"/><circle cx="14" cy="16" r="3" fill="#1d2142"/><text x="31" y="26" text-anchor="middle" font-family="'Space Grotesk', Inter, sans-serif" font-weight="700" font-size="16" fill="#1d2142">${n}</text></svg>`;
const FISH_C = ['#ffc23d', '#ff8fb1', '#9fe870', '#ffd6a0', '#b9a6ff', '#7fe0ff'];
const duckSvg = (c) => `<svg viewBox="0 0 44 38"><ellipse cx="20" cy="26" rx="17" ry="10" fill="#ffe14a" stroke="#1d2142" stroke-width="2"/><circle cx="30" cy="12" r="9" fill="#ffe14a" stroke="#1d2142" stroke-width="2"/><path d="M38 12l6 2-6 3z" fill="#ff8a3c"/><circle cx="32" cy="10" r="1.8" fill="#1d2142"/><path d="M6 24q8 6 18 0" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
const bombSvg = '<svg viewBox="0 0 84 84"><circle cx="40" cy="48" r="30" fill="#1d2142" stroke="#ece9f5" stroke-width="2"/><circle cx="30" cy="38" r="7" fill="#fff" opacity=".35"/><rect x="50" y="14" width="14" height="14" rx="3" fill="#1d2142" stroke="#ece9f5" stroke-width="2" transform="rotate(35 57 21)"/><path d="M62 14q8 -10 14 -6" stroke="#c98b5a" stroke-width="3" fill="none"/><circle cx="76" cy="8" r="6" fill="#ffc23d"/><circle cx="76" cy="8" r="3" fill="#ff5a5f"/></svg>';
const dieFace = (n) => { const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n] || []; return `<span class="die">${range(9).map((i) => (P.includes(i) ? '<i></i>' : '<span></span>')).join('')}</span>`; };
const CARD = { swap: ['Đổi chỗ', 'Đổi suất với một nhóm bất kỳ', '#7656f0'], push: ['Đẩy lượt', 'Đẩy một nhóm lùi xuống 1 suất', '#e8434a'], shield: ['Khiên', 'Miễn nhiễm mọi thẻ nhắm vào mình', '#1f9e5a'], none: ['Trống', 'Lần sau may mắn hơn', '#4b4f6b'] };
const gachaMachine = (spin = false) => `<svg viewBox="0 0 280 380" class="gm-svg"><circle cx="140" cy="120" r="104" fill="rgba(220,240,255,.9)" stroke="#2a2747" stroke-width="5"/><g class="${spin ? 'jig' : ''}">${range(14).map((i) => `<circle cx="${140 + Math.cos(i * 2.4) * (12 + ((i * 13) % 62))}" cy="${135 + Math.sin(i * 2.4) * (10 + ((i * 7) % 52))}" r="16" fill="${COLORS[i % 8]}" stroke="#2a2747" stroke-width="2.5"/>`).join('')}</g><path d="M70 60q30 -30 60 -24" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".8"/><path d="M40 210h200l-14 160H54z" fill="#5a3fd6" stroke="#2a2747" stroke-width="5"/><rect x="30" y="200" width="220" height="24" rx="10" fill="#c6bfff" stroke="#2a2747" stroke-width="5"/><rect x="104" y="318" width="72" height="40" rx="10" fill="#1b1838"/><g class="crank" data-r="crank"><circle cx="206" cy="262" r="26" fill="#fff" stroke="#2a2747" stroke-width="5"/><rect x="200" y="240" width="12" height="44" rx="6" fill="#ff8fb1"/></g></svg>`;

/* =========================================================================
   LUẬT CHƠI (dùng ở màn chiếu) — mỗi trò: init, act(gi, m), tick(now), bots
   ========================================================================= */
function makeRules(S, api) {
  // api: { pub(), fx(payload), done(), blip... , isBot(gi) }
  const N = () => S.groups.length;
  const bots = () => range(N()).filter((i) => api.isBot(i));
  const setSlot = (slot, gi) => { S.order[slot] = gi; api.snd.blip(660 + slot * 40, 0.12, 0.05); };
  const freeSlots = () => range(N()).filter((s) => S.order[s] == null);
  const leftovers = (missed) => { const left = shuffle(freeSlots()); missed.forEach((g, i) => { if (left[i] != null) S.order[left[i]] = g; }); };
  const allPlaced = () => S.order.every((x) => x != null);
  const R = {};

  R.gacha = {
    init: () => ({ pool: shuffle(range(N())), got: {} }),
    act(gi, m, g) { if (m.a === 'spin' && g.got[gi] == null && g.pool.length) { const slot = g.pool.pop(); g.got[gi] = slot; setSlot(slot, gi); api.fx({ k: 'cap', gi, slot }); if (allPlaced()) api.done(1600); return true; } return false; },
    botAll(g) { bots().forEach((gi, i) => setTimeout(() => { if (S.g === g && R.gacha.act(gi, { a: 'spin' }, g)) api.pub(); }, 500 + i * 700)); },
  };
  R.lixi = {
    init: () => ({ nums: shuffle(range(N())), owner: Array(N()).fill(null), open: false }),
    act(gi, m, g) {
      if (m.a !== 'pick' || g.open) return false;
      const e = +m.e; if (!(e >= 0 && e < N()) || g.owner[e] != null || g.owner.includes(gi)) return false;
      g.owner[e] = gi; api.snd.blip(700, 0.1, 0.05); return true;
    },
    botAll(g) { const free = shuffle(range(N()).filter((e) => g.owner[e] == null)); range(N()).filter((gi) => !g.owner.includes(gi)).forEach((gi) => { g.owner[free.pop()] = gi; }); },
    open(g) { if (g.open) return; R.lixi.botAll(g); g.open = true; g.nums.forEach((slot, e) => { S.order[slot] = g.owner[e]; }); api.snd.fanfare(); api.done(3200); },
  };
  R.bomb = {
    init: () => ({ alive: range(N()), holder: null, running: false, slot: 0, round: 0, t0: 0, fuse: 0, heat: 0, passes: 0, botAt: 0 }),
    start(g) { if (g.running || g.alive.length < 2) return; g.round++; g.running = true; g.t0 = Date.now(); g.fuse = 6000 + Math.random() * 9000; g.holder = pick(g.alive); g.passes = 0; g.botAt = 0; },
    act(gi, m, g) {
      if (m.a !== 'pass' || !g.running || g.holder !== gi) return false;
      g.holder = pick(g.alive.filter((a) => a !== gi)); g.passes++; g.botAt = 0; api.snd.blip(520, 0.06, 0.04); return true;
    },
    tick(now, g) {
      if (!g.running) return false;
      const e = now - g.t0; const heat = Math.min(1, e / g.fuse); let ch = false;
      if (Math.abs(heat - g.heat) > 0.12) { g.heat = Math.round(heat * 10) / 10; ch = true; }
      if (api.isBot(g.holder)) { if (!g.botAt) g.botAt = now + 500 + Math.random() * 900; else if (now >= g.botAt) { R.bomb.act(g.holder, { a: 'pass' }, g); ch = true; } }
      if (e >= g.fuse) {
        g.running = false; api.snd.boom(); api.fx({ k: 'boom', gi: g.holder });
        setSlot(g.slot++, g.holder); g.alive = g.alive.filter((a) => a !== g.holder); g.heat = 0;
        if (g.alive.length === 1) { setSlot(g.slot, g.alive[0]); g.alive = []; api.done(1600); }
        ch = true;
      }
      return ch;
    },
  };
  const DUCK_TAPS = 70;
  R.duck = {
    init: () => ({ stage: 'ready', race: 1, goAt: 0, taps: Array(N()).fill(0), pos: Array(N()).fill(0), fin: [], rate: range(N()).map(() => 5 + Math.random() * 2.6) }),
    start(g) { if (g.stage !== 'ready') return; g.stage = 'cd'; g.goAt = Date.now() + 3400; },
    act(gi, m, g) { if (m.a !== 'tap' || g.stage !== 'go' || m.race !== g.race) return false; const n = Math.min(DUCK_TAPS + 5, Math.max(0, +m.n || 0)); if (n > g.taps[gi]) { g.taps[gi] = n; } return false; },
    tick(now, g, dt) {
      if (g.stage === 'cd' && now >= g.goAt) { g.stage = 'go'; return true; }
      if (g.stage !== 'go') return false;
      range(N()).forEach((i) => {
        if (api.isBot(i)) { if (g.pos[i] < 100) g.taps[i] += g.rate[i] * dt * (0.7 + Math.random() * 0.6); }
        g.pos[i] = Math.min(100, (g.taps[i] / DUCK_TAPS) * 100);
        if (g.pos[i] >= 100 && !g.fin.includes(i)) { g.fin.push(i); setSlot(g.fin.length - 1, i); }
      });
      if (g.fin.length === N()) { g.stage = 'end'; api.done(1400); return true; }
      return 'soft';
    },
  };
  R.react = {
    init: () => ({ stage: 'idle', rid: 0, delay: 0, armAt: 0, times: Array(N()).fill(null) }),
    start(g) { if (g.stage === 'arm') return; g.stage = 'arm'; g.rid++; g.delay = 2000 + Math.random() * 3000; g.armAt = Date.now(); g.times = Array(N()).fill(null); },
    act(gi, m, g) { if (m.a !== 'react' || g.stage !== 'arm' || m.rid !== g.rid || g.times[gi] != null) return false; g.times[gi] = m.ms < 0 ? -1 : Math.max(80, Math.min(5000, Math.round(+m.ms || 5000))); return true; },
    tick(now, g) {
      if (g.stage !== 'arm') return false;
      const reals = range(N()).filter((i) => !api.isBot(i));
      const allIn = reals.every((i) => g.times[i] != null);
      if (allIn || now > g.armAt + g.delay + 9000) {
        range(N()).forEach((i) => { if (g.times[i] == null) g.times[i] = api.isBot(i) ? (Math.random() < 0.08 ? -1 : Math.round(220 + Math.random() * 240)) : 5000; });
        const val = (v) => (v < 0 ? 1e9 : v);
        range(N()).sort((a, b) => (val(g.times[a]) - val(g.times[b])) || (Math.random() - 0.5)).forEach((gi, s) => { S.order[s] = gi; });
        g.stage = 'end'; api.snd.fanfare(); api.done(2600); return true;
      }
      return false;
    },
  };
  const grabRules = (key, triesN) => ({
    init: () => { const n = N(); const xs = shuffle(range(n)).map((_, i) => 8 + i * (84 / (n - 1 || 1))); return { items: range(n).map((i) => ({ num: i, x: xs[i], by: null })), tries: Array(n).fill(triesN), got: {}, note: {}, botAt: Date.now() + 2500 }; },
    act(gi, m, g) {
      if (g.got[gi] != null || g.tries[gi] <= 0) return false;
      if (m.a === 'miss') { g.tries[gi]--; g.note[gi] = { k: (g.note[gi]?.k || 0) + 1, t: 'miss' }; api.snd.blip(180, 0.25, 0.05, 'sawtooth'); R[key].check(g); return true; }
      if (m.a === 'grab') {
        const it = g.items[+m.t]; if (!it) return false;
        if (it.by != null) { g.note[gi] = { k: (g.note[gi]?.k || 0) + 1, t: 'late' }; return true; }
        it.by = gi; g.got[gi] = it.num; setSlot(it.num, gi); g.note[gi] = { k: (g.note[gi]?.k || 0) + 1, t: 'ok' }; api.fx({ k: 'grab', gi, num: it.num }); R[key].check(g); return true;
      }
      return false;
    },
    check(g) { const left = range(N()).filter((gi) => g.got[gi] == null && g.tries[gi] > 0); if (!left.length) { R[key].end(g); } },
    end(g) { if (g.ended) return; g.ended = true; const missed = range(N()).filter((gi) => g.got[gi] == null); leftovers(missed); api.done(1500); },
    tick(now, g) {
      if (g.ended || now < g.botAt) return false;
      g.botAt = now + 1800 + Math.random() * 2200;
      const b = bots().filter((gi) => g.got[gi] == null && g.tries[gi] > 0); if (!b.length) return false;
      const gi = pick(b); const free = g.items.map((it, i) => (it.by == null ? i : -1)).filter((i) => i >= 0);
      if (free.length && Math.random() < 0.6) R[key].act(gi, { a: 'grab', t: pick(free) }, g); else R[key].act(gi, { a: 'miss' }, g);
      return true;
    },
  });
  R.claw = grabRules('claw', 3);
  R.fish = grabRules('fish', 2);

  // chọn suất theo lượt (Đấu giá, Người Thắng Được Chọn)
  const pickRules = {
    act(gi, m, g) { if (m.a !== 'slot' || g.stage !== 'pick' || g.rank[g.k] !== gi) return false; const s = +m.s; if (!(s >= 0 && s < N()) || S.order[s] != null) return false; setSlot(s, gi); g.k++; g.botAt = 0; return true; },
    tick(now, g) {
      if (g.stage !== 'pick' || g.k >= N()) return false;
      const gi = g.rank[g.k]; if (!api.isBot(gi)) return false;
      if (!g.botAt) { g.botAt = now + 1100; return false; }
      if (now < g.botAt) return false;
      const free = freeSlots(); setSlot(Math.random() < 0.5 ? free[free.length - 1] : pick(free), gi); g.k++; g.botAt = 0; return true;
    },
    force(g) { if (g.stage !== 'pick' || g.k >= N()) return; const free = freeSlots(); setSlot(pick(free), g.rank[g.k]); g.k++; g.botAt = 0; },
  };
  R.auction = {
    init: () => ({ stage: 'bid', bids: Array(N()).fill(null), rank: [], k: 0, botAt: 0 }),
    act(gi, m, g) {
      if (m.a === 'bid' && g.stage === 'bid' && g.bids[gi] == null) { g.bids[gi] = Math.max(0, Math.min(100, Math.round(+m.v || 0))) + Math.random() * 0.01; api.snd.blip(740, 0.12, 0.05); return true; }
      const r = pickRules.act(gi, m, g); if (r && g.k >= N()) api.done(1200); return r;
    },
    reveal(g) { if (g.stage !== 'bid') return; range(N()).forEach((i) => { if (g.bids[i] == null) g.bids[i] = api.isBot(i) ? Math.round(Math.random() * 90) + Math.random() * 0.01 : Math.random() * 0.01; }); g.rank = range(N()).sort((a, b) => g.bids[b] - g.bids[a]); g.stage = 'reveal'; api.snd.fanfare(); },
    startPick(g) { if (g.stage === 'reveal') { g.stage = 'pick'; g.k = 0; } },
    tick(now, g) { const r = pickRules.tick(now, g); if (r && g.k >= N()) api.done(1200); return r; },
  };
  R.chooser = {
    init: () => ({ stage: 'dice', dice: Array(N()).fill(null), rank: [], k: 0, botAt: 0, hand: [], acts: [], ai: 0, log: [] }),
    act(gi, m, g) {
      if (m.a === 'roll' && g.stage === 'dice' && !g.dice[gi]) { g.dice[gi] = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]; api.snd.blip(440, 0.08, 0.05, 'square'); return true; }
      if (m.a === 'slot') { const r = pickRules.act(gi, m, g); if (r && g.k >= N()) R.chooser.deal(g); return r; }
      if (m.a === 'card' && g.stage === 'cards' && g.acts[g.ai] === gi) { R.chooser.useCard(gi, +m.t, g); return true; }
      return false;
    },
    rollAll(g) { range(N()).forEach((i) => { if (!g.dice[i]) g.dice[i] = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]; }); },
    startPick(g) { if (g.stage !== 'dice') return; R.chooser.rollAll(g); const tb = range(N()).map(() => Math.random()); g.rank = range(N()).sort((x, y) => (g.dice[y][0] + g.dice[y][1] - g.dice[x][0] - g.dice[x][1]) || (tb[y] - tb[x])); g.stage = 'pick'; g.k = 0; },
    deal(g) {
      const qn = Math.max(1, Math.floor(N() / 4));
      const deck = shuffle([...Array(qn).fill('swap'), ...Array(qn).fill('push'), ...Array(qn).fill('shield'), ...Array(Math.max(0, N() - 3 * qn)).fill('none')]);
      g.hand = range(N()).map((i) => deck[i]); g.acts = S.order.filter((x) => g.hand[x] === 'swap' || g.hand[x] === 'push'); g.ai = 0; g.stage = 'cards'; g.botAt = 0;
      if (!g.acts.length) g.log.push('Không nhóm nào rút được thẻ hành động.');
    },
    useCard(gi, t, g) {
      const nm = (i) => S.groups[i]?.name || '?';
      if (t >= 0 && t < N() && t !== gi) {
        const sg = S.order.indexOf(gi), st2 = S.order.indexOf(t);
        if (g.hand[t] === 'shield') { g.log.push(`${nm(gi)} dùng ${CARD[g.hand[gi]][0]} lên ${nm(t)} → bị Khiên chặn!`); api.snd.blip(300, 0.3, 0.06, 'square'); }
        else if (g.hand[gi] === 'swap') { S.order[sg] = t; S.order[st2] = gi; g.log.push(`${nm(gi)} đổi chỗ với ${nm(t)} (suất ${sg + 1} ↔ ${st2 + 1})`); api.snd.blip(880, 0.15, 0.05); }
        else if (st2 < N() - 1) { const u = S.order[st2 + 1]; S.order[st2 + 1] = t; S.order[st2] = u; g.log.push(`${nm(gi)} đẩy ${nm(t)} từ suất ${st2 + 1} xuống ${st2 + 2}`); api.snd.blip(660, 0.15, 0.05); }
        else g.log.push(`${nm(t)} đã ở cuối, thẻ Đẩy không có tác dụng`);
      } else g.log.push(`${nm(gi)} giữ thẻ, không dùng`);
      g.ai++; g.botAt = 0; if (g.ai >= g.acts.length) { g.stage = 'end'; api.done(1800); }
    },
    tick(now, g) {
      if (g.stage === 'pick') { const r = pickRules.tick(now, g); if (r && g.k >= N()) R.chooser.deal(g); return r; }
      if (g.stage === 'cards' && g.ai < g.acts.length && api.isBot(g.acts[g.ai])) {
        if (!g.botAt) { g.botAt = now + 1300; return false; }
        if (now < g.botAt) return false;
        const gi = g.acts[g.ai]; R.chooser.useCard(gi, Math.random() < 0.7 ? pick(range(N()).filter((i) => i !== gi)) : -1, g); return true;
      }
      if (g.stage === 'cards' && !g.acts.length) { g.stage = 'end'; api.done(1500); return true; }
      return false;
    },
  };
  R.pickForce = pickRules.force;
  return R;
}

// trạng thái trò chơi công khai (giấu số trong lì xì, giá đấu khi chưa lật)
function publicG(game, g) {
  if (!g) return null;
  if (game === 'lixi') return { owner: g.owner, open: g.open, nums: g.open ? g.nums : null };
  if (game === 'auction') return { ...g, bids: g.stage === 'bid' ? g.bids.map((b) => (b == null ? null : true)) : g.bids.map((b) => (b == null ? null : Math.floor(b))) };
  if (game === 'bomb') return { alive: g.alive, holder: g.holder, running: g.running, slot: g.slot, round: g.round, heat: g.heat, passes: g.passes };
  if (game === 'duck') return { stage: g.stage, race: g.race, goAt: g.goAt, pos: g.pos.map((p) => Math.round(p * 10) / 10), fin: g.fin };
  if (game === 'react') return { stage: g.stage, rid: g.rid, delay: Math.round(g.delay), armAt: g.armAt, times: g.times };
  if (game === 'claw' || game === 'fish') return { items: g.items, tries: g.tries, got: g.got, note: g.note, ended: !!g.ended };
  if (game === 'gacha') return { got: g.got };
  return g;
}

/* =========================================================================
   MÀN CHIẾU — mở phòng, QR, sảnh chờ, điều khiển trò, kết quả
   ========================================================================= */
export function liveRoomInfo() { try { const r = JSON.parse(localStorage.getItem(ROOM_KEY) || 'null'); return r && Date.now() - r.t < 6 * 3600e3 ? r : null; } catch { return null; } }

export function openLiveHost(gameId, opts = {}) {
  if (!isSupabaseConfigured || !supabase) { window.alert('Chưa cấu hình Supabase nên chưa chơi trên điện thoại được.'); return null; }
  const names = (opts.getGroups?.() || []).slice(0, MAX_GROUPS);
  const saved = liveRoomInfo();
  const S = {
    code: saved?.code || randomPin(),
    game: gameId, phase: 'lobby', v: 0,
    groups: saved?.groups?.length ? saved.groups : names.map((n, i) => ({ name: n, color: COLORS[i % COLORS.length], tok: null })),
    order: [], g: null,
  };
  const toks = new Map(); // tok -> gi
  const reindex = () => { toks.clear(); S.groups.forEach((g, i) => { if (g.tok) toks.set(g.tok, i); }); };
  reindex();
  const snd = makeSound('kw_party_snd');
  const music = gameMusic(); let musicBtn = null;
  music.play('party'); // phòng chờ: nhạc vui trong lúc sinh viên quét QR
  let ch = null, ov = null, alive = true, raf = 0, lastPub = 0, pubTimer = 0, hb = 0, doneTimer = 0, drawQueued = false, lastTick = performance.now();
  const lastSeen = new Map(); // gi -> ms
  const lastId = new Map(); // gi -> id thao tác cuối (chống gửi trùng)
  let gid = 0;
  const isBot = (gi) => !S.groups[gi]?.tok;
  const api = {
    snd, isBot,
    pub: () => pub(),
    fx: (p) => { ch?.send('fx', p); hostFx(p); },
    done: (ms) => { clearTimeout(doneTimer); doneTimer = setTimeout(() => { if (!alive) return; S.phase = 'done'; pub(true); music.stop(400); snd.fanfare(); }, ms); },
  };
  let R = makeRules(S, api);
  const save = () => { try { localStorage.setItem(ROOM_KEY, JSON.stringify({ code: S.code, groups: S.groups, t: Date.now() })); } catch { /* ignore */ } };
  const publicState = () => ({ code: S.code, game: S.game, phase: S.phase, v: S.v, now: Date.now(), groups: S.groups.map((g) => ({ name: g.name, color: g.color, h: g.tok ? tokHash(g.tok) : null })), order: S.order, g: publicG(S.game, S.g) });
  function pub(force) {
    S.v++; queueDraw();
    const minGap = S.game === 'duck' && S.g?.stage === 'go' ? 320 : 140;
    const now = performance.now();
    if (!force && now - lastPub < minGap) { if (!pubTimer) pubTimer = setTimeout(() => { pubTimer = 0; pub(true); }, minGap - (now - lastPub)); return; }
    clearTimeout(pubTimer); pubTimer = 0; lastPub = now;
    ch?.send('st', publicState());
  }

  /* ---- nhận từ điện thoại ---- */
  function onAct(m) {
    if (!m?.tok) return;
    const gi = toks.get(m.tok);
    if (gi != null) lastSeen.set(gi, Date.now());
    if (m.a === 'claim') {
      if (S.phase !== 'lobby' && gi == null && S.groups[+m.gi]?.tok) { pub(true); return; }
      const t = +m.gi; const G = S.groups[t];
      if (!G || (G.tok && G.tok !== m.tok)) { pub(true); return; }
      if (gi != null && gi !== t) { if (S.phase !== 'lobby') { pub(true); return; } S.groups[gi].tok = null; }
      G.tok = m.tok; reindex(); save(); snd.blip(990, 0.12, 0.05); pub(true); return;
    }
    if (m.a === 'new') {
      const nm = String(m.name || '').trim().replace(/\s+/g, ' ').slice(0, 32);
      if (!nm || S.phase !== 'lobby' || S.groups.length >= MAX_GROUPS) { pub(true); return; }
      let t = S.groups.findIndex((g) => g.name.toLowerCase() === nm.toLowerCase());
      if (t >= 0 && S.groups[t].tok && S.groups[t].tok !== m.tok) { pub(true); return; }
      if (gi != null) S.groups[gi].tok = null;
      if (t < 0) { S.groups.push({ name: nm, color: COLORS[S.groups.length % COLORS.length], tok: null }); t = S.groups.length - 1; }
      S.groups[t].tok = m.tok; reindex(); save(); snd.blip(990, 0.12, 0.05); pub(true); return;
    }
    if (m.a === 'leave') { if (gi != null && S.phase === 'lobby') { S.groups[gi].tok = null; reindex(); save(); } pub(true); return; }
    if (gi == null || S.phase !== 'play' || !S.g) return;
    if (m.id) { if (lastId.get(gi) === m.id) { pub(true); return; } lastId.set(gi, m.id); }
    const rule = R[S.game];
    const changed = rule.act(gi, m, S.g);
    if (changed) pub();
  }

  /* ---- vòng lặp ---- */
  function loop(t) {
    if (!alive) return;
    const dt = Math.min(0.05, (t - lastTick) / 1000); lastTick = t;
    if (S.phase === 'play' && S.g && R[S.game].tick) {
      const r = R[S.game].tick(Date.now(), S.g, dt);
      if (r === true) pub(); else if (r === 'soft') { pub(); }
    }
    liveFrame();
    raf = requestAnimationFrame(loop);
  }

  /* ---- giao diện ---- */
  const g0 = GAMES[S.game], z0 = ZONES[g0.z];
  ov = document.createElement('div'); ov.className = 'kwpi-ov kwpl'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  document.body.appendChild(ov); document.body.style.overflow = 'hidden';
  const link = partyLink(window.location.origin, S.code);
  let qr = '';
  QRCode.toDataURL(link, { margin: 1, width: 520, color: { dark: '#13121b', light: '#ffffff' } }).then((u) => { qr = u; frame(); queueDraw(); }).catch(() => {});
  function frame() {
    const g = GAMES[S.game], z = ZONES[g.z];
    ov.setAttribute('aria-label', `${g.t} trên điện thoại`);
    ov.innerHTML = `<div class="kwpi-bar"><button class="back" data-act="close">✕ Đóng</button><span class="gz" style="background:${z.c}">${z.t}</span><h3>${g.t}</h3><span class="kwpl-pin">Mã phòng <b>${S.code}</b></span><span class="kwpl-net" data-r="net">Đang kết nối…</span><button class="snd" data-act="snd">${snd.on ? 'Âm thanh: bật' : 'Âm thanh: tắt'}</button></div>
      <div class="kwpi-body"><section class="stage" data-r="stage"></section>
      <aside class="board"><div class="kwpl-mini" data-r="mini"></div><h4>Thứ tự thuyết trình</h4><ol data-r="bd"></ol></aside></div><div class="kwpi-res" data-r="res" hidden></div><div class="kwpi-toast" data-r="toast" hidden></div>`;
    ov.querySelector('[data-act=close]').onclick = close;
    musicBtn?.dispose?.(); musicBtn = musicButton('snd kw-music-btn'); ov.querySelector('[data-act=snd]').insertAdjacentElement('beforebegin', musicBtn);
    ov.querySelector('[data-act=snd]').onclick = (e) => { e.currentTarget.textContent = snd.toggle() ? 'Âm thanh: bật' : 'Âm thanh: tắt'; };
    built = '';
  }
  let built = '';
  const $ = (s) => ov?.querySelector(s);
  const gp = (i) => (S.groups[i] ? `<span class="gp"><i style="background:${S.groups[i].color}"></i>${esc(S.groups[i].name)}</span>` : '');
  const toast = (m) => { const t = $('[data-r=toast]'); if (!t) return; t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2400); };
  function queueDraw() { if (drawQueued) return; drawQueued = true; requestAnimationFrame(() => { drawQueued = false; draw(); }); }

  function hostFx(p) {
    if (p.k === 'boom') { const ring = $('.ring'); if (ring) { const b = document.createElement('div'); b.className = 'boom'; b.textContent = 'BÙM!'; ring.appendChild(b); setTimeout(() => b.remove(), 900); } }
    if (p.k === 'grab' || p.k === 'cap') toast(`${S.groups[p.gi]?.name} nhận số ${(p.num ?? p.slot) + 1}!`);
  }

  function draw() {
    if (!ov) return;
    // bảng thứ tự
    const bd = $('[data-r=bd]');
    if (bd) bd.innerHTML = (S.phase === 'lobby' ? S.groups.map(() => null) : S.order).map((g, i) => `<li class="${g == null ? 'e' : ''}"><span class="n">${i + 1}</span>${g == null ? '<span>—</span>' : gp(g)}</li>`).join('');
    const mini = $('[data-r=mini]');
    if (mini) mini.innerHTML = S.phase === 'lobby' ? '' : `${qr ? `<img src="${qr}" alt="QR vào phòng">` : ''}<div><b>${S.code}</b><span>Quét để vào lại / thay máy</span><span>${S.groups.filter((g) => g.tok).length}/${S.groups.length} nhóm có máy</span></div>`;
    const stage = $('[data-r=stage]'); if (!stage) return;
    if (S.phase === 'lobby') { drawLobby(stage); return; }
    if (S.phase === 'done') { drawResult(); }
    const key = `${S.phase}|${gid}|${viewKey()}`;
    if (key !== built) { built = key; stage.innerHTML = hostView(); bindHost(stage); }
    else updHost(stage);
  }

  function drawLobby(stage) {
    built = 'lobby';
    const oldIn = stage.querySelector('[data-r=add] input'); const keepV = oldIn?.value || ''; const keepF = oldIn && document.activeElement === oldIn;
    const joined = S.groups.filter((g) => g.tok).length;
    stage.innerHTML = `<div class="kwpl-lobby"><div class="qrbox">${qr ? `<img src="${qr}" alt="Mã QR vào phòng">` : '<div class="qrph">Đang tạo QR…</div>'}<div class="pin">${S.code}</div><div class="lnk">${esc(link.replace(/^https?:\/\//, ''))}</div></div>
      <div class="side"><div><div class="kicker">Chơi trên điện thoại</div><h2>Quét QR · chọn nhóm · chơi</h2><p class="muted">Mỗi nhóm một điện thoại đại diện. ${esc(PHONE_HOW[S.game])}</p></div>
      <div class="kwpl-groups">${S.groups.map((g, i) => `<div class="kg ${g.tok ? 'on' : ''}"><i style="background:${g.color}"></i><b>${esc(g.name)}</b><span>${g.tok ? 'Đã vào' : 'Chờ quét'}</span>${g.tok ? `<button class="x" data-rel="${i}" title="Nhả máy (cho máy khác vào nhóm này)">↺</button>` : `<button class="x" data-del="${i}" title="Xoá nhóm">✕</button>`}</div>`).join('')}</div>
      <form class="kwpl-add" data-r="add"><input maxlength="32" placeholder="Thêm nhóm…" aria-label="Tên nhóm mới"><button class="btn">Thêm</button></form>
      <div class="ctr"><button class="big ${GAMES[S.game].z}" data-act="start" ${S.groups.length < 2 ? 'disabled' : ''}>Bắt đầu · ${joined}/${S.groups.length} nhóm đã vào</button><button class="btn" data-act="reload">Nạp lại danh sách nhóm</button><button class="btn" data-act="newroom">Phòng mới</button></div>
      <p class="muted">Nhóm chưa có ai quét sẽ do máy chơi hộ. Sinh viên giữ nguyên phòng này cho các trò sau, không cần quét lại.</p></div></div>`;
    stage.querySelectorAll('[data-rel]').forEach((b) => { b.onclick = () => { S.groups[+b.dataset.rel].tok = null; reindex(); save(); pub(true); }; });
    stage.querySelectorAll('[data-del]').forEach((b) => { b.onclick = () => { S.groups.splice(+b.dataset.del, 1); reindex(); save(); pub(true); }; });
    const f = stage.querySelector('[data-r=add]'); f.onsubmit = (e) => { e.preventDefault(); const v = f.querySelector('input').value.trim().slice(0, 32); if (!v || S.groups.length >= MAX_GROUPS || S.groups.some((g) => g.name.toLowerCase() === v.toLowerCase())) return; S.groups.push({ name: v, color: COLORS[S.groups.length % COLORS.length], tok: null }); f.querySelector('input').value = ''; save(); pub(true); };
    stage.querySelector('[data-act=start]').onclick = startGame;
    if (keepV || keepF) { const ni = f.querySelector('input'); ni.value = keepV; if (keepF) ni.focus(); }
    stage.querySelector('[data-act=reload]').onclick = () => { const nm = (opts.getGroups?.() || []).slice(0, MAX_GROUPS); const old = S.groups; S.groups = nm.map((n, i) => ({ name: n, color: COLORS[i % COLORS.length], tok: old.find((o) => o.name === n)?.tok || null })); reindex(); save(); pub(true); };
    stage.querySelector('[data-act=newroom]').onclick = () => { if (!window.confirm('Tạo phòng mới? Các điện thoại đang vào sẽ phải quét lại.')) return; ch?.send('st', { ...publicState(), phase: 'closed' }); try { localStorage.removeItem(ROOM_KEY); } catch { /* ignore */ } close(); setTimeout(() => openLiveHost(S.game, opts), 50); };
  }

  function startGame() {
    if (S.groups.length < 2) return;
    clearTimeout(doneTimer);
    R = makeRules(S, api);
    gid++; lastId.clear();
    S.order = Array(S.groups.length).fill(null); S.g = R[S.game].init(); S.phase = 'play'; save(); snd.blip(880, 0.2, 0.06, 'triangle'); music.play(GAME_STYLE[S.game] || 'party'); pub(true);
  }

  /* ---- khung nhìn màn chiếu theo trò ---- */
  function viewKey() {
    const g = S.g || {};
    switch (S.game) {
      case 'bomb': return `b${g.alive?.length}`;
      case 'duck': return `d${g.stage === 'end' ? 'go' : g.stage}`;
      case 'react': return `r${g.stage}${g.rid}`;
      case 'auction': case 'chooser': return `${g.stage}`;
      default: return 'x';
    }
  }
  const N = () => S.groups.length;
  const botTag = (i) => (isBot(i) ? '<em class="bot">máy chơi hộ</em>' : '');
  function hostView() {
    const g = S.g; const z = ZONES[GAMES[S.game].z];
    if (S.phase === 'done') return `<div class="center"><div class="kwpl-big">Xong! Xem thứ tự bên phải.</div></div>`;
    switch (S.game) {
      case 'gacha': return `<div class="kwpl-hd"><b>Mỗi nhóm xoay tay quay trên điện thoại</b><button class="btn" data-h="bots">Máy quay hộ nhóm vắng</button></div><div class="kwpl-gacha"><div class="gm">${gachaMachine(true)}</div><div class="kwpl-caps" data-r="caps"></div></div>`;
      case 'lixi': return `<div class="kwpl-hd"><b>Chạm chọn bao lì xì trên điện thoại</b><div class="ctr"><button class="btn" data-h="bots">Chia bao cho nhóm vắng</button><button class="big luck" data-h="open">Mở tất cả lì xì</button></div></div><div class="envs" data-r="envs"></div>`;
      case 'bomb': return `<div class="kwpl-hd"><b data-r="bt"></b><button class="big luck" data-h="start">Châm ngòi</button></div><div class="center"><div class="ring">${range(N()).map((i) => { const a = -Math.PI / 2 + (i / N()) * Math.PI * 2; return `<div class="seat" data-s="${i}" style="left:${50 + Math.cos(a) * 38}%;top:${50 + Math.sin(a) * 40}%">${gp(i)}</div>`; }).join('')}<div class="bomb" data-r="bomb">${bombSvg}</div></div></div>`;
      case 'duck': return `<div class="kwpl-hd"><b data-r="dt"></b>${g.stage === 'ready' ? `<button class="big skill" data-h="start">Xuất phát</button>` : ''}</div><div class="lanes">${range(N()).map((i) => `<div class="lane" data-l="${i}"><span class="nm" style="color:${S.groups[i].color}">${esc(S.groups[i].name)}${isBot(i) ? ' ·🤖' : ''}</span><div class="water"><span class="duck" data-d="${i}" style="left:4%">${duckSvg(S.groups[i].color)}</span><span class="place" data-p="${i}" hidden></span></div></div>`).join('')}</div><div class="cd" data-r="cd" hidden></div>`;
      case 'react': return `<div class="kwpl-hd"><b>${g.stage === 'idle' ? 'Các nhóm nhìn điện thoại: đỏ là chờ, xanh là chạm' : g.stage === 'arm' ? 'Đang đo… mỗi máy tự chuyển xanh' : 'Kết quả'}</b>${g.stage === 'idle' ? '<button class="big skill" data-h="start">Bắt đầu đo</button>' : ''}</div><div class="center"><div class="light" data-r="lt">${g.stage === 'idle' ? 'Sẵn sàng' : 'Chờ…'}</div></div><div class="times" data-r="tm"></div>`;
      case 'claw': case 'fish': return `<div class="kwpl-hd"><b>${S.game === 'claw' ? 'Mỗi nhóm 3 lần gắp trên điện thoại' : 'Mỗi nhóm 2 lần câu trên điện thoại'}</b><button class="btn" data-h="end">Kết thúc · chia số còn lại</button></div><div class="kwpl-shelf ${S.game}" data-r="shelf"></div><div class="times" data-r="tries"></div>`;
      case 'auction':
        if (g.stage === 'bid') return `<div class="kwpl-hd"><b>Mỗi nhóm đặt giá kín trên điện thoại (100 xu)</b><button class="big strat" data-h="reveal">Lật giá</button></div><div class="kwpl-chips" data-r="chips"></div>`;
        if (g.stage === 'reveal') return `<div class="kwpl-hd"><b>Lật giá! Giá cao chọn suất trước</b><button class="big strat" data-h="pick">Bắt đầu chọn suất</button></div><div class="bids">${g.rank.map((i) => `<div class="brow">${gp(i)}<div class="btrack"><i data-w="${Math.floor(g.bids[i])}" style="width:0;background:${S.groups[i].color}"></i></div><span class="bval">${Math.floor(g.bids[i])}</span></div>`).join('')}</div>`;
        return pickView();
      case 'chooser':
        if (g.stage === 'dice') return `<div class="kwpl-hd"><b>Lắc điện thoại để đổ xúc xắc</b><button class="big strat" data-h="pick">Vòng 2 · Chọn suất</button></div><div class="dice" data-r="dice"></div>`;
        if (g.stage === 'pick') return pickView();
        return `<div class="kwpl-hd"><b>Vòng 3 · Thẻ quyền năng (dùng trên điện thoại)</b></div><div class="cards" data-r="cards"></div><div class="log" data-r="log"></div><div data-r="who"></div>`;
      default: return '';
    }
  }
  const pickView = () => `<div class="kwpl-hd"><b data-r="pt"></b><button class="btn" data-h="force">Chọn hộ nhóm đang lượt</button></div><div class="slotgrid" data-r="slots"></div>`;
  function bindHost(stage) {
    const g = S.g; const on = (k, fn) => { const b = stage.querySelector(`[data-h=${k}]`); if (b) b.onclick = () => { fn(); pub(true); }; };
    on('bots', () => { if (S.game === 'gacha') R.gacha.botAll(g); if (S.game === 'lixi') R.lixi.botAll(g); });
    on('open', () => R.lixi.open(g));
    on('start', () => R[S.game].start(g));
    on('end', () => R[S.game].end(g));
    on('reveal', () => R.auction.reveal(g));
    on('pick', () => R[S.game].startPick(g));
    on('force', () => { R.pickForce(g); if (g.k >= N()) { if (S.game === 'chooser') R.chooser.deal(g); else api.done(1000); } });
    if (S.game === 'auction' && g.stage === 'reveal') requestAnimationFrame(() => requestAnimationFrame(() => stage.querySelectorAll('.btrack i').forEach((b) => { b.style.width = `${b.dataset.w}%`; })));
    updHost(stage);
  }
  function updHost(stage) {
    const g = S.g; if (!g) return;
    const q = (s) => stage.querySelector(s);
    switch (S.game) {
      case 'gacha': { const c = q('[data-r=caps]'); if (c) c.innerHTML = range(N()).map((i) => `<div class="kc ${g.got[i] != null ? 'got' : ''}">${gp(i)}${botTag(i)}<span class="cap2" style="--c:${S.groups[i].color}">${g.got[i] != null ? g.got[i] + 1 : '?'}</span></div>`).join(''); break; }
      case 'lixi': { const e = q('[data-r=envs]'); if (e) e.innerHTML = range(N()).map((i) => `<div class="env ${g.owner[i] != null ? 'taken' : ''} ${g.open ? 'open' : ''}"><div class="in"><div class="f"><span class="seal">Lộc</span>${g.owner[i] != null ? `<span class="own">${esc(S.groups[g.owner[i]].name)}</span>` : ''}</div><div class="bk">${g.open ? g.nums[i] + 1 : ''}</div></div></div>`).join(''); const b = q('[data-h=open]'); if (b) b.disabled = g.open; break; }
      case 'bomb': {
        const bt = q('[data-r=bt]'); if (bt) bt.textContent = g.running ? `Bom đang ở máy ${S.groups[g.holder]?.name}… ném nhanh!` : g.alive.length > 1 ? `Vòng ${g.slot + 1}: nhóm giữ bom khi nổ lên thứ ${g.slot + 1}` : 'Hết bom!';
        const sb = q('[data-h=start]'); if (sb) { sb.hidden = g.running || g.alive.length < 2; sb.textContent = g.round ? 'Vòng tiếp theo' : 'Châm ngòi'; }
        stage.querySelectorAll('.seat').forEach((s) => { const i = +s.dataset.s; s.classList.toggle('hold', g.running && g.holder === i); s.classList.toggle('out', !g.alive.includes(i)); });
        const bomb = q('[data-r=bomb]'); const ring = q('.ring');
        if (bomb && ring) { bomb.classList.toggle('tick', g.running); bomb.style.setProperty('--sp', `${Math.max(0.15, 0.7 - g.heat * 0.55)}s`); if (g.holder != null && g.running) { const a = -Math.PI / 2 + (g.holder / N()) * Math.PI * 2; const r = ring.offsetWidth; bomb.style.transform = `translate(${Math.cos(a) * r * 0.24}px,${Math.sin(a) * r * 0.24}px)`; } else bomb.style.transform = ''; }
        break;
      }
      case 'react': {
        const tm = q('[data-r=tm]'); if (tm) tm.innerHTML = g.times.map((v, i) => (v == null ? '' : `<span>${gp(i)} · <b>${v < 0 ? 'phạm quy' : `${v} ms`}</b></span>`)).join('') || '<span class="muted">Chưa có kết quả</span>';
        break;
      }
      case 'claw': case 'fish': {
        const sh = q('[data-r=shelf]'); if (sh) sh.innerHTML = g.items.map((it, i) => `<div class="it ${it.by != null ? 'by' : ''}">${S.game === 'claw' ? plush(COLORS[(i + 3) % COLORS.length], it.num + 1) : fishSvg(FISH_C[i % 6], it.num + 1)}${it.by != null ? `<small style="background:${S.groups[it.by].color}">${esc(S.groups[it.by].name)}</small>` : ''}</div>`).join('');
        const tr = q('[data-r=tries]'); if (tr) tr.innerHTML = range(N()).map((i) => `<span>${gp(i)}${botTag(i)} · <b>${g.got[i] != null ? `số ${g.got[i] + 1}` : g.tries[i] > 0 ? `còn ${g.tries[i]} lượt` : 'hết lượt'}</b></span>`).join('');
        break;
      }
      case 'auction': case 'chooser': {
        if (g.stage === 'bid') { const c = q('[data-r=chips]'); if (c) c.innerHTML = range(N()).map((i) => `<div class="kg ${g.bids[i] != null ? 'on' : ''}"><i style="background:${S.groups[i].color}"></i><b>${esc(S.groups[i].name)}</b><span>${g.bids[i] != null ? 'đã chốt ●●●' : isBot(i) ? 'máy đặt hộ khi lật' : 'đang suy nghĩ…'}</span></div>`).join(''); }
        if (g.stage === 'dice') { const d = q('[data-r=dice]'); if (d) d.innerHTML = range(N()).map((i) => `<div class="drow">${gp(i)}${g.dice[i] ? `${dieFace(g.dice[i][0])}${dieFace(g.dice[i][1])}<b class="sum">= ${g.dice[i][0] + g.dice[i][1]}</b>` : `<span></span><span></span><span class="muted">${isBot(i) ? 'máy đổ hộ' : 'chờ lắc…'}</span>`}</div>`).join(''); }
        if (g.stage === 'pick') {
          const pt = q('[data-r=pt]'); if (pt) pt.innerHTML = g.k < N() ? `Lượt chọn ${g.k + 1}/${N()}: ${gp(g.rank[g.k])} chọn trên điện thoại${isBot(g.rank[g.k]) ? ' (máy chọn hộ)' : ''}` : 'Đã chọn xong';
          const sl = q('[data-r=slots]'); if (sl) sl.innerHTML = range(N()).map((s) => `<div class="sl">${`<b>${s + 1}</b>`}${S.order[s] != null ? `<span class="tk" style="color:${S.groups[S.order[s]].color}">${esc(S.groups[S.order[s]].name)}</span>` : `<small>${s === 0 ? 'mở màn' : s === N() - 1 ? 'chốt sổ' : 'còn trống'}</small>`}</div>`).join('');
        }
        if (g.stage === 'cards' || g.stage === 'end') {
          const c = q('[data-r=cards]'); if (c) c.innerHTML = range(N()).map((i) => { const cc = CARD[g.hand[i]] || CARD.none; return `<div class="pc" style="background:${cc[2]}"><small>${esc(S.groups[i].name)}</small><b>${cc[0]}</b><small>${cc[1]}</small></div>`; }).join('');
          const l = q('[data-r=log]'); if (l) { l.innerHTML = g.log.map((x) => `<span>${esc(x)}</span>`).join(''); l.hidden = !g.log.length; }
          const w = q('[data-r=who]'); if (w) w.innerHTML = g.ai < g.acts.length ? `<div class="turn"><div class="who">Lượt dùng thẻ: ${gp(g.acts[g.ai])}</div><span class="hint">${isBot(g.acts[g.ai]) ? 'máy dùng hộ' : 'chọn mục tiêu trên điện thoại'}</span></div>` : '';
        }
        break;
      }
      default:
    }
  }
  // khung hình liên tục: vịt bơi, đèn phản xạ, đếm ngược
  function liveFrame() {
    if (!ov || S.phase !== 'play' || !S.g) return;
    const g = S.g;
    if (S.game === 'duck') {
      const stage = $('[data-r=stage]'); if (!stage) return;
      range(N()).forEach((i) => { const d = stage.querySelector(`[data-d="${i}"]`); if (d) d.style.left = `${4 + Math.min(100, g.pos[i]) * 0.86}%`; const p = stage.querySelector(`[data-p="${i}"]`); const f = g.fin.indexOf(i); if (p) { p.hidden = f < 0; if (f >= 0) p.textContent = `#${f + 1}`; } });
      const cd = $('[data-r=cd]'); if (cd) { const left = g.goAt - Date.now(); cd.hidden = g.stage !== 'cd'; if (g.stage === 'cd') cd.textContent = left > 2400 ? '3' : left > 1400 ? '2' : left > 400 ? '1' : 'BƠI!'; }
      const dt = $('[data-r=dt]'); if (dt) dt.textContent = g.stage === 'ready' ? 'Các nhóm cầm máy, chuẩn bị bấm Trái · Phải' : g.stage === 'go' ? 'Bấm luân phiên Trái · Phải thật nhanh!' : g.stage === 'cd' ? 'Chuẩn bị…' : 'Về đích!';
    }
    if (S.game === 'react') {
      const lt = $('[data-r=lt]'); if (!lt) return;
      if (g.stage === 'arm') { const green = Date.now() - g.armAt >= g.delay; lt.className = `light ${green ? 'green' : 'red'}`; lt.textContent = green ? 'XANH!' : 'Chờ…'; }
      else if (g.stage === 'end') { lt.className = 'light'; lt.textContent = 'Xong'; }
    }
  }

  function drawResult() {
    const r = $('[data-r=res]'); if (!r || !r.hidden) return;
    r.hidden = false;
    const o = S.order.slice(); const G = GAMES[S.game];
    const prev = opts.prevFirst?.() || null; const repeat = prev && S.groups[o[0]]?.name === prev;
    r.innerHTML = `<div class="in">${range(36).map((i) => `<i class="conf" style="left:${Math.random() * 100}%;background:${COLORS[i % 8]};animation-delay:${Math.random() * 0.8}s"></i>`).join('')}
      <span class="gz" style="background:${ZONES[G.z].c}">${G.t} · điện thoại</span><h3>Thứ tự thuyết trình</h3>
      <ol>${o.map((g, i) => `<li style="animation-delay:${i * 0.06}s"><span class="n">${i + 1}</span>${gp(g)}<span class="muted">${i === 0 ? 'mở màn' : i === o.length - 1 ? 'chốt sổ' : ''}</span></li>`).join('')}</ol>
      ${repeat ? `<div class="warn">${esc(prev)} cũng lên đầu ở lần công bố trước. <button class="btn" data-act="swap">Đổi với nhóm số 2</button></div>` : ''}
      <div class="ctr"><button class="big" data-act="again">Chơi lại</button><button class="btn" data-act="lobby">Về sảnh · đổi trò</button><button class="btn" data-act="copy">Sao chép</button>${opts.isAdmin ? '<button class="btn primary" data-act="pub">Công bố thứ tự</button>' : ''}</div><p class="muted" data-r="pubmsg"></p></div>`;
    r.querySelector('[data-act=again]').onclick = () => { r.hidden = true; startGame(); };
    r.querySelector('[data-act=lobby]').onclick = () => { r.hidden = true; S.phase = 'lobby'; S.g = null; S.order = []; pub(true); };
    r.querySelector('[data-act=copy]').onclick = async () => { try { await navigator.clipboard.writeText(`Thứ tự thuyết trình (${G.t}):\n${o.map((g, i) => `${i + 1}. ${S.groups[g].name}`).join('\n')}`); toast('Đã sao chép.'); } catch { toast('Không sao chép được.'); } };
    const sw = r.querySelector('[data-act=swap]'); if (sw) sw.onclick = () => { [S.order[0], S.order[1]] = [S.order[1], S.order[0]]; r.hidden = true; pub(true); };
    const pb = r.querySelector('[data-act=pub]'); if (pb) pb.onclick = async () => { pb.disabled = true; const res = await opts.onPublish?.(S.order.map((g) => S.groups[g].name), `${G.t} (điện thoại)`); const msg = r.querySelector('[data-r=pubmsg]'); if (res?.error) { msg.textContent = res.error; pb.disabled = false; } else msg.textContent = 'Đã công bố lên "Published by your lecturer" và City Notice Board.'; };
  }

  function close() {
    alive = false; cancelAnimationFrame(raf); clearInterval(hb); clearTimeout(pubTimer); clearTimeout(doneTimer);
    if (S.phase !== 'lobby') { S.phase = 'lobby'; S.g = null; S.order = []; ch?.send('st', publicState()); }
    setTimeout(() => ch?.close(), 300);
    snd.close(); musicBtn?.dispose?.(); music.stop(300); document.removeEventListener('keydown', onEsc);
    ov?.remove(); ov = null; document.body.style.overflow = '';
    opts.onClose?.();
  }
  const onEsc = (e) => { if (e.key === 'Escape' && $('[data-r=res]')?.hidden !== false) close(); };
  document.addEventListener('keydown', onEsc);

  frame();
  ch = openChannel(S.code, {
    act: onAct,
    hi: (m) => { const gi = toks.get(m?.tok); if (gi != null) lastSeen.set(gi, Date.now()); pub(true); },
    ready: () => pub(true),
    status: (s) => { const n = $('[data-r=net]'); if (n) { n.textContent = s === 'SUBSCRIBED' ? 'Đang mở' : 'Mất kết nối…'; n.classList.toggle('ok', s === 'SUBSCRIBED'); } },
  });
  hb = setInterval(() => pub(true), 2500);
  save(); queueDraw();
  raf = requestAnimationFrame(loop);
  return { close };
}

/* =========================================================================
   ĐIỆN THOẠI — /party?r=PIN
   ========================================================================= */
export function mountLivePhone(root, code, { onLeave } = {}) {
  let tok = ''; try { tok = localStorage.getItem('kw_party_tok') || ''; if (!tok) { tok = (crypto.randomUUID?.() || `${Date.now()}${Math.random()}`).replace(/-/g, '').slice(0, 20); localStorage.setItem('kw_party_tok', tok); } } catch { tok = `${Date.now()}${Math.random()}`.slice(0, 20); }
  const myH = tokHash(tok);
  const snd = makeSound('kw_party_phone_snd');
  let S = null, off = 0, built = '', alive = true, raf = 0, hiTimer = 0, gotAny = false;
  let L = {}; // trạng thái cục bộ của màn đang dựng
  const me = () => (S ? S.groups.findIndex((g) => g.h === myH) : -1);
  const send = (m) => ch?.send('act', { tok, ...m });
  const hostNow = () => Date.now() + off;
  const vib = (p) => { try { navigator.vibrate?.(p); } catch { /* ignore */ } };
  // gửi lặp lại tới khi trạng thái phản ánh (mất gói vẫn chắc chắn tới)
  function sendUntil(m0, ok, tries = 4) { const m = { ...m0, id: Math.random().toString(36).slice(2, 9) }; send(m); let n = 0; const h = setInterval(() => { if (!alive || ok(S) || ++n >= tries) { clearInterval(h); return; } send(m); }, 1100); }

  root.innerHTML = '<div class="pp-wrap" data-r="wrap"><div class="pp-boot"><div class="spin"></div><p>Đang vào phòng <b></b>…</p></div></div>';
  root.querySelector('.pp-boot b').textContent = code;
  const wrap = root.querySelector('[data-r=wrap]');
  const ch = openChannel(code, {
    st: (p) => { if (p.phase === 'closed') { S = { ...p }; showClosed(); return; } if (S && p.v < S.v && p.now < (S.now || 0)) return; off = (p.now || Date.now()) - Date.now(); const prev = S; S = p; gotAny = true; onState(prev); },
    fx: (p) => phoneFx(p),
    ready: () => { ch.send('hi', { tok }); },
  });
  if (!ch) { wrap.innerHTML = '<div class="pp-card"><h2>Chưa kết nối được</h2><p>Máy chủ chưa sẵn sàng. Báo giảng viên giúp em nhé.</p></div>'; return { destroy() {} }; }
  hiTimer = setInterval(() => { if (!gotAny || document.visibilityState === 'visible') ch.send('hi', { tok }); }, gotAny ? 6000 : 2500);
  setTimeout(() => { if (alive && !gotAny) wrap.innerHTML = `<div class="pp-card"><h2>Chưa thấy phòng ${esc(code)}</h2><p>Màn chiếu cần đang mở trò chơi. Kiểm tra lại mã hoặc chờ giảng viên mở phòng.</p><button class="pp-btn" data-r="retry">Thử lại</button>${onLeave ? '<button class="pp-link" data-r="lv">Nhập mã khác</button>' : ''}</div>`; const r = wrap.querySelector('[data-r=retry]'); if (r) r.onclick = () => { wrap.innerHTML = '<div class="pp-boot"><div class="spin"></div><p>Đang tìm phòng…</p></div>'; ch.send('hi', { tok }); }; const lv = wrap.querySelector('[data-r=lv]'); if (lv) lv.onclick = () => onLeave(); }, 7000);
  const onVis = () => { if (document.visibilityState === 'visible') ch.send('hi', { tok }); };
  document.addEventListener('visibilitychange', onVis);

  function showClosed() { built = 'closed'; wrap.innerHTML = '<div class="pp-card"><h2>Phòng đã đóng</h2><p>Giảng viên vừa tạo phòng mới. Quét lại mã QR trên màn chiếu nhé.</p></div>'; }

  const gp = (i) => (S?.groups[i] ? `<span class="gp"><i style="background:${S.groups[i].color}"></i>${esc(S.groups[i].name)}</span>` : '');
  function header() {
    const i = me(); const G = GAMES[S.game]; const z = ZONES[G.z];
    return `<header class="pp-top"><div class="pp-brand"><span class="dot" style="background:${z.c}"></span><span><b>${G.t}</b><small>${z.t} · phòng ${esc(S.code)}</small></span></div>${i >= 0 ? `<span class="pp-me" style="--c:${S.groups[i].color}">${esc(S.groups[i].name)}</span>` : ''}<button class="pp-ic" data-r="snd" aria-label="Âm thanh">${snd.on ? '🔊' : '🔈'}</button></header>`;
  }

  function onState(prev) {
    const i = me();
    let key;
    if (i < 0) key = `join|${S.phase}|${S.groups.map((g) => `${g.name}${g.h ? 1 : 0}`).join(',')}`;
    else if (S.phase === 'lobby') key = `lobby|${S.game}|${i}`;
    else if (S.phase === 'done') key = `done|${i}|${S.order.join(',')}`;
    else key = `play|${S.game}|${i}|${phoneKey(i)}`;
    if (key !== built) { built = key; build(i, prev); } else upd(i);
  }
  function build(i, prev) {
    L.cleanup?.(); L = {};
    const body = i < 0 ? joinView() : S.phase === 'lobby' ? lobbyView(i) : S.phase === 'done' ? doneView(i) : (PV[S.game]?.view(i) || '');
    wrap.innerHTML = `${header()}<main class="pp-main ${S.phase === 'play' ? `g-${S.game}` : ''}">${body}</main><div class="pp-toast" data-r="toast" hidden></div>`;
    wrap.querySelector('[data-r=snd]').onclick = (e) => { e.currentTarget.textContent = snd.toggle() ? '🔊' : '🔈'; };
    if (i < 0) bindJoin(); else if (S.phase === 'lobby') bindLobby(); else if (S.phase === 'done') { snd.fanfare(); vib([60, 40, 60]); } else PV[S.game]?.bind(i, prev);
    upd(i);
  }
  function upd(i) { if (i >= 0 && S.phase === 'play') PV[S.game]?.upd?.(i); }
  const $ = (s) => wrap.querySelector(s);
  const toast = (m) => { const t = $('[data-r=toast]'); if (!t) return; t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2200); };

  /* ---- chọn nhóm ---- */
  function joinView() {
    const open = S.phase === 'lobby';
    return `<section class="pp-card"><div class="pp-kicker">Bước 1 · Đăng kí nhóm</div><h2>Em ở nhóm nào?</h2><p class="pp-muted">Mỗi nhóm một máy đại diện. Chạm vào tên nhóm của em.</p>
      <div class="pp-groups">${S.groups.map((g, k) => `<button class="pp-g" data-gi="${k}" ${g.h ? 'disabled' : ''}><i style="background:${g.color}"></i><b>${esc(g.name)}</b><span>${g.h ? 'đã có máy' : 'chọn'}</span></button>`).join('')}</div>
      ${open ? `<form class="pp-new" data-r="new"><input maxlength="32" placeholder="Nhóm em chưa có? Gõ tên nhóm" aria-label="Tên nhóm"><button class="pp-btn">Đăng kí</button></form>` : '<p class="pp-muted">Trò đang chơi: chỉ vào được nhóm chưa có máy.</p>'}
      <p class="pp-muted small">Bấm nhầm nhóm? Lúc chờ ở sảnh vẫn đổi được.</p></section>`;
  }
  function bindJoin() {
    wrap.querySelectorAll('[data-gi]').forEach((b) => { b.onclick = () => { b.disabled = true; b.querySelector('span').textContent = 'đang vào…'; sendUntil({ a: 'claim', gi: +b.dataset.gi }, () => me() >= 0); snd.blip(880, 0.08, 0.05); }; });
    const f = $('[data-r=new]'); if (f) f.onsubmit = (e) => { e.preventDefault(); const v = f.querySelector('input').value.trim(); if (!v) return; f.querySelector('button').disabled = true; sendUntil({ a: 'new', name: v }, () => me() >= 0); setTimeout(() => { if (me() < 0 && f.isConnected) { f.querySelector('button').disabled = false; toast('Chưa vào được. Tên trùng nhóm đã có máy, hoặc phòng đã đủ 16 nhóm.'); } }, 4500); };
  }
  function lobbyView(i) {
    const G = GAMES[S.game];
    return `<section class="pp-card pp-wait"><div class="pp-pulse" style="--c:${S.groups[i].color}"></div><div class="pp-kicker">Đã vào phòng</div><h2>Chờ giảng viên bấm bắt đầu</h2>
      <div class="pp-howto"><b>Trò sắp chơi: ${G.t}</b><p>${esc(PHONE_HOW[S.game])}</p></div>
      <p class="pp-muted small">Giữ màn hình sáng, đừng khoá máy. Mỗi trò sau đều chơi tiếp trên trang này.</p><button class="pp-link" data-r="change">Đổi nhóm</button></section>`;
  }
  function bindLobby() { const b = $('[data-r=change]'); if (b) b.onclick = () => { send({ a: 'leave' }); built = ''; }; }
  function doneView(i) {
    const s = S.order.indexOf(i); const n = S.order.length;
    return `<section class="pp-card pp-done"><div class="pp-kicker">Kết quả</div><div class="pp-slot"><small>Nhóm em thuyết trình</small><b>${s >= 0 ? `thứ ${s + 1}` : '—'}</b><small>trên ${n} nhóm${s === 0 ? ' · mở màn!' : s === n - 1 ? ' · chốt sổ' : ''}</small></div>
      <ol class="pp-order">${S.order.map((g, k) => `<li class="${g === i ? 'me' : ''}"><span>${k + 1}</span>${gp(g)}</li>`).join('')}</ol><p class="pp-muted small">Chờ giảng viên mở trò tiếp theo.</p></section>`;
  }

  /* ---- hiệu ứng nhận từ màn chiếu ---- */
  function phoneFx(p) {
    const i = me(); if (i < 0) return;
    if (p.k === 'boom') { if (p.gi === i) { vib([300, 80, 300]); snd.boom(); toast('BÙM! Bom nổ ở máy em'); } else { snd.blip(180, 0.2, 0.05, 'sawtooth'); } }
  }

  /* ---- khung theo trò ---- */
  function phoneKey(i) {
    const g = S.g || {};
    switch (S.game) {
      case 'gacha': return g.got?.[i] != null ? 'got' : 'spin';
      case 'lixi': return g.open ? 'open' : g.owner?.includes(i) ? 'mine' : 'pick';
      case 'bomb': return `${g.running ? 'run' : 'wait'}|${g.running && g.holder === i ? 'H' : ''}|${g.alive?.includes(i) ? 'A' : 'O'}`;
      case 'duck': return `${g.stage === 'cd' || g.stage === 'go' ? 'race' : g.stage}|${g.race}|${g.fin?.includes(i) ? 'F' : ''}`;
      case 'react': return `${g.stage}|${g.rid}`;
      case 'claw': case 'fish': return g.got?.[i] != null ? 'got' : g.tries?.[i] > 0 && !g.ended ? 'play' : 'out';
      case 'auction': return g.stage === 'bid' ? `bid|${g.bids?.[i] != null}` : g.stage === 'pick' ? `pick|${g.k}|${g.rank[g.k] === i}` : g.stage;
      case 'chooser': return g.stage === 'dice' ? `dice|${!!g.dice?.[i]}` : g.stage === 'pick' ? `pick|${g.k}|${g.rank[g.k] === i}` : `cards|${g.ai}|${g.acts?.[g.ai] === i}`;
      default: return '';
    }
  }
  const PV = {};
  // swipe lên (dùng cho lì xì, bom)
  function onSwipeUp(el, fn) {
    let y0 = null, t0 = 0;
    const down = (e) => { y0 = e.clientY; t0 = Date.now(); };
    const up = (e) => { if (y0 == null) return; const dy = e.clientY - y0; y0 = null; if (dy < -45 && Date.now() - t0 < 900) fn(); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { y0 = null; });
  }

  PV.gacha = {
    view: (i) => (S.g.got[i] != null
      ? `<section class="pp-center"><div class="pp-cap open" style="--c:${S.groups[i].color}"><div class="t"></div><div class="num">${S.g.got[i] + 1}</div><div class="b"></div></div><h2>Số ${S.g.got[i] + 1}</h2><p class="pp-muted">Nhóm em thuyết trình thứ ${S.g.got[i] + 1}. Chờ các nhóm khác quay xong.</p></section>`
      : `<section class="pp-center"><p class="pp-lead">Xoay tay quay <b>2 vòng</b></p><div class="pp-gacha" data-r="gm">${gachaMachine()}<svg class="pp-prog" viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="6"/><circle data-r="pr" cx="50" cy="50" r="46" fill="none" stroke="#ffd27a" stroke-width="6" stroke-linecap="round" stroke-dasharray="289" stroke-dashoffset="289" transform="rotate(-90 50 50)"/></svg></div><button class="pp-btn big" data-r="tap">Vặn ↻</button><p class="pp-muted small">Đặt ngón tay lên máy rồi xoay tròn, hoặc bấm Vặn nhiều lần.</p></section>`),
    bind(i) {
      if (S.g.got[i] != null) { snd.fanfare(); vib(80); return; }
      const gm = $('[data-r=gm]'), crank = $('[data-r=crank]'), pr = $('[data-r=pr]');
      let acc = 0, last = null, rot = 0, sent = false; const NEED = Math.PI * 4;
      const advance = (d) => {
        if (sent) return; acc += Math.abs(d); rot += (d * 180) / Math.PI; crank.style.transform = `rotate(${rot}deg)`;
        pr.style.strokeDashoffset = String(289 * (1 - Math.min(1, acc / NEED)));
        if (Math.random() < 0.25) snd.blip(300 + Math.random() * 200, 0.04, 0.03, 'square');
        if (acc >= NEED) { sent = true; gm.classList.add('shake'); vib(60); $('[data-r=tap]').disabled = true; $('[data-r=tap]').textContent = 'Viên nang đang rơi…'; sendUntil({ a: 'spin' }, (s) => s?.g?.got?.[me()] != null); }
      };
      const ang = (e) => { const r = gm.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height * 0.5), e.clientX - (r.left + r.width * 0.5)); };
      gm.addEventListener('pointerdown', (e) => { last = ang(e); gm.setPointerCapture?.(e.pointerId); });
      gm.addEventListener('pointermove', (e) => { if (last == null) return; const a = ang(e); let d = a - last; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; last = a; advance(d); });
      const stop = () => { last = null; }; gm.addEventListener('pointerup', stop); gm.addEventListener('pointercancel', stop);
      $('[data-r=tap]').onclick = () => advance(Math.PI / 3);
    },
  };

  PV.lixi = {
    view(i) {
      const g = S.g; const mine = g.owner.indexOf(i);
      if (g.open) return `<section class="pp-center"><p class="pp-lead">Thầy đã mở! <b>Vuốt lên</b> để xé bao</p><div class="pp-env" data-r="env"><div class="flap"></div><span class="seal">Lộc</span><div class="paper" data-r="paper"><small>Nhóm em lên thứ</small><b>${g.nums[mine] + 1}</b></div></div><button class="pp-link" data-r="tear">Hoặc chạm vào đây</button></section>`;
      if (mine >= 0) return `<section class="pp-center"><div class="pp-env small"><div class="flap"></div><span class="seal">Lộc</span></div><h2>Đã giữ bao số ${mine + 1}</h2><p class="pp-muted">Chờ giảng viên mở tất cả cùng lúc…</p></section>`;
      return `<section><p class="pp-lead">Chạm chọn <b>một bao</b>. Ai nhanh tay chọn trước!</p><div class="pp-envs">${range(S.groups.length).map((e) => `<button class="pp-e ${g.owner[e] != null ? 'taken' : ''}" data-e="${e}" ${g.owner[e] != null ? 'disabled' : ''}><span class="seal">${e + 1}</span>${g.owner[e] != null ? `<small>${esc(S.groups[g.owner[e]].name)}</small>` : ''}</button>`).join('')}</div></section>`;
    },
    bind(i) {
      const g = S.g;
      wrap.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => { b.classList.add('wait'); wrap.querySelectorAll('[data-e]').forEach((x) => { x.disabled = true; }); snd.blip(700, 0.1, 0.05); sendUntil({ a: 'pick', e: +b.dataset.e }, (s) => s?.g?.owner?.includes(me()) || s?.g?.owner?.[+b.dataset.e] != null, 3); setTimeout(() => { if (built.includes('pick') && wrap.isConnected) { built = ''; onState(); toast('Bao này vừa có nhóm chọn, chọn bao khác nhé!'); } }, 2600); }; });
      if (g.open) { const env = $('[data-r=env]'); let torn = false; const tear = () => { if (torn) return; torn = true; env.classList.add('torn'); snd.fanfare(); vib([60, 40, 120]); }; onSwipeUp(env, tear); $('[data-r=tear]').onclick = tear; }
    },
  };

  PV.bomb = {
    view(i) {
      const g = S.g;
      if (!g.alive.includes(i)) { const s = S.order.indexOf(i); return `<section class="pp-center"><div class="pp-boomed">💥</div><h2>Nhóm em lên thứ ${s + 1}</h2><p class="pp-muted">Bom đã nổ ở máy em. Xem các nhóm còn lại trên màn chiếu.</p></section>`; }
      if (g.running && g.holder === i) return `<section class="pp-bomb hot" data-r="hot"><div class="bomb-ic">${bombSvg}</div><h2>BOM Ở MÁY EM!</h2><p>Vuốt lên thật nhanh để ném bom</p><div class="arrow">↑</div><button class="pp-btn big danger" data-r="pass">Ném bom!</button></section>`;
      return `<section class="pp-center"><div class="pp-safe">✓</div><h2>${g.running ? 'An toàn… lúc này' : g.round ? 'Chờ vòng tiếp theo' : 'Chờ châm ngòi'}</h2><p class="pp-muted" data-r="where"></p><div class="pp-alive" data-r="alive"></div></section>`;
    },
    bind(i) {
      const g = S.g;
      if (g.running && g.holder === i) {
        vib([120, 60, 120]); snd.blip(1200, 0.06, 0.05, 'square');
        let sent = false; const pass = () => { if (sent) return; sent = true; $('[data-r=hot]').classList.add('thrown'); snd.blip(520, 0.08, 0.05); send({ a: 'pass' }); setTimeout(() => { sent = false; }, 1500); };
        onSwipeUp($('[data-r=hot]'), pass); $('[data-r=pass]').onclick = pass;
        const beat = setInterval(() => { snd.blip(1200, 0.03, 0.03, 'square'); vib(30); }, Math.max(150, 650 - (S.g.heat || 0) * 500)); L.cleanup = () => clearInterval(beat);
      }
    },
    upd(i) {
      const g = S.g; const w = $('[data-r=where]'); if (w) w.innerHTML = g.running && g.holder != null ? `Bom đang ở: ${gp(g.holder)}` : '';
      const a = $('[data-r=alive]'); if (a) a.innerHTML = g.alive.map((k) => `<span class="${k === g.holder && g.running ? 'hold' : ''}">${gp(k)}</span>`).join('');
    },
  };

  PV.duck = {
    view(i) {
      const g = S.g;
      if (g.fin.includes(i)) return `<section class="pp-center"><div class="pp-duck">${duckSvg(S.groups[i].color)}</div><h2>Về đích thứ ${g.fin.indexOf(i) + 1}!</h2><p class="pp-muted">Chờ các nhóm khác…</p></section>`;
      if (g.stage === 'ready') return `<section class="pp-center"><div class="pp-duck">${duckSvg(S.groups[i].color)}</div><h2>Chuẩn bị đua</h2><p class="pp-muted">Khi xuất phát: bấm luân phiên <b>Trái · Phải</b> thật nhanh. Bấm một bên liên tục không tính.</p></section>`;
      return `<section class="pp-race"><div class="pp-cd" data-r="cd"></div><div class="pp-track"><div class="bar"><i data-r="bar"></i><span class="dk" data-r="dk">${duckSvg(S.groups[i].color)}</span></div><div class="pp-rank" data-r="rank"></div></div><div class="pp-pads"><button class="pad" data-r="L">TRÁI</button><button class="pad" data-r="R">PHẢI</button></div></section>`;
    },
    bind(i) {
      const g = S.g; if (g.stage !== 'cd' && g.stage !== 'go') return;
      let n = 0, lastSide = '', sentN = 0; const race = g.race;
      const press = (side, el) => { if (S.g.stage !== 'go' || hostNow() < S.g.goAt) return; el.classList.add('hit'); setTimeout(() => el.classList.remove('hit'), 80); if (side === lastSide) return; lastSide = side; n++; if (n % 3 === 0) snd.blip(400 + Math.min(70, n) * 6, 0.03, 0.025); };
      ['L', 'R'].forEach((s) => { const el = $(`[data-r=${s}]`); el.addEventListener('pointerdown', (e) => { e.preventDefault(); press(s, el); }); });
      const h = setInterval(() => { if (n !== sentN && S.g?.race === race) { sentN = n; send({ a: 'tap', n, race }); } }, 280);
      const tick = () => {
        if (!alive || !$('[data-r=cd]')) return;
        const left = S.g.goAt - hostNow(); const cd = $('[data-r=cd]');
        if (left > 0) { cd.hidden = false; cd.textContent = left > 2400 ? '3' : left > 1400 ? '2' : left > 400 ? '1' : 'BƠI!'; } else cd.hidden = true;
        const mine = Math.max(S.g.pos[i] || 0, Math.min(100, (n / 70) * 100));
        const bar = $('[data-r=bar]'); if (bar) bar.style.width = `${mine}%`; const dk = $('[data-r=dk]'); if (dk) dk.style.left = `${mine}%`;
        L.raf = requestAnimationFrame(tick);
      };
      L.raf = requestAnimationFrame(tick);
      L.cleanup = () => { clearInterval(h); cancelAnimationFrame(L.raf); if (n !== sentN) send({ a: 'tap', n, race }); };
    },
    upd(i) { const r = $('[data-r=rank]'); if (!r) return; const g = S.g; const rank = range(S.groups.length).sort((a, b) => g.pos[b] - g.pos[a]).indexOf(i) + 1; r.textContent = g.stage === 'go' ? `Đang đứng thứ ${rank}/${S.groups.length}` : ''; },
  };

  PV.react = {
    view(i) {
      const g = S.g;
      if (g.stage === 'idle') return `<section class="pp-center"><div class="pp-light">Sẵn sàng</div><p class="pp-muted">Khi giảng viên bấm bắt đầu: màn hình <b>đỏ</b> là chờ, chuyển <b>xanh</b> là chạm ngay. Chạm sớm là phạm quy.</p></section>`;
      if (g.stage === 'end') { const v = g.times[i]; const rank = S.order.indexOf(i) + 1; return `<section class="pp-center"><div class="pp-light ${v < 0 ? 'red' : 'green'}">${v < 0 ? 'Phạm quy' : `${v} ms`}</div><h2>Xếp thứ ${rank}</h2></section>`; }
      return `<section class="pp-react" data-r="rx"><div class="msg" data-r="m">Chờ…</div><small data-r="s">Đừng chạm khi còn đỏ</small></section>`;
    },
    bind() {
      const g = S.g; if (g.stage !== 'arm') return;
      const rid = g.rid; const el = $('[data-r=rx]'); let state = 'wait', t0 = 0, done = false;
      el.classList.add('red');
      if (g.times[me()] != null) { state = 'sent'; el.classList.remove('red'); $('[data-r=m]').textContent = 'Đã gửi'; $('[data-r=s]').textContent = 'Chờ các nhóm khác'; return; }
      const tm = setTimeout(() => { if (state !== 'wait') return; state = 'go'; t0 = performance.now(); el.classList.remove('red'); el.classList.add('green'); $('[data-r=m]').textContent = 'CHẠM!'; $('[data-r=s]').textContent = ''; vib(40); snd.blip(1320, 0.12, 0.07); }, g.delay);
      L.cleanup = () => clearTimeout(tm);
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault(); if (done) return;
        if (state === 'wait') { done = true; clearTimeout(tm); el.classList.remove('red'); el.classList.add('foul'); $('[data-r=m]').textContent = 'Sớm quá!'; $('[data-r=s]').textContent = 'Phạm quy, chờ kết quả'; snd.blip(160, 0.3, 0.08, 'sawtooth'); vib(200); sendUntil({ a: 'react', rid, ms: -1 }, (s) => s?.g?.times?.[me()] != null || s?.g?.rid !== rid, 3); return; }
        if (state === 'go') { done = true; const ms = Math.round(performance.now() - t0); el.classList.remove('green'); el.classList.add('done'); $('[data-r=m]').textContent = `${ms} ms`; $('[data-r=s]').textContent = 'Đã gửi, chờ các nhóm khác'; snd.blip(880, 0.1, 0.05); sendUntil({ a: 'react', rid, ms }, (s) => s?.g?.times?.[me()] != null || s?.g?.rid !== rid, 3); }
      });
    },
  };

  // gắp thú / câu cá: dùng chung phần "đã có số / hết lượt"
  const grabEnd = (i, word) => {
    const g = S.g;
    if (g.got[i] != null) return `<section class="pp-center"><div class="pp-prize">${S.game === 'claw' ? plush(S.groups[i].color, g.got[i] + 1) : fishSvg(S.groups[i].color, g.got[i] + 1)}</div><h2>${word} được số ${g.got[i] + 1}!</h2><p class="pp-muted">Nhóm em thuyết trình thứ ${g.got[i] + 1}.</p></section>`;
    return `<section class="pp-center"><h2>Hết lượt rồi</h2><p class="pp-muted">Nhóm em sẽ nhận một số còn lại khi trò kết thúc.</p></section>`;
  };
  function noteWatch(i, onNote) { let k = S.g.note?.[i]?.k || 0; return () => { const n = S.g.note?.[i]; if (n && n.k !== k) { k = n.k; onNote(n.t); } }; }

  PV.claw = {
    view(i) {
      const g = S.g; if (g.got[i] != null || g.tries[i] <= 0 || g.ended) return grabEnd(i, 'Gắp');
      const n = g.items.length; const sz = n > 10 ? 40 : n > 6 ? 50 : 60;
      return `<section class="pp-claw"><div class="pp-tries" data-r="tr"></div><div class="cab" data-r="cab"><div class="rail"></div><div class="claw" data-r="cl"><div class="rope"></div><svg viewBox="0 0 60 60"><rect x="18" y="0" width="24" height="16" rx="4" fill="#8a8fb0"/><path d="M22 14L8 40l8 6M38 14l14 26-8 6" stroke="#8a8fb0" stroke-width="6" fill="none" stroke-linecap="round"/></svg></div>${g.items.map((it, k) => `<div class="toy" data-t="${k}" style="left:${it.x}%;width:${sz}px;height:${sz}px;bottom:${8 + (k % 2) * (sz * 0.55)}px">${plush(COLORS[(k + 3) % COLORS.length], it.num + 1)}</div>`).join('')}<div class="msg" data-r="msg" hidden></div></div><button class="pp-btn big" data-r="drop">Thả móc</button></section>`;
    },
    bind(i) {
      const g = S.g; if (g.got[i] != null || g.tries[i] <= 0 || g.ended) { if (g.got[i] != null) { snd.fanfare(); vib(80); } return; }
      const n = g.items.length; const tol = n > 10 ? 3 : n > 6 ? 4 : 5.5;
      let x = 50, moving = true, busy = false, speed = 0.9 + Math.random() * 0.6, t0 = performance.now();
      const cl = $('[data-r=cl]'), cab = $('[data-r=cab]'), msg = $('[data-r=msg]');
      const say = (m) => { msg.textContent = m; msg.hidden = false; clearTimeout(say.h); say.h = setTimeout(() => { msg.hidden = true; }, 1800); };
      const frame = (t) => { if (!alive || !cl.isConnected) return; if (moving) { x = 50 + 45 * Math.sin(((t - t0) / 1000) * speed); cl.style.left = `${x}%`; } L.raf = requestAnimationFrame(frame); };
      L.raf = requestAnimationFrame(frame);
      const watch = noteWatch(i, (t) => { if (t === 'late') { say('Chậm một nhịp! Thú vừa bị gắp mất'); busy = false; moving = true; $('[data-r=drop]').disabled = false; } if (t === 'miss') { busy = false; moving = true; speed = 0.9 + Math.random() * 0.7; const b = $('[data-r=drop]'); if (b) b.disabled = false; } });
      L.watch = watch;
      $('[data-r=drop]').onclick = () => {
        if (busy) return; busy = true; moving = false; $('[data-r=drop]').disabled = true;
        cl.style.top = `${cab.offsetHeight - 70}px`; snd.blip(300, 0.5, 0.03, 'triangle');
        setTimeout(() => {
          if (!cl.isConnected) return;
          let best = -1, bd = 99; S.g.items.forEach((it, k) => { if (it.by == null && Math.abs(it.x - x) < bd) { bd = Math.abs(it.x - x); best = k; } });
          cl.style.top = '10px';
          if (best >= 0 && bd < tol) { const te = $(`[data-t="${best}"]`); if (te) { te.style.left = `${x}%`; te.style.bottom = `${cab.offsetHeight - 90}px`; } say('Gắp trúng! Đang xác nhận…'); vib(60); sendUntil({ a: 'grab', t: best }, (s) => s?.g?.got?.[me()] != null || s?.g?.note?.[me()]?.t === 'late', 3); }
          else { say('Trượt rồi!'); snd.blip(180, 0.25, 0.05, 'sawtooth'); const tb = S.g.tries[me()]; sendUntil({ a: 'miss' }, (s) => s?.g?.tries?.[me()] !== tb, 3); }
        }, 900);
      };
      L.cleanup = () => cancelAnimationFrame(L.raf);
    },
    upd(i) {
      const g = S.g; const tr = $('[data-r=tr]'); if (tr) tr.innerHTML = `Còn <b>${g.tries[i]}</b> lần gắp · ${g.items.filter((it) => it.by == null).length} thú trong máy`;
      g.items.forEach((it, k) => { const te = $(`[data-t="${k}"]`); if (te && it.by != null && it.by !== i) te.classList.add('gone'); });
      L.watch?.();
    },
  };

  PV.fish = {
    view(i) {
      const g = S.g; if (g.got[i] != null || g.tries[i] <= 0 || g.ended) return grabEnd(i, 'Câu');
      return `<section class="pp-fish"><div class="pp-tries" data-r="tr"></div><div class="pond" data-r="pd">${g.items.map((it, k) => `<button class="fish" data-f="${k}" aria-label="Cá số ${it.num + 1}">${fishSvg(FISH_C[k % 6], it.num + 1)}</button>`).join('')}<div class="reel" data-r="reel" hidden><div class="rfish" data-r="rf"></div><div class="rbar"><i data-r="rb"></i></div><div class="rt" data-r="rt">Bấm liên tục để kéo!</div><button class="pp-btn big" data-r="pull">KÉO!</button></div><div class="msg" data-r="msg" hidden></div></div><p class="pp-muted small">Chạm trúng một con cá để móc câu.</p></section>`;
    },
    bind(i) {
      const g = S.g; if (g.got[i] != null || g.tries[i] <= 0 || g.ended) { if (g.got[i] != null) { snd.fanfare(); vib(80); } return; }
      const pd = $('[data-r=pd]'), msg = $('[data-r=msg]');
      const say = (m) => { msg.textContent = m; msg.hidden = false; clearTimeout(say.h); say.h = setTimeout(() => { msg.hidden = true; }, 1800); };
      const F = g.items.map((it, k) => ({ x: 12 + Math.random() * 76, y: 15 + Math.random() * 70, vx: (Math.random() < 0.5 ? -1 : 1) * (9 + Math.random() * 9), ph: Math.random() * 6, k }));
      let hooked = null, last = performance.now();
      const frame = (t) => {
        if (!alive || !pd.isConnected) return; const dt = Math.min(0.05, (t - last) / 1000); last = t;
        F.forEach((f) => { const el = $(`[data-f="${f.k}"]`); if (!el) return; if (S.g.items[f.k].by != null && S.g.items[f.k].by !== i) { el.classList.add('gone'); return; } if (hooked === f.k) return; f.x += f.vx * dt; if (f.x < 6 || f.x > 94) { f.vx *= -1; f.x = Math.max(6, Math.min(94, f.x)); } const y = f.y + Math.sin(t / 650 + f.ph) * 5; el.style.left = `${f.x}%`; el.style.top = `${y}%`; el.style.transform = `translate(-50%,-50%) scaleX(${f.vx > 0 ? -1 : 1})`; });
        L.raf = requestAnimationFrame(frame);
      };
      L.raf = requestAnimationFrame(frame);
      const reel = $('[data-r=reel]');
      const startReel = (k) => {
        hooked = k; reel.hidden = false; vib(80); snd.blip(500, 0.2, 0.05, 'triangle');
        $('[data-r=rf]').innerHTML = fishSvg(FISH_C[k % 6], S.g.items[k].num + 1);
        let p = 0.25, endAt = performance.now() + 4200, over = false;
        const bar = $('[data-r=rb]'), rt = $('[data-r=rt]');
        const finish = (ok) => { if (over) return; over = true; cancelAnimationFrame(L.r2); reel.hidden = true; hooked = null;
          if (ok) { say('Kéo được rồi! Đang xác nhận…'); vib([60, 40, 60]); sendUntil({ a: 'grab', t: k }, (s) => s?.g?.got?.[me()] != null || s?.g?.note?.[me()]?.t === 'late', 3); }
          else { say('Cá giãy thoát mất!'); snd.blip(180, 0.25, 0.05, 'sawtooth'); const tb = S.g.tries[me()]; sendUntil({ a: 'miss' }, (s) => s?.g?.tries?.[me()] !== tb, 3); } };
        const loopR = (t) => { if (over) return; p -= 0.0045 + Math.random() * 0.004; bar.style.width = `${Math.max(0, p) * 100}%`; rt.textContent = `Kéo! ${Math.max(0, Math.ceil((endAt - t) / 1000))} giây`; if (p >= 1) return finish(true); if (p <= 0 || t > endAt) return finish(false); if (S.g.items[k].by != null) { reel.hidden = true; hooked = null; over = true; say('Nhóm khác vừa câu mất con này!'); return; } L.r2 = requestAnimationFrame(loopR); };
        L.r2 = requestAnimationFrame(loopR);
        $('[data-r=pull]').onpointerdown = (e) => { e.preventDefault(); p += 0.075; snd.blip(600 + p * 400, 0.03, 0.03); };
      };
      wrap.querySelectorAll('[data-f]').forEach((b) => { b.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (hooked != null || S.g.items[+b.dataset.f].by != null) return; startReel(+b.dataset.f); }); });
      L.watch = noteWatch(i, (t) => { if (t === 'late') say('Chậm một nhịp! Cá vừa bị câu mất'); });
      L.cleanup = () => { cancelAnimationFrame(L.raf); cancelAnimationFrame(L.r2); };
    },
    upd(i) { const g = S.g; const tr = $('[data-r=tr]'); if (tr) tr.innerHTML = `Còn <b>${g.tries[i]}</b> lần câu`; L.watch?.(); },
  };

  const pickPhone = (i, hint) => {
    const g = S.g; const N = S.groups.length;
    if (g.k >= N) return '<section class="pp-center"><h2>Đã chọn xong</h2></section>';
    if (g.rank[g.k] !== i) { const pos = g.rank.indexOf(i); return `<section class="pp-center"><h2>${pos < g.k ? `Nhóm em đã chọn suất ${S.order.indexOf(i) + 1}` : `${gp(g.rank[g.k])} đang chọn…`}</h2><p class="pp-muted">${pos >= g.k ? `Nhóm em chọn ở lượt thứ ${pos + 1}. ${hint}` : 'Chờ các nhóm còn lại.'}</p><div class="pp-slots ro">${range(N).map((s) => `<div class="s ${S.order[s] != null ? 'tk' : ''}"><b>${s + 1}</b>${S.order[s] != null ? `<small>${esc(S.groups[S.order[s]].name)}</small>` : ''}</div>`).join('')}</div></section>`; }
    return `<section><div class="pp-turn">Đến lượt nhóm em! Chọn suất thuyết trình</div><div class="pp-slots">${range(N).map((s) => `<button class="s ${S.order[s] != null ? 'tk' : ''}" data-s="${s}" ${S.order[s] != null ? 'disabled' : ''}><b>${s + 1}</b><small>${S.order[s] != null ? esc(S.groups[S.order[s]].name) : s === 0 ? 'mở màn' : s === N - 1 ? 'chốt sổ' : 'trống'}</small></button>`).join('')}</div></section>`;
  };
  const bindPick = () => { if (wrap.querySelector('.pp-turn')) { vib([80, 40, 80]); snd.blip(990, 0.15, 0.06); } wrap.querySelectorAll('.pp-slots [data-s]').forEach((b) => { b.onclick = () => { wrap.querySelectorAll('.pp-slots [data-s]').forEach((x) => { x.disabled = true; }); b.classList.add('chosen'); sendUntil({ a: 'slot', s: +b.dataset.s }, (s) => s?.order?.includes(me()), 3); }; }); };

  PV.auction = {
    view(i) {
      const g = S.g;
      if (g.stage === 'bid') {
        if (g.bids[i] != null) return `<section class="pp-center"><div class="pp-coins locked">●●●</div><h2>Đã chốt giá kín</h2><p class="pp-muted">Không ai thấy giá của nhóm em cho tới khi lật. Chờ các nhóm khác.</p></section>`;
        return `<section class="pp-center"><p class="pp-lead">Nhóm em có <b>100 xu</b>. Đặt bao nhiêu để giành quyền chọn suất trước?</p><div class="pp-coins" data-r="cv">30</div><input type="range" min="0" max="100" value="30" data-r="rg" aria-label="Số xu"><div class="pp-quick">${[0, 25, 50, 75, 100].map((v) => `<button data-q="${v}">${v}</button>`).join('')}</div><button class="pp-btn big" data-r="lock">Chốt giá (giữ kín)</button><p class="pp-muted small">Che màn hình lại, đừng để nhóm khác nhìn thấy!</p></section>`;
      }
      if (g.stage === 'reveal') { const pos = g.rank.indexOf(i); return `<section class="pp-center"><div class="pp-coins">${Math.floor(g.bids[i])}</div><h2>Nhóm em chọn ở lượt ${pos + 1}</h2><p class="pp-muted">Giá cao nhất: ${gp(g.rank[0])} · ${Math.floor(g.bids[g.rank[0]])} xu</p></section>`; }
      return pickPhone(i, 'Giá cao hơn chọn trước.');
    },
    bind(i) {
      const g = S.g;
      if (g.stage === 'bid' && g.bids[i] == null) {
        const rg = $('[data-r=rg]'), cv = $('[data-r=cv]'); const set = (v) => { rg.value = v; cv.textContent = v; };
        rg.oninput = () => set(+rg.value); wrap.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => set(+b.dataset.q); });
        $('[data-r=lock]').onclick = () => { $('[data-r=lock]').disabled = true; snd.blip(740, 0.12, 0.05); sendUntil({ a: 'bid', v: +rg.value }, (s) => s?.g?.bids?.[me()] != null || s?.g?.stage !== 'bid'); };
      }
      if (g.stage === 'pick') bindPick();
    },
  };

  PV.chooser = {
    view(i) {
      const g = S.g;
      if (g.stage === 'dice') {
        if (g.dice[i]) return `<section class="pp-center"><div class="pp-dice">${dieFace(g.dice[i][0])}${dieFace(g.dice[i][1])}</div><h2>Tổng ${g.dice[i][0] + g.dice[i][1]} điểm</h2><p class="pp-muted">Điểm cao hơn được chọn suất trước. Chờ các nhóm khác lắc.</p></section>`;
        return `<section class="pp-center"><p class="pp-lead"><b>Lắc điện thoại</b> để đổ 2 viên xúc xắc</p><div class="pp-dice shake-me" data-r="dz">${dieFace(3)}${dieFace(5)}</div><button class="pp-btn big" data-r="roll">Đổ xúc xắc</button><p class="pp-muted small" data-r="mh">Máy không lắc được thì bấm nút.</p></section>`;
      }
      if (g.stage === 'pick') return pickPhone(i, 'Tổng điểm cao chọn trước.');
      const c = CARD[g.hand?.[i]] || CARD.none; const turn = g.acts?.[g.ai] === i;
      return `<section><div class="pp-card3 flip" style="--c:${c[2]}"><small>Thẻ của nhóm em</small><b>${c[0]}</b><span>${c[1]}</span></div>${turn ? `<div class="pp-turn">Đến lượt dùng thẻ! Chọn nhóm mục tiêu</div><div class="pp-tg">${range(S.groups.length).filter((k) => k !== i).map((k) => `<button data-tg="${k}">${gp(k)}<small>suất ${S.order.indexOf(k) + 1}</small></button>`).join('')}<button data-tg="-1" class="skip">Không dùng thẻ</button></div>` : `<p class="pp-muted center">${g.ai < (g.acts?.length || 0) ? `Đang chờ ${gp(g.acts[g.ai])} dùng thẻ…` : 'Đã dùng hết thẻ.'}</p>`}<div class="pp-log">${(g.log || []).slice(-4).map((x) => `<span>${esc(x)}</span>`).join('')}</div><p class="pp-muted center small">Nhóm em đang ở suất <b>${S.order.indexOf(i) + 1}</b></p></section>`;
    },
    bind(i) {
      const g = S.g;
      if (g.stage === 'dice' && !g.dice[i]) {
        let sent = false; const roll = () => { if (sent) return; sent = true; $('[data-r=dz]')?.classList.add('rolling'); vib(100); snd.blip(440, 0.08, 0.05, 'square'); sendUntil({ a: 'roll' }, (s) => s?.g?.dice?.[me()] != null || s?.g?.stage !== 'dice'); };
        $('[data-r=roll]').onclick = async () => {
          // iOS cần xin quyền cảm biến chuyển động; xin xong lần sau lắc được
          try { if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function' && !L.asked) { L.asked = true; await DeviceMotionEvent.requestPermission(); } } catch { /* ignore */ }
          roll();
        };
        let lastShake = 0; const onMotion = (e) => { const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return; const m = Math.abs(a.x || 0) + Math.abs(a.y || 0) + Math.abs(a.z || 0); if (m > 32 && Date.now() - lastShake > 400) { lastShake = Date.now(); roll(); } };
        window.addEventListener('devicemotion', onMotion); L.cleanup = () => window.removeEventListener('devicemotion', onMotion);
      }
      if (g.stage === 'pick') bindPick();
      if (g.stage === 'cards' && g.acts?.[g.ai] === i) { vib([80, 40, 80]); wrap.querySelectorAll('[data-tg]').forEach((b) => { b.onclick = () => { wrap.querySelectorAll('[data-tg]').forEach((x) => { x.disabled = true; }); const ai = S.g.ai; sendUntil({ a: 'card', t: +b.dataset.tg }, (s) => s?.g?.ai !== ai, 3); }; }); }
    },
  };

  return {
    destroy() { alive = false; L.cleanup?.(); clearInterval(hiTimer); cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', onVis); ch.close(); snd.close(); },
  };
}
