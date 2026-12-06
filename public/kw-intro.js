/* ==========================================================================
   Intro — a ~8 s "hello" from a little Lam Thinh, then an iris opens onto
   the house (which has been loading underneath the whole time).

   Shows once per browser. Never on a deep link (#room/…, #cv), never with
   reduced motion. Click / tap / any key skips.
   ?intro=1 forces it, ?intro=0 turns it off.
   ========================================================================== */
/* ==========================================================================
   v96: Knoworld intro — dựa trên intro của portfolio (lamthinh.vercel.app), 2 bản:
   - long  (~8 s): lần đầu vào Knoworld
   - short (~3 s): đã vào rồi (localStorage kw-intro-seen = 1)
   ?intro=long / ?intro=short ép bản, ?intro=0 tắt. Click / phím bất kỳ = bỏ qua.
   ========================================================================== */
function KWIntro(version) {
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };
  if (!version) {
    const q = new URLSearchParams(location.search), reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ses = null; try { ses = sessionStorage.getItem('kw-intro-session'); } catch (e) { }
    // ngắn chỉ chạy 1 lần mỗi phiên (mở tab mới / quay lại hôm sau mới chạy lại)
    if (q.get('intro') === '0' || (!q.has('intro') && (location.hash.replace('#', '') || reduce || ses === '1'))) { document.documentElement.classList.remove('intro-pending'); return Promise.resolve(); }
    version = q.get('intro') === 'long' || q.get('intro') === 'short' ? q.get('intro') : store.get('kw-intro-seen') === '1' ? 'short' : 'long';
  }
  const capture = false;
  try { sessionStorage.setItem('kw-intro-session', '1'); } catch (e) { }
  if (!document.querySelector('link[data-kwintro-fonts]')) { const fl = document.createElement('link'); fl.rel = 'stylesheet'; fl.dataset.kwintroFonts = '1'; fl.href = 'https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@500;600;700&family=Playfair+Display:ital,wght@0,600;1,600&display=swap'; document.head.appendChild(fl); }
  let resolveDone; const done$ = new Promise((r) => (resolveDone = r)); window.__introDone = done$;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const easeOut = (k) => 1 - Math.pow(1 - clamp(k), 3);
  const easeInOut = (k) => { k = clamp(k); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
  const spring = (x, f = 13, d = 7) => x <= 0 ? 0 : 1 - Math.exp(-d * x) * Math.cos(f * x);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

  // ---------------------------------------------------------------- timeline (seconds)
  const LONG = {
    l1: 'Welcome to <i>Knoworld</i>', line: 'Explore knowledge like a universe', bold: /(knowledge|universe)/g, comeText: 'Let\'s explore →',
    pop: 0.4, words: [['Hello!', 1.05], ['Bonjour!', 2.0], ['Hola!', 2.8], ['Xin chào!', 3.6]],
    waveIn: 1.0, waveOut: 5.3, bubble: 4.5, typeIn: 4.9, typeOut: 6.0, blink: [2.4, 6.35],
    point: 6.05, come: 6.3, wink: [6.55, 7.15], reveal: 7.0, revealDur: 1.15, end: 8.2
  };
  const SHORT = {
    l1: 'Welcome <i>back!</i>', line: 'Ready to explore today?', bold: /(explore)/g, comeText: '',
    pop: 0.1, words: [], waveIn: 0.3, waveOut: 2.1, bubble: 0.4, typeIn: 0.65, typeOut: 1.35, blink: [],
    point: 1.5, come: 99, wink: [1.55, 2.05], reveal: 2.05, revealDur: 0.9, end: 3.0
  };
  const T = version === 'short' ? SHORT : LONG;
  window.__introDuration = T.end;

  // ---------------------------------------------------------------- DOM
  const css = `
  .intro { position: fixed; inset: 0; z-index: 100; overflow: hidden; cursor: pointer; font-family: "Be Vietnam Pro", system-ui, sans-serif; color: #ece9f7;
    background: radial-gradient(70vmax 55vmax at 50% 62%, rgba(92, 64, 200, .55) 0%, transparent 70%), radial-gradient(90vmax 45vmax at 15% 110%, rgba(124, 92, 255, .18) 0%, transparent 70%), linear-gradient(180deg, #05060c 0%, #101329 100%);
    -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; transition: opacity .45s; }
  .intro.bye { opacity: 0; pointer-events: none; }
  .intro canvas { position: absolute; inset: 0; width: 100%; height: 100%; }
  .intro-stage { position: absolute; left: 50%; top: 50%; transform-origin: 0 0; }
  .intro-floor { position: absolute; left: 50%; bottom: -260px; width: 1300px; height: 420px; transform: translateX(-50%); border-radius: 50%; background: radial-gradient(closest-side, rgba(161, 139, 255, .35), rgba(161, 139, 255, 0)); }
  .intro-greet { position: absolute; left: 0; right: 0; height: 300px; display: flex; justify-content: center; align-items: center; }
  .intro-word { position: absolute; display: flex; font-family: "Playfair Display", Georgia, serif; font-style: italic; font-weight: 600; font-size: 230px; line-height: 1; white-space: pre; }
  .intro-word span { display: inline-block; transform-origin: 50% 85%; opacity: 0; }
  .intro-word span.hl { color: #a18bff; text-shadow: 0 0 40px rgba(161, 139, 255, .55); }
  .intro-char { position: absolute; width: 430px; height: 560px; transform-origin: 50% 100%; overflow: visible; }
  .intro-bubble { position: absolute; box-sizing: content-box; width: 560px; padding: 34px 44px 36px; border-radius: 40px 40px 40px 10px; background: #f6f3ff; color: #1d1b24; box-shadow: 0 24px 60px rgba(0, 0, 0, .45); transform-origin: 0% 100%; opacity: 0; }
  .intro-bubble .l1 { font-family: "Playfair Display", Georgia, serif; font-weight: 600; font-size: 74px; line-height: 1.05; white-space: nowrap; }
  .intro-bubble .l1 i { color: #6a4cf0; }
  .intro-bubble .l2 { margin-top: 14px; font-size: 32px; font-weight: 500; color: #4b4560; white-space: nowrap; }
  .intro-bubble .l2 b { color: #6a4cf0; font-weight: 600; }
  .intro-come { position: absolute; font-size: 38px; font-weight: 600; color: #ffc977; opacity: 0; white-space: nowrap; }
  .intro-skip { position: absolute; right: max(20px, 3vw); bottom: max(20px, 4vh); padding: 10px 20px; border-radius: 999px; border: 1px solid rgba(255, 255, 255, .25); background: rgba(14, 12, 28, .6); color: #b4aecb; font: 500 14px "Be Vietnam Pro", system-ui, sans-serif; cursor: pointer; }
  .intro-skip:hover { color: #fff; border-color: #a18bff; }
  .intro-ring { position: fixed; z-index: 101; width: 0; height: 0; border-radius: 50%; border: 6px solid #a18bff; box-shadow: 0 0 40px #a18bff, inset 0 0 30px rgba(161, 139, 255, .6); transform: translate(-50%, -50%); pointer-events: none; opacity: 0; }
  /* landscape stage 1920 × 1080 */
  .intro.land .intro-greet { top: 70px; }
  .intro.land .intro-char { left: 745px; top: 500px; }
  .intro.land .intro-bubble { left: 1140px; top: 470px; }
  .intro.long .intro-bubble { width: 640px; } .intro.long .intro-bubble .l1 { font-size: 68px; }
  .intro.port.long .intro-bubble { left: 150px; width: 692px; } .intro.port.long .intro-bubble .l1 { font-size: 76px; }
  .intro.land .intro-come { left: 1345px; top: 850px; }
  /* portrait stage 1080 × 1920 */
  .intro.port .intro-greet { top: 170px; }
  .intro.port .intro-word { font-size: 176px; }
  .intro.port .intro-bubble { left: 186px; top: 560px; width: 620px; border-radius: 40px 40px 40px 40px; transform-origin: 50% 100%; }
  .intro.port .intro-bubble .l1 { font-size: 82px; }
  .intro.port .intro-bubble .l2 { font-size: 36px; }
  .intro.port .intro-char { left: 325px; top: 1150px; }
  .intro.port .intro-come { left: 0; right: 0; text-align: center; top: 1010px; font-size: 44px; }
  `;
  const svg = `<svg class="intro-char" viewBox="0 0 430 560" aria-hidden="true">
    <defs><linearGradient id="introTee" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#26222f"/><stop offset="1" stop-color="#121018"/></linearGradient></defs>
    <path d="M70 560 C 70 430 120 375 215 375 C 310 375 360 430 360 560 Z" fill="url(#introTee)"/>
    <path d="M178 378 Q215 410 252 378" fill="none" stroke="#3a3446" stroke-width="6" stroke-linecap="round"/>
    <g transform="translate(250 450)"><rect x="-4" y="-6" width="62" height="40" rx="9" fill="#7c5cff"/><text x="27" y="22" text-anchor="middle" font-family="Be Vietnam Pro, sans-serif" font-weight="700" font-size="20" fill="#fff">LT</text></g>
    <path d="M95 430 Q 70 490 82 560" fill="none" stroke="#1a1722" stroke-width="44" stroke-linecap="round"/>
    <g data-arm>
      <path d="M330 420 Q 380 360 392 290" fill="none" stroke="#1a1722" stroke-width="44" stroke-linecap="round"/>
      <path d="M388 300 L 396 236" fill="none" stroke="#f2c6a2" stroke-width="30" stroke-linecap="round"/>
      <circle cx="397" cy="222" r="30" fill="#f2c6a2"/>
      <path d="M380 200 l-6 -22 M395 196 l0 -26 M410 199 l7 -22" stroke="#f2c6a2" stroke-width="12" stroke-linecap="round"/>
    </g>
    <g data-head>
      <rect x="192" y="315" width="46" height="50" rx="14" fill="#e6b48e"/>
      <circle cx="96" cy="215" r="24" fill="#efc09c"/><circle cx="334" cy="215" r="24" fill="#efc09c"/>
      <ellipse cx="215" cy="205" rx="122" ry="128" fill="#f4cba8"/>
      <path d="M92 205 C 80 105 140 52 220 55 C 300 58 352 110 338 200 C 330 160 312 132 290 122 C 250 150 180 150 140 118 C 118 140 104 168 92 205 Z" fill="#17131f"/>
      <path d="M140 118 C 170 70 250 62 292 122 C 262 108 220 112 196 126 C 180 112 160 110 140 118 Z" fill="#2a2336"/>
      <g fill="none" stroke="#17131f" stroke-width="7"><rect x="118" y="178" width="78" height="62" rx="22"/><rect x="234" y="178" width="78" height="62" rx="22"/><path d="M196 204 Q215 194 234 204"/></g>
      <g fill="rgba(255,255,255,.35)"><path d="M130 190 l20 0 l-14 14 z"/><path d="M246 190 l20 0 l-14 14 z"/></g>
      <ellipse data-eye="l" cx="157" cy="210" rx="9" ry="12" fill="#17131f"/>
      <ellipse data-eye="r" cx="273" cy="210" rx="9" ry="12" fill="#17131f"/>
      <path data-wink d="M258 212 Q273 198 288 212" fill="none" stroke="#17131f" stroke-width="6" stroke-linecap="round" opacity="0"/>
      <path d="M128 160 Q150 148 176 156 M254 156 Q280 148 302 160" fill="none" stroke="#17131f" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="128" cy="262" rx="20" ry="11" fill="#ff8fa3" opacity=".45"/><ellipse cx="302" cy="262" rx="20" ry="11" fill="#ff8fa3" opacity=".45"/>
      <path d="M182 262 Q215 312 248 262 Z" fill="#7a2335" stroke="#5a1626" stroke-width="3" stroke-linejoin="round"/>
      <path d="M196 284 Q215 300 234 284 Q215 278 196 284 Z" fill="#ff7d8f"/>
    </g>
  </svg>`;

  const style = document.createElement('style'); style.textContent = css; document.head.appendChild(style);
  const root = document.createElement('div'); root.className = 'intro ' + (version === 'short' ? 'short' : 'long'); root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Welcome intro');
  root.innerHTML = `<canvas data-stars></canvas><div class="intro-stage"><div class="intro-floor"></div><div class="intro-greet"></div>${svg}
    <div class="intro-bubble"><div class="l1">${T.l1}</div><div class="l2">&nbsp;</div></div><div class="intro-come">${T.comeText}</div></div>
    <canvas data-spark></canvas><button class="intro-skip" type="button">Skip intro ›</button>`;
  const ring = document.createElement('div'); ring.className = 'intro-ring';
  document.body.appendChild(root); document.body.appendChild(ring);
  document.body.classList.add('intro-on');
  document.documentElement.classList.remove('intro-pending');

  const $ = (s) => root.querySelector(s);
  const stage = $('.intro-stage'), greet = $('.intro-greet'), ch = $('.intro-char'), arm = $('[data-arm]'), head = $('[data-head]');
  const eyeL = $('[data-eye="l"]'), eyeR = $('[data-eye="r"]'), wink = $('[data-wink]'), bubble = $('.intro-bubble'), l2 = $('.l2'), come = $('.intro-come');
  const words = T.words.map(([w]) => { const d = document.createElement('div'); d.className = 'intro-word'; d.innerHTML = [...w].map((c) => `<span class="${c === '!' ? 'hl' : ''}">${c === ' ' ? '&nbsp;' : c}</span>`).join(''); greet.appendChild(d); return d; });

  // ---------------------------------------------------------------- layout
  let W, H, SW, SH, S, OX, OY, port;
  const starsCv = $('[data-stars]'), sparkCv = $('[data-spark]'), sc = starsCv.getContext('2d'), sp = sparkCv.getContext('2d');
  let stars = [];
  function layout() {
    W = innerWidth; H = innerHeight; port = H > W * 1.05;
    root.classList.toggle('port', port); root.classList.toggle('land', !port);
    SW = port ? 1080 : 1920; SH = port ? 1920 : 1080;
    S = Math.min(W / SW, H / SH); OX = (W - SW * S) / 2; OY = (H - SH * S) / 2;
    stage.style.width = SW + 'px'; stage.style.height = SH + 'px';
    stage.style.transform = `translate(${-SW * S / 2}px, ${-SH * S / 2}px) scale(${S})`;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const c of [starsCv, sparkCv]) { c.width = W * dpr; c.height = H * dpr; c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); }
    seed = 7; stars = Array.from({ length: Math.round(W * H / 9000) }, () => ({ x: rnd() * W, y: rnd() * H, r: rnd() * 1.4 + .4, p: rnd() * 6.28, s: .5 + rnd() * 1.2 }));
  }
  const toScreen = (x, y) => [OX + x * S, OY + y * S];
  layout(); window.addEventListener('resize', layout);

  // sparkle bursts at each new word and when the bubble pops
  const bursts = [...T.words.map(([, st]) => [st, 'greet']), [T.bubble, 'bubble']].map(([st, at]) => ({ st, at, parts: Array.from({ length: 16 }, () => ({ a: rnd() * 6.28, v: 260 + rnd() * 380, c: ['#a18bff', '#ffc977', '#ff8fb1', '#7fe0c4', '#ffffff'][(rnd() * 5) | 0], s: 6 + rnd() * 8, rot: rnd() * 6 })) }));
  function star4(x, y, r, rot) { sp.save(); sp.translate(x, y); sp.rotate(rot); sp.beginPath(); for (let k = 0; k < 8; k++) { const rr = k % 2 ? r * .38 : r, a = k * Math.PI / 4; sp.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } sp.closePath(); sp.fill(); sp.restore(); }

  // ---------------------------------------------------------------- frame
  const LINE = T.line;
  function render(t) {
    // stars
    sc.clearRect(0, 0, W, H);
    for (const s of stars) { sc.globalAlpha = (.3 + .5 * Math.abs(Math.sin(s.p + t * s.s))) * clamp(t / .9); sc.fillStyle = '#dcd6ff'; sc.beginPath(); sc.arc(s.x, s.y, s.r, 0, 6.29); sc.fill(); }
    // words
    words.forEach((el, wi) => {
      const st = T.words[wi][1], en = wi < T.words.length - 1 ? T.words[wi + 1][1] : 99, sp_ = el.children;
      for (let i = 0; i < sp_.length; i++) {
        const lt = t - st - i * .05;
        let s = spring(lt, 11, 6), y = (1 - clamp(lt * 3)) * 60, o = clamp(lt * 6);
        y += Math.sin(t * 5.5 + i * .7) * 6 * clamp(lt * 2);
        const r = Math.sin(t * 4 + i) * 3 * clamp(lt * 2);
        const out = t - en + (sp_.length - i) * .015;
        if (out > 0) { const k = clamp(out / .22); o *= 1 - k; y -= 70 * easeOut(k); s *= 1 - .3 * k; }
        sp_[i].style.transform = `translateY(${y}px) scale(${Math.max(0, s)}) rotate(${r}deg)`; sp_[i].style.opacity = o;
      }
    });
    // sparkles
    sp.clearRect(0, 0, W, H);
    for (const b of bursts) {
      const lt = (t - b.st) / 1.2; if (lt < 0 || lt > 1) continue;
      const [bx, by] = b.at === 'greet' ? toScreen(SW / 2, port ? 320 : 220) : toScreen(port ? 540 : 1450, port ? 600 : 520);
      for (const p of b.parts) { const d = p.v * easeOut(lt * 1.4) * .55 * S, x = bx + Math.cos(p.a) * d * 1.7, y = by + Math.sin(p.a) * d + lt * lt * 120 * S; sp.globalAlpha = 1 - lt; sp.fillStyle = p.c; star4(x, y, p.s * (1 - lt * .5) * Math.max(S, .5), p.rot + lt * 4); }
    }
    sp.globalAlpha = 1;
    // character
    const k = t - T.pop, up = spring(k * .85, 10, 5.5), cy = (1 - up) * 640;
    const squash = k > 0 ? 1 + Math.sin(clamp(k / 1.2) * Math.PI * 3) * .07 * (1 - clamp(k / 1.2)) : 1;
    const ex = easeInOut((t - T.point) / .6);
    ch.style.transform = `translate(${ex * -40}px, ${cy}px) rotate(${Math.sin(t * 2.2) * 1.5 + ex * 6}deg) scale(${1 / squash}, ${squash})`;
    const wv = clamp((t - T.waveIn) / .25) * (1 - clamp((t - T.waveOut) / .4));
    arm.setAttribute('transform', `rotate(${(8 + Math.sin((t - T.waveIn) * 10.5) * 18) * wv + 48 * ex} 335 420)`);
    head.setAttribute('transform', `rotate(${Math.sin(t * 2.6) * 4} 215 330)`);
    const bl = T.blink.some((b) => Math.abs(t - b) < .08) ? .12 : 1;
    eyeL.setAttribute('ry', 12 * bl); eyeR.setAttribute('ry', 12 * bl);
    const wk = t > T.wink[0] && t < T.wink[1]; eyeR.style.opacity = wk ? 0 : 1; wink.style.opacity = wk ? 1 : 0;
    // bubble + typing
    const bk = t - T.bubble, bs = spring(bk, 13, 6.5);
    bubble.style.transform = `scale(${Math.max(0, bs)}) rotate(${(1 - clamp(bk * 2.5)) * -6}deg)`; bubble.style.opacity = clamp(bk * 5);
    const n = Math.round(clamp((t - T.typeIn) / (T.typeOut - T.typeIn)) * LINE.length), txt = LINE.slice(0, n);
    l2.innerHTML = (txt.replace(T.bold, '<b>$1</b>') || '&nbsp;') + (n < LINE.length && t > T.typeIn ? '<span style="color:#6a4cf0">|</span>' : '');
    const c = clamp((t - T.come) / .4); come.style.opacity = c; come.style.transform = `translateX(${(1 - easeOut(c)) * -30 + Math.sin(t * 6) * 6 * c}px)`;
    // iris
    const rk = easeInOut((t - T.reveal) / T.revealDur);
    const [cx, cyS] = toScreen(SW / 2, port ? 1350 : 700), R = rk * Math.hypot(W, H) * 1.05;
    const m = rk > 0 ? `radial-gradient(circle at ${cx}px ${cyS}px, transparent ${R}px, #000 ${R + 1}px)` : 'none';
    root.style.webkitMaskImage = m; root.style.maskImage = m;
    ring.style.left = cx + 'px'; ring.style.top = cyS + 'px'; ring.style.width = ring.style.height = 2 * R + 'px'; ring.style.opacity = rk > 0 && rk < 1 ? 1 - rk * .7 : 0;
    $('.intro-skip').style.opacity = 1 - clamp((t - T.reveal) / .3);
  }

  // ---------------------------------------------------------------- run
  let done = false, raf = 0;
  function finish() {
    if (done) return; done = true; cancelAnimationFrame(raf);
    store.set('kw-intro-seen', '1');
    root.classList.add('bye'); ring.style.opacity = 0;
    document.body.classList.remove('intro-on');
    setTimeout(() => { root.remove(); ring.remove(); style.remove(); }, 500); window.removeEventListener('resize', layout);
    resolveDone();
  }
  window.__intro = { render, finish };
  render(0);
  window.__intro.version = version;
  root.addEventListener('click', finish);
  document.addEventListener('keydown', function k(e) { if (!done) { finish(); } document.removeEventListener('keydown', k); });
  const start = () => { const t0 = performance.now(); (function loop() { const t = (performance.now() - t0) / 1000; if (t >= T.end) { finish(); return; } render(t); raf = requestAnimationFrame(loop); })(); };
  // wait briefly for the fonts so the first letters are not drawn in a fallback face
  Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise((r) => setTimeout(r, 900))]).then(start);
  return done$;
}
window.KWIntro = KWIntro;
