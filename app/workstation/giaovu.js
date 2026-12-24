// v122: Phòng Giáo Vụ — điểm danh theo lớp (dùng chung danh sách lớp với Phòng Hội Đồng: ws_gradebooks).
// JS thuần như council.js: mountGiaoVu(host, opts) dựng giao diện trong host, trả về { refresh, destroy }.
// Mỗi buổi: ô chính (cuối giờ / điểm danh chính: ✓ T ✗ P) + ô ★ đầu giờ (điểm cộng) nếu lớp bật "điểm danh 2 lần".
// Sinh viên xem ở /diem-danh (trang riêng, nhập MSSV + họ tên, không phải tài khoản Knoworld).
import { classStt } from '@/lib/workstation/stt'; // v133
import * as dd from '@/lib/workstation/diemdanh';
import * as hd from '@/lib/workstation/hoidong';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const { fmtD, wday, fx, SYM } = dd;

export function mountGiaoVu(host, opts = {}) {
  const toast = opts.toast || (() => {});
  const setSave = (t, err) => opts.setSave && opts.setSave(t, err);
  let dead = false, LIVE = false, MISSING = false, timer = null, tick = 0;
  const S = { gbs: [], dd: {}, gid: null, fs: '', ft: '', tab: 'grid', sel: 0, data: null, mm: {}, imp: false, push: false, proj: false, live: null, offset: 0, code: '', w: -1, impText: '', loading: false };
  try { const f = JSON.parse(localStorage.getItem('ws_gv_filter') || '{}'); S.fs = f.fs || ''; S.ft = f.ft || ''; S.gid = f.gid || null; } catch (e) { /* ignore */ }
  const saveFilter = () => { try { localStorage.setItem('ws_gv_filter', JSON.stringify({ fs: S.fs, ft: S.ft, gid: S.gid })); } catch (e) { /* ignore */ } };
  host.innerHTML = '<div class="gv-root"><p class="hint" style="padding:24px 0">Đang mở Phòng Giáo Vụ…</p></div><div class="gv-proj" hidden></div>';
  const root = host.querySelector('.gv-root'), projEl = host.querySelector('.gv-proj');
  const q = (sel) => host.querySelector(sel);

  /* ---------- dữ liệu ---------- */
  const gb = () => S.gbs.find((g) => g.id === S.gid) || null;
  const ddc = () => (S.gid ? S.dd[S.gid] : null);
  const opt = () => dd.optOf(ddc());
  const sess = () => (ddc() && ddc().sessions) || [];
  const studs = () => ((gb() && gb().students) || []).filter((s) => s && s.id);
  const cell = (sid, k) => (S.mm[sid] && S.mm[sid][k]) || { cg: null, dg: false };
  const schools = () => [...new Set(S.gbs.map((g) => (g.school || '').trim()).filter(Boolean))].sort();
  const terms = () => [...new Set(S.gbs.filter((g) => !S.fs || (g.school || '').trim() === S.fs).map((g) => (g.term || '').trim()).filter(Boolean))].sort().reverse();
  const shown = () => S.gbs.filter((g) => (!S.fs || (g.school || '').trim() === S.fs) && (!S.ft || (g.term || '').trim() === S.ft));
  const pendingLeaves = () => ((S.data && S.data.leaves) || []).filter((l) => l.status === 'new');
  const usedP = (sid, exceptK) => Object.entries(S.mm[sid] || {}).filter(([k, v]) => v.cg === 'P' && +k !== exceptK).length;
  const liveOpen = () => S.live && !S.live.closed && S.live.gid === S.gid;

  async function init() {
    if (!dd.ddReady()) { root.innerHTML = '<div class="gv-banner"><b>Chưa kết nối Supabase.</b> Phòng Giáo Vụ cần Supabase để sinh viên xem được điểm danh.</div>'; return; }
    try { const r = await dd.loadAdmin(); S.gbs = r.gradebooks; S.dd = r.dd; LIVE = true; MISSING = false; }
    catch (e) { MISSING = !!e.missing; root.innerHTML = `<div class="gv-banner">${MISSING ? '<b>Chưa chạy <code>supabase/migration_v122_diem_danh.sql</code>.</b> Mở Supabase → SQL Editor, dán file đó và bấm Run, rồi tải lại trang.' : esc(e.message)}</div>`; return; }
    if (dead) return;
    if (!S.gbs.find((g) => g.id === S.gid)) S.gid = (shown()[0] || S.gbs[0] || {}).id || null;
    await openClass(S.gid, true);
  }
  async function openClass(gid, first) {
    S.gid = gid; saveFilter(); S.data = null; S.mm = {}; S.push = false;
    if (gid && S.dd[gid]) {
      S.loading = true; render();
      try { S.data = await dd.loadClass(gid); S.mm = dd.markMap(S.data.marks); S.live = S.data.live ? { ...S.data.live } : null; staleLive(); }
      catch (e) { toast(e.message); }
      S.loading = false;
      S.sel = dd.curSession(sess());
    }
    if (!first || !dead) render();
  }

  function staleLive() { if (S.live && S.live.opened_at && Date.now() - new Date(S.live.opened_at).getTime() > 4 * 3600e3) S.live.closed = true; }
  /* ---------- lưu từng ô (gộp các lần bấm nhanh) ---------- */
  const pending = new Map();
  function queueMark(sid, k) {
    const key = sid + '|' + k; clearTimeout(pending.get(key)); setSave('Đang lưu…');
    pending.set(key, setTimeout(async () => {
      const c = cell(sid, k);
      try { await dd.setMark(S.gid, sid, k, c.cg, c.dg); pending.delete(key); if (!pending.size) setSave('Đã lưu'); }
      catch (e) { pending.delete(key); setSave('Lỗi lưu', true); toast(e.message); }
    }, 350));
  }
  function setCell(sid, k, patch) {
    const c = { ...cell(sid, k), ...patch }; (S.mm[sid] ||= {})[k] = c;
    if (!c.cg && !c.dg) delete S.mm[sid][k];
  }

  /* ---------- vẽ ---------- */
  function keepScroll(fn) {
    const g = root.querySelector('.gv-gwrap'), sl = g ? g.scrollLeft : 0, st = g ? g.scrollTop : 0, sc = opts.scroller ? opts.scroller.scrollTop : 0;
    fn();
    const g2 = root.querySelector('.gv-gwrap'); if (g2) { g2.scrollLeft = sl; g2.scrollTop = st; } if (opts.scroller) opts.scroller.scrollTop = sc;
  }
  function render() { if (dead) return; keepScroll(() => { root.innerHTML = page(); afterRender(); }); }
  function afterRender() {
    if (S.tab === 'settings' && ddc()) { const el = q('#gv_shareQR'); if (el) qrInto(el, shareURL(), 132); }
    const pv = q('#gv_impPrev'); if (pv) pv.innerHTML = importPreview();
  }
  const shareURL = (gid) => `${location.origin}/diem-danh${gid ? `?l=${encodeURIComponent(gid)}` : ''}`;
  let QR = null;
  async function qrInto(el, text, size) {
    try { QR = QR || (await import('qrcode')); const url = await QR.toDataURL(text, { width: size, margin: 1, errorCorrectionLevel: 'M' }); if (el.isConnected) el.innerHTML = `<img src="${url}" width="${size}" height="${size}" alt="Mã QR">`; }
    catch (e) { el.textContent = text; }
  }

  function page() {
    const g = gb();
    return `
    <div class="ph"><div><h2>Phòng Giáo Vụ</h2><p>Điểm danh theo lớp. Danh sách lớp dùng chung với <b>Phòng Hội Đồng</b>. Sinh viên xem ở <span class="mono" style="color:var(--info)">${esc(location.host)}/diem-danh</span> bằng MSSV + họ tên, không cần tài khoản Knoworld.</p></div>
      <div class="acts"><button class="btn sm ${S.imp ? '' : 'pri'}" data-act="imp">${S.imp ? '✕ Đóng' : '＋ Nhập danh sách lớp'}</button><button class="btn sm" data-act="reload">↻ Làm mới</button></div></div>
    ${S.imp ? importBox() : ''}
    <div class="gv-pick">
      <label class="exampick"><span>Trường</span><select class="in" data-f="fs"><option value="">Tất cả</option>${schools().map((x) => `<option ${x === S.fs ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label class="exampick"><span>Học kỳ</span><select class="in" data-f="ft"><option value="">Tất cả</option>${terms().map((x) => `<option ${x === S.ft ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <div class="gv-chips">${shown().map((c) => `<button class="gv-chip${c.id === S.gid ? ' on' : ''}" data-gid="${esc(c.id)}"><b>${esc(c.name || 'Lớp')}${S.dd[c.id] ? '' : ' <span class="hint">· chưa bật</span>'}</b><small>${esc(c.course || '')}${c.school ? ' · ' + esc(c.school) : ''} · ${(c.students || []).length} SV</small></button>`).join('') || '<span class="hint">Chưa có lớp nào. Bấm “Nhập danh sách lớp”.</span>'}</div>
    </div>
    ${!g ? '' : !ddc() ? enableBox(g) : S.loading ? '<p class="hint">Đang tải…</p>' : classView(g)}`;
  }

  function enableBox(g) {
    return `<section class="box gv-enable">
      <h3>${esc(g.name)} chưa bật điểm danh <small>${(g.students || []).length} sinh viên · từ Phòng Hội Đồng</small></h3>
      <form id="gv_enable" class="gv-form">
        <label class="lab">Ngày buổi 1<input class="in" type="date" name="start" value="${dd.todayISO()}" required></label>
        <label class="lab">Số buổi<input class="in" type="number" name="n" value="15" min="1" max="60"></label>
        <label class="lab">Cách nhau (ngày)<input class="in" type="number" name="step" value="7" min="1" max="30"></label>
        <button class="btn pri" type="submit">Bật điểm danh cho lớp này</button>
      </form>
      <p class="hint" style="margin:8px 0 0">Bật xong có thể sửa từng ngày học, bật phiếu xin nghỉ, Trễ, điểm danh 2 lần (đầu giờ ★) ở tab Cài đặt.</p>
    </section>`;
  }

  function building() {
    const st = studs(), n = st.length, k = S.sel, cols = Math.min(10, Math.max(6, Math.ceil(Math.sqrt(n * 1.6))));
    const rows = Math.max(1, Math.ceil(n / cols)), cw = 150 / cols;
    let dots = '';
    st.forEach((s, i) => { const v = cell(s.id, k).cg; const col = v === 'C' ? '#4fe0a0' : v === 'T' ? '#ffcf5a' : v === 'P' ? '#ff9ec7' : v === 'V' ? '#ff6b7a' : '#2a3356';
      dots += `<rect x="${(75 + (i % cols) * cw).toFixed(1)}" y="${86 + Math.floor(i / cols) * 13}" width="${(cw - 3).toFixed(1)}" height="9" rx="2" fill="${col}"/>`; });
    const present = st.filter((s) => ['C', 'T', 'P'].includes(cell(s.id, k).cg)).length;
    const bh = rows * 13 + 10;
    return `<svg viewBox="0 0 300 ${Math.max(210, 120 + bh)}" role="img" aria-label="Toà Phòng Giáo Vụ, bảng đèn sĩ số">
      <ellipse cx="150" cy="${Math.max(198, 108 + bh)}" rx="140" ry="9" fill="#0004"/>
      <path d="M40 62 150 22 260 62Z" fill="#244a3a" stroke="#9fe870" stroke-width="1.5"/>
      <rect x="48" y="62" width="204" height="${Math.max(134, 44 + bh)}" rx="4" fill="#18213f" stroke="#2a3356"/>
      <text x="150" y="52" text-anchor="middle" font-family="Space Grotesk,sans-serif" font-weight="700" font-size="11" fill="#9fe870" letter-spacing="2">PHÒNG GIÁO VỤ</text>
      <rect x="68" y="78" width="164" height="${bh}" rx="5" fill="#0b0f20" stroke="#9fe870" stroke-opacity=".5"/>${dots}
      <text x="150" y="${92 + bh}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-size="11" fill="#eaeefb">${present}/${n} có mặt · buổi ${k + 1}</text>
    </svg>`;
  }

  function classView(g) {
    const o = opt(), ss = sess(), k = S.sel, st = studs();
    const present = st.filter((s) => ['C', 'T', 'P'].includes(cell(s.id, k).cg)).length;
    const marked = st.filter((s) => cell(s.id, k).cg).length;
    const avg = st.length ? Math.round(st.reduce((a, s) => a + dd.stats(o, S.mm[s.id]).rate, 0) / st.length) : 0;
    const pend = pendingLeaves().length, nv = ((S.data && S.data.visits) || []).length;
    return `
    <section class="box gv-hero">
      <div class="gv-bld">${building()}</div>
      <div>
        <h3 style="margin-bottom:4px">${esc(g.name)} <small>${esc(g.course || '')}${g.school ? ' · ' + esc(g.school) : ''}${g.term ? ' · ' + esc(g.term) : ''}</small></h3>
        <div class="gv-kpis">
          <div class="gv-kpi"><small>Buổi ${k + 1}${ss[k] ? ' · ' + wday(ss[k]) + ' ' + fmtD(ss[k]) : ''}</small><b>${present}/${st.length}</b></div>
          <div class="gv-kpi"><small>Đã điểm danh buổi này</small><b>${marked}/${st.length}</b></div>
          <div class="gv-kpi"><small>Chuyên cần TB</small><b>${avg}%</b></div>
          <div class="gv-kpi"><small>Đã vào xem</small><b>${nv}/${st.length}</b></div>
        </div>
        ${liveOpen() ? `<div class="gv-livebar"><span class="gv-dot"></span> Đang mở QR ${S.live.phase === 'dau' ? 'đầu giờ ★' : S.live.phase === 'cuoi' ? 'cuối giờ' : 'điểm danh'} · buổi ${S.live.k + 1} <button class="btn sm pri" data-act="projShow">Mở màn chiếu</button></div>` : ''}
      </div>
    </section>
    <nav class="gv-tabs">
      <button class="${S.tab === 'grid' ? 'on' : ''}" data-tab="grid">Bảng điểm danh</button>
      ${o.leave ? `<button class="${S.tab === 'leave' ? 'on' : ''}" data-tab="leave">Phiếu xin nghỉ${pend ? `<span class="gv-badge">${pend}</span>` : ''}</button>` : ''}
      <button class="${S.tab === 'visits' ? 'on' : ''}" data-tab="visits">Ai đã vào xem <span class="hint">${nv}/${st.length}</span></button>
      <button class="${S.tab === 'settings' ? 'on' : ''}" data-tab="settings">Cài đặt lớp & link</button>
    </nav>
    ${S.tab === 'leave' && o.leave ? leaveTab() : S.tab === 'visits' ? visitsTab() : S.tab === 'settings' ? settingsTab() : gridTab()}`;
  }

  function legend(o) {
    const sw = (c, t) => `<span class="gv-cell ${c} sm">${t}</span>`;
    return `<div class="gv-legend"><span>${sw('C', '✓')}Có mặt</span>${o.late ? `<span>${sw('T', 'T')}Trễ${o.lateRule ? ` (${o.lateRule} lần = 1 vắng)` : ' (không trừ)'}</span>` : ''}<span>${sw('V', '✗')}Vắng</span>${o.leave ? `<span>${sw('P', 'P')}Có phép, tính có mặt (tối đa ${o.leaveMax})</span>` : ''}${o.early ? `<span><span class="gv-eg on sm">★</span>Có đầu giờ (điểm cộng)</span><span><span class="gv-eg sm">☆</span>Thiếu đầu giờ</span>` : ''}</div>`;
  }
  function rowHTML(s, i) {
    const o = opt(), ss = sess(), k = S.sel, t = dd.stats(o, S.mm[s.id]);
    return `<td class="sl mono gv-n">${i + 1}</td><td class="sl2 gv-nm"><b>${esc(s.name)}</b><small>${esc(s.mssv || '')}</small></td>
      ${ss.map((d, j) => { const c = cell(s.id, j); return `<td class="${j === k ? 'cur' : ''}">${o.early ? `<button class="gv-eg${c.dg ? ' on' : ''}" data-eg="${j}" title="Đầu giờ">${c.dg ? '★' : '☆'}</button>` : ''}<button class="gv-cell ${c.cg || ''}" data-cg="${j}" aria-label="${esc(s.name)} buổi ${j + 1}">${SYM[c.cg] || '·'}</button></td>`; }).join('')}
      <td class="sum">${t.present}/${t.rec}</td>${o.late ? `<td class="sum">${t.T}</td>` : ''}<td class="sum${t.V ? ' bad' : ''}">${t.V}</td>${o.leave ? `<td class="sum${t.P >= o.leaveMax ? ' pk' : ''}">${t.P}/${o.leaveMax}</td>` : ''}
      ${o.early ? `<td class="sum">${t.E}${t.missE ? ` <span class="bad">(−${t.missE})</span>` : ''}</td><td class="sum gv-bonus${t.bonus === 0 ? ' zero' : ''}">+${fx(t.bonus)}</td>` : ''}`;
  }
  function gridTab() {
    const o = opt(), ss = sess(), k = S.sel, st = studs();
    if (!st.length) return `<section class="box"><p>Lớp chưa có sinh viên. Thêm danh sách ở <a href="#council" data-go-council="1" style="color:var(--info)">Phòng Hội Đồng</a> hoặc nhập lớp mới ở trên.</p></section>`;
    if (!ss.length) return `<section class="box"><p>Lớp chưa có buổi học nào. Thêm ngày ở tab <b>Cài đặt lớp & link</b>.</p></section>`;
    const lv = liveOpen() && S.live.k === k ? S.live.phase : '';
    return `<section class="box">
      <div class="gv-tool">
        <b>Buổi ${k + 1} · ${wday(ss[k])} ${fmtD(ss[k])}${ss[k] === dd.todayISO() ? ' <span class="pill ok">hôm nay</span>' : ''}</b>
        <button class="btn sm" data-act="allC">✓ Ô trống → Có mặt</button>
        ${o.early ? `<button class="btn sm pri" data-act="live" data-ph="dau">📽 QR đầu giờ ★${lv === 'dau' ? ' · đang mở' : ''}</button><button class="btn sm" data-act="live" data-ph="cuoi">📽 QR cuối giờ${lv === 'cuoi' ? ' · đang mở' : ''}</button>`
          : `<button class="btn sm pri" data-act="live" data-ph="one">📽 Mở QR điểm danh${lv === 'one' ? ' · đang mở' : ''}</button>`}
        <span style="flex:1"></span>
        <button class="btn sm" data-act="xlsx">⬇ Xuất Excel</button>
        <button class="btn sm${S.push ? ' pri' : ''}" data-act="push">→ Đổ sang Phòng Hội Đồng</button>
      </div>
      ${S.push ? pushBox() : ''}
      ${legend(o)}
      <p class="hint" style="margin:-2px 0 10px">Bấm ô để đổi: · → ✓ → ${o.late ? 'T → ' : ''}✗ → ${o.leave ? 'P → ' : ''}·${o.early ? '. Bấm ☆ phía trên để bật/tắt đầu giờ' : ''}. Bấm tiêu đề cột để chọn buổi.</p>
      <div class="gv-gwrap"><table class="gv-g">
        <thead><tr><th class="sl">#</th><th class="sl2">Sinh viên</th>${ss.map((d, j) => `<th class="ses${j === k ? ' cur' : ''}" data-ses="${j}"><b>B${j + 1}</b>${fmtD(d)}</th>`).join('')}
        <th>Có mặt</th>${o.late ? '<th>Trễ</th>' : ''}<th>Vắng</th>${o.leave ? '<th>Phép</th>' : ''}${o.early ? '<th>Đầu giờ ★</th><th>Điểm cộng</th>' : ''}</tr></thead>
        <tbody>${st.map((s, i) => `<tr data-row="${esc(s.id)}">${rowHTML(s, i)}</tr>`).join('')}</tbody>
      </table></div>
      ${o.early ? `<p class="hint" style="margin:10px 0 0">Lớp điểm danh <b>2 lần</b>. Ô dưới là <b>cuối giờ</b>, tính chuyên cần. Ngôi sao trên là <b>đầu giờ</b>, tính điểm cộng: đủ đầu giờ mọi buổi được +${fx(o.bonusMax)}, mỗi buổi thiếu đầu giờ (hoặc vắng) trừ ${fx(o.perAbs)}, thấp nhất 0. Buổi có phép không bị trừ.</p>` : ''}
    </section>`;
  }
  function paintRow(sid) {
    const tr = root.querySelector(`tr[data-row="${CSS.escape(sid)}"]`); if (!tr) return;
    const i = studs().findIndex((s) => s.id === sid); tr.innerHTML = rowHTML(studs()[i], i);
  }
  function paintHead() { const h = root.querySelector('.gv-hero'); if (h) { const tmp = document.createElement('div'); tmp.innerHTML = classView(gb()); const nh = tmp.querySelector('.gv-hero'); if (nh) h.replaceWith(nh); } }

  function pushBox() {
    const g = gb(), o = opt(), man = (g.asm || []).filter((A) => A.type === 'manual');
    return `<form class="gv-push" id="gv_push">
      <label class="lab">Đổ giá trị<select class="in" name="kind">${o.early ? '<option value="bonus">Điểm cộng đầu giờ (0 → ' + fx(o.bonusMax) + ')</option>' : ''}<option value="rate">Chuyên cần, thang 10</option></select></label>
      <label class="lab">Vào cột nhập tay<select class="in" name="col">${man.map((A) => `<option value="${esc(A.id)}">${esc(A.short || '?')} · ${esc(A.name)}</option>`).join('')}<option value="__new">＋ Tạo cột mới (trọng số 0%)</option></select></label>
      <button class="btn pri sm" type="submit">Đổ điểm</button>
      <span class="hint">Ghi đè cột đó trong hồ sơ điểm lớp ${esc(g.name)} ở Phòng Hội Đồng. Chuyên cần thang 10 = số buổi có mặt / số buổi đã điểm danh × 10${o.late && o.lateRule ? ` (cứ ${o.lateRule} lần trễ tính 1 vắng)` : ''}.</span>
    </form>`;
  }

  function leaveTab() {
    const o = opt(), ss = sess(), by = new Map(studs().map((s) => [s.id, s]));
    const list = [...((S.data && S.data.leaves) || [])].sort((a, b) => (a.status === 'new' ? 0 : 1) - (b.status === 'new' ? 0 : 1) || (b.created_at || '').localeCompare(a.created_at || ''));
    return `<section class="box"><h3>Phiếu xin nghỉ sinh viên gửi <small>Bạn đọc rồi tự quyết. “Đánh dấu Có phép” sẽ ghi P vào buổi đó.</small></h3>
      <div class="gv-lv">${list.length ? list.map((l) => { const s = by.get(l.sid) || { name: '(SV đã rời lớp)', mssv: '' }; const used = usedP(l.sid, l.k), full = used >= o.leaveMax;
        return `<div class="gv-lvi${l.status !== 'new' ? ' done' : ''}"><div>
          <div class="gv-meta"><b>${esc(s.name)}</b><span class="mono">${esc(s.mssv)}</span><span class="pill" style="color:var(--info);border-color:color-mix(in srgb,var(--info) 45%,transparent)">Buổi ${l.k + 1}${ss[l.k] ? ' · ' + fmtD(ss[l.k]) : ''}</span>
          <span class="pill ${full && l.status === 'new' ? 'bad' : 'warn'}">Đã dùng ${usedP(l.sid, -1)}/${o.leaveMax} lượt</span><span>${new Date(l.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span>
          ${l.status === 'done' ? '<span class="pill ok">Đã đánh dấu P</span>' : l.status === 'skip' ? '<span class="pill bad">Không duyệt</span>' : ''}</div>
          <p>${esc(l.reason)}</p>${l.proof ? `<div class="hint">📎 ${/^https?:\/\//.test(l.proof) ? `<a href="${esc(l.proof)}" target="_blank" rel="noopener" style="color:var(--info)">${esc(l.proof)}</a>` : esc(l.proof)}</div>` : ''}
        </div><div class="gv-lvacts">${l.status === 'new' ? `<button class="btn sm pri" data-lv="ok" data-id="${l.id}" ${full ? 'disabled' : ''}>${full ? 'Hết lượt phép' : 'Đánh dấu Có phép'}</button><button class="btn sm ghost" data-lv="no" data-id="${l.id}">Không duyệt</button>` : `<button class="btn sm ghost" data-lv="undo" data-id="${l.id}">Hoàn tác</button>`}</div></div>`; }).join('') : '<p class="hint">Chưa có phiếu nào.</p>'}</div></section>`;
  }

  function visitsTab() {
    const vm = new Map(((S.data && S.data.visits) || []).map((v) => [v.sid, v])), st = studs();
    const seen = st.filter((s) => vm.has(s.id)).sort((a, b) => vm.get(b.id).last_at.localeCompare(vm.get(a.id).last_at)), not = st.filter((s) => !vm.has(s.id));
    const t = (iso) => new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return `<section class="box"><h3>Sinh viên đã vào trang điểm danh <small>Tính khi sinh viên nhập đúng MSSV + họ tên và mở lớp này</small></h3>
      <div class="gv-vis">
        <div class="gv-vcol"><h4>❌ Chưa vào <span class="pill bad">${not.length}</span><button class="btn sm" data-act="copyNot">Sao chép danh sách</button></h4>${not.map((s) => `<div class="gv-vrow"><span>${esc(s.name)}</span><span class="mono hint">${esc(s.mssv || '')}</span></div>`).join('') || '<p class="hint">Cả lớp đã vào xem 🎉</p>'}</div>
        <div class="gv-vcol"><h4>✅ Đã vào <span class="pill ok">${seen.length}</span><small class="hint">lần gần nhất · số lần</small></h4>${seen.map((s) => `<div class="gv-vrow"><span>${esc(s.name)}</span><span class="mono hint">${t(vm.get(s.id).last_at)} · ${vm.get(s.id).count}×</span></div>`).join('')}</div>
      </div></section>`;
  }

  function settingsTab() {
    const o = opt(), ss = sess(), g = gb();
    const sw = (key, title, desc, sub = '') => `<label class="gv-sw"><input type="checkbox" class="gv-tg" data-opt="${key}" ${o[key] ? 'checked' : ''}><span><b>${title}</b><span class="hint">${desc}</span>${o[key] && sub ? `<span class="gv-sub">${sub}</span>` : ''}</span></label>`;
    const num = (key, step, min, max) => `<input class="in mono" type="number" data-num="${key}" value="${o[key]}" step="${step}" min="${min}" max="${max}">`;
    return `<section class="box"><h3>Công tắc cho lớp ${esc(g.name)} <small>Mỗi lớp, mỗi trường một kiểu</small></h3>
      <div class="gv-sets">
        ${sw('leave', 'Phiếu xin nghỉ', 'Sinh viên gửi phiếu ở trang điểm danh, bạn xem rồi đánh dấu P. Có phép được tính là có mặt.', `Tối đa ${num('leaveMax', 1, 0, 10)} lần / học kỳ`)}
        ${sw('late', 'Trạng thái Trễ', 'Đánh tay, hoặc tự ghi khi quét QR điểm danh (1 lần) sau thời gian mở.', `Quy đổi <select class="in" data-num="lateRule">${[0, 2, 3, 4].map((v) => `<option value="${v}" ${+o.lateRule === v ? 'selected' : ''}>${v ? `${v} lần trễ = 1 vắng` : 'không trừ'}</option>`).join('')}</select>`)}
        ${sw('early', 'Điểm danh 2 lần: đầu giờ ★ + cuối giờ', 'Đầu giờ (QR đổi mã mỗi 20 giây) tính điểm cộng. Cuối giờ (QR hoặc đánh tay) tính chuyên cần. Tắt thì điểm danh 1 lần, không có điểm cộng.', `QR đầu giờ mở ${num('earlyMin', 1, 1, 60)} phút · đủ đầu giờ +${num('bonusMax', 0.5, 0, 5)} · mỗi buổi thiếu −${num('perAbs', 0.05, 0, 2)}`)}
        ${!o.early ? `<div class="gv-sw"><span class="gv-ic">⏱</span><span><b>Thời gian mở QR điểm danh</b><span class="hint">Quét trong thời gian này ghi ✓, sau đó ghi Trễ (nếu bật Trễ).</span><span class="gv-sub">Mở ${num('earlyMin', 1, 1, 60)} phút</span></span></div>` : ''}
        ${sw('share', 'Cho sinh viên xem', 'Tắt thì lớp này ẩn khỏi trang điểm danh của sinh viên.')}
        ${sw('mask', 'Che bớt MSSV người khác', 'Sinh viên thấy cả lớp, nhưng MSSV người khác hiện dạng 2273•••005.')}
      </div></section>
    <section class="box"><h3>Buổi học <small>${ss.length} buổi · sửa ngày nếu lớp nghỉ lễ, học bù</small></h3>
      <div class="gv-sess">${ss.map((d, i) => `<span class="gv-sd${d === dd.todayISO() ? ' today' : ''}"><b>B${i + 1}</b> ${wday(d)} ${fmtD(d)}/${d.slice(2, 4)}<button data-rmses="${i}" title="Xoá buổi này" aria-label="Xoá buổi ${i + 1}">✕</button></span>`).join('')}</div>
      <form id="gv_addses" class="gv-form" style="margin-top:12px"><label class="lab">Thêm buổi<input class="in" type="date" name="d" required></label><button class="btn sm" type="submit">＋ Thêm</button></form>
      <form id="gv_regen" class="gv-form" style="margin-top:8px"><label class="lab">Tạo lại từ ngày<input class="in" type="date" name="start" value="${ss[0] || dd.todayISO()}" required></label><label class="lab">Số buổi<input class="in" type="number" name="n" value="${ss.length || 15}" min="1" max="60"></label><label class="lab">Cách nhau (ngày)<input class="in" type="number" name="step" value="7" min="1" max="30"></label><button class="btn sm" type="submit">Tạo lại lịch</button></form>
      <p class="hint" style="margin:8px 0 0">Xoá hay thêm buổi thì dấu điểm danh vẫn đi theo đúng ngày. Tạo lại lịch giữ dấu của những ngày còn trong lịch mới.</p>
    </section>
    <section class="box"><h3>Link cho sinh viên <small>Một link chung cho mọi lớp, sinh viên nhập MSSV là tự vào đúng lớp</small></h3>
      <div class="gv-share"><div class="gv-qr" id="gv_shareQR"></div><div style="display:grid;gap:8px;min-width:0">
        <code class="mono" style="font-size:15px;color:var(--info);word-break:break-all">${esc(shareURL())}</code>
        <div class="acts"><button class="btn sm" data-act="copyLink">Sao chép link</button><a class="btn sm" href="${esc(shareURL(S.gid))}" target="_blank" rel="noopener">Mở thử trang sinh viên ↗</a></div>
        <p class="hint" style="margin:0">Danh sách sinh viên sửa ở <a href="#council" data-go-council="1" style="color:var(--info)">Phòng Hội Đồng</a>. Sinh viên học nhiều lớp sẽ thấy tab để chuyển lớp.</p>
      </div></div></section>
    <section class="box"><h3>Tắt điểm danh lớp này <small>Xoá mọi dấu điểm danh, phiếu xin nghỉ, lượt vào xem của lớp. Danh sách lớp ở Phòng Hội Đồng giữ nguyên.</small></h3><button class="btn sm danger" data-act="disable">Tắt và xoá dữ liệu điểm danh</button></section>`;
  }

  /* ---------- nhập danh sách lớp → tạo hồ sơ lớp mới (dùng chung Phòng Hội Đồng) ---------- */
  function parsePeople(txt) {
    const out = [], seen = new Set();
    String(txt || '').split(/\r?\n/).forEach((l) => {
      const m = l.match(/([A-Za-z]{0,3}\d{6,12})/); if (!m) return;
      const name = l.replace(m[1], ' ').split(/[\t;,|]+/).map((x) => x.trim()).filter((x) => x && /\p{L}/u.test(x) && !/^\d+[.)]?$/.test(x)).sort((a, b) => b.length - a.length)[0] || '';
      const nm = name.replace(/^\d+[.)\s]+/, '').trim();
      if (nm && !seen.has(m[1])) { seen.add(m[1]); out.push({ mssv: m[1], name: nm }); }
    });
    return out;
  }
  function importPreview() {
    const p = parsePeople(S.impText); if (!p.length) return '<p class="hint" style="margin:0">Dán danh sách hoặc chọn file để xem trước.</p>';
    const all = new Map(); S.gbs.forEach((g) => (g.students || []).forEach((s) => { if (s.mssv) all.set(s.mssv, (all.get(s.mssv) || 0) + 1); }));
    const multi = p.filter((x) => all.has(x.mssv));
    return `<div class="gv-note"><b>${p.length} sinh viên</b>, ví dụ ${p.slice(0, 3).map((x) => esc(x.name)).join(', ')}… ${multi.length ? `<b>${multi.length}</b> bạn đã có ở lớp khác, khi đăng nhập sẽ thấy thêm lớp này.` : ''}</div>`;
  }
  function importBox() {
    return `<section class="box"><h3>Nhập danh sách lớp <small>Tạo lớp mới dùng chung cho Phòng Giáo Vụ và Phòng Hội Đồng · cột MSSV + Họ tên</small></h3>
      <form id="gv_imp" style="display:grid;gap:12px">
        <div class="gv-form">
          <label class="lab">Tên lớp<input class="in" name="name" required placeholder="VD: MKT-K18-03"></label>
          <label class="lab">Môn<input class="in" name="course" placeholder="VD: Social Media Marketing"></label>
          <label class="lab">Trường<input class="in" name="school" value="${esc(S.fs)}" list="gv_schList" placeholder="VD: Đại học Hoa Sen (HSU)"><datalist id="gv_schList">${schools().map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>
          <label class="lab">Học kỳ<input class="in" name="term" value="${esc(S.ft)}" list="gv_termList" placeholder="VD: HK1 2026–2027"><datalist id="gv_termList">${[...new Set(S.gbs.map((g) => g.term).filter(Boolean))].map((x) => `<option value="${esc(x)}">`).join('')}</datalist></label>
          <label class="lab">Ngày buổi 1<input class="in" type="date" name="start" value="${dd.todayISO()}" required></label>
          <label class="lab">Số buổi<input class="in" type="number" name="n" value="15" min="1" max="60"></label>
          <label class="lab">Cách nhau (ngày)<input class="in" type="number" name="step" value="7" min="1" max="30"></label>
        </div>
        <label class="lab">File Excel (.xlsx) — cột MSSV và Họ tên<input class="in" type="file" id="gv_impFile" accept=".xlsx,.xls,.csv"></label>
        <label class="lab">…hoặc dán danh sách (mỗi dòng: MSSV, Họ tên)<textarea class="in mono" id="gv_impText" rows="6" placeholder="2273010002	Trần Thị Mai Anh">${esc(S.impText)}</textarea></label>
        <div id="gv_impPrev"></div>
        <div><button class="btn pri" type="submit">Tạo lớp và bật điểm danh</button></div>
      </form></section>`;
  }

  /* ---------- buổi học: đổi lịch nhưng giữ dấu theo ngày ---------- */
  async function applySessions(next) {
    next = [...new Set(next.filter(Boolean))].sort();
    const old = sess(), map = new Map(next.map((d, i) => [d, i]));
    const remap = (k) => (old[k] != null && map.has(old[k]) ? map.get(old[k]) : -1);
    const rows = []; let dropped = 0;
    Object.entries(S.mm).forEach(([sid, ks]) => Object.entries(ks).forEach(([k, c]) => { const nk = remap(+k); if (nk < 0) dropped++; else rows.push({ gid: S.gid, sid, k: nk, cg: c.cg || null, dg: !!c.dg }); }));
    setSave('Đang lưu…');
    try {
      const d = { ...(ddc() || {}), sessions: next };
      await dd.saveDD(S.gid, d); S.dd[S.gid] = d;
      const { supabase } = await import('@/lib/supabaseClient');
      const r = await supabase.from('ws_dd_marks').delete().eq('gid', S.gid); if (r.error) throw r.error;
      await dd.setMarks(rows);
      for (const l of (S.data.leaves || [])) { const nk = remap(l.k); if (nk !== l.k && nk >= 0) { const u = await supabase.from('ws_dd_leaves').update({ k: nk }).eq('id', l.id); if (u.error) throw u.error; l.k = nk; } }
      S.mm = dd.markMap(rows); S.sel = Math.min(dd.curSession(next), Math.max(0, next.length - 1));
      setSave('Đã lưu'); if (dropped) toast(`Đã bỏ ${dropped} dấu điểm danh của các buổi bị xoá.`);
    } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
    render();
  }

  /* ---------- màn chiếu QR ---------- */
  async function openLive(phase) {
    const o = opt();
    try {
      const t0 = Date.now(); const r = await dd.openLive(S.gid, S.sel, phase, phase === 'cuoi' ? 240 : o.earlyMin); const t1 = Date.now();
      S.offset = new Date(r.now).getTime() - (t0 + t1) / 2;
      S.live = { gid: S.gid, k: r.k, phase: r.phase, secret: r.secret, until: r.until, closed: false };
      S.w = -1; S.proj = true; render(); paintProj();
    } catch (e) { toast(e.message); }
  }
  function projCount() {
    const L = S.live, st = studs(); if (!L) return 0;
    return st.filter((s) => { const c = cell(s.id, L.k); return L.phase === 'dau' ? c.dg : c.cg === 'C' || c.cg === 'T'; }).length;
  }
  function feedHTML() {
    const L = S.live; if (!L) return '';
    const by = new Map(studs().map((s) => [s.id, s]));
    return ((S.data && S.data.marks) || []).filter((m) => m.k === L.k && (L.phase === 'dau' ? m.dg : m.cg === 'C' || m.cg === 'T')).sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '')).slice(0, 8)
      .map((m) => `<div><span>${esc((by.get(m.sid) || {}).name || '')}</span><span>${L.phase === 'dau' ? '★' : m.cg === 'T' ? 'Trễ' : '✓'} · ${new Date(m.updated_at).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span></div>`).join('');
  }
  function paintProj() {
    if (!S.proj || !liveOpen()) { projEl.hidden = true; projEl.innerHTML = ''; return; }
    const L = S.live, g = gb(), ss = sess();
    projEl.hidden = false;
    projEl.innerHTML = `<div class="gv-pj">
      <button class="btn sm gv-pjx" data-act="projHide">✕ Thu nhỏ</button>
      <div class="gv-pjq" id="gv_pjqr"></div>
      <div class="gv-pjt">
        <div class="gv-pjk">${esc(g.name)} · BUỔI ${L.k + 1}${ss[L.k] ? ' · ' + fmtD(ss[L.k]) : ''}</div>
        <h2>${L.phase === 'dau' ? 'Điểm danh đầu giờ ★' : L.phase === 'cuoi' ? 'Điểm danh cuối giờ' : 'Quét để điểm danh'}</h2>
        <div class="hint">Hoặc vào <span class="mono" style="color:var(--info)">${esc(location.host)}/diem-danh</span> và nhập mã</div>
        <div class="gv-code" id="gv_code">····</div>
        <div class="gv-bar"><i id="gv_bar"></i></div>
        <div class="hint">Mã đổi mỗi 20 giây, chụp màn hình gửi bạn sẽ không dùng được</div>
        <div class="gv-pjn"><div><b id="gv_pjn">${projCount()}</b><span>/${studs().length}</span><div class="hint">đã điểm danh</div></div><div><b class="mono" id="gv_left">--:--</b><div class="hint" id="gv_leftL"></div></div></div>
        <div class="gv-feed" id="gv_feed">${feedHTML()}</div>
        <div class="acts">${L.phase !== 'cuoi' ? '<button class="btn sm" data-act="liveEnd">⏹ Hết giờ ngay</button>' : ''}<button class="btn sm danger" data-act="liveClose">Đóng điểm danh</button></div>
      </div></div>`;
    S.w = -1; projTick();
  }
  async function projTick() {
    if (!S.proj || !liveOpen() || projEl.hidden) return;
    const now = Date.now() + S.offset, w = dd.winOf(now), L = S.live;
    const left = Math.max(0, new Date(L.until).getTime() - now);
    const lf = q('#gv_left'), ll = q('#gv_leftL'), bar = q('#gv_bar');
    if (lf) { lf.textContent = left ? `${String(Math.floor(left / 60000)).padStart(2, '0')}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}` : 'Hết giờ'; lf.style.color = left ? '' : 'var(--warn)'; }
    if (ll) ll.textContent = L.phase === 'dau' ? (left ? 'còn được ★' : 'quét không còn ★') : L.phase === 'cuoi' ? 'còn mở' : (left ? 'đúng giờ' : opt().late ? 'quét bây giờ ghi Trễ' : 'vẫn mở');
    if (bar) bar.style.width = `${100 - ((now % 20000) / 20000) * 100}%`;
    if (w !== S.w) {
      S.w = w; S.code = await dd.codeAt(L.secret, w);
      const c = q('#gv_code'); if (c) c.textContent = S.code;
      const el = q('#gv_pjqr'); if (el) qrInto(el, `${location.origin}/diem-danh?l=${encodeURIComponent(S.gid)}&m=${S.code}`, Math.min(340, Math.floor(innerWidth * 0.42)));
    }
  }

  /* ---------- Excel ---------- */
  async function exportXlsx() {
    const X = await import('xlsx'), o = opt(), ss = sess(), g = gb();
    const head = ['STT', 'MSSV', 'Họ và tên', ...ss.map((d, i) => `B${i + 1} (${fmtD(d)})`), 'Có mặt', 'Trễ', 'Vắng', 'Có phép', 'Số buổi đã điểm danh', 'Chuyên cần (%)'].concat(o.early ? ['Đầu giờ ★', 'Thiếu đầu giờ', 'Điểm cộng'] : []);
    const no = classStt(studs()), rows = studs().map((s, i) => { const t = dd.stats(o, S.mm[s.id]); return [no[i], s.mssv || '', s.name, ...ss.map((d, j) => { const c = cell(s.id, j); return (c.cg || '') + (o.early && c.dg ? '★' : ''); }), t.present, t.T, t.V, t.P, t.rec, t.rate].concat(o.early ? [t.E, t.missE, t.bonus] : []); });
    const ws = X.utils.aoa_to_sheet([head, ...rows]); ws['!cols'] = [{ wch: 5 }, { wch: 12 }, { wch: 26 }];
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Diem danh');
    X.writeFile(wb, `Diem danh ${(g.name || 'lop').replace(/[\\/:*?"<>|]/g, '')}.xlsx`);
  }

  /* ---------- sự kiện ---------- */
  function onClick(e) {
    const t = e.target.closest('button,a,th.ses'); if (!t || !host.contains(t)) return;
    if (t.dataset.goCouncil) { e.preventDefault(); opts.openPanel && opts.openPanel('council'); return; }
    if (t.dataset.gid) { openClass(t.dataset.gid); return; }
    if (t.dataset.tab) { S.tab = t.dataset.tab; render(); return; }
    if (t.dataset.ses != null && t.matches('th.ses')) { S.sel = +t.dataset.ses; render(); return; }
    const tr = t.closest('tr[data-row]');
    if (tr && (t.dataset.cg != null || t.dataset.eg != null)) {
      const sid = tr.dataset.row, o = opt();
      if (t.dataset.eg != null) { const k = +t.dataset.eg; setCell(sid, k, { dg: !cell(sid, k).dg }); queueMark(sid, k); }
      else {
        const k = +t.dataset.cg, order = ['', 'C']; if (o.late) order.push('T'); order.push('V'); if (o.leave) order.push('P');
        let nx = order[(order.indexOf(cell(sid, k).cg || '') + 1) % order.length];
        if (nx === 'P' && usedP(sid, k) >= o.leaveMax) { nx = ''; toast(`Sinh viên này đã dùng đủ ${o.leaveMax} lần phép, bỏ qua P.`); }
        const patch = { cg: nx || null }; if (!nx || nx === 'V' || nx === 'P') patch.dg = false;
        setCell(sid, k, patch); queueMark(sid, k);
      }
      paintRow(sid); if (+(t.dataset.cg ?? t.dataset.eg) === S.sel) paintHead();
      return;
    }
    if (t.dataset.lv) { onLeave(t.dataset.lv, t.dataset.id); return; }
    if (t.dataset.rmses != null) {
      const i = +t.dataset.rmses, n = Object.values(S.mm).filter((m) => m[i] && (m[i].cg || m[i].dg)).length;
      if (n && !arm(t, `Xoá ${n} dấu?`)) return;
      applySessions(sess().filter((_, j) => j !== i)); return;
    }
    const a = t.dataset.act; if (!a) return;
    e.preventDefault();
    if (a === 'imp') { S.imp = !S.imp; render(); }
    else if (a === 'reload') { const g = S.gid; init().then(() => { if (g) toast('Đã làm mới.'); }); }
    else if (a === 'allC') {
      const k = S.sel, rows = [];
      studs().forEach((s) => { if (!cell(s.id, k).cg) { setCell(s.id, k, { cg: 'C' }); rows.push({ gid: S.gid, sid: s.id, k, cg: 'C', dg: cell(s.id, k).dg }); } });
      setSave('Đang lưu…'); dd.setMarks(rows).then(() => setSave('Đã lưu')).catch((er) => { setSave('Lỗi lưu', true); toast(er.message); });
      toast(`Đã đánh có mặt cho ${rows.length} ô trống. Giờ chỉ cần bấm những bạn vắng.`); render();
    }
    else if (a === 'live') { const ph = t.dataset.ph; if (liveOpen() && S.live.k === S.sel && S.live.phase === ph) { S.proj = true; paintProj(); } else openLive(ph); }
    else if (a === 'projShow') { S.proj = true; paintProj(); }
    else if (a === 'projHide') { S.proj = false; paintProj(); }
    else if (a === 'liveEnd') { dd.endLive(S.gid, false).then((r) => { S.live.until = r.now; toast('Đã hết giờ. Quét bây giờ không còn đúng giờ.'); projTick(); }).catch((er) => toast(er.message)); }
    else if (a === 'liveClose') {
      dd.endLive(S.gid, true).then(() => { const k = S.live.k; S.live.closed = true; S.proj = false; paintProj(); const left = studs().filter((s) => !cell(s.id, k).cg).length; toast(`Đã đóng điểm danh.${left ? ` Còn ${left} bạn chưa có dấu, bạn đánh tay nhé.` : ''}`); render(); }).catch((er) => toast(er.message));
    }
    else if (a === 'xlsx') exportXlsx().catch((er) => toast(er.message));
    else if (a === 'push') { S.push = !S.push; render(); }
    else if (a === 'copyLink') { navigator.clipboard?.writeText(shareURL()).then(() => toast('Đã sao chép link.')).catch(() => toast(shareURL())); }
    else if (a === 'copyNot') { const vm = new Set(((S.data && S.data.visits) || []).map((v) => v.sid)); const txt = studs().filter((s) => !vm.has(s.id)).map((s) => `${s.mssv || ''} ${s.name}`).join('\n'); navigator.clipboard?.writeText(txt).then(() => toast('Đã sao chép, dán vào nhóm lớp để nhắc.')).catch(() => {}); }
    else if (a === 'disable') {
      if (!arm(t, 'Bấm lần nữa để xoá')) return;
      dd.deleteDD(S.gid).then(() => { delete S.dd[S.gid]; S.data = null; S.mm = {}; S.tab = 'grid'; toast('Đã tắt điểm danh lớp này.'); render(); }).catch((er) => toast(er.message));
    }
  }
  const armed = new WeakMap();
  function arm(btn, label) { if (armed.get(btn)) return true; armed.set(btn, 1); const old = btn.textContent; btn.textContent = label; setTimeout(() => { armed.delete(btn); if (btn.isConnected) btn.textContent = old; }, 3500); return false; }

  async function onLeave(kind, id) {
    const l = (S.data.leaves || []).find((x) => String(x.id) === String(id)); if (!l) return;
    try {
      if (kind === 'ok') { setCell(l.sid, l.k, { cg: 'P', dg: false }); await dd.setMark(S.gid, l.sid, l.k, 'P', false); await dd.setLeave(l.id, 'done'); l.status = 'done'; toast('Đã đánh dấu Có phép (P), tính là có mặt.'); }
      else if (kind === 'no') { await dd.setLeave(l.id, 'skip'); l.status = 'skip'; toast('Đã ghi Không duyệt. Ô điểm danh giữ nguyên.'); }
      else { if (l.status === 'done' && cell(l.sid, l.k).cg === 'P') { setCell(l.sid, l.k, { cg: null }); await dd.setMark(S.gid, l.sid, l.k, null, cell(l.sid, l.k).dg); } await dd.setLeave(l.id, 'new'); l.status = 'new'; }
    } catch (e) { toast(e.message); }
    render();
  }

  async function onSubmit(e) {
    const f = e.target; if (!host.contains(f) || !f.id || !f.id.startsWith('gv_')) return;
    e.preventDefault(); const F = new FormData(f);
    if (f.id === 'gv_enable' || f.id === 'gv_regen') {
      const list = dd.weekly(String(F.get('start')), Math.max(1, Math.min(60, +F.get('n') || 15)), Math.max(1, +F.get('step') || 7));
      if (f.id === 'gv_enable') {
        const d = { opt: { ...dd.DEF_OPT }, sessions: list };
        try { await dd.saveDD(S.gid, d); S.dd[S.gid] = d; toast('Đã bật điểm danh. Xem tab Cài đặt để bật thêm phiếu xin nghỉ, Trễ, đầu giờ ★.'); await openClass(S.gid); } catch (er) { toast(er.message); }
      } else applySessions(list);
      return;
    }
    if (f.id === 'gv_addses') { const d = String(F.get('d')); if (sess().includes(d)) { toast('Ngày này đã có trong lịch.'); return; } applySessions([...sess(), d]); return; }
    if (f.id === 'gv_push') { pushToCouncil(String(F.get('kind')), String(F.get('col'))); return; }
    if (f.id === 'gv_imp') {
      const ppl = parsePeople(S.impText); if (!ppl.length) { toast('Chưa đọc được sinh viên nào trong danh sách.'); return; }
      const name = String(F.get('name')).trim(), start = String(F.get('start'));
      const g = { id: uid(), name, course: String(F.get('course') || '').trim(), school: String(F.get('school') || '').trim(), term: String(F.get('term') || '').trim(), date: start, lecturer: 'ThS. Đỗ Huỳnh Lâm Thịnh', students: ppl.map((p) => ({ id: uid(), mssv: p.mssv, name: p.name, group: '' })), asm: [] };
      const d = { opt: { ...dd.DEF_OPT }, sessions: dd.weekly(start, Math.max(1, Math.min(60, +F.get('n') || 15)), Math.max(1, +F.get('step') || 7)) };
      setSave('Đang lưu…');
      try { await hd.saveGradebook(g); await dd.saveDD(g.id, d); S.gbs.push(g); S.dd[g.id] = d; S.imp = false; S.impText = ''; S.fs = g.school && S.fs ? g.school : S.fs; S.ft = g.term && S.ft ? g.term : S.ft; S.tab = 'settings'; setSave('Đã lưu'); opts.onGradebook && opts.onGradebook();
        toast(`Đã tạo lớp ${name} với ${ppl.length} sinh viên. Bật các công tắc bên dưới cho phù hợp.`); await openClass(g.id); }
      catch (er) { setSave('Lỗi lưu', true); toast(er.message); }
    }
  }
  async function pushToCouncil(kind, col) {
    const o = opt();
    try {
      const { supabase } = await import('@/lib/supabaseClient');
      const r = await supabase.from('ws_gradebooks').select('id,data').eq('id', S.gid).single(); if (r.error) throw r.error;
      const g = { ...r.data.data, id: r.data.id }; g.asm = g.asm || [];
      let A = g.asm.find((x) => x.id === col);
      if (!A) { A = { id: uid(), name: kind === 'bonus' ? 'Điểm cộng đầu giờ' : 'Chuyên cần', short: kind === 'bonus' ? 'ĐC' : 'CC', weight: 0, type: 'manual', tpl: null, gs: {}, is: {}, gc: {}, sc: {}, topic: {}, ct: {}, scores: {}, lang: {}, dates: [], sdate: {} }; g.asm.push(A); }
      A.scores = A.scores || {}; let n = 0;
      (g.students || []).forEach((s) => { const t = dd.stats(o, S.mm[s.id]); const v = kind === 'bonus' ? t.bonus : t.rec ? Math.round(((t.present - t.lateAsAbs) / t.rec) * 1000) / 100 : null; if (v != null) { A.scores[s.id] = Math.max(0, Math.min(10, v)); n++; } });
      await hd.saveGradebook(g); const i = S.gbs.findIndex((x) => x.id === g.id); if (i >= 0) S.gbs[i] = g;
      opts.onGradebook && opts.onGradebook(); S.push = false; render();
      toast(`Đã đổ ${n} điểm vào cột “${A.name}” của lớp ${g.name} ở Phòng Hội Đồng.`);
    } catch (e) { toast(e.message); }
  }
  function onChange(e) {
    const t = e.target; if (!host.contains(t)) return;
    if (t.dataset.f) { S[t.dataset.f] = t.value; if (t.dataset.f === 'fs') S.ft = ''; saveFilter(); const list = shown(); if (!list.find((g) => g.id === S.gid) && list[0]) openClass(list[0].id); else render(); return; }
    if (t.dataset.opt || t.dataset.num) {
      const d = { ...(ddc() || {}) }; d.opt = { ...opt() };
      if (t.dataset.opt) d.opt[t.dataset.opt] = t.checked; else { const v = parseFloat(t.value); if (isNaN(v)) return; d.opt[t.dataset.num] = v; }
      S.dd[S.gid] = d; setSave('Đang lưu…'); dd.saveDD(S.gid, d).then(() => setSave('Đã lưu')).catch((er) => { setSave('Lỗi lưu', true); toast(er.message); });
      if (t.dataset.opt === 'leave' && !t.checked && S.tab === 'leave') S.tab = 'settings';
      render(); return;
    }
    if (t.id === 'gv_impFile' && t.files && t.files[0]) {
      const fr = new FileReader();
      fr.onload = async () => { try { const X = await import('xlsx'); const wb = X.read(fr.result, { type: 'array' }); const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false }); S.impText = rows.map((r) => r.filter((x) => x != null && x !== '').join('\t')).join('\n'); const ta = q('#gv_impText'); if (ta) ta.value = S.impText; const pv = q('#gv_impPrev'); if (pv) pv.innerHTML = importPreview(); } catch (er) { toast('Không đọc được file này.'); } };
      fr.readAsArrayBuffer(t.files[0]);
    }
  }
  function onInput(e) { if (e.target.id === 'gv_impText') { S.impText = e.target.value; const pv = q('#gv_impPrev'); if (pv) pv.innerHTML = importPreview(); } }
  host.addEventListener('click', onClick);
  host.addEventListener('submit', onSubmit);
  host.addEventListener('change', onChange);
  host.addEventListener('input', onInput);

  /* ---------- làm mới định kỳ: QR mỗi giây, dấu điểm danh 4s khi đang mở QR, phiếu/lượt xem 30s ---------- */
  timer = setInterval(async () => {
    if (dead || !LIVE || !host.offsetParent || document.hidden || !S.gid || !ddc()) return;
    tick++; projTick();
    const live = liveOpen();
    if ((live && tick % 4 === 0) || tick % 30 === 0) {
      try {
        if (tick % 30 === 0) {
          const r = await dd.loadClass(S.gid); S.data = r;
          if (r.live) { if (!S.live || S.live.secret !== r.live.secret) S.live = { ...r.live }; else { S.live.closed = r.live.closed; S.live.until = r.live.until; } }
          else if (S.live && S.live.gid === S.gid) S.live.closed = true;
          staleLive();
        } else S.data.marks = await dd.loadMarks(S.gid);
        const fresh = dd.markMap(S.data.marks);
        pending.forEach((_, key) => { const [sid, k] = key.split('|'); if (S.mm[sid] && S.mm[sid][k]) (fresh[sid] ||= {})[k] = S.mm[sid][k]; else if (fresh[sid]) delete fresh[sid][k]; });
        const changed = JSON.stringify(fresh) !== JSON.stringify(S.mm); S.mm = fresh;
        if (S.proj) { const n = q('#gv_pjn'); if (n) n.textContent = projCount(); const fd = q('#gv_feed'); if (fd && changed) fd.innerHTML = feedHTML(); if (!liveOpen()) paintProj(); }
        if ((changed || tick % 30 === 0) && !root.querySelector('input:focus,textarea:focus,select:focus')) render();
      } catch (e) { /* bỏ qua, lần sau thử lại */ }
    }
  }, 1000);

  init();
  return {
    refresh() { if (!LIVE) { init(); return; } render(); paintProj(); },
    count: () => (S.data ? pendingLeaves().length : 0),
    destroy() { dead = true; clearInterval(timer); pending.forEach((t) => clearTimeout(t)); host.removeEventListener('click', onClick); host.removeEventListener('submit', onSubmit); host.removeEventListener('change', onChange); host.removeEventListener('input', onInput); host.innerHTML = ''; },
  };
}
