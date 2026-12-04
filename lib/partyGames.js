// v92: Game Island — Party Islands: 9 trò chọn thứ tự thuyết trình, chia 3 vùng (May Mắn, Kỹ Năng, Chiến Thuật).
// Dùng chung danh sách nhóm với Harbour Cup. Chơi trên màn chiếu (toàn màn hình), giảng viên công bố được kết quả.
// opts: { getGroups(): string[], isAdmin, onPublish(order: string[], gameTitle) -> Promise<{error}>, prevFirst(): string|null, onEditGroups() }
const COLORS = ['#ff6b6b', '#ffd27a', '#5ee0a0', '#7ef0ff', '#a48bff', '#ff9bd2', '#2fd4c1', '#ffa25a', '#c9f27a', '#8fb8ff', '#e2a8ff', '#ffa3a3', '#b0e57c', '#ffcf6e', '#9be7ff', '#d7b4ff'];
const ZONES = {
  luck: { t: 'Bến May Mắn', c: '#ff6b6b', d: '100% may mắn, công bằng tuyệt đối', games: ['gacha', 'lixi', 'bomb'] },
  skill: { t: 'Sân Kỹ Năng', c: '#5ee0a0', d: 'Phản xạ, tay nhanh và một chút hên', games: ['duck', 'react', 'claw', 'fish'] },
  strat: { t: 'Lâu Đài Chiến Thuật', c: '#a48bff', d: 'Tính toán, đấu trí, lật kèo', games: ['auction', 'chooser'] },
};
const GAMES = {
  gacha: { t: 'Máy Gacha', z: 'luck', d: 'Lần lượt quay, viên nang rơi ra mở số thứ tự.', hint: 'Chạm máy hoặc nút Quay' },
  lixi: { t: 'Lì Xì Bí Ẩn', z: 'luck', d: 'Mỗi nhóm chọn một bao, mở cùng lúc.', hint: 'Chọn bao theo lượt, rồi mở tất cả' },
  bomb: { t: 'Bom Chuyền Tay', z: 'luck', d: 'Bom nổ ở tay nhóm nào, nhóm đó lên trước.', hint: 'Phím Space hoặc nút Chuyền' },
  duck: { t: 'Đua Vịt', z: 'skill', d: 'Bấm thật nhanh để vịt bơi, về đích theo thứ tự.', hint: 'Bấm nút hoặc phím Space liên tục' },
  react: { t: 'Đèn Xanh Phản Xạ', z: 'skill', d: 'Đèn xanh là bấm, nhanh nhất xếp đầu.', hint: 'Bấm sớm là phạm quy' },
  claw: { t: 'Máy Gắp Thú', z: 'skill', d: 'Mỗi nhóm một lượt gắp, thú nào mang số nấy.', hint: 'Canh móc rồi bấm Thả' },
  fish: { t: 'Câu Cá Số', z: 'skill', d: 'Chạm vào cá để thả câu, mỗi nhóm 2 lần.', hint: 'Chạm vào hồ để thả lưỡi' },
  auction: { t: 'Đấu Giá Thứ Tự', z: 'strat', d: '100 xu, đặt giá kín. Giá cao chọn suất trước.', hint: 'Giá kín, lật cùng lúc' },
  chooser: { t: 'Người Thắng Được Chọn', z: 'strat', d: 'Đổ xúc xắc giành quyền chọn suất, kèm thẻ quyền năng.', hint: 'Thẻ Đổi chỗ, Đẩy lượt, Khiên' },
};
const ICONS = {
  gacha: '<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="10" r="8" fill="#fff"/><rect x="6" y="15" width="14" height="9" rx="3" fill="#fff"/><circle cx="10" cy="9" r="2" fill="#ffd27a"/><circle cx="15" cy="11" r="2" fill="#7ef0ff"/></svg>',
  lixi: '<svg width="26" height="26" viewBox="0 0 26 26"><rect x="5" y="3" width="16" height="21" rx="3" fill="#fff"/><path d="M5 6l8 6 8-6" fill="none" stroke="#ff6b6b" stroke-width="2"/><circle cx="13" cy="16" r="3.5" fill="#ffd27a"/></svg>',
  bomb: '<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="12" cy="15" r="8" fill="#fff"/><path d="M17 8l3-3" stroke="#fff" stroke-width="2.5"/><circle cx="21" cy="4" r="2" fill="#ffd27a"/></svg>',
  duck: '<svg width="26" height="26" viewBox="0 0 26 26"><ellipse cx="12" cy="16" rx="9" ry="6" fill="#fff"/><circle cx="18" cy="9" r="5" fill="#fff"/><path d="M22 9l4 1-4 2z" fill="#ffd27a"/></svg>',
  react: '<svg width="26" height="26" viewBox="0 0 26 26"><circle cx="13" cy="13" r="10" fill="#fff"/><circle cx="13" cy="13" r="5" fill="#5ee0a0"/></svg>',
  claw: '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M13 2v8M7 18l6-8 6 8" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="13" cy="22" r="3" fill="#ffd27a"/></svg>',
  fish: '<svg width="26" height="26" viewBox="0 0 26 26"><ellipse cx="12" cy="13" rx="9" ry="6" fill="#fff"/><path d="M20 13l6-5v10z" fill="#fff"/><circle cx="8" cy="12" r="1.5" fill="#1d2142"/></svg>',
  auction: '<svg width="26" height="26" viewBox="0 0 26 26"><rect x="4" y="5" width="12" height="6" rx="2" fill="#fff" transform="rotate(-35 10 8)"/><path d="M11 12l9 9" stroke="#fff" stroke-width="3" stroke-linecap="round"/><rect x="3" y="21" width="12" height="3" rx="1.5" fill="#ffd27a"/></svg>',
  chooser: '<svg width="26" height="26" viewBox="0 0 26 26"><rect x="3" y="6" width="12" height="16" rx="3" fill="#fff" transform="rotate(-10 9 14)"/><rect x="11" y="4" width="12" height="16" rx="3" fill="#ffd27a" transform="rotate(10 17 12)"/></svg>',
};

export function mountPartyIsland(root, opts = {}) {
  const ac = new AbortController();
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  let cleanup = [];
  const wait = (ms) => new Promise((r) => { const h = setTimeout(r, ms); cleanup.push(() => clearTimeout(h)); });
  let G = [];
  const N = () => G.length;
  const gp = (i) => `<span class="gp"><i style="background:${G[i].color}"></i>${esc(G[i].name)}</span>`;

  /* âm thanh nhỏ */
  let sndOn = true; try { sndOn = localStorage.getItem('kw_party_snd') !== '0'; } catch { /* ignore */ }
  let actx = null;
  const blip = (f = 880, d = 0.15, g = 0.06, type = 'sine') => { if (!sndOn) return; try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), v = actx.createGain(); o.type = type; o.frequency.value = f; v.gain.setValueAtTime(g, actx.currentTime); v.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + d); o.connect(v).connect(actx.destination); o.start(); o.stop(actx.currentTime + d + 0.02); } catch { /* ignore */ } };
  const fanfare = () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.3, 0.06, 'triangle'), i * 120));
  const boomSnd = () => { blip(110, 0.5, 0.12, 'sawtooth'); blip(70, 0.6, 0.1, 'square'); };

  /* ---------- đảo ---------- */
  const mapSVG = () => `<svg viewBox="0 0 1000 560" role="img" aria-label="Bản đồ Party Islands với ba vùng">
<defs><radialGradient id="kwpiSea" cx=".5" cy=".5" r=".7"><stop offset="0" stop-color="#2b5a8a"/><stop offset="1" stop-color="#14254a"/></radialGradient></defs>
<rect width="1000" height="560" fill="url(#kwpiSea)"/>
${range(14).map((i) => `<path d="M${((i * 137) % 960) + 10} ${((i * 89) % 520) + 20} q10 -6 20 0 t20 0" stroke="#5f8fc4" stroke-width="3" fill="none" opacity=".6" stroke-linecap="round"/>`).join('')}
<g class="cloud"><ellipse cx="60" cy="70" rx="46" ry="18" fill="#c6bfff" opacity=".25"/><ellipse cx="90" cy="58" rx="30" ry="18" fill="#c6bfff" opacity=".25"/></g>
<ellipse cx="520" cy="320" rx="380" ry="210" fill="#0b1630" opacity=".5"/>
<path d="M170 300C140 200 250 120 400 130C500 80 650 90 730 140C850 140 910 240 870 330C910 420 810 510 660 490C560 545 400 530 320 480C200 470 140 400 170 300Z" fill="#f4d79a"/>
<path d="M170 300C140 200 250 120 400 130C500 80 650 90 730 140C850 140 910 240 870 330C910 420 810 510 660 490C560 545 400 530 320 480C200 470 140 400 170 300Z" fill="#62b65a" transform="translate(42 26) scale(.92)"/>
<path d="M360 300C420 290 470 270 560 250M470 280C520 320 560 370 640 390" stroke="#fff3cf" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="2 22"/>
<g class="zone" data-zone="luck" tabindex="0" role="button" aria-label="Bến May Mắn">
 <path d="M220 300C210 220 290 180 370 190C440 200 470 260 450 320C440 400 380 440 300 430C240 420 225 360 220 300Z" fill="#ffd77a"/>
 ${[[260, 250], [330, 225], [395, 262], [270, 350], [370, 360]].map(([x, y], i) => `<g transform="translate(${x} ${y})"><rect x="-20" y="-8" width="40" height="30" rx="4" fill="#fff6e3"/><path d="M-26 -6L0 -28L26 -6Z" fill="${['#ff5a5f', '#e8434a', '#ff7a4a'][i % 3]}"/><rect x="-6" y="8" width="12" height="14" fill="#c9773a"/><rect x="-16" y="0" width="7" height="7" fill="#ffe9a0"/></g>`).join('')}
 <path d="M240 300Q330 330 430 300" stroke="#8b5e34" stroke-width="2" fill="none"/>${[260, 290, 320, 350, 380, 410].map((x, i) => `<circle class="lamp" cx="${x}" cy="${306 + Math.sin(i) * 4 + (i % 2 ? 6 : 0)}" r="7" fill="${i % 2 ? '#ff5a5f' : '#ffc23d'}"/>`).join('')}
 <g transform="translate(330 300)"><circle cx="0" cy="-8" r="26" fill="#e8f7ff" stroke="#1d2142" stroke-width="3"/><circle cx="-8" cy="-12" r="6" fill="#ffc23d"/><circle cx="7" cy="-4" r="6" fill="#24a0ed"/><circle cx="6" cy="-18" r="5" fill="#ff6fb5"/><rect x="-22" y="14" width="44" height="30" rx="6" fill="#ff5a5f" stroke="#1d2142" stroke-width="3"/><rect x="-6" y="30" width="12" height="9" rx="2" fill="#1d2142"/></g>
 <g class="zl"><rect x="232" y="146" width="196" height="44" rx="22" fill="#ff5a5f"/><text x="330" y="175" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="24" fill="#fff">Bến May Mắn</text></g>
</g>
<g class="zone" data-zone="skill" tabindex="0" role="button" aria-label="Sân Kỹ Năng">
 <ellipse cx="660" cy="225" rx="160" ry="78" fill="#4fbf5b"/>
 <ellipse cx="660" cy="225" rx="132" ry="58" fill="none" stroke="#ff8a5b" stroke-width="22"/>
 <ellipse cx="660" cy="225" rx="132" ry="58" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="10 10"/>
 <rect x="652" y="160" width="6" height="28" fill="#fff"/><path d="M658 160h22l-6 7 6 7h-22z" fill="#1d2142"/>
 ${[[560, 214], [600, 268], [730, 180]].map(([x, y]) => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="4" rx="13" ry="8" fill="#ffe14a"/><circle cx="9" cy="-6" r="7" fill="#ffe14a"/><path d="M15 -6l7 2-7 2z" fill="#ff8a3c"/></g>`).join('')}
 <g class="zl"><rect x="572" y="96" width="176" height="44" rx="22" fill="#26b36b"/><text x="660" y="125" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="24" fill="#fff">Sân Kỹ Năng</text></g>
</g>
<g class="zone" data-zone="strat" tabindex="0" role="button" aria-label="Lâu Đài Chiến Thuật">
 <ellipse cx="650" cy="405" rx="150" ry="70" fill="#b9a6ff"/>
 <g transform="translate(650 400)"><rect x="-70" y="-30" width="140" height="56" fill="#8f75f5" stroke="#1d2142" stroke-width="3"/>${[-70, -46, -22, 2, 26, 50].map((x) => `<rect x="${x}" y="-42" width="16" height="14" fill="#8f75f5" stroke="#1d2142" stroke-width="3"/>`).join('')}
 <rect x="-96" y="-58" width="34" height="84" fill="#7656f0" stroke="#1d2142" stroke-width="3"/><path d="M-102 -58L-79 -96L-56 -58Z" fill="#ff5a5f" stroke="#1d2142" stroke-width="3"/>
 <rect x="62" y="-58" width="34" height="84" fill="#7656f0" stroke="#1d2142" stroke-width="3"/><path d="M56 -58L79 -96L102 -58Z" fill="#ff5a5f" stroke="#1d2142" stroke-width="3"/>
 <rect x="-88" y="-36" width="10" height="14" rx="5" fill="#ffe9a0"/><rect x="72" y="-36" width="10" height="14" rx="5" fill="#ffe9a0"/>
 <path d="M-14 26v-24a14 14 0 0 1 28 0v24z" fill="#1d2142"/><path d="M79 -96v-22" stroke="#1d2142" stroke-width="3"/><path d="M79 -118h22l-6 6 6 6h-22z" fill="#ffc23d"/></g>
 <g class="zl"><rect x="540" y="466" width="220" height="44" rx="22" fill="#7656f0"/><text x="650" y="495" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="24" fill="#fff">Lâu Đài Chiến Thuật</text></g>
</g>
${[[205, 215], [840, 270], [300, 470], [810, 420]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M0 0q-4 -20 2 -40" stroke="#8b5e34" stroke-width="6" fill="none"/><path d="M2 -40q-24 -6 -30 8M2 -40q24 -8 30 6M2 -40q-10 -20 -24 -18M2 -40q12 -20 26 -16" stroke="#3fa35a" stroke-width="7" fill="none" stroke-linecap="round"/></g>`).join('')}
<g transform="translate(110 470)"><path d="M-40 0h80l-12 18h-56z" fill="#ece9f5"/><path d="M0 0v-46l26 34z" fill="#ffd27a"/></g>
</svg>`;

  function renderIsland() {
    const names = opts.getGroups?.() || [];
    root.innerHTML = `<div class="kwpi-head"><div><div class="kicker">Party Islands · mới</div><h2 class="h2">9 trò chọn thứ tự thuyết trình</h2><p class="sub">Mỗi nhóm cử 1 đại diện lên chơi trên màn chiếu. Chọn một vùng, chơi xong là có thứ tự lên trình bày.</p></div>
      <div class="kwpi-using"><span>Đang dùng <b>${names.length}</b> nhóm từ danh sách Harbour Cup</span><button class="btn" data-act="edit">Sửa danh sách nhóm</button></div></div>
      <div class="kwpi-map">${mapSVG()}</div>
      <div class="kwpi-zones">${Object.entries(ZONES).map(([k, z]) => `<div class="kwpi-zc" id="kwpi-z-${k}"><div class="zh" style="--c:${z.c}"><b>${z.t}</b><span>${z.d}</span></div><ul>${z.games.map((g) => `<li><button class="gl" data-g="${g}"><span class="ic" style="background:${z.c}">${ICONS[g]}</span><span><b>${GAMES[g].t}</b><small>${GAMES[g].d}</small></span><span class="go">Chơi</span></button></li>`).join('')}</ul></div>`).join('')}</div>`;
    root.querySelector('[data-act=edit]').onclick = () => opts.onEditGroups?.();
    root.querySelectorAll('[data-g]').forEach((b) => { b.onclick = () => openGame(b.dataset.g); });
    root.querySelectorAll('.zone').forEach((z) => {
      const go = () => { const el = root.querySelector(`#kwpi-z-${z.dataset.zone}`); el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }], { duration: 600 }); };
      z.addEventListener('click', go); z.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  /* ---------- khung trò chơi (toàn màn hình) ---------- */
  let ov = null, order = [], stage = null, curGame = null;
  const $ = (sel) => ov.querySelector(sel);
  function closeGame() { cleanup.forEach((f) => f()); cleanup = []; ov?.remove(); ov = null; document.body.style.overflow = ''; }
  function openGame(id) {
    const names = (opts.getGroups?.() || []).slice(0, 16);
    if (names.length < 2) { toastIsland('Cần ít nhất 2 nhóm trong danh sách Harbour Cup.'); return; }
    G = names.map((name, i) => ({ id: i, name, color: COLORS[i % COLORS.length] }));
    closeGame(); curGame = id;
    const g = GAMES[id], z = ZONES[g.z];
    order = Array(N()).fill(null);
    ov = document.createElement('div'); ov.className = 'kwpi-ov'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true'); ov.setAttribute('aria-label', g.t);
    ov.innerHTML = `<div class="kwpi-bar"><button class="back" data-act="close">✕ Đóng</button><span class="gz" style="background:${z.c}">${z.t}</span><h3>${g.t}</h3><span class="hint">${g.hint}</span><button class="snd" data-act="snd" aria-label="Âm thanh">${sndOn ? 'Âm thanh: bật' : 'Âm thanh: tắt'}</button></div>
      <div class="kwpi-body"><section class="stage" data-r="stage"></section><aside class="board"><h4>Thứ tự thuyết trình</h4><ol data-r="bd"></ol></aside></div><div class="kwpi-res" data-r="res" hidden></div><div class="kwpi-toast" data-r="toast" hidden></div>`;
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    $('[data-act=close]').onclick = closeGame;
    $('[data-act=snd]').onclick = (e) => { sndOn = !sndOn; try { localStorage.setItem('kw_party_snd', sndOn ? '1' : '0'); } catch { /* ignore */ } e.currentTarget.textContent = sndOn ? 'Âm thanh: bật' : 'Âm thanh: tắt'; };
    const onEsc = (e) => { if (e.key === 'Escape' && ov && $('[data-r=res]').hidden) closeGame(); };
    document.addEventListener('keydown', onEsc); cleanup.push(() => document.removeEventListener('keydown', onEsc));
    stage = $('[data-r=stage]'); board(); PLAY[id](stage);
  }
  function board(hl) { $('[data-r=bd]').innerHTML = order.map((g, i) => `<li class="${g == null ? 'e' : ''} ${hl === i ? 'new' : ''}"><span class="n">${i + 1}</span>${g == null ? '<span>—</span>' : gp(g)}</li>`).join(''); }
  function setSlot(slot, g) { order[slot] = g; board(slot); blip(660 + slot * 40, 0.12, 0.05); }
  function setOrder(arr) { arr.forEach((g, i) => { order[i] = g; }); board(); }
  function toast(m) { if (!ov) return; const t = $('[data-r=toast]'); t.textContent = m; t.hidden = false; clearTimeout(toast.h); toast.h = setTimeout(() => { t.hidden = true; }, 2400); }
  function toastIsland(m) { let t = root.querySelector('.kwpi-itoast'); if (!t) { t = document.createElement('div'); t.className = 'kwpi-itoast'; root.appendChild(t); } t.textContent = m; t.hidden = false; clearTimeout(toastIsland.h); toastIsland.h = setTimeout(() => { t.hidden = true; }, 2600); }

  function finish(game) {
    if (!ov) return;
    const o = order.slice(); fanfare();
    const prev = opts.prevFirst?.() || null;
    const r = $('[data-r=res]'); r.hidden = false;
    const draw = () => {
      const repeat = prev && G[o[0]].name === prev;
      r.innerHTML = `<div class="in">${range(36).map((i) => `<i class="conf" style="left:${Math.random() * 100}%;background:${COLORS[i % 8]};animation-delay:${Math.random() * 0.8}s"></i>`).join('')}
      <span class="gz" style="background:${ZONES[GAMES[game].z].c}">${GAMES[game].t}</span><h3>Thứ tự thuyết trình</h3>
      <ol>${o.map((g, i) => `<li style="animation-delay:${i * 0.06}s"><span class="n">${i + 1}</span>${gp(g)}<span class="muted">${i === 0 ? 'mở màn' : i === o.length - 1 ? 'chốt sổ' : ''}</span></li>`).join('')}</ol>
      ${repeat ? `<div class="warn">${esc(prev)} cũng lên đầu ở lần công bố trước. Muốn đổi cho công bằng hơn? <button class="btn" data-act="swap">Đổi với nhóm số 2</button></div>` : ''}
      <div class="ctr"><button class="big" data-act="again">Chơi lại</button><button class="btn" data-act="copy">Sao chép kết quả</button>${opts.isAdmin ? '<button class="btn primary" data-act="pub">Công bố thứ tự</button>' : ''}<button class="btn" data-act="close2">Về đảo</button></div><p class="muted" data-r="pubmsg"></p></div>`;
      r.querySelector('[data-act=again]').onclick = () => openGame(game);
      r.querySelector('[data-act=close2]').onclick = closeGame;
      r.querySelector('[data-act=copy]').onclick = async () => { const txt = `Thứ tự thuyết trình (${GAMES[game].t}):\n${o.map((g, i) => `${i + 1}. ${G[g].name}`).join('\n')}`; try { await navigator.clipboard.writeText(txt); toast('Đã sao chép. Dán vào Zalo, Excel hay LMS.'); } catch { toast('Không sao chép được, hãy chụp màn hình.'); } };
      const sw = r.querySelector('[data-act=swap]'); if (sw) sw.onclick = () => { [o[0], o[1]] = [o[1], o[0]]; setOrder(o); draw(); };
      const pb = r.querySelector('[data-act=pub]'); if (pb) pb.onclick = async () => { pb.disabled = true; const res = await opts.onPublish?.(o.map((g) => G[g].name), GAMES[game].t); const msg = r.querySelector('[data-r=pubmsg]'); if (res?.error) { msg.textContent = res.error; pb.disabled = false; } else { msg.textContent = 'Đã công bố. Kết quả hiện ở "Published by your lecturer" và trên City Notice Board.'; } };
    };
    draw();
  }
  const turnHTML = (g, extra = '') => `<div class="turn"><div class="who">Lượt: ${gp(g)}</div>${extra}</div>`;
  const key = (fn) => { const h = (e) => { if (e.code === 'Space' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) { e.preventDefault(); fn(); } }; document.addEventListener('keydown', h); cleanup.push(() => document.removeEventListener('keydown', h)); };
  const loop = (fn) => { let on = true, last = performance.now(); const f = (t) => { if (!on) return; const dt = Math.min(0.05, (t - last) / 1000); last = t; fn(dt, t / 1000); requestAnimationFrame(f); }; requestAnimationFrame(f); cleanup.push(() => { on = false; }); };
  const q = (sel) => ov?.querySelector(sel);

  /* ---------- MAY MẮN ---------- */
  const PLAY = {};
  PLAY.gacha = (el) => {
    const nums = shuffle(range(N())); let k = 0;
    const caps = range(16).map((i) => `<circle cx="${140 + Math.cos(i * 2.4) * (12 + ((i * 13) % 62))}" cy="${135 + Math.sin(i * 2.4) * (10 + ((i * 7) % 52))}" r="16" fill="${COLORS[i % 8]}" stroke="#1d2142" stroke-width="2.5"/>`).join('');
    el.innerHTML = `<div data-r="tn"></div><div class="center"><div class="gacha" data-r="gm"><svg viewBox="0 0 280 380"><circle cx="140" cy="120" r="104" fill="#e8f7ff" stroke="#1d2142" stroke-width="5"/><g data-r="caps">${caps}</g><path d="M70 60q30 -30 60 -24" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round" opacity=".8"/>
      <path d="M40 210h200l-14 160H54z" fill="#ff5a5f" stroke="#1d2142" stroke-width="5"/><rect x="30" y="200" width="220" height="24" rx="10" fill="#ffc23d" stroke="#1d2142" stroke-width="5"/>
      <rect x="104" y="318" width="72" height="40" rx="10" fill="#1d2142"/><g class="crank" data-r="crank"><circle cx="206" cy="262" r="24" fill="#fff" stroke="#1d2142" stroke-width="5"/><rect x="200" y="243" width="12" height="38" rx="6" fill="#1d2142"/></g></svg><div data-r="capHolder"></div></div></div>
      <div class="ctr" style="justify-content:center"><button class="big luck" data-r="spin">Quay</button></div>`;
    const showTurn = () => { q('[data-r=tn]').innerHTML = turnHTML(k, `<span class="hint">${k + 1}/${N()}</span>`); }; showTurn();
    let busy = false, rot = 0;
    const spin = async () => {
      if (busy || k >= N()) return; busy = true; q('[data-r=spin]').disabled = true; rot += 360; q('[data-r=crank]').style.transform = `rotate(${rot}deg)`; q('[data-r=caps]').classList.add('jig');
      [0, 120, 240, 360, 480].forEach((d) => setTimeout(() => blip(300 + Math.random() * 200, 0.05, 0.04, 'square'), d));
      await wait(850); if (!ov) return; q('[data-r=caps]').classList.remove('jig'); const g = k, n = nums[k];
      q('[data-r=capHolder]').innerHTML = `<div class="cap" data-r="cap"><div class="num">${n + 1}</div><div class="t" style="background:${G[g].color}"></div><div class="b"></div></div>`;
      blip(220, 0.2, 0.06, 'triangle');
      await wait(700); if (!ov) return; q('[data-r=cap]').classList.add('open'); setSlot(n, g); await wait(1300); if (!ov) return; k++; busy = false;
      if (k >= N()) { finish('gacha'); return; } q('[data-r=capHolder]').innerHTML = ''; showTurn(); q('[data-r=spin]').disabled = false;
    };
    q('[data-r=spin]').onclick = spin; q('[data-r=gm]').onclick = spin; key(spin);
  };

  PLAY.lixi = (el) => {
    const nums = shuffle(range(N())), owner = Array(N()).fill(null); let k = 0;
    const draw = () => {
      el.innerHTML = `<div>${k < N() ? turnHTML(k, '<span class="hint">chọn một bao lì xì</span>') : '<div class="turn"><div class="who">Tất cả đã chọn xong!</div></div>'}</div>
      <div class="envs">${range(N()).map((i) => `<button class="env ${owner[i] != null ? 'taken' : ''}" data-e="${i}" aria-label="Bao ${i + 1}"><div class="in"><div class="f"><span class="seal">Lộc</span>${owner[i] != null ? `<span class="own">${esc(G[owner[i]].name)}</span>` : ''}</div><div class="bk">${nums[i] + 1}</div></div></button>`).join('')}</div>
      <div class="ctr" style="justify-content:center;margin-top:auto">${k >= N() ? '<button class="big luck" data-r="openAll">Mở tất cả lì xì</button>' : '<button class="btn" data-r="auto">Máy chọn hộ các nhóm còn lại</button>'}</div>`;
      el.querySelectorAll('[data-e]').forEach((b) => { b.onclick = () => { const i = +b.dataset.e; if (owner[i] != null || k >= N()) return; owner[i] = k; k++; blip(700, 0.1, 0.05); draw(); }; });
      const a = q('[data-r=auto]'); if (a) a.onclick = () => { range(N()).filter((i) => owner[i] == null).forEach((i) => { owner[i] = k++; }); draw(); };
      const o = q('[data-r=openAll]'); if (o) o.onclick = async () => { o.disabled = true; const es = el.querySelectorAll('.env'); for (let i = 0; i < N(); i++) { if (!ov) return; es[i].classList.add('open'); setSlot(nums[i], owner[i]); await wait(160); } await wait(1400); finish('lixi'); };
    };
    draw();
  };

  PLAY.bomb = (el) => {
    let alive = range(N()), slot = 0, holder = null, fuse = 0, t0 = 0, running = false, tickAt = 0;
    const bombSVG = '<svg viewBox="0 0 84 84"><circle cx="40" cy="48" r="30" fill="#1d2142" stroke="#ece9f5" stroke-width="2"/><circle cx="30" cy="38" r="7" fill="#fff" opacity=".35"/><rect x="50" y="14" width="14" height="14" rx="3" fill="#1d2142" stroke="#ece9f5" stroke-width="2" transform="rotate(35 57 21)"/><path d="M62 14q8 -10 14 -6" stroke="#c98b5a" stroke-width="3" fill="none"/><circle cx="76" cy="8" r="6" fill="#ffc23d"/><circle cx="76" cy="8" r="3" fill="#ff5a5f"/></svg>';
    el.innerHTML = `<div data-r="tn"></div><div class="center"><div class="ring" data-r="ring">${range(N()).map((i) => { const a = -Math.PI / 2 + (i / N()) * Math.PI * 2; return `<div class="seat" data-s="${i}" style="left:${50 + Math.cos(a) * 38}%;top:${50 + Math.sin(a) * 40}%">${gp(i)}</div>`; }).join('')}<div class="bomb" data-r="bomb">${bombSVG}</div></div></div>
      <div class="ctr" style="justify-content:center"><button class="big luck" data-r="start">Châm ngòi</button><button class="big" data-r="pass" hidden>Chuyền bom!</button></div>`;
    const seat = (i) => q(`[data-s="${i}"]`);
    const pos = (i) => { const a = -Math.PI / 2 + (i / N()) * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; };
    const moveTo = (i) => { holder = i; el.querySelectorAll('.seat').forEach((s) => s.classList.remove('hold')); seat(i).classList.add('hold'); const r = q('[data-r=ring]').offsetWidth, [x, y] = pos(i); q('[data-r=bomb]').style.transform = `translate(${x * r * 0.24}px,${y * r * 0.24}px)`; };
    const info = () => { q('[data-r=tn]').innerHTML = `<div class="turn"><div class="who">${running ? 'Bom đang cháy… chuyền nhanh!' : alive.length > 1 ? `Vòng ${slot + 1}: ai giữ bom khi nổ sẽ lên thứ ${slot + 1}` : ''}</div><span class="hint">${alive.length} nhóm còn lại</span></div>`; }; info();
    const start = () => { if (running || alive.length < 2) return; running = true; fuse = 4 + Math.random() * 6; t0 = performance.now(); tickAt = 0; q('[data-r=start]').hidden = true; q('[data-r=pass]').hidden = false; q('[data-r=bomb]').classList.add('tick'); moveTo(alive[Math.floor(Math.random() * alive.length)]); info(); };
    const pass = () => { if (!running) return; const others = alive.filter((a) => a !== holder); moveTo(others[Math.floor(Math.random() * others.length)]); blip(520, 0.06, 0.04); };
    loop(() => {
      if (!running || !ov) return; const e = (performance.now() - t0) / 1000; const sp = Math.max(0.15, 0.7 - (e / fuse) * 0.55);
      q('[data-r=bomb]').style.setProperty('--sp', `${sp}s`);
      if (e - tickAt > sp) { tickAt = e; blip(1200, 0.03, 0.03, 'square'); }
      if (e >= fuse) {
        running = false; q('[data-r=bomb]').classList.remove('tick'); boomSnd();
        const b = document.createElement('div'); b.className = 'boom'; b.textContent = 'BÙM!'; q('[data-r=ring]').appendChild(b); setTimeout(() => b.remove(), 900);
        setSlot(slot++, holder); seat(holder).classList.add('out'); alive = alive.filter((a) => a !== holder); q('[data-r=pass]').hidden = true;
        if (alive.length === 1) { setSlot(slot, alive[0]); setTimeout(() => finish('bomb'), 1100); } else { q('[data-r=start]').hidden = false; q('[data-r=start]').textContent = 'Vòng tiếp theo'; }
        info();
      }
    });
    q('[data-r=start]').onclick = start; q('[data-r=pass]').onclick = pass; key(() => (running ? pass() : start()));
  };

  /* ---------- KỸ NĂNG ---------- */
  PLAY.duck = (el) => {
    let me = 0, state = 'ready', fin = [];
    const pos = Array(N()).fill(0), rate = range(N()).map(() => 5.2 + Math.random() * 3);
    const duck = (c) => `<svg viewBox="0 0 44 38"><ellipse cx="20" cy="26" rx="17" ry="10" fill="#ffe14a" stroke="#1d2142" stroke-width="2"/><circle cx="30" cy="12" r="9" fill="#ffe14a" stroke="#1d2142" stroke-width="2"/><path d="M38 12l6 2-6 3z" fill="#ff8a3c"/><circle cx="32" cy="10" r="1.8" fill="#1d2142"/><path d="M6 24q8 6 18 0" stroke="${c}" stroke-width="4" fill="none" stroke-linecap="round"/></svg>`;
    el.innerHTML = `<div class="turn"><div class="who">Bạn điều khiển:</div><select data-r="me" class="sel">${range(N()).map((i) => `<option value="${i}">${esc(G[i].name)}</option>`).join('')}</select></div>
      <div class="lanes">${range(N()).map((i) => `<div class="lane ${i === me ? 'me' : ''}" data-l="${i}"><span class="nm" style="color:${G[i].color}">${esc(G[i].name)}</span><div class="water"><span class="duck" data-d="${i}" style="left:4%">${duck(G[i].color)}</span></div></div>`).join('')}</div>
      <div class="ctr" style="justify-content:center;margin-top:auto"><button class="big skill tap" data-r="tap">Bắt đầu đua</button></div><p class="hint" style="text-align:center;margin:0">Các nhóm còn lại do máy bơi hộ trên màn chiếu.</p>`;
    q('[data-r=me]').onchange = (e) => { me = +e.target.value; el.querySelectorAll('.lane').forEach((l, i) => l.classList.toggle('me', i === me)); };
    const STEP = 1.25;
    const tap = async () => {
      if (state === 'ready') { state = 'cd'; q('[data-r=me]').disabled = true; const c = document.createElement('div'); c.className = 'cd'; el.appendChild(c); for (const s of ['3', '2', '1', 'BƠI!']) { if (!ov) return; c.textContent = s; blip(s === 'BƠI!' ? 1046 : 523, 0.2, 0.07, 'triangle'); await wait(650); } c.remove(); state = 'go'; q('[data-r=tap]').textContent = 'Quẫy!'; return; }
      if (state === 'go' && pos[me] < 100) { pos[me] += STEP; blip(400 + pos[me] * 6, 0.04, 0.03); }
    };
    loop((dt) => {
      if (state !== 'go' || !ov) return;
      range(N()).forEach((i) => {
        if (i !== me && pos[i] < 100) pos[i] += rate[i] * STEP * dt * (0.7 + Math.random() * 0.6);
        if (pos[i] >= 100 && !fin.includes(i)) { fin.push(i); setSlot(fin.length - 1, i); q(`[data-l="${i}"] .water`).insertAdjacentHTML('beforeend', `<span class="place">#${fin.length}</span>`); }
        q(`[data-d="${i}"]`).style.left = `${4 + Math.min(100, pos[i]) * 0.86}%`;
      });
      if (fin.length === N()) { state = 'done'; q('[data-r=tap]').disabled = true; setTimeout(() => finish('duck'), 900); }
    });
    q('[data-r=tap]').onclick = tap; key(tap);
  };

  PLAY.react = (el) => {
    let k = 0, phase = 'idle', t0 = 0, timer = null; const times = Array(N()).fill(null);
    el.innerHTML = `<div data-r="tn"></div><div class="center"><button class="light" data-r="lt"></button></div><div class="times" data-r="tm"></div><div class="ctr" style="justify-content:center"><button class="btn" data-r="bot">Máy chơi hộ các nhóm còn lại</button></div>`;
    const fmt = (v) => (v === Infinity ? 'phạm quy' : `${v} ms`);
    const ui = () => {
      const lt = q('[data-r=lt]'); if (!lt) return; lt.className = `light ${phase === 'wait' ? 'red' : phase === 'go' ? 'green' : ''}`;
      lt.textContent = phase === 'idle' ? (k < N() ? 'Bấm để sẵn sàng' : 'Xong!') : phase === 'wait' ? 'Chờ đèn xanh…' : phase === 'go' ? 'BẤM!' : phase;
      q('[data-r=tn]').innerHTML = k < N() ? turnHTML(k, `<span class="hint">${k + 1}/${N()}</span>`) : '';
      q('[data-r=tm]').innerHTML = times.map((v, i) => (v == null ? '' : `<span>${gp(i)} · <b>${fmt(v)}</b></span>`)).join('');
    };
    const done = () => { const ord = range(N()).sort((a, b) => (times[a] - times[b]) || (Math.random() - 0.5)); setOrder(ord); setTimeout(() => finish('react'), 900); };
    const next = () => { k++; phase = 'idle'; ui(); if (k >= N()) done(); };
    const hit = () => {
      if (k >= N() || !ov) return;
      if (phase === 'idle') { phase = 'wait'; ui(); timer = setTimeout(() => { phase = 'go'; t0 = performance.now(); blip(1320, 0.15, 0.08); ui(); }, 1500 + Math.random() * 2500); cleanup.push(() => clearTimeout(timer)); return; }
      if (phase === 'wait') { clearTimeout(timer); times[k] = Infinity; phase = 'Bấm sớm! Phạm quy'; blip(160, 0.3, 0.08, 'sawtooth'); ui(); setTimeout(next, 1200); return; }
      if (phase === 'go') { times[k] = Math.round(performance.now() - t0); phase = `${times[k]} ms`; blip(880, 0.1, 0.05); ui(); setTimeout(next, 1100); }
    };
    q('[data-r=lt]').onclick = hit; key(hit);
    q('[data-r=bot]').onclick = () => { clearTimeout(timer); for (; k < N(); k++) times[k] = Math.random() < 0.08 ? Infinity : Math.round(210 + Math.random() * 230); phase = 'idle'; ui(); done(); };
    ui();
  };

  function leftovers(missed, taken, game) { const left = shuffle(range(N()).filter((n) => !taken.includes(n))); missed.forEach((g, i) => setSlot(left[i], g)); setTimeout(() => finish(game), 1000); }
  const plush = (c, n) => `<svg viewBox="0 0 70 70"><circle cx="18" cy="16" r="9" fill="${c}" stroke="#1d2142" stroke-width="2.5"/><circle cx="52" cy="16" r="9" fill="${c}" stroke="#1d2142" stroke-width="2.5"/><circle cx="35" cy="38" r="28" fill="${c}" stroke="#1d2142" stroke-width="2.5"/><circle cx="26" cy="32" r="3" fill="#1d2142"/><circle cx="44" cy="32" r="3" fill="#1d2142"/><circle cx="35" cy="50" r="12" fill="#fff"/><text x="35" y="56" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="17" fill="#1d2142">${n}</text></svg>`;
  PLAY.claw = (el) => {
    const n = N(), xs = shuffle(range(n)).map((s, i) => 8 + i * (84 / (n - 1 || 1))), toys = range(n).map((i) => ({ num: i, x: xs[i], got: false }));
    const tsz = n > 10 ? 48 : 70, tol = n > 10 ? 3.2 : 4.6;
    let k = 0, x = 50, moving = true, busy = false, speed = 1.2; const missed = [], taken = [];
    el.innerHTML = `<div data-r="tn"></div><div class="box claw-box" data-r="cb"><div class="rail"></div><div class="claw" data-r="cl"><div class="rope"></div><svg viewBox="0 0 60 60"><rect x="18" y="0" width="24" height="16" rx="4" fill="#6b7088"/><path d="M22 14L8 40l8 6M38 14l14 26-8 6" stroke="#6b7088" stroke-width="6" fill="none" stroke-linecap="round"/></svg></div>
      ${toys.map((t, i) => `<div class="toy" data-t="${i}" style="left:${t.x}%;width:${tsz}px;height:${tsz}px">${plush(COLORS[(i + 3) % COLORS.length], t.num + 1)}</div>`).join('')}<div class="msg" data-r="msg" hidden></div></div>
      <div class="ctr" style="justify-content:center"><button class="big skill" data-r="drop">Thả móc</button><button class="btn" data-r="bot">Máy gắp hộ phần còn lại</button></div>`;
    const showTurn = () => { q('[data-r=tn]').innerHTML = k < n ? turnHTML(k, `<span class="hint">${k + 1}/${n} · mỗi nhóm 1 lượt</span>`) : ''; }; showTurn();
    const say = (m) => { const e = q('[data-r=msg]'); e.textContent = m; e.hidden = false; };
    loop((dt, t) => { if (!moving || !ov) return; x = 50 + 44 * Math.sin(t * speed); q('[data-r=cl]').style.left = `${x}%`; });
    const drop = async (auto) => {
      if (busy || k >= n || !ov) return; busy = true; moving = false; q('[data-r=drop]').disabled = true; const cb = q('[data-r=cb]').offsetHeight;
      q('[data-r=cl]').style.top = `${cb - 40 - tsz}px`; blip(300, 0.6, 0.03, 'triangle'); await wait(950); if (!ov) return;
      let best = null, bd = 99; toys.forEach((t, i) => { if (!t.got && Math.abs(t.x - x) < bd) { bd = Math.abs(t.x - x); best = i; } });
      const ok = auto != null ? auto : bd < tol;
      if (ok && best != null) { const t = toys[best]; t.got = true; taken.push(t.num); const te = q(`[data-t="${best}"]`); te.style.left = `${x}%`; te.style.bottom = `${cb - 80 - tsz}px`; q('[data-r=cl]').style.top = '14px'; setSlot(t.num, k); say(`${G[k].name} gắp được số ${t.num + 1}!`); }
      else { missed.push(k); q('[data-r=cl]').style.top = '14px'; say(`${G[k].name} trượt rồi, nhận số còn lại cuối game`); blip(180, 0.3, 0.06, 'sawtooth'); }
      await wait(1300); if (!ov) return; if (ok && best != null) q(`[data-t="${best}"]`).style.opacity = 0; k++; speed = 1.1 + Math.random() * 0.7; busy = false; q('[data-r=msg]').hidden = true; showTurn();
      if (k >= n) { leftovers(missed, taken, 'claw'); return; } moving = true; q('[data-r=drop]').disabled = false;
    };
    q('[data-r=drop]').onclick = () => drop(); key(() => drop());
    q('[data-r=bot]').onclick = async () => { q('[data-r=bot]').disabled = true; while (k < n && ov) { if (!busy) { const free = toys.filter((t) => !t.got); if (Math.random() < 0.6 && free.length) { x = free[Math.floor(Math.random() * free.length)].x; q('[data-r=cl]').style.left = `${x}%`; await drop(true); } else await drop(false); } else await wait(200); } };
  };

  PLAY.fish = (el) => {
    const n = N(); const fish = range(n).map((i) => ({ num: i, x: 15 + Math.random() * 70, y: 20 + Math.random() * 65, vx: (Math.random() < 0.5 ? -1 : 1) * (6 + Math.random() * 7), ph: Math.random() * 6, got: false }));
    let k = 0, tries = 2, busy = false; const missed = [], taken = [];
    const fsvg = (c, nn) => `<svg viewBox="0 0 64 40"><path d="M50 20l14-12v24z" fill="${c}" stroke="#1d2142" stroke-width="2"/><ellipse cx="28" cy="20" rx="24" ry="15" fill="${c}" stroke="#1d2142" stroke-width="2"/><circle cx="14" cy="16" r="3" fill="#1d2142"/><text x="31" y="26" text-anchor="middle" font-family="Baloo 2, sans-serif" font-weight="800" font-size="16" fill="#1d2142">${nn}</text></svg>`;
    el.innerHTML = `<div data-r="tn"></div><div class="box pond" data-r="pd">${fish.map((f, i) => `<div class="fish" data-f="${i}">${fsvg(['#ffc23d', '#ff8fb1', '#9fe870', '#ffd6a0', '#b9a6ff', '#7fe0ff'][i % 6], f.num + 1)}</div>`).join('')}<div class="hook" data-r="hk" style="height:0"></div><div class="msg" data-r="msg" hidden></div></div>
      <div class="ctr" style="justify-content:center"><button class="btn" data-r="bot">Máy câu hộ phần còn lại</button></div>`;
    const showTurn = () => { q('[data-r=tn]').innerHTML = k < n ? turnHTML(k, `<span class="hint">còn ${tries} lần thả câu</span>`) : ''; }; showTurn();
    const say = (m) => { const e = q('[data-r=msg]'); e.textContent = m; e.hidden = false; };
    loop((dt, t) => { if (!ov) return; fish.forEach((f, i) => { if (f.got) return; f.x += f.vx * dt; if (f.x < 8 || f.x > 92) { f.vx *= -1; f.x = Math.max(8, Math.min(92, f.x)); } const y = f.y + Math.sin(t * 1.5 + f.ph) * 4; const e = q(`[data-f="${i}"]`); e.style.left = `${f.x}%`; e.style.top = `${y}%`; e.style.transform = `translate(-50%,-50%) scaleX(${f.vx > 0 ? -1 : 1})`; f.cy = y; }); });
    const cast = async (px, py, force) => {
      if (busy || k >= n || !ov) return; busy = true; const hk = q('[data-r=hk]'); hk.style.left = `${px}%`; hk.style.height = `${py}%`; blip(500, 0.2, 0.04, 'triangle'); await wait(380); if (!ov) return;
      let best = null, bd = 99; fish.forEach((f, i) => { if (f.got) return; const d = Math.hypot((f.x - px) * 1.2, (f.cy - py) * 0.9); if (d < bd) { bd = d; best = i; } });
      const ok = force != null ? force : bd < 9;
      if (ok && best != null) { const f = fish[best]; f.got = true; taken.push(f.num); const fe = q(`[data-f="${best}"]`); fe.style.transition = 'top .6s'; fe.style.top = '-20%'; setSlot(f.num, k); say(`${G[k].name} câu được số ${f.num + 1}!`); k++; tries = 2; }
      else { tries--; say(tries ? 'Hụt rồi, thử lần nữa!' : `${G[k].name} hụt cả 2 lần, nhận số còn lại`); blip(200, 0.25, 0.05, 'sawtooth'); if (!tries) { missed.push(k); k++; tries = 2; } }
      hk.style.height = '0'; await wait(1000); if (!ov) return; q('[data-r=msg]').hidden = true; busy = false; showTurn(); if (k >= n) leftovers(missed, taken, 'fish');
    };
    q('[data-r=pd]').onclick = (e) => { const r = q('[data-r=pd]').getBoundingClientRect(); cast(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100); };
    q('[data-r=bot]').onclick = async () => { q('[data-r=bot]').disabled = true; while (k < n && ov) { const free = fish.filter((f) => !f.got); const f = free[Math.floor(Math.random() * free.length)]; if (Math.random() < 0.65) await cast(f.x, f.cy, true); else await cast(20 + Math.random() * 60, 30 + Math.random() * 50, false); await wait(150); } };
  };

  /* ---------- CHIẾN THUẬT ---------- */
  function picker(el, chooseOrder, head, onDone) {
    let k = 0;
    const draw = () => {
      const g = chooseOrder[k];
      el.innerHTML = `${head()}<div>${k < N() ? turnHTML(g, `<span class="hint">chọn suất thuyết trình · lượt chọn ${k + 1}/${N()}</span>`) : ''}</div>
        <div class="slotgrid">${range(N()).map((s) => `<button class="sl" data-s="${s}" ${order[s] != null || k >= N() ? 'disabled' : ''}><b>${s + 1}</b>${order[s] != null ? `<span class="tk" style="color:${G[order[s]].color}">${esc(G[order[s]].name)}</span>` : `<small>${s === 0 ? 'mở màn' : s === N() - 1 ? 'chốt sổ' : 'còn trống'}</small>`}</button>`).join('')}</div>
        <div class="ctr" style="justify-content:center;margin-top:auto"><button class="btn" data-r="pbot">Máy chọn hộ phần còn lại</button></div>`;
      el.querySelectorAll('[data-s]').forEach((b) => { b.onclick = () => { setSlot(+b.dataset.s, chooseOrder[k]); k++; if (k >= N()) onDone(); else draw(); }; });
      q('[data-r=pbot]').onclick = () => { while (k < N()) { const free = range(N()).filter((s) => order[s] == null); const pick = Math.random() < 0.5 ? free[free.length - 1] : free[Math.floor(Math.random() * free.length)]; setSlot(pick, chooseOrder[k]); k++; } onDone(); };
    };
    draw();
  }

  PLAY.auction = (el) => {
    const bids = Array(N()).fill(null); let k = 0, v = 30;
    const bidView = () => {
      el.innerHTML = `${turnHTML(k, `<span class="hint">${k + 1}/${N()} · giá kín, các nhóm khác quay đi</span>`)}
        <div class="center" style="text-align:center"><div><div class="muted">Mỗi nhóm có 100 xu. Đặt bao nhiêu để giành quyền chọn suất trước?</div><div class="coins" data-r="cv">${v} xu</div><input type="range" data-r="rg" min="0" max="100" value="${v}" aria-label="Số xu đặt"><div class="ctr" style="justify-content:center;margin-top:8px">${[0, 25, 50, 75, 100].map((qq) => `<button class="btn" data-q="${qq}">${qq}</button>`).join('')}</div></div></div>
        <div class="times">${range(N()).map((i) => `<span>${gp(i)} · ${bids[i] == null ? 'chưa đặt' : '<b>đã chốt ●●●</b>'}</span>`).join('')}</div>
        <div class="ctr" style="justify-content:center"><button class="big strat" data-r="lock">Chốt giá (che lại)</button><button class="btn" data-r="bot">Máy đặt giá hộ phần còn lại</button></div>`;
      const rg = q('[data-r=rg]'); rg.oninput = () => { v = +rg.value; q('[data-r=cv]').textContent = `${v} xu`; };
      el.querySelectorAll('[data-q]').forEach((b) => { b.onclick = () => { v = +b.dataset.q; rg.value = v; q('[data-r=cv]').textContent = `${v} xu`; }; });
      q('[data-r=lock]').onclick = () => { bids[k] = v + Math.random() * 0.01; k++; v = 30; blip(740, 0.12, 0.05); if (k >= N()) reveal(); else bidView(); };
      q('[data-r=bot]').onclick = () => { for (; k < N(); k++) bids[k] = Math.round(Math.random() * 90) + Math.random() * 0.01; reveal(); };
    };
    const reveal = () => {
      const rank = range(N()).sort((a, b) => bids[b] - bids[a]);
      el.innerHTML = `<div class="turn"><div class="who">Lật giá!</div><span class="hint">giá cao nhất chọn suất trước · hòa thì bốc thăm</span></div>
        <div class="bids">${rank.map((i) => `<div class="brow"><span class="gp"><i style="background:${G[i].color}"></i>${esc(G[i].name)}</span><div class="btrack"><i data-w="${Math.floor(bids[i])}" style="width:0;background:${G[i].color}"></i></div><span class="bval">${Math.floor(bids[i])}</span></div>`).join('')}</div>
        <div class="ctr" style="justify-content:center;margin-top:auto"><button class="big strat" data-r="pk">Bắt đầu chọn suất</button></div>`;
      fanfare();
      requestAnimationFrame(() => requestAnimationFrame(() => el.querySelectorAll('.btrack i').forEach((b) => { b.style.width = `${b.dataset.w}%`; })));
      q('[data-r=pk]').onclick = () => picker(el, rank, () => `<div class="hint">Thứ tự chọn theo giá: ${rank.map((i) => `${esc(G[i].name)} (${Math.floor(bids[i])})`).join(' → ')}</div>`, () => finish('auction'));
    };
    bidView();
  };

  PLAY.chooser = (el) => {
    const dice = range(N()).map(() => null); let k = 0;
    const face = (n) => { const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[n]; return `<span class="die">${range(9).map((i) => (P.includes(i) ? '<i></i>' : '<span></span>')).join('')}</span>`; };
    const roll = () => [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)];
    const diceView = () => {
      el.innerHTML = `<div class="turn"><div class="who">Vòng 1 · Đổ xúc xắc</div><span class="hint">tổng cao nhất được chọn suất trước</span></div>
        <div class="dice">${range(N()).map((i) => `<div class="drow"><span class="gp"><i style="background:${G[i].color}"></i>${esc(G[i].name)}</span>${dice[i] ? `${face(dice[i][0])}${face(dice[i][1])}<b class="sum">= ${dice[i][0] + dice[i][1]}</b>` : `<span></span><span></span>${i === k ? '<button class="btn" data-r="roll">Đổ</button>' : '<span class="muted">chờ lượt</span>'}`}</div>`).join('')}</div>
        <div class="ctr" style="justify-content:center;margin-top:auto">${k < N() ? '<button class="btn" data-r="all">Đổ cho tất cả</button>' : '<button class="big strat" data-r="pk">Vòng 2 · Chọn suất</button>'}</div>`;
      const r = q('[data-r=roll]'); if (r) r.onclick = () => { dice[k] = roll(); k++; blip(440, 0.08, 0.05, 'square'); diceView(); el.querySelectorAll('.drow')[k - 1].querySelectorAll('.die').forEach((d) => d.classList.add('roll')); };
      const a = q('[data-r=all]'); if (a) a.onclick = () => { for (; k < N(); k++) dice[k] = roll(); diceView(); el.querySelectorAll('.die').forEach((d) => d.classList.add('roll')); };
      const p = q('[data-r=pk]'); if (p) p.onclick = () => { const tb = range(N()).map(() => Math.random()); const rank = range(N()).sort((x, y) => (dice[y][0] + dice[y][1] - dice[x][0] - dice[x][1]) || (tb[y] - tb[x])); picker(el, rank, () => `<div class="hint">Thứ tự chọn: ${rank.map((i) => esc(G[i].name)).join(' → ')}</div>`, cardsView); };
    };
    const CARD = { swap: ['Đổi chỗ', 'Đổi suất với một nhóm bất kỳ', '#7656f0'], push: ['Đẩy lượt', 'Đẩy một nhóm lùi xuống 1 suất', '#e8434a'], shield: ['Khiên', 'Miễn nhiễm mọi thẻ nhắm vào mình', '#1f9e5a'], none: ['Trống', 'Lần sau may mắn hơn', '#4b4f6b'] };
    const cardsView = () => {
      const qn = Math.max(1, Math.floor(N() / 4));
      const deck = shuffle([...Array(qn).fill('swap'), ...Array(qn).fill('push'), ...Array(qn).fill('shield'), ...Array(Math.max(0, N() - 3 * qn)).fill('none')]);
      const hand = range(N()).map((i) => deck[i]); const acts = order.filter((g) => hand[g] === 'swap' || hand[g] === 'push'); let ai = 0; const log = [];
      const draw = () => {
        const g = acts[ai];
        el.innerHTML = `<div class="turn"><div class="who">Vòng 3 · Thẻ quyền năng</div><span class="hint">dùng thẻ theo thứ tự suất hiện tại</span></div>
          <div class="cards">${range(N()).map((i) => { const c = CARD[hand[i]]; return `<div class="pc" style="background:${c[2]}"><small>${esc(G[i].name)}</small><b>${c[0]}</b><small>${c[1]}</small></div>`; }).join('')}</div>
          ${log.length ? `<div class="log">${log.join('')}</div>` : ''}
          ${g != null ? `<div>${turnHTML(g, `<span class="hint">dùng thẻ <b>${CARD[hand[g]][0]}</b> lên nhóm nào?</span>`)}<div class="tgts">${range(N()).filter((i) => i !== g).map((i) => `<button class="btn" data-tg="${i}">${gp(i)}</button>`).join('')}<button class="btn" data-tg="-1">Không dùng</button></div></div>` : '<div class="ctr" style="justify-content:center"><button class="big strat" data-r="fin">Xem thứ tự cuối cùng</button></div>'}`;
        el.querySelectorAll('[data-tg]').forEach((b) => {
          b.onclick = () => {
            const t = +b.dataset.tg;
            if (t >= 0) {
              const sg = order.indexOf(g), st2 = order.indexOf(t);
              if (hand[t] === 'shield') { log.push(`<span>${gp(g)} dùng ${CARD[hand[g]][0]} lên ${gp(t)} → <b>bị Khiên chặn!</b></span>`); blip(300, 0.3, 0.06, 'square'); }
              else if (hand[g] === 'swap') { order[sg] = t; order[st2] = g; log.push(`<span>${gp(g)} đổi chỗ với ${gp(t)} (suất ${sg + 1} ↔ ${st2 + 1})</span>`); blip(880, 0.15, 0.05); }
              else if (st2 < N() - 1) { const u = order[st2 + 1]; order[st2 + 1] = t; order[st2] = u; log.push(`<span>${gp(g)} đẩy ${gp(t)} từ suất ${st2 + 1} xuống ${st2 + 2}</span>`); blip(660, 0.15, 0.05); }
              else log.push(`<span>${gp(t)} đã ở cuối, thẻ Đẩy không có tác dụng</span>`);
              board();
            } else log.push(`<span>${gp(g)} giữ thẻ, không dùng</span>`);
            ai++; draw();
          };
        });
        const f = q('[data-r=fin]'); if (f) f.onclick = () => finish('chooser');
      };
      if (!acts.length) log.push('<span>Không ai rút được thẻ hành động.</span>');
      draw();
    };
    diceView();
  };

  renderIsland();
  return {
    refresh: renderIsland,
    destroy: () => { closeGame(); ac.abort(); try { actx?.close(); } catch { /* ignore */ } root.innerHTML = ''; },
  };
}
