// v124: Nhạc nền cho các trò chơi (Harbour Cup, Lucky Cards, Party Islands).
// Tự soạn bằng Web Audio (không dùng file nhạc, không lo bản quyền, không tốn dung lượng).
// Dùng chung một bộ phát cho cả trang: music.play('race'), music.stop(), music.toggle(), music.win().
const KEY = 'kw_game_music';

/* ---- bài nhạc: mỗi bài 4 ô nhịp × 16 phách; số = nốt MIDI, 0 = nghỉ ---- */
const _ = 0;
const TRACKS = {
  // Đua thuyền / đua vịt: nhanh, sôi động (Đô trưởng, C – G – Am – F)
  race: {
    bpm: 152, chords: [[48, 52, 55], [43, 47, 50], [45, 48, 52], [41, 45, 48]],
    lead: [
      76, _, 76, _, 79, _, 76, _, 72, _, 74, _, 76, _, _, _,
      74, _, 74, _, 79, _, 74, _, 71, _, 72, _, 74, _, _, _,
      72, _, 72, _, 76, _, 72, _, 69, _, 71, _, 72, _, 76, _,
      77, _, 76, _, 74, _, 72, _, 74, _, _, _, 79, _, 81, _,
    ],
    leadWave: 'square', leadGain: 0.05, arp: true, bass: 'drive',
    drums: { k: [0, 4, 8, 12], s: [4, 12], h: [2, 6, 10, 14], ho: [15] },
  },
  // Trò may mắn (Gacha, Lì xì, Gắp thú, Câu cá): vui, nảy (Fa trưởng, F – Dm – Bb – C)
  party: {
    bpm: 118, chords: [[41, 45, 48], [38, 41, 45], [46, 50, 53], [48, 52, 55]],
    lead: [
      77, _, 81, _, 84, _, 81, 79, 77, _, _, _, 72, _, 74, _,
      77, _, 74, _, 77, _, 81, _, 79, _, 77, _, 74, _, _, _,
      74, _, 77, _, 82, _, 81, 79, 77, _, 74, _, 77, _, 79, _,
      79, _, 76, _, 72, _, 76, _, 79, _, 84, _, 81, _, _, _,
    ],
    leadWave: 'triangle', leadGain: 0.085, pluck: true, bass: 'bounce',
    drums: { k: [0, 7, 8], s: [4, 12], h: [2, 6, 10, 14], sh: [3, 11] },
  },
  // Bom chuyền tay, Đèn phản xạ: hồi hộp (La thứ, Am – Am – F – E)
  tension: {
    bpm: 138, chords: [[45, 48, 52], [45, 48, 52], [41, 45, 48], [40, 44, 47]],
    lead: [
      81, _, _, 80, 81, _, _, _, 76, _, _, _, 77, _, 76, _,
      81, _, _, 80, 81, _, 84, _, 83, _, 81, _, 80, _, _, _,
      77, _, _, 76, 77, _, _, _, 72, _, 74, _, 76, _, 77, _,
      76, _, _, _, 80, _, _, _, 83, _, _, _, 88, _, _, _,
    ],
    leadWave: 'sawtooth', leadGain: 0.03, bass: 'pulse',
    drums: { k: [0, 6, 8, 14], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14], tick: true },
  },
  // Đấu giá, Người thắng được chọn: đấu trí, nhịp vừa (Rê thứ, Dm – Bb – C – A)
  think: {
    bpm: 104, chords: [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]],
    lead: [
      74, _, _, _, 77, _, 76, _, 74, _, _, _, 69, _, _, _,
      70, _, _, _, 74, _, 72, _, 70, _, _, _, 65, _, _, _,
      72, _, _, _, 76, _, 74, _, 72, _, 79, _, 76, _, _, _,
      73, _, _, _, 76, _, _, _, 81, _, 79, _, 76, _, 73, _,
    ],
    leadWave: 'triangle', leadGain: 0.08, arp: true, arpSoft: true, bass: 'walk',
    drums: { k: [0, 10], s: [8], h: [4, 12], sh: [2, 6, 10, 14] },
  },
  // Lật bài Lucky Cards: nhẹ nhàng, lấp lánh (Sol trưởng, G – Em – C – D)
  cards: {
    bpm: 96, chords: [[43, 47, 50], [40, 43, 47], [36, 40, 43], [38, 42, 45]],
    lead: [
      79, _, _, _, 83, _, 86, _, 83, _, _, _, 79, _, _, _,
      76, _, _, _, 79, _, 83, _, 79, _, _, _, 76, _, _, _,
      76, _, _, _, 79, _, 84, _, 83, _, 81, _, 79, _, _, _,
      78, _, _, _, 81, _, 86, _, 85, _, 83, _, 81, _, _, _,
    ],
    leadWave: 'sine', leadGain: 0.09, pluck: true, arp: true, arpSoft: true, bass: 'soft',
    drums: { k: [0, 8], h: [4, 12], sh: [2, 6, 10, 14] },
  },
};

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function createMusic() {
  let on = true; try { on = localStorage.getItem(KEY) !== '0'; } catch { /* ignore */ }
  let ctx = null, master = null, noiseBuf = null, timer = 0, track = null, style = null, step = 0, nextT = 0, busGain = null;
  const listeners = new Set();
  const emit = () => listeners.forEach((f) => { try { f(on, style); } catch { /* ignore */ } });

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.9;
      const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4;
      master.connect(comp).connect(ctx.destination);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch { return false; }
  }
  function note(m, t, dur, wave, gain, opt = {}) {
    if (!m) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = wave; o.frequency.setValueAtTime(hz(m), t);
    if (opt.detune) o.detune.value = opt.detune;
    const a = 0.006, peak = gain, sus = opt.pluck ? gain * 0.25 : gain * 0.7;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, sus), t + a + Math.min(0.12, dur * 0.5));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (opt.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opt.lp; o.connect(f); node = f; }
    node.connect(g).connect(busGain); o.start(t); o.stop(t + dur + 0.03);
  }
  function noise(t, dur, gain, type, freq) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(busGain); s.start(t); s.stop(t + dur + 0.02);
  }
  function kick(t) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.32, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g).connect(busGain); o.start(t); o.stop(t + 0.25);
  }
  function schedule(i, t) {
    const T = track, s16 = 60 / T.bpm / 4, bar = Math.floor(i / 16) % 4, st = i % 16, ch = T.chords[bar];
    // giai điệu
    const m = T.lead[(bar * 16 + st)];
    if (m) { let len = 1; while (len < 4 && !T.lead[(bar * 16 + st + len) % 64]) len++; note(m, t, s16 * len * 0.95, T.leadWave, T.leadGain, { pluck: T.pluck, lp: T.leadWave === 'sawtooth' ? 2400 : T.leadWave === 'square' ? 3600 : 0 }); }
    // rải hợp âm
    if (T.arp && (T.arpSoft ? st % 2 === 0 : true)) {
      const seq = [0, 1, 2, 1], tone = ch[seq[(st / (T.arpSoft ? 2 : 1)) % 4 | 0]] + 24;
      note(tone, t, s16 * 0.9, T.arpSoft ? 'triangle' : 'square', T.arpSoft ? 0.03 : 0.018, { pluck: true, lp: 2200 });
    }
    // bè trầm
    const r = ch[0];
    if (T.bass === 'drive' && st % 2 === 0) note(st % 4 === 0 ? r : r + 12, t, s16 * 1.8, 'square', 0.06, { lp: 700 });
    if (T.bass === 'bounce' && [0, 6, 8, 14].includes(st)) note(st === 6 || st === 14 ? r + 7 : st === 8 ? r + 12 : r, t, s16 * 1.6, 'triangle', 0.13, { pluck: true });
    if (T.bass === 'pulse') note(st % 8 === 0 ? r - 12 : r, t, s16 * 0.8, 'sawtooth', 0.035, { lp: 500 });
    if (T.bass === 'walk' && st % 4 === 0) note([r, ch[1], ch[2], ch[1]][st / 4] - 12, t, s16 * 3.6, 'triangle', 0.14);
    if (T.bass === 'soft' && st % 8 === 0) note(r - 12, t, s16 * 7, 'sine', 0.12);
    // hợp âm đệm nhẹ đầu ô nhịp (bài chậm)
    if ((T.bass === 'walk' || T.bass === 'soft') && st === 0) ch.forEach((c) => note(c + 12, t, s16 * 15, 'sine', 0.018));
    // trống
    const D = T.drums || {};
    if (D.k?.includes(st)) kick(t);
    if (D.s?.includes(st)) { noise(t, 0.14, 0.16, 'bandpass', 1800); note(50, t, 0.06, 'triangle', 0.05); }
    if (D.h?.includes(st)) noise(t, D.tick ? 0.025 : 0.04, D.tick ? 0.05 : 0.06, 'highpass', 7500);
    if (D.ho?.includes(st)) noise(t, 0.16, 0.05, 'highpass', 6500);
    if (D.sh?.includes(st)) noise(t, 0.05, 0.025, 'highpass', 9000);
  }
  function tick() {
    if (!ctx || !track) return;
    const s16 = 60 / track.bpm / 4;
    while (nextT < ctx.currentTime + 0.15) { schedule(step, nextT); step = (step + 1) % 64; nextT += s16; }
  }
  function startLoop(name) {
    track = TRACKS[name] || TRACKS.party; style = name; step = 0;
    busGain = ctx.createGain(); busGain.gain.setValueAtTime(0.0001, ctx.currentTime); busGain.gain.exponentialRampToValueAtTime(0.5, ctx.currentTime + 0.4);
    busGain.connect(master);
    nextT = ctx.currentTime + 0.06;
    clearInterval(timer); timer = setInterval(tick, 25); tick();
  }
  function fadeOut(ms = 500) {
    clearInterval(timer); timer = 0;
    if (busGain && ctx) { const g = busGain; try { g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + ms / 1000); } catch { /* ignore */ } setTimeout(() => { try { g.disconnect(); } catch { /* ignore */ } }, ms + 120); }
    busGain = null; track = null;
  }

  const api = {
    styles: Object.keys(TRACKS),
    get on() { return on; },
    get playing() { return !!track; },
    get style() { return style; },
    /* phát (đổi bài nếu đang phát bài khác). Gọi trong sự kiện bấm/chạm để trình duyệt cho phép phát âm thanh. */
    play(name = 'party') {
      style = name;
      if (!on) { emit(); return; }
      if (!ensure()) return;
      if (track && track === TRACKS[name]) return;
      if (track) fadeOut(250);
      startLoop(name); emit();
    },
    stop(ms = 500) { fadeOut(ms); style = null; emit(); },
    /* đoạn nhạc chiến thắng ngắn (thay cho nhạc nền khi có kết quả) */
    win() {
      if (track) fadeOut(300);
      style = null; emit();
      if (!on || !ensure()) return;
      busGain = ctx.createGain(); busGain.gain.value = 0.5; busGain.connect(master); const g = busGain;
      const t = ctx.currentTime + 0.05, s = 0.11;
      [[72, 0, 1], [76, 1, 1], [79, 2, 1], [84, 3, 3], [79, 6, 1], [84, 7, 6]].forEach(([m, at, len]) => { note(m, t + at * s, len * s * 1.1, 'square', 0.05, { lp: 3000 }); note(m - 12, t + at * s, len * s * 1.1, 'triangle', 0.08); });
      [48, 52, 55, 60].forEach((m) => note(m, t + 7 * s, 0.9, 'triangle', 0.05));
      kick(t + 7 * s); noise(t + 7 * s, 0.5, 0.08, 'highpass', 6000);
      busGain = null; setTimeout(() => { try { g.disconnect(); } catch { /* ignore */ } }, 2500);
    },
    toggle() {
      on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* ignore */ }
      if (!on) { const keep = style; fadeOut(300); style = keep; } else if (style) { const s2 = style; style = null; api.play(s2); }
      emit(); return on;
    },
    subscribe(f) { listeners.add(f); return () => listeners.delete(f); },
  };
  return api;
}

let inst = null;
const NOOP = { styles: [], on: false, playing: false, style: null, play() {}, stop() {}, win() {}, toggle() { return false; }, subscribe() { return () => {}; } };
export function gameMusic() {
  if (typeof window === 'undefined') return NOOP;
  if (!inst) inst = createMusic();
  return inst;
}

/* Nút bật/tắt nhạc dùng chung: trả về phần tử <button>, tự cập nhật chữ */
export function musicButton(className = 'kw-music-btn') {
  const m = gameMusic(), b = document.createElement('button');
  b.type = 'button'; b.className = className; b.setAttribute('aria-label', 'Bật/tắt nhạc nền');
  const paint = () => { b.textContent = m.on ? '♫ Nhạc: bật' : '♫ Nhạc: tắt'; b.setAttribute('aria-pressed', m.on ? 'true' : 'false'); b.classList.toggle('off', !m.on); };
  paint(); const un = m.subscribe(paint);
  b.addEventListener('click', () => m.toggle());
  b.dispose = un;
  return b;
}

/* trò nào nhạc nấy */
export const GAME_STYLE = { gacha: 'party', lixi: 'party', claw: 'party', fish: 'party', bomb: 'tension', react: 'tension', duck: 'race', auction: 'think', chooser: 'think' };
