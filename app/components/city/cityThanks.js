// v117: Bảng tri ân ở Knoworld City — lời nhắn sinh viên được thầy ghim trong Phòng Lưu Bút (WorkStation).
// Chỉ đọc view ws_feedback_wall (lời nhắn + năm học + số tim), không có tên, lớp, trường. Chưa có câu ghim thì không hiện.
import { loadWall, heartWall } from '@/lib/workstation/luubut';

const THEME = {
  vui: ['vui', 'dui', 'zui', 'thoải mái', 'hứng khởi', 'rap', 'cười', 'chơi', 'thân thiện', 'dễ thương', 'năng lượng', 'hài hước', 'gần gũi'],
  tantam: ['nhiệt tình', 'nhiệt huyết', 'tận tâm', 'tận tình', 'tâm huyết', 'giải đáp', 'góp ý', 'quan tâm', 'hỗ trợ', 'có tâm', 'kĩ', 'kỹ'],
  dehieu: ['dễ hiểu', 'dễ tiếp thu', 'lôi cuốn', 'thu hút', 'kiến thức', 'case', 'thực tế', 'bổ ích', 'truyền đạt'],
};
const slang = (s) => String(s || '').toLowerCase().normalize('NFC').replace(/(\p{L})\1+/gu, '$1');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = 'kwc_thanks_hearts_v1';
const DUR = 7000;

export function createCityThanks(root) {
  let dead = false, WALL = [], YEARS = [], list = [], i = 0, topic = 'all', yIdx = 0, auto = true, t0 = 0, raf = 0;
  let mine = new Set();
  try { mine = new Set(JSON.parse(localStorage.getItem(LS) || '[]')); } catch (e) { /* ignore */ }
  const el = document.createElement('section');
  el.className = 'kwc-thanks kwc-panel kwc-ui';
  el.hidden = true;
  el.setAttribute('aria-label', 'Bảng tri ân — lời nhắn của sinh viên');
  el.innerHTML = `
    <button type="button" class="head" data-t="head" aria-expanded="true">
      <span class="n"><span data-t="count">0</span><small>lời cảm ơn</small></span>
      <span class="badge"><span class="h">♥</span>Bảng tri ân<span class="chev" aria-hidden="true"> ▾</span></span>
    </button>
    <div class="ph" data-t="phase"></div>
    <div class="ctl">
      <div class="note">
        <div class="msg" data-t="msg" aria-live="polite"></div>
        <div class="foot"><span class="who" data-t="who"></span><button type="button" class="heart" data-t="heart" aria-pressed="false" aria-label="Thả tim">♥ <span data-t="hearts">0</span></button></div>
      </div>
      <div class="prog" aria-hidden="true"><b data-t="prog"></b></div>
      <input type="range" data-t="year" min="0" max="1" step="1" value="1" aria-label="Năm học">
      <div class="ticks" data-t="ticks" aria-hidden="true"></div>
      <div class="row"><button type="button" data-t="auto" class="on">Tự chạy</button><button type="button" data-t="next">Câu khác ›</button></div>
      <span class="lbl-sm">Sinh viên nhớ thầy vì</span>
      <div class="seg seg4" role="group" aria-label="Chủ đề" data-t="topic">
        <button type="button" data-k="all" class="on">✨ Tất cả</button>
        <button type="button" data-k="vui">😄 Lớp vui</button>
        <button type="button" data-k="tantam">💛 Tận tâm</button>
        <button type="button" data-k="dehieu">💡 Dễ hiểu</button>
      </div>
    </div>`;
  root.appendChild(el);
  const q = (k) => el.querySelector(`[data-t="${k}"]`);
  const small = () => window.innerWidth <= 640;
  if (small()) q('head').setAttribute('aria-expanded', 'false'); else el.classList.add('open');

  function pool() {
    return WALL.filter((w) => (yIdx >= YEARS.length || w.year === YEARS[yIdx]) && (topic === 'all' || THEME[topic].some((s) => slang(w.message).includes(s))));
  }
  function refresh() {
    list = pool(); i = 0;
    q('count').textContent = WALL.length;
    q('phase').innerHTML = `Từ sinh viên · <em>${yIdx >= YEARS.length ? (YEARS.length ? YEARS[0].slice(0, 4) + ' → nay' : '') : 'Năm học ' + esc(YEARS[yIdx])}</em> · ${list.length} câu`;
    show(true);
  }
  function show(instant) {
    const w = list.length ? list[i % list.length] : null, m = q('msg');
    const put = () => {
      if (dead) return;
      m.textContent = w ? w.message : 'Chưa có lời nhắn nào cho lựa chọn này.';
      q('who').textContent = w ? `— một bạn sinh viên${w.year ? ' · ' + w.year : ''}` : '';
      const on = !!w && mine.has(w.id);
      q('hearts').textContent = w ? (w.hearts || 0) : 0;
      q('heart').classList.toggle('on', on); q('heart').setAttribute('aria-pressed', on); q('heart').disabled = !w;
      m.classList.remove('out');
    };
    if (instant) put(); else { m.classList.add('out'); setTimeout(put, 300); }
    t0 = performance.now();
  }
  const next = () => { if (list.length) { i = (i + 1) % list.length; show(); } };

  q('next').addEventListener('click', next);
  q('auto').addEventListener('click', (e) => { auto = !auto; e.currentTarget.classList.toggle('on', auto); t0 = performance.now(); });
  q('year').addEventListener('input', (e) => { yIdx = +e.target.value; refresh(); });
  q('topic').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; topic = b.dataset.k; q('topic').querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x === b)); refresh(); });
  q('head').addEventListener('click', () => { if (!small()) return; const o = el.classList.toggle('open'); q('head').setAttribute('aria-expanded', o); });
  q('heart').addEventListener('click', async (e) => {
    const w = list[i % list.length]; if (!w) return;
    const on = !mine.has(w.id), btn = e.currentTarget;
    if (on) { mine.add(w.id); w.hearts = (w.hearts || 0) + 1; const p = document.createElement('span'); p.className = 'pop'; p.textContent = '♥'; btn.appendChild(p); setTimeout(() => p.remove(), 900); }
    else { mine.delete(w.id); w.hearts = Math.max(0, (w.hearts || 0) - 1); }
    try { localStorage.setItem(LS, JSON.stringify([...mine])); } catch (err) { /* ignore */ }
    show(true);
    const n = await heartWall(w.id, on ? 1 : -1); if (n != null && !dead) { w.hearts = n; show(true); }
  });

  function loop(t) {
    if (dead) return;
    const p = Math.min(1, (t - t0) / DUR);
    q('prog').style.width = (auto && !el.matches(':hover') ? p * 100 : 0) + '%';
    if (el.matches(':hover')) t0 = t - p * DUR; // dừng khi rê chuột vào để đọc
    else if (auto && p >= 1 && list.length > 1) next();
    raf = requestAnimationFrame(loop);
  }

  loadWall(80).then((rows) => {
    if (dead || !rows.length) return;
    WALL = rows.map((r) => ({ id: r.id, message: String(r.message || '').trim(), year: r.year || '', hearts: r.hearts || 0 })).filter((w) => w.message);
    if (!WALL.length) return;
    for (let k = WALL.length - 1; k > 0; k--) { const j = (Math.random() * (k + 1)) | 0; [WALL[k], WALL[j]] = [WALL[j], WALL[k]]; }
    YEARS = [...new Set(WALL.map((w) => w.year).filter(Boolean))].sort();
    yIdx = YEARS.length;
    const r = q('year'); r.max = YEARS.length; r.value = YEARS.length; r.hidden = YEARS.length < 2; q('ticks').hidden = YEARS.length < 2;
    q('ticks').innerHTML = YEARS.map((y) => `<span>${esc(y.slice(2, 4))}–${esc(y.slice(-2))}</span>`).join('') + '<span>Tất cả</span>';
    el.hidden = false;
    refresh(); raf = requestAnimationFrame(loop);
  }).catch(() => {});

  return { destroy() { dead = true; cancelAnimationFrame(raf); el.remove(); } };
}
