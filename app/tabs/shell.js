// v121: Thanh tab cho Knoworld khi cài thành app trên máy tính (giống File Explorer).
// Trang /tabs là "vỏ": thanh tab nằm trên thanh tiêu đề (Window Controls Overlay), mỗi tab là một
// iframe cùng nguồn chạy trang Knoworld bình thường. Đổi tab không tải lại, không mất chỗ đang làm.
// Tiết kiệm máy:
//   • tab ẩn được tạm dừng hoạt cảnh (requestAnimationFrame bị giữ lại — xem TABS_BOOT trong app/layout.js)
//   • tab để yên lâu thì "ngủ": gỡ khỏi bộ nhớ, bấm lại thì mở lại đúng địa chỉ (cả #phòng của WorkStation)
//   • chỉ giữ tối đa N khu 3D cùng lúc (mặc định 2)
//   • mở lại app thì chỉ tải tab đang xem, các tab khác tải khi bấm vào
// Không cho ngủ: trang soạn/nhập liệu (admin, upload, tòa soạn…), màn chiếu Creative, và các phòng
// WorkStation đang mở (Hội Đồng, Ra Đề…) để không mất việc đang làm dở.

const KEY = 'kw-tabs-v1';
const SKEY = 'kw-tabs-settings';
const HINTK = 'kw-tabs-hint';
const DEF = { sleepMin: 15, max3d: 2 };

const WS_ROOMS = {
  bank: ['Xưởng Ra Đề', 'edit_document'],
  print: ['Xưởng In Phiếu', 'print'],
  grade: ['Phòng Chấm Thi', 'fact_check'],
  report: ['Kho Điểm', 'leaderboard'],
  archive: ['Kho Chứa Đề', 'inventory_2'],
  council: ['Phòng Hội Đồng', 'gavel'],
  yearbook: ['Phòng Lưu Bút', 'favorite'],
  giaovu: ['Phòng Giáo Vụ', 'how_to_reg'],
};

// [đường dẫn, tên, biểu tượng Material Symbols, màu]
const LABELS = [
  ['/workstation', 'WorkStation', 'apartment', '#ffb547'],
  ['/vien', 'Viện Nghiên Cứu', 'science', '#7fd0c8'],
  ['/creative/host', 'Màn chiếu Creative', 'cast', '#ff9ec7'],
  ['/diem-danh', 'Điểm danh', 'how_to_reg', '#9fe870'],
  ['/creative', 'Creative City', 'palette', '#ff9ec7'],
  ['/characters', 'My Characters', 'face', '#c6bfff'],
  ['/dashboard', 'Dashboard', 'monitoring', '#4fe0a0'],
  ['/knowledge-hub', 'Knowledge Hub', 'hub', '#7ee8ff'],
  ['/magazine/toa-soan', 'Tòa soạn', 'edit_note', '#ffd27a'],
  ['/magazine', 'Góc Nhìn', 'auto_stories', '#ffd27a'],
  ['/medisland', 'Medisland', 'campaign', '#ff8a5c'],
  ['/metro/gram', 'MetroGram', 'subway', '#ff5fd2'],
  ['/metro/ads', 'Metro Ad Wall', 'subway', '#ff5fd2'],
  ['/metro', 'Metro', 'subway', '#ff5fd2'],
  ['/temple', 'Chùa', 'temple_buddhist', '#ffcf5a'],
  ['/home', 'My Home', 'cottage', '#ffb3a7'],
  ['/island', "Thinh's Island", 'beach_access', '#5ee0c0'],
  ['/aquarium', 'Aquarium', 'set_meal', '#5ec8ff'],
  ['/party', 'Party Islands', 'celebration', '#ff9ec7'],
  ['/games', 'Game Island', 'sports_esports', '#a6ff7a'],
  ['/videos', 'Video case', 'smart_display', '#ff6b7a'],
  ['/images', 'Image case', 'photo_library', '#7ee8ff'],
  ['/news', 'Bảng tin', 'newspaper', '#c6bfff'],
  ['/discussion', 'Thảo luận', 'forum', '#c6bfff'],
  ['/research', 'Research', 'science', '#7ee8ff'],
  ['/journey', 'Journey', 'route', '#c6bfff'],
  ['/profile', 'Hồ sơ', 'person', '#c6bfff'],
  ['/students', 'Sinh viên', 'groups', '#c6bfff'],
  ['/search', 'Tìm kiếm', 'search', '#c6bfff'],
  ['/admin', 'Admin', 'admin_panel_settings', '#ff6b7a'],
  ['/login', 'Đăng nhập', 'login', '#c6bfff'],
  ['/upload', 'Upload', 'upload', '#c6bfff'],
];

const HOME_GROUPS = [
  ['Thành phố', [['/', 'Knoworld City', 'location_city', '#a99bff', 'Thành phố 3D chính'],
    ['/creative', 'Creative City', 'palette', '#ff9ec7', 'Xưởng Vẽ, Tiên Đoán, Aquarium'],
    ['/workstation', 'WorkStation', 'apartment', '#ffb547', 'Khuôn viên làm việc'],
    ['/characters', 'My Characters', 'face', '#c6bfff', 'Tủ đồ 3D']]],
  ['WorkStation', [['/workstation#council', 'Phòng Hội Đồng', 'gavel', '#ffb547', 'Chấm thuyết trình'],
    ['/workstation#archive', 'Kho Chứa Đề', 'inventory_2', '#7ee8ff', 'Đề đã xuất'],
    ['/workstation#bank', 'Xưởng Ra Đề', 'edit_document', '#7ee8ff', 'Ngân hàng câu hỏi'],
    ['/workstation#grade', 'Phòng Chấm Thi', 'fact_check', '#5ee0a0', 'Chấm phiếu scan'],
    ['/workstation#report', 'Kho Điểm', 'leaderboard', '#c6bfff', 'Phổ điểm, Excel'],
    ['/workstation#yearbook', 'Phòng Lưu Bút', 'favorite', '#ff9ec7', 'Teaching Wrapped'],
    ['/workstation#giaovu', 'Phòng Giáo Vụ', 'how_to_reg', '#9fe870', 'Điểm danh']]],
  ['Học tập', [['/dashboard', 'Dashboard', 'monitoring', '#4fe0a0', 'Số liệu & người dùng'],
    ['/knowledge-hub', 'Knowledge Hub', 'hub', '#7ee8ff', 'Kho khái niệm'],
    ['/magazine', 'Góc Nhìn', 'auto_stories', '#ffd27a', 'E-Magazine'],
    ['/medisland', 'Medisland', 'campaign', '#ff8a5c', 'Mô phỏng ngân sách quảng cáo'],
    ['/metro/gram', 'MetroGram', 'subway', '#ff5fd2', 'Hook mạng xã hội'],
    ['/games', 'Game Island', 'sports_esports', '#a6ff7a', 'Bốc thứ tự thuyết trình']]],
];

const HEAVY = ['/creative', '/workstation', '/vien', '/characters', '/medisland', '/temple', '/home', '/island', '/metro', '/aquarium', '/party', '/games'];
const NO_SLEEP = ['/admin', '/upload', '/knowledge-hub/import', '/magazine/toa-soan', '/creative/host'];

const under = (p, pre) => p === pre || p.startsWith(pre + '/');
function parse(url) {
  try { const u = new URL(url || '/', location.origin); return { p: u.pathname.replace(/\/+$/, '') || '/', h: u.hash.slice(1), q: u.searchParams }; } catch (e) { return { p: '/', h: '', q: new URLSearchParams() }; }
}
export function info(url) {
  const { p, h, q } = parse(url);
  if (p === '/workstation' && WS_ROOMS[h]) return { title: WS_ROOMS[h][0], icon: WS_ROOMS[h][1], c: '#ffb547' };
  if (p === '/' && q.get('city') === 'creative') return { title: 'Creative City', icon: 'palette', c: '#ff9ec7' };
  if (p === '/') return { title: 'Knoworld City', icon: 'location_city', c: '#a99bff' };
  const m = LABELS.find(([pre]) => under(p, pre));
  if (m) return { title: m[1], icon: m[2], c: m[3] };
  return { title: p, icon: 'public', c: '#a99bff', unknown: true };
}
export function is3D(url) {
  const { p } = parse(url);
  if (p === '/') return true;
  if (under(p, '/creative/host')) return false;
  return HEAVY.some((pre) => under(p, pre));
}
export function noSleep(url) {
  const { p, h } = parse(url);
  if (p === '/workstation' && WS_ROOMS[h]) return true;
  return NO_SLEEP.some((pre) => under(p, pre));
}
function norm(url) {
  if (!url) return null;
  const { p } = parse(url);
  if (under(p, '/tabs')) return '/';
  try { const u = new URL(url, location.origin); if (u.origin !== location.origin) return null; return u.pathname + u.search + u.hash; } catch (e) { return null; }
}
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = {
  get(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } },
};
const ms = (name) => `<span class="material-symbols-outlined" aria-hidden="true">${name}</span>`;

export function initShell(root) {
  const S = { tabs: [], active: null, closed: [], seq: 1, primary: true, set: { ...DEF, ...(ls.get(SKEY) || {}) } };
  const offs = [];
  const on = (t, ev, fn, o) => { t.addEventListener(ev, fn, o); offs.push(() => t.removeEventListener(ev, fn, o)); };

  root.innerHTML = `
    <header class="kt-bar">
      <img class="kt-logo" src="/icon-192.png" alt="" width="20" height="20">
      <div class="kt-strip" role="tablist" aria-label="Các tab Knoworld"></div>
      <button type="button" class="kt-btn kt-plus" title="Tab mới (Ctrl+T)" aria-label="Tab mới">${ms('add')}</button>
      <div class="kt-drag"></div>
      <button type="button" class="kt-btn kt-more" title="Cài đặt thanh tab" aria-label="Cài đặt thanh tab">${ms('more_horiz')}</button>
    </header>
    <div class="kt-panes"></div>
    <div class="kt-toast" role="status" aria-live="polite"></div>`;
  const strip = root.querySelector('.kt-strip');
  const panes = root.querySelector('.kt-panes');
  const toastEl = root.querySelector('.kt-toast');
  const get = (id) => S.tabs.find((t) => t.id === id);
  const cur = () => get(S.active);

  /* ---------- toast ---------- */
  let toastT = 0;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600);
  }

  /* ---------- save ---------- */
  function save() {
    if (!S.primary) return;
    ls.set(KEY, { tabs: S.tabs.map((t) => ({ url: t.url })), active: Math.max(0, S.tabs.findIndex((t) => t.id === S.active)) });
  }

  /* ---------- tabs ---------- */
  function relabel(t, docTitle) {
    if (!t.url) { t.title = 'Tab mới'; t.icon = 'add'; t.c = '#9aa4c6'; return; }
    const i = info(t.url);
    t.title = (i.unknown && docTitle && !/Explore knowledge/i.test(docTitle)) ? docTitle.replace(/\s+[—-]\s+Knoworld$/, '') : i.title;
    t.icon = i.icon; t.c = i.c;
  }
  function mk(url) {
    const t = { id: 'k' + (S.seq++), url: norm(url), title: '', icon: '', c: '', frame: null, state: 'idle', last: Date.now(), scroll: 0, pane: document.createElement('div') };
    t.pane.className = 'kt-pane';
    t.pane.setAttribute('role', 'tabpanel');
    panes.appendChild(t.pane);
    relabel(t);
    if (!t.url) { t.state = 'home'; buildHome(t); }
    return t;
  }
  function applyPause(t) {
    if (!t.frame) return;
    try { const w = t.frame.contentWindow; if (w && w.__kwSetPaused) w.__kwSetPaused(t.id !== S.active); } catch (e) { /* ignore */ }
  }
  function sync(t) {
    if (!t.frame) return false;
    let url = t.url, title = '';
    try { const w = t.frame.contentWindow; url = w.location.pathname + w.location.search + w.location.hash; title = w.document.title; } catch (e) { return false; }
    if (url === 'about:blank' || !url) return false;
    const before = t.url + '|' + t.title;
    t.url = norm(url) || t.url; relabel(t, title);
    if (t.frame) t.frame.title = t.title;
    return before !== t.url + '|' + t.title;
  }
  function load(t) {
    if (!t.url || t.frame) return;
    t.pane.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'kt-loading';
    const f = document.createElement('iframe');
    f.className = 'kt-frame';
    f.title = t.title;
    f.setAttribute('allow', 'clipboard-read; clipboard-write; fullscreen; camera; microphone; geolocation; screen-wake-lock; web-share; autoplay');
    f.allowFullscreen = true;
    f.src = t.url;
    t.frame = f; t.state = 'loading';
    f.addEventListener('load', () => {
      if (t.frame !== f) return;
      t.state = 'live'; bar.remove(); applyPause(t);
      if (t.scroll) { const y = t.scroll; t.scroll = 0; setTimeout(() => { try { f.contentWindow.scrollTo(0, y); } catch (e) { /* ignore */ } }, 500); }
      sync(t);
      if (t.id === S.active) document.title = t.title + ' — Knoworld';
      render(); save();
    });
    t.pane.append(bar, f);
  }
  function sleep(t) {
    if (!t.frame || t.id === S.active) return;
    try { sync(t); t.scroll = t.frame.contentWindow.scrollY || 0; } catch (e) { /* ignore */ }
    t.frame.remove(); t.frame = null; t.state = 'sleep';
    t.pane.innerHTML = '';
  }
  function enforce3D() {
    const a = cur();
    const live = S.tabs.filter((t) => t.frame && t.id !== S.active && is3D(t.url) && !noSleep(t.url)).sort((x, y) => x.last - y.last);
    let n = live.length + (a && a.url && is3D(a.url) && !noSleep(a.url) ? 1 : 0);
    while (n > S.set.max3d && live.length) { sleep(live.shift()); n -= 1; }
  }
  function activate(id) {
    const t = get(id); if (!t) return;
    const now = Date.now();
    const prev = cur(); if (prev && prev.id !== id) prev.last = now;
    S.active = id; t.last = now;
    S.tabs.forEach((x) => { x.pane.classList.toggle('on', x.id === id); applyPause(x); });
    if (t.state === 'home') buildHome(t);
    if (t.url && !t.frame) load(t);
    enforce3D();
    document.title = t.title + ' — Knoworld';
    render(); save();
    const el = strip.querySelector(`[data-id="${id}"]`);
    if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (t.frame) setTimeout(() => { try { if (S.active === id && !menu) t.frame.focus(); } catch (e) { /* ignore */ } }, 0);
  }
  function openTab(url, { activate: act = true, after = null } = {}) {
    const t = mk(url);
    const i = after ? S.tabs.findIndex((x) => x.id === after) : -1;
    if (i >= 0) {
      // như trình duyệt: các tab mở nền từ cùng một tab xếp nối tiếp nhau
      let j = i + 1;
      while (j < S.tabs.length && S.tabs[j].opener === after) j += 1;
      t.opener = after;
      S.tabs.splice(j, 0, t);
    } else S.tabs.push(t);
    if (act) activate(t.id); else { render(); save(); }
    return t;
  }
  function navigateTab(t, url) {
    if (t.frame) { t.frame.remove(); t.frame = null; }
    t.url = norm(url); t.state = 'idle'; t.pane.innerHTML = ''; relabel(t);
    activate(t.id);
  }
  function closeTab(id) {
    const i = S.tabs.findIndex((t) => t.id === id); if (i < 0) return;
    const t = S.tabs[i];
    if (t.frame) sync(t);
    if (t.url) S.closed.push({ url: t.url, title: t.title, index: i });
    if (S.closed.length > 20) S.closed.shift();
    if (t.frame) t.frame.remove();
    t.pane.remove();
    S.tabs.splice(i, 1);
    S.tabs.forEach((x) => { if (x.opener === id) x.opener = null; });
    if (!S.tabs.length) { openTab(null); return; }
    if (S.active === id) activate((S.tabs[i] || S.tabs[i - 1]).id); else { render(); save(); }
  }
  function reopen() {
    const c = S.closed.pop();
    if (!c) { toast('Không còn tab nào vừa đóng'); return; }
    const t = mk(c.url);
    S.tabs.splice(Math.min(c.index, S.tabs.length), 0, t);
    activate(t.id);
  }
  function cycle(d) {
    const i = S.tabs.findIndex((t) => t.id === S.active);
    activate(S.tabs[(i + d + S.tabs.length) % S.tabs.length].id);
  }
  function handleKey(key, shift) {
    const k = (key || '').toLowerCase();
    if (k === 't' && shift) reopen();
    else if (k === 't') openTab(null);
    else if (k === 'w') closeTab(S.active);
    else if (key === 'Tab') cycle(shift ? -1 : 1);
    else if (key === 'PageDown') cycle(1);
    else if (key === 'PageUp') cycle(-1);
    else if (/^[1-9]$/.test(key)) { const n = key === '9' ? S.tabs.length - 1 : +key - 1; if (S.tabs[n]) activate(S.tabs[n].id); }
  }

  /* ---------- tab mới (bảng chọn khu) ---------- */
  function buildHome(t) {
    const recent = S.closed.slice(-5).reverse();
    t.pane.innerHTML = `<div class="kt-home"><div class="kt-home-in">
      <span class="kt-sec">Tab mới</span>
      <h1>Mở khu nào?</h1>
      <p class="kt-sub">Bấm để mở ở tab này · <b>Ctrl+click</b> hoặc chuột giữa để mở thêm tab phía sau.</p>
      ${HOME_GROUPS.map(([g, items]) => `<span class="kt-sec">${esc(g)}</span><div class="kt-grid">${items.map(([u, n, ic, c, d]) => `<button type="button" class="kt-card" data-url="${esc(u)}" style="--c:${c}"><span class="kt-ic">${ms(ic)}</span><span><b>${esc(n)}</b><small>${esc(d)}</small></span></button>`).join('')}</div>`).join('')}
      ${recent.length ? `<span class="kt-sec">Vừa đóng</span><div class="kt-recent">${recent.map((r) => { const i = info(r.url); return `<button type="button" class="kt-chip" data-url="${esc(r.url)}" style="--c:${i.c}">${ms(i.icon)}${esc(r.title)}</button>`; }).join('')}</div>` : ''}
    </div></div>`;
  }
  const homeOpen = (e) => {
    const b = e.target.closest('.kt-home [data-url]'); if (!b) return;
    const pane = e.target.closest('.kt-pane'); const t = S.tabs.find((x) => x.pane === pane); if (!t) return;
    if (e.type === 'auxclick' && e.button !== 1) return;
    e.preventDefault();
    if (e.ctrlKey || e.metaKey || e.button === 1) { openTab(b.dataset.url, { activate: false, after: t.id }); toast('Đã mở “' + info(b.dataset.url).title + '” ở tab mới'); }
    else navigateTab(t, b.dataset.url);
  };
  on(panes, 'click', homeOpen);
  on(panes, 'auxclick', homeOpen);
  on(panes, 'mousedown', (e) => { if (e.button === 1 && e.target.closest('.kt-home [data-url]')) e.preventDefault(); });

  /* ---------- thanh tab ---------- */
  let drag = null;
  function render() {
    const frag = document.createDocumentFragment();
    S.tabs.forEach((t) => {
      const el = document.createElement('div');
      el.className = 'kt-tab' + (t.id === S.active ? ' on' : '') + (t.state === 'sleep' || (t.url && !t.frame && t.id !== S.active) ? ' zz' : '') + (t.state === 'loading' ? ' busy' : '') + (drag && drag.moved && drag.id === t.id ? ' dragging' : '');
      el.dataset.id = t.id;
      el.setAttribute('role', 'tab');
      el.setAttribute('aria-selected', t.id === S.active ? 'true' : 'false');
      el.tabIndex = t.id === S.active ? 0 : -1;
      el.style.setProperty('--c', t.c);
      const zz = t.state === 'sleep' ? ' · đang ngủ để nhẹ máy, bấm để mở lại' : '';
      el.title = t.title + zz;
      el.innerHTML = `<span class="kt-ic">${ms(t.icon)}</span><span class="kt-t"></span><button type="button" class="kt-x" aria-label="Đóng tab" title="Đóng (Ctrl+W)">${ms('close')}</button>`;
      el.querySelector('.kt-t').textContent = t.title;
      frag.appendChild(el);
    });
    strip.replaceChildren(frag);
  }
  on(strip, 'pointerdown', (e) => {
    const el = e.target.closest('.kt-tab'); if (!el || e.target.closest('.kt-x')) return;
    if (e.button === 1) { e.preventDefault(); return; }
    if (e.button !== 0) return;
    closeMenu();
    activate(el.dataset.id);
    drag = { id: el.dataset.id, x: e.clientX, moved: false };
    try { strip.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  on(strip, 'pointermove', (e) => {
    if (!drag) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x) < 6) return;
    drag.moved = true;
    const r = strip.getBoundingClientRect();
    const x = Math.min(Math.max(e.clientX, r.left + 2), r.right - 2);
    if (e.clientX < r.left + 30) strip.scrollLeft -= 12; else if (e.clientX > r.right - 30) strip.scrollLeft += 12;
    const over = document.elementsFromPoint(x, r.top + r.height / 2).find((n) => n.classList && n.classList.contains('kt-tab'));
    if (over && over.dataset.id !== drag.id) {
      const from = S.tabs.findIndex((t) => t.id === drag.id), to = S.tabs.findIndex((t) => t.id === over.dataset.id);
      const [t] = S.tabs.splice(from, 1); S.tabs.splice(to, 0, t); t.opener = null;
      render();
    } else if (!strip.querySelector('.dragging')) render();
  });
  const endDrag = () => { if (!drag) return; const moved = drag.moved; drag = null; if (moved) { render(); save(); } };
  on(strip, 'pointerup', endDrag);
  on(strip, 'pointercancel', endDrag);
  on(strip, 'click', (e) => { const x = e.target.closest('.kt-x'); if (x) { e.stopPropagation(); closeTab(x.closest('.kt-tab').dataset.id); } });
  on(strip, 'auxclick', (e) => { const el = e.target.closest('.kt-tab'); if (el && e.button === 1) { e.preventDefault(); closeTab(el.dataset.id); } });
  on(strip, 'mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
  on(strip, 'wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) strip.scrollLeft += e.deltaY; }, { passive: true });
  on(strip, 'keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    cycle(e.key === 'ArrowRight' ? 1 : -1);
    const el = strip.querySelector(`[data-id="${S.active}"]`); if (el) el.focus();
  });
  on(root.querySelector('.kt-plus'), 'click', () => openTab(null));
  on(root.querySelector('.kt-drag'), 'dblclick', () => openTab(null));

  /* ---------- menu (chuột phải trên tab, nút ⋯) ---------- */
  let menu = null;
  function closeMenu() { if (menu) { menu.remove(); menu = null; } }
  function showMenu(x, y, items) {
    closeMenu();
    menu = document.createElement('div');
    menu.className = 'kt-menu'; menu.setAttribute('role', 'menu');
    items.forEach((it) => {
      if (it === '-') { menu.appendChild(document.createElement('hr')); return; }
      if (it.head) { const h = document.createElement('div'); h.className = 'kt-mhead'; h.textContent = it.head; menu.appendChild(h); return; }
      if (it.opts) {
        const row = document.createElement('div'); row.className = 'kt-seg';
        it.opts.forEach(([v, label]) => {
          const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
          if (v === it.value) b.className = 'on';
          b.onclick = () => { it.pick(v); closeMenu(); };
          row.appendChild(b);
        });
        menu.appendChild(row); return;
      }
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem');
      b.innerHTML = `<span>${esc(it.label)}</span><kbd>${esc(it.kbd || '')}</kbd>`;
      if (it.disabled) b.disabled = true;
      b.onclick = () => { closeMenu(); it.run(); };
      menu.appendChild(b);
    });
    root.appendChild(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
    menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + 'px';
  }
  on(strip, 'contextmenu', (e) => {
    const el = e.target.closest('.kt-tab'); if (!el) return;
    e.preventDefault();
    const id = el.dataset.id, i = S.tabs.findIndex((t) => t.id === id), t = S.tabs[i];
    showMenu(e.clientX, e.clientY, [
      { label: 'Tab mới bên phải', run: () => { const n = mk(null); S.tabs.splice(i + 1, 0, n); activate(n.id); } },
      { label: 'Nhân bản tab', disabled: !t.url, run: () => { if (t.frame) sync(t); const n = mk(t.url); S.tabs.splice(i + 1, 0, n); activate(n.id); } },
      { label: 'Tải lại tab', disabled: !t.url, run: () => { if (t.frame) { try { t.frame.contentWindow.location.reload(); } catch (err) { /* ignore */ } } else activate(id); } },
      { label: 'Cho tab ngủ ngay', disabled: !t.frame || id === S.active, run: () => { sleep(t); render(); toast('Tab “' + t.title + '” đã ngủ'); } },
      '-',
      { label: 'Đóng tab', kbd: 'Ctrl+W', run: () => closeTab(id) },
      { label: 'Đóng các tab khác', disabled: S.tabs.length < 2, run: () => S.tabs.filter((x) => x.id !== id).map((x) => x.id).forEach(closeTab) },
      { label: 'Đóng các tab bên phải', disabled: i === S.tabs.length - 1, run: () => S.tabs.slice(i + 1).map((x) => x.id).forEach(closeTab) },
      '-',
      { label: 'Mở lại tab vừa đóng', kbd: 'Ctrl+Shift+T', disabled: !S.closed.length, run: reopen },
    ]);
  });
  on(root.querySelector('.kt-more'), 'click', (e) => {
    if (menu) { closeMenu(); return; }
    const r = e.currentTarget.getBoundingClientRect();
    const setv = (k, v) => { S.set[k] = v; ls.set(SKEY, S.set); if (k === 'max3d') enforce3D(); render(); toast('Đã lưu cài đặt thanh tab'); };
    showMenu(r.right - 280, r.bottom + 6, [
      { head: 'Cho tab nền ngủ sau' },
      { value: S.set.sleepMin, opts: [[5, '5 phút'], [15, '15 phút'], [30, '30 phút'], [60, '1 giờ'], [0, 'Không']], pick: (v) => setv('sleepMin', v) },
      { head: 'Số khu 3D giữ cùng lúc' },
      { value: S.set.max3d, opts: [[1, '1'], [2, '2'], [3, '3'], [4, '4']], pick: (v) => setv('max3d', v) },
      '-',
      { label: 'Cho các tab nền ngủ ngay', run: () => { let n = 0; S.tabs.forEach((t) => { if (t.frame && t.id !== S.active && !noSleep(t.url)) { sleep(t); n += 1; } }); render(); toast(n ? `Đã cho ${n} tab ngủ` : 'Không có tab nào để cho ngủ'); } },
      { label: 'Mở lại tab vừa đóng', kbd: 'Ctrl+Shift+T', disabled: !S.closed.length, run: reopen },
      '-',
      { label: 'Tắt thanh tab (về một trang như cũ)', run: () => { try { localStorage.setItem('kw-tabs-off', '1'); } catch (err) { /* ignore */ } const t = cur(); if (t && t.frame) sync(t); location.href = (t && t.url) || '/'; } },
    ]);
  });
  on(window, 'pointerdown', (e) => { if (menu && !menu.contains(e.target) && !e.target.closest('.kt-more')) closeMenu(); });
  on(window, 'blur', () => { setTimeout(() => { if (document.activeElement && document.activeElement.tagName === 'IFRAME') closeMenu(); }, 0); });
  on(window, 'keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const k = (e.key || '').toLowerCase();
    if (k === 't' || k === 'w' || e.key === 'Tab' || e.key === 'PageUp' || e.key === 'PageDown' || /^[1-9]$/.test(e.key)) { e.preventDefault(); handleKey(e.key, e.shiftKey); }
  });

  /* ---------- tin nhắn từ trang trong tab ---------- */
  on(window, 'message', (e) => {
    if (e.origin !== location.origin) return;
    const d = e.data; if (!d || typeof d !== 'object' || !d.kw) return;
    const src = S.tabs.find((t) => t.frame && t.frame.contentWindow === e.source);
    if (d.kw === 'open' && typeof d.url === 'string') {
      const t = openTab(d.url, { activate: !d.bg, after: src ? src.id : S.active });
      if (d.bg) toast('Đã mở “' + t.title + '” ở tab mới');
    } else if (d.kw === 'key') handleKey(d.key, d.shift);
    else if (d.kw === 'focus') closeMenu();
  });

  /* ---------- theo dõi địa chỉ / tên, cho tab ngủ ---------- */
  const poll = setInterval(() => {
    let changed = false;
    S.tabs.forEach((t) => { if (t.frame && t.state === 'live' && sync(t)) changed = true; });
    if (changed) { enforce3D(); const a = cur(); if (a) document.title = a.title + ' — Knoworld'; render(); save(); }
  }, 1000);
  const sweep = setInterval(() => {
    if (!S.set.sleepMin) return;
    const lim = S.set.sleepMin * 60e3, now = Date.now();
    let n = 0;
    S.tabs.forEach((t) => { if (t.frame && t.id !== S.active && now - t.last > lim && !noSleep(t.url)) { sleep(t); n += 1; } });
    if (n) render();
  }, 30e3);
  on(window, 'pagehide', () => { S.tabs.forEach((t) => { if (t.frame) sync(t); }); save(); });

  /* ---------- khởi động: khôi phục tab (chỉ cửa sổ đầu tiên) ---------- */
  const m = /open=([^&]*)/.exec(location.hash);
  let want = null;
  try { want = m ? norm(decodeURIComponent(m[1])) : null; } catch (e) { want = null; }
  try { history.replaceState(null, '', '/tabs'); } catch (e) { /* ignore */ }
  let bc = null, others = false;
  try { bc = new BroadcastChannel('kw-tabs'); } catch (e) { bc = null; }
  if (bc) {
    bc.onmessage = (e) => { if (e.data === 'ping') bc.postMessage('pong'); else if (e.data === 'pong') others = true; };
    bc.postMessage('ping');
  }
  const boot = setTimeout(() => {
    S.primary = !others;
    const saved = S.primary ? ls.get(KEY) : null;
    if (saved && Array.isArray(saved.tabs) && saved.tabs.length) {
      saved.tabs.forEach((x) => S.tabs.push(mk(x && x.url)));
      let act = S.tabs[Math.max(0, Math.min(+saved.active || 0, S.tabs.length - 1))];
      if (want && want !== '/') act = S.tabs.find((t) => t.url === want) || (() => { const t = mk(want); S.tabs.push(t); return t; })();
      activate(act.id);
      if (S.tabs.length > 1) toast(`Đã mở lại ${S.tabs.length} tab · các tab khác tải khi bấm vào`);
    } else {
      const t = mk(want || '/'); S.tabs.push(t); activate(t.id);
      if (!ls.get(HINTK)) { ls.set(HINTK, 1); setTimeout(() => toast('Mẹo: Ctrl+click vào link để mở ở tab mới · bấm + để thêm tab'), 1500); }
    }
  }, bc ? 160 : 0);

  return () => {
    clearTimeout(boot); clearInterval(poll); clearInterval(sweep); clearTimeout(toastT);
    offs.forEach((f) => f());
    if (bc) bc.close();
    closeMenu();
    root.innerHTML = '';
  };
}
