// v117 (+v118 gọn lại): Bảng tri ân ở Knoworld City — lời nhắn sinh viên được thầy ghim trong Phòng Lưu Bút.
// Ai vào Knoworld City cũng thấy (sinh viên, khách). Chỉ đọc view ws_feedback_wall: lời nhắn + năm học + số tim.
// v118: thanh nhỏ ở giữa đáy (trên thanh Levels) để không đè bảng Today's Schedule (trái) và bảng thông báo (phải).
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
  let dead = false, WALL = [], YEARS = [], list = [], i = 0, topic = 'all', year = 'all', t0 = 0, raf = 0;
  let mine = new Set();
  try { mine = new Set(JSON.parse(localStorage.getItem(LS) || '[]')); } catch (e) { /* ignore */ }
  const el = document.createElement('section');
  el.className = 'kwc-thanks kwc-panel kwc-ui';
  el.hidden = true;
  el.setAttribute('aria-label', 'Bảng tri ân — lời nhắn của sinh viên');
  el.innerHTML = `
    <div class="top">
      <span class="ttl"><span class="h">♥</span>Bảng tri ân <b data-t="count">0</b></span>
      <span class="acts">
        <button type="button" class="ic" data-t="prev" aria-label="Câu trước">‹</button>
        <button type="button" class="ic" data-t="next" aria-label="Câu sau">›</button>
        <button type="button" class="heart" data-t="heart" aria-pressed="false" aria-label="Thả tim">♥ <span data-t="hearts">0</span></button>
        <button type="button" class="ic" data-t="more" aria-expanded="false" aria-label="Lọc theo năm và chủ đề">⋯</button>
      </span>
    </div>
    <p class="msg" data-t="msg" aria-live="polite"></p>
    <div class="who"><span data-t="who"></span><i class="prog" aria-hidden="true"><b data-t="prog"></b></i></div>
    <div class="flt" data-t="flt" hidden>
      <div class="seg" role="group" aria-label="Chủ đề" data-t="topic">
        <button type="button" data-k="all" class="on">Tất cả</button><button type="button" data-k="vui">😄 Vui</button><button type="button" data-k="tantam">💛 Tận tâm</button><button type="button" data-k="dehieu">💡 Dễ hiểu</button>
      </div>
      <div class="yrs" role="group" aria-label="Năm học" data-t="years"></div>
    </div>`;
  root.appendChild(el);
  const q = (k) => el.querySelector(`[data-t="${k}"]`);

  const pool = () => WALL.filter((w) => (year === 'all' || w.year === year) && (topic === 'all' || THEME[topic].some((s) => slang(w.message).includes(s))));
  function refresh() { list = pool(); i = 0; q('count').textContent = WALL.length; show(true); }
  function show(instant) {
    const w = list.length ? list[i % list.length] : null, m = q('msg');
    const put = () => {
      if (dead) return;
      m.textContent = w ? w.message : 'Chưa có lời nhắn cho lựa chọn này.';
      q('who').textContent = w ? `— một bạn sinh viên${w.year ? ' · ' + w.year : ''}${list.length > 1 ? ` · ${(i % list.length) + 1}/${list.length}` : ''}` : '';
      const on = !!w && mine.has(w.id);
      q('hearts').textContent = w ? (w.hearts || 0) : 0;
      q('heart').classList.toggle('on', on); q('heart').setAttribute('aria-pressed', on); q('heart').disabled = !w;
      m.classList.remove('out');
    };
    if (instant) put(); else { m.classList.add('out'); setTimeout(put, 280); }
    t0 = performance.now();
  }
  const step = (d) => { if (list.length) { i = (i + d + list.length) % list.length; show(); } };

  q('prev').addEventListener('click', () => step(-1));
  q('next').addEventListener('click', () => step(1));
  q('more').addEventListener('click', (e) => { const f = q('flt'); f.hidden = !f.hidden; e.currentTarget.setAttribute('aria-expanded', !f.hidden); e.currentTarget.classList.toggle('on', !f.hidden); });
  q('topic').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (!b) return; topic = b.dataset.k; q('topic').querySelectorAll('[data-k]').forEach((x) => x.classList.toggle('on', x === b)); refresh(); });
  q('years').addEventListener('click', (e) => { const b = e.target.closest('[data-y]'); if (!b) return; year = b.dataset.y; q('years').querySelectorAll('[data-y]').forEach((x) => x.classList.toggle('on', x === b)); refresh(); });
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
    const hold = el.matches(':hover') || el.contains(document.activeElement);
    const p = Math.min(1, (t - t0) / DUR);
    if (hold) t0 = t - p * DUR; // dừng khi đang đọc / đang bấm
    else if (p >= 1 && list.length > 1) step(1);
    q('prog').style.width = p * 100 + '%';
    raf = requestAnimationFrame(loop);
  }

  loadWall(80).then((rows) => {
    if (dead || !rows.length) return;
    WALL = rows.map((r) => ({ id: r.id, message: String(r.message || '').trim(), year: r.year || '', hearts: r.hearts || 0 })).filter((w) => w.message);
    if (!WALL.length) return;
    for (let k = WALL.length - 1; k > 0; k--) { const j = (Math.random() * (k + 1)) | 0; [WALL[k], WALL[j]] = [WALL[j], WALL[k]]; }
    YEARS = [...new Set(WALL.map((w) => w.year).filter(Boolean))].sort();
    q('years').innerHTML = YEARS.length > 1 ? '<button type="button" data-y="all" class="on">Mọi năm</button>' + YEARS.map((y) => `<button type="button" data-y="${esc(y)}">${esc(y.slice(2, 4))}–${esc(y.slice(-2))}</button>`).join('') : '';
    el.hidden = false;
    refresh(); raf = requestAnimationFrame(loop);
  }).catch(() => {});

  return { destroy() { dead = true; cancelAnimationFrame(raf); el.remove(); } };
}
