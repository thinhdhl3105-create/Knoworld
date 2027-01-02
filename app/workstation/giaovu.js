// v122: Phòng Giáo Vụ — điểm danh theo lớp (dùng chung danh sách lớp với Phòng Hội Đồng: ws_gradebooks).
// JS thuần như council.js: mountGiaoVu(host, opts) dựng giao diện trong host, trả về { refresh, destroy }.
// Mỗi buổi: ô chính (cuối giờ / điểm danh chính: ✓ T ✗ P) + ô ★ đầu giờ (điểm cộng) nếu lớp bật "điểm danh 2 lần".
// v146: xoá lớp (cả hai phòng), lớp chưa có danh sách thì sinh viên quét QR tự điền rồi đối chiếu, chia nhóm / cho sinh viên đăng ký nhóm.
// Sinh viên xem ở /diem-danh (trang riêng, nhập MSSV + họ tên, không phải tài khoản Knoworld).
import { classStt, freezeStt, readRoster } from '@/lib/workstation/stt'; // v133, v146
import * as dd from '@/lib/workstation/diemdanh';
import * as lich from '@/lib/workstation/ddlich'; // v147: nối lịch Thinh's Island
import { cancelEvent, restoreEvent, addMakeup } from '@/lib/island';
import * as hd from '@/lib/workstation/hoidong';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const { fmtD, wday, fx, SYM } = dd;

export function mountGiaoVu(host, opts = {}) {
  const toast = opts.toast || (() => {});
  const setSave = (t, err) => opts.setSave && opts.setSave(t, err);
  let dead = false, LIVE = false, MISSING = false, timer = null, tick = 0;
  const S = { gbs: [], dd: {}, gid: null, fs: '', ft: '', tab: 'grid', sel: 0, data: null, mm: {}, imp: false, push: false, proj: false, live: null, offset: 0, code: '', w: -1, impText: '', loading: false,
    regs: [], grp: {}, xMiss: '', xv: 0, del: null, gproj: false, offText: '', offSkip: new Set(), offOk: new Set(), busy: false,
    rows: null, calErr: '', calWait: null, calGone: false, offAsk: null, calPick: undefined }; // v146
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
  const inClass = () => ((gb() && gb().students) || []).filter((s) => s && s.id);
  // v146: danh sách + các bạn tự điền chưa đối chiếu (tmp). Trùng MSSV với danh sách thì để ở mục Đối chiếu, không hiện hai dòng.
  const temps = () => { const has = new Set(inClass().map((s) => dd.keyMssv(s.mssv))); return S.regs.filter((x) => !has.has(dd.keyMssv(x.mssv))).map((x) => ({ id: x.id, mssv: x.mssv, name: x.name, group: '', tmp: true })); };
  const studs = () => inClass().concat(temps());
  const grpOf = (s) => (S.grp[s.id] ? S.grp[s.id].grp : String(s.group || '').trim());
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
    S.gid = gid; saveFilter(); S.data = null; S.mm = {}; S.push = false; S.regs = []; S.grp = {}; S.xMiss = ''; S.del = null; S.gproj = false; S.offText = ''; S.offSkip = new Set(); S.offOk = new Set(); S.calWait = null; S.calGone = false; S.offAsk = null; S.calPick = undefined; paintProj();
    if (gid && S.dd[gid]) {
      S.loading = true; render();
      try { S.data = await dd.loadClass(gid); S.mm = dd.markMap(S.data.marks); S.live = S.data.live ? { ...S.data.live } : null; staleLive(); await loadX(); await autoMerge(); if (S.dd[gid].link) await syncCal(); }
      catch (e) { toast(e.message); }
      if (S.gid !== gid) return;
      S.loading = false;
      S.sel = dd.curSession(sess());
    }
    if (!first || !dead) { render(); needRows(); }
  }

  /* ---------- v146: bạn tự điền + nhóm nháp ---------- */
  async function loadX() {
    const g = S.gid, v = S.xv;
    try { const x = await dd.loadExtra(g); if (S.gid !== g || S.xv !== v) return false; const ch = JSON.stringify([x.regs, x.groups]) !== JSON.stringify([S.regs, S.grp]); S.regs = x.regs; S.grp = x.groups; S.xMiss = ''; return ch; }
    catch (e) { if (!e.missing) throw e; S.xMiss = e.message; return false; }
  }
  // MSSV và họ tên đều khớp thì ghép luôn, không cần hỏi
  async function autoMerge() {
    if (!S.regs.length || !inClass().length) return;
    const m = dd.matchRegs(S.regs, inClass()).exact; if (!m.length) return;
    await doMerge(m); toast(`${m.length} bạn tự điền đã khớp với danh sách lớp, dấu điểm danh được chuyển sang.`);
  }
  async function doMerge(list) {
    if (!list.length) return; const g = S.gid;
    await dd.mergeRegs(g, list.map((x) => ({ from: x.r.id, to: x.o.id })));
    const r = await dd.loadClass(g); S.xv++; if (S.gid !== g) return; S.data = r; S.mm = dd.markMap(r.marks); await loadX();
  }
  // đọc bản mới nhất của hồ sơ lớp, sửa, ghi lại. Phòng Hội Đồng dựng lại ở lần mở sau.
  async function editBook(fn) {
    if (opts.flush) await opts.flush();
    const g = await hd.getGradebook(S.gid); if (!g) throw new Error('Lớp này đã bị xoá ở nơi khác. Bấm Làm mới.');
    g.students = g.students || []; g.asm = g.asm || [];
    const out = fn(g); await hd.saveGradebook(g);
    const i = S.gbs.findIndex((x) => x.id === g.id); if (i >= 0) S.gbs[i] = g; opts.onGradebook && opts.onGradebook();
    return out;
  }
  // mở lại trạm: lấy danh sách lớp mới nhất (Phòng Hội Đồng có thể vừa thêm, sửa, xoá lớp)
  async function syncList() {
    try {
      if (opts.flush) await opts.flush();
      const r = await dd.loadAdmin(); if (dead) return; S.gbs = r.gradebooks; S.dd = r.dd;
      if (!gb()) { await openClass((shown()[0] || S.gbs[0] || {}).id || null); return; }
      await autoMerge(); if (ddc() && ddc().link) await syncCal(); if (!root.querySelector('input:focus,textarea:focus,select:focus')) render();
    } catch (e) { /* giữ màn hình đang có */ }
  }
  /* ---------- v147: theo lịch Thinh's Island ---------- */
  async function loadRows(force) { if (S.rows && !force) return S.rows; try { S.rows = await lich.teachRows(); S.calErr = ''; } catch (e) { S.rows = null; S.calErr = e.message; } return S.rows; }
  const OFF_ERR = { live: 'Đang mở QR điểm danh. Đóng điểm danh rồi lịch mới đổi được.', changed: 'Lịch vừa đổi ở tab khác, đang tải lại.', gone: 'Lớp này đã tắt điểm danh.' };
  // trả về true nếu lịch đổi. Có dấu điểm danh sẽ mất thì chờ xác nhận.
  async function syncCal(link, force) {
    const gid = S.gid, data = S.dd[gid]; if (!data || !(link || data.link)) return false; if (!(await loadRows(true)) || S.gid !== gid) return false;
    const p = lich.planOf(data, S.rows, link); S.calGone = !!(p && p.gone); S.calWait = null; if (!p || p.gone || (!p.changed && !link)) return false;
    try {
      const r = await lich.applyPlan(gid, p, force);
      if (!r.ok) {
        if (r.err === 'drop') S.calWait = { link, n: r.n, text: lich.diffText(p), lost: p.lost }; else if (r.err === 'changed') { S.dd[gid] = (await dd.getDD(gid)) || data; if (link || force) toast(OFF_ERR.changed); }
        else if (link || force) toast(OFF_ERR[r.err] || 'Chưa đổi được lịch.'); return false;
      }
      S.dd[gid] = { ...data, ...p.patch };
      if (p.dates || r.leaves) { const x = await dd.loadClass(gid); if (S.gid !== gid) return true; S.data = x; S.mm = dd.markMap(x.marks); await loadX(); S.sel = dd.curSession(sess()); const t = lich.diffText(p); if (t) toast(`Lịch đổi theo Thinh's Island: ${t}.${r.leaves ? ` ${r.leaves} phiếu xin nghỉ của buổi đã nghỉ được bỏ.` : ''}`); }
      return true;
    } catch (e) { S.calErr = e.message; if (link || force) toast(e.message); return false; }
  }
  const evOn = (d) => (S.rows || []).find((x) => ddc().link && ddc().link.ev[x.id] === d && x.date === d && x.status !== 'cancelled');
  /* ---------- v147: có mặt hết / vắng hết cho một buổi ----------
     bulk[ngày] = {m:'C'|'V', prev:{sid:[cg,dg]}}. Trả lại bình thường: ô nào còn đúng dấu đánh hàng loạt thì về như trước, ô bạn tự sửa (hoặc SV quét QR) thì giữ. */
  const bulkOf = (k) => ((ddc() && ddc().bulk) || {})[sess()[k]] || null;
  async function setBulk(mode) {
    const k = S.sel, date = sess()[k], cur = bulkOf(k); if (!date || S.busy || (cur ? cur.m : '') === mode) return; if (pending.size) { toast('Đang lưu, thử lại sau một giây.'); return; }
    const st = studs(), prev = cur ? { ...cur.prev } : Object.fromEntries(st.map((s) => { const c = cell(s.id, k); return [s.id, [c.cg || '', c.dg ? 1 : 0]]; }));
    const put = [], del = []; let keep = 0;
    st.forEach((s) => {
      const c = cell(s.id, k); if (c.cg === 'P') return; // có phép thì không đụng
      if (cur && c.cg !== cur.m) { if (c.cg) { keep++; return; } if (!mode) return; }
      const b = prev[s.id] || (cur ? null : ['', 0]); if (!mode && !b) return;
      const to = mode ? { cg: mode, dg: mode === 'V' ? false : c.dg || !!(b && b[1]) } : { cg: b[0] || null, dg: !!b[1] || c.dg };
      if (to.cg || to.dg) put.push({ gid: S.gid, sid: s.id, k, ...to }); else del.push(s.id); setCell(s.id, k, to);
    });
    const bulk = { ...(ddc().bulk || {}) }; if (mode) bulk[date] = { m: mode, prev }; else delete bulk[date];
    const gid = S.gid; S.busy = true; S.dd[gid] = { ...ddc(), bulk }; setSave('Đang lưu…'); render();
    try { await dd.patchDD(gid, { bulk }); await dd.setMarks(put); await dd.delMarks(gid, k, del); setSave('Đã lưu'); toast(mode === 'C' ? `Buổi ${k + 1}: có mặt hết. Bấm vào bạn nào vắng, một lần là đổi.` : mode === 'V' ? `Buổi ${k + 1}: vắng hết. Bấm vào bạn có mặt, hoặc mở QR, ai quét thì tự thành có mặt.` : `Buổi ${k + 1} đã trả lại bình thường.${keep ? ` Giữ ${keep} ô bạn đã sửa hoặc sinh viên đã quét.` : ''}`); }
    catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
    S.busy = false; render();
  }
  async function clearSession() {
    const k = S.sel, date = sess()[k], ids = Object.keys(S.mm).filter((sid) => S.mm[sid][k]), bulk = { ...(ddc().bulk || {}) }; delete bulk[date];
    setSave('Đang lưu…'); try { await dd.patchDD(S.gid, { bulk }); await dd.delMarks(S.gid, k, ids); S.dd[S.gid] = { ...ddc(), bulk }; ids.forEach((sid) => { delete S.mm[sid][k]; }); setSave('Đã lưu'); toast(`Đã xoá hết dấu của buổi ${k + 1}.`); } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
    render();
  }
  function setOpt(patch) { const gid = S.gid, d = { ...(ddc() || {}) }; d.opt = { ...opt(), ...patch }; S.dd[gid] = d; setSave('Đang lưu…'); return dd.patchDD(gid, { opt: d.opt }).then(() => setSave('Đã lưu')).catch((er) => { setSave('Lỗi lưu', true); toast(er.message); throw er; }); }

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
    const of = q('#gv_offPrev'); if (of) of.innerHTML = offPreview();
    const lq = q('#gv_lvQR'); if (lq) qrInto(lq, leaveURL(), 132);
    const gq = q('#gv_grpQR'); if (gq) qrInto(gq, grpURL(), 132);
  }
  const leaveURL = () => `${shareURL(S.gid)}&p=1`;
  const grpURL = () => `${shareURL(S.gid)}&g=1`;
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
      <div class="acts"><button class="btn sm ${S.imp ? '' : 'pri'}" data-act="imp">${S.imp ? '✕ Đóng' : '＋ Tạo lớp / nhập danh sách'}</button><button class="btn sm" data-act="reload">↻ Làm mới</button></div></div>
    ${S.imp ? importBox() : ''}
    <div class="gv-pick">
      <label class="exampick"><span>Trường</span><select class="in" data-f="fs"><option value="">Tất cả</option>${schools().map((x) => `<option ${x === S.fs ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <label class="exampick"><span>Học kỳ</span><select class="in" data-f="ft"><option value="">Tất cả</option>${terms().map((x) => `<option ${x === S.ft ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
      <div class="gv-chips">${shown().map((c) => `<button class="gv-chip${c.id === S.gid ? ' on' : ''}" data-gid="${esc(c.id)}"><b>${esc(c.name || 'Lớp')}${S.dd[c.id] ? '' : ' <span class="hint">· chưa bật</span>'}</b><small>${esc(c.course || '')}${c.school ? ' · ' + esc(c.school) : ''} · ${(c.students || []).length} SV</small></button>`).join('') || '<span class="hint">Chưa có lớp nào. Bấm “Tạo lớp / nhập danh sách”.</span>'}</div>
    </div>
    ${g && S.del === g.id ? delBox(g) : ''}
    ${!g ? '' : !ddc() ? enableBox(g) : S.loading ? '<p class="hint">Đang tải…</p>' : classView(g)}`;
  }

  /* v146: xoá lớp ở cả hai phòng */
  const delBtn = () => `<button class="btn sm danger" data-act="delAsk">🗑 Xoá lớp</button>`;
  const hasScore = (g) => (g.asm || []).some((A) => Object.keys(A.scores || {}).length || [...Object.values(A.gs || {}), ...Object.values(A.is || {})].some((o) => o && Object.keys(o).length));
  function delBox(g) {
    const n = (g.students || []).length, marks = Object.values(S.mm).reduce((a, m) => a + Object.keys(m).length, 0);
    return `<section class="box gv-del" role="alert"><h3>Xoá lớp ${esc(g.name)}? <small>${[g.course, g.school, g.term].filter(Boolean).map(esc).join(' · ')}</small></h3>
      <p>Lớp sẽ biến mất ở <b>cả Phòng Giáo Vụ và Phòng Hội Đồng</b>, sinh viên cũng không xem được nữa. Lớp đang có ${n} sinh viên${S.regs.length ? `, ${S.regs.length} bạn tự điền` : ''}${marks ? `, ${marks} dấu điểm danh` : ''}${hasScore(g) ? ', <b>đã có điểm chấm</b>' : ''}.</p>
      <p class="hint">${S.canRestore ? 'Xoá nhầm thì vào Phòng Hội Đồng → Khoá & sao lưu → Lớp đã xoá để lấy lại, cả điểm lẫn điểm danh.' : S.canRestore === false ? '<b style="color:var(--bad)">Chưa có bản sao lưu (chưa chạy migration_v140), nên xoá rồi không lấy lại được.</b>' : 'Đang kiểm tra sao lưu…'}</p>
      <div class="acts"><button class="btn sm" data-act="delNo">Giữ lại</button><button class="btn sm danger" data-act="delYes"${S.busy || S.canRestore == null ? ' disabled' : ''}>Xoá ở cả hai phòng</button></div></section>`;
  }
  async function deleteClass() {
    const g = gb(); if (!g || S.busy) return; S.busy = true; setSave('Đang xoá…');
    try {
      if (opts.flush) await opts.flush();
      pending.forEach((t) => clearTimeout(t)); pending.clear();
      if (liveOpen()) await dd.endLive(g.id, true);
      await hd.deleteGradebook(g.id); // dấu điểm danh để nguyên trong kho: khôi phục lớp thì có lại
      S.gbs = S.gbs.filter((x) => x.id !== g.id); S.live = null; S.proj = false; S.tab = 'grid'; opts.onGradebook && opts.onGradebook();
      setSave('Đã lưu'); toast(`Đã xoá lớp ${g.name} ở cả hai phòng.`); S.busy = false;
      if (!shown().length) { S.fs = ''; S.ft = ''; }
      await openClass((shown()[0] || S.gbs[0] || {}).id || null);
    } catch (e) { S.busy = false; setSave('Chưa xoá', true); toast(e.message); render(); }
  }

  function enableBox(g) {
    const n0 = !(g.students || []).length;
    return `<section class="box gv-enable">
      <h3><span>${esc(g.name)} chưa bật điểm danh <small>${(g.students || []).length} sinh viên · từ Phòng Hội Đồng</small></span> ${delBtn()}</h3>
      <form id="gv_enable" class="gv-form">
        <div class="gv-calpick" style="flex-basis:100%"><b>🏝 Lấy lịch từ Thinh's Island</b>${S.rows ? calSelect(suggest()) : `<span class="hint">${esc(S.calErr || 'Đang đọc lịch…')}</span>`}<p class="hint">${S.rows && chosen() ? 'Buổi học, ngày nghỉ và ngày bù lấy theo lịch này.' : 'Không chọn thì tự đặt ngày ở dưới.'}</p></div>
        ${S.rows && chosen() ? '' : `
        <label class="lab">Ngày buổi 1<input class="in" type="date" name="start" value="${dd.todayISO()}" required></label>
        <label class="lab">Số buổi<input class="in" type="number" name="n" value="15" min="1" max="60"></label>
        <label class="lab">Cách nhau (ngày)<input class="in" type="number" name="step" value="7" min="1" max="30"></label>`}
        <button class="btn pri" type="submit">Bật điểm danh cho lớp này</button>
      </form>
      <p class="hint" style="margin:8px 0 0">Bật xong có thể sửa từng ngày học, bật phiếu xin nghỉ, Trễ, điểm danh 2 lần (đầu giờ ★) ở tab Cài đặt.${n0 ? ' <b>Lớp chưa có danh sách:</b> cứ bật, rồi mở QR cho sinh viên tự điền MSSV + họ tên, hoặc nhập danh sách ở tab Danh sách lớp.' : ''}</p>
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
        <h3 style="margin-bottom:4px"><span>${esc(g.name)} <small>${esc(g.course || '')}${g.school ? ' · ' + esc(g.school) : ''}${g.term ? ' · ' + esc(g.term) : ''}</small></span> ${delBtn()}</h3>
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
      <button class="${S.tab === 'list' ? 'on' : ''}" data-tab="list">Danh sách lớp${S.regs.length ? `<span class="gv-badge" title="Bạn tự điền chưa đối chiếu">${S.regs.length}</span>` : ''}</button>
      <button class="${S.tab === 'groups' ? 'on' : ''}" data-tab="groups">Nhóm${o.grpOpen ? ' <span class="gv-dot" title="Đang mở đăng ký"></span>' : ''}</button>
      <button class="${S.tab === 'leave' ? 'on' : ''}" data-tab="leave">Phiếu xin nghỉ${o.leave ? pend ? `<span class="gv-badge">${pend}</span>` : '' : ' <span class="hint">đang tắt</span>'}</button>
      <button class="${S.tab === 'visits' ? 'on' : ''}" data-tab="visits">Ai đã vào xem <span class="hint">${nv}/${st.length}</span></button>
      <button class="${S.tab === 'settings' ? 'on' : ''}" data-tab="settings">Cài đặt lớp & link</button>
    </nav>
    ${S.tab === 'leave' ? leaveTab() : S.tab === 'visits' ? visitsTab() : S.tab === 'settings' ? settingsTab() : S.tab === 'list' ? listTab() : S.tab === 'groups' ? groupsTab() : gridTab()}`;
  }

  function legend(o) {
    const sw = (c, t) => `<span class="gv-cell ${c} sm">${t}</span>`;
    return `<div class="gv-legend"><span>${sw('C', '✓')}Có mặt</span>${o.late ? `<span>${sw('T', 'T')}Trễ${o.lateRule ? ` (${o.lateRule} lần = 1 vắng)` : ' (không trừ)'}</span>` : ''}<span>${sw('V', '✗')}Vắng</span>${o.leave ? `<span>${sw('P', 'P')}Có phép, tính có mặt (tối đa ${o.leaveMax})</span>` : ''}${o.early ? `<span><span class="gv-eg on sm">★</span>Có đầu giờ (điểm cộng)</span><span><span class="gv-eg sm">☆</span>Thiếu đầu giờ</span>` : ''}</div>`;
  }
  function rowHTML(s, i) {
    const o = opt(), ss = sess(), k = S.sel, t = dd.stats(o, S.mm[s.id]);
    return `<td class="sl mono gv-n">${i + 1}</td><td class="sl2 gv-nm"><b>${esc(s.name)}</b><small>${esc(s.mssv || '')}${s.tmp ? ' <em class="gv-tmp">tự điền</em>' : ''}</small></td>
      ${ss.map((d, j) => { const c = cell(s.id, j); return `<td class="${j === k ? 'cur' : ''}">${o.early ? `<button class="gv-eg${c.dg ? ' on' : ''}" data-eg="${j}" title="Đầu giờ">${c.dg ? '★' : '☆'}</button>` : ''}<button class="gv-cell ${c.cg || ''}" data-cg="${j}" aria-label="${esc(s.name)} buổi ${j + 1}">${SYM[c.cg] || '·'}</button></td>`; }).join('')}
      <td class="sum">${t.present}/${t.rec}</td>${o.late ? `<td class="sum">${t.T}</td>` : ''}<td class="sum${t.V ? ' bad' : ''}">${t.V}</td>${o.leave ? `<td class="sum${t.P >= o.leaveMax ? ' pk' : ''}">${t.P}/${o.leaveMax}</td>` : ''}
      ${o.early ? `<td class="sum">${t.E}${t.missE ? ` <span class="bad">(−${t.missE})</span>` : ''}</td><td class="sum gv-bonus${t.bonus === 0 ? ' zero' : ''}">+${fx(t.bonus)}</td>` : ''}`;
  }
  function gridTab() {
    const o = opt(), ss = sess(), k = S.sel, st = studs();
    if (!st.length && !o.selfReg) return `<section class="box"><h3>Lớp chưa có sinh viên</h3><div class="gv-two">
      <div class="gv-opt"><b>Đã có danh sách</b><p class="hint">Chọn file Excel hoặc dán MSSV + họ tên.</p><button class="btn sm pri" data-tab="list">Nhập danh sách lớp</button></div>
      <div class="gv-opt"><b>Chưa có danh sách</b><p class="hint">Buổi đầu chiếu QR, sinh viên tự điền MSSV + họ tên và được điểm danh luôn. Có danh sách thật thì đối chiếu sau.</p><button class="btn sm" data-act="selfOn">Cho sinh viên tự điền</button></div></div></section>`;
    if (!ss.length) return `<section class="box"><p>Lớp chưa có buổi học nào. Thêm ngày ở tab <b>Cài đặt lớp & link</b>.</p></section>`;
    const lv = liveOpen() && S.live.k === k ? S.live.phase : '', bk = bulkOf(k), nMark = st.filter((s) => cell(s.id, k).cg || cell(s.id, k).dg).length, nFree = st.filter((s) => !cell(s.id, k).cg).length, mkd = ((ddc().cal || {}).mk || {});
    return `<section class="box">
      <div class="gv-tool">
        <b>Buổi ${k + 1} · ${wday(ss[k])} ${fmtD(ss[k])}${ss[k] === dd.todayISO() ? ' <span class="pill ok">hôm nay</span>' : ''}</b>
        <div class="gv-seg" role="group" aria-label="Đánh cả lớp buổi ${k + 1}">${[['', 'Bình thường'], ['C', '✓ Có mặt hết'], ['V', '✗ Vắng hết']].map(([m, t]) => `<button class="${m}${(bk ? bk.m : '') === m ? ' on' : ''}" data-bulk="${m}" aria-pressed="${(bk ? bk.m : '') === m}"${S.busy ? ' disabled' : ''}>${t}</button>`).join('')}</div>
        ${o.early ? `<button class="btn sm pri" data-act="live" data-ph="dau">📽 QR đầu giờ ★${lv === 'dau' ? ' · đang mở' : ''}</button><button class="btn sm" data-act="live" data-ph="cuoi">📽 QR cuối giờ${lv === 'cuoi' ? ' · đang mở' : ''}</button>`
          : `<button class="btn sm pri" data-act="live" data-ph="one">📽 Mở QR điểm danh${lv === 'one' ? ' · đang mở' : ''}</button>`}
        <span style="flex:1"></span>
        <button class="btn sm" data-act="xlsx">⬇ Xuất Excel</button>
        <button class="btn sm${S.push ? ' pri' : ''}" data-act="push">→ Đổ sang Phòng Hội Đồng</button>
      </div>
      ${S.push ? pushBox() : ''}
      ${calWaitBox()}
      ${bk || (nMark && st.length) ? `<div class="gv-sub2"><span class="hint">${bk ? `Buổi ${k + 1} đang để <b>${bk.m === 'C' ? 'có mặt hết' : 'vắng hết'}</b>, bấm một lần vào ô để đổi bạn ${bk.m === 'C' ? 'vắng' : 'có mặt'}. Chọn “Bình thường” để trả lại như trước.` : ''}</span>${nFree && !bk ? `<button class="btn sm ghost" data-act="allC">✓ ${nFree} ô trống → Có mặt</button><button class="btn sm ghost" data-act="allV" title="Sau khi đóng QR: bạn nào chưa quét thì ghi Vắng">✗ ${nFree} ô trống → Vắng</button>` : ''}${nMark ? '<button class="btn sm ghost" data-act="clearSes">Xoá hết dấu buổi này</button>' : ''}</div>` : ''}
      ${!st.length ? '<div class="gv-note" style="margin-bottom:12px"><b>Lớp chưa có danh sách.</b> Mở QR, sinh viên quét rồi tự điền MSSV + họ tên, tên sẽ hiện dần ở bảng dưới.</div>' : S.regs.length ? `<div class="gv-note" style="margin-bottom:12px"><b>${S.regs.length} bạn tự điền tên</b>, chưa đối chiếu với danh sách chính thức. <button class="btn sm" data-tab="list">Đối chiếu</button></div>` : ''}
      ${legend(o)}
      <p class="hint" style="margin:-2px 0 10px">Bấm ô để đổi: ${bk ? `${bk.m === 'C' ? '✓ → ✗' : '✗ → ✓'}${o.late ? ' → T' : ''}${o.leave ? ' → P' : ''}` : `· → ✓ → ${o.late ? 'T → ' : ''}✗ → ${o.leave ? 'P → ' : ''}·`}${o.early ? '. Bấm ☆ phía trên để bật/tắt đầu giờ' : ''}. Bấm tiêu đề cột để chọn buổi.</p>
      <div class="gv-gwrap"><table class="gv-g">
        <thead><tr><th class="sl">#</th><th class="sl2">Sinh viên</th>${ss.map((d, j) => `<th class="ses${j === k ? ' cur' : ''}" data-ses="${j}"${mkd[d] != null ? ` title="Buổi bù${mkd[d] ? ' cho ' + fmtD(mkd[d]) : ''}"` : ''}><b>B${j + 1}</b>${fmtD(d)}${mkd[d] != null ? '<em class="gv-mk">bù</em>' : ''}</th>`).join('')}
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

  /* ---------- v146: danh sách lớp, tự điền và đối chiếu ---------- */
  const missBox = () => `<div class="gv-banner"><b>Chưa chạy <code>supabase/migration_v146_tu_dien_va_nhom.sql</code>.</b> Mở Supabase → SQL Editor, dán file đó và bấm Run, rồi tải lại trang.</div>`;
  function official() { // danh sách đang có + file vừa dán
    const cur = inClass(), by = new Set(cur.map((s) => dd.keyMssv(s.mssv))), file = parsePeople(S.offText), add = file.filter((p) => !by.has(dd.keyMssv(p.mssv)));
    return { cur, file, add, all: cur.concat(add) };
  }
  const near = (a, b) => { const x = dd.norm(a).split(' '), y = new Set(dd.norm(b).split(' ')); return x.filter((w) => y.has(w)).length >= Math.ceil(Math.max(x.length, y.size) / 2); };
  const willDo = (kind, x) => (S.offOk.has(x.r.id) ? true : S.offSkip.has(x.r.id) ? false : kind === 'typo' || near(x.r.name, x.o.name));
  function offPreview() {
    const O = official(); if (S.offText.trim() && !O.file.length) return '<p class="hint" style="margin:0">Chưa đọc được dòng nào. Mỗi dòng cần có MSSV và họ tên.</p>';
    if (!O.file.length && !(O.cur.length && S.regs.length)) return S.regs.length ? '<p class="hint" style="margin:0">Chọn file hoặc dán danh sách chính thức để bắt đầu đối chiếu.</p>' : '';
    const M = dd.matchRegs(S.regs, O.all); M.absent = M.absent.filter((o) => !(o.id && Object.values(S.mm[o.id] || {}).some((c) => c.cg || c.dg))); // bạn đã có dấu thì không tính là chưa điền
    const names = (l, f) => l.slice(0, 60).map(f).join('') + (l.length > 60 ? `<div class="hint">… và ${l.length - 60} bạn nữa</div>` : '');
    const row = (a, b) => `<div class="gv-vrow"><span>${a}</span><span class="mono hint">${b}</span></div>`;
    const pick = (kind, x) => `<label class="gv-vrow gv-pk"><input type="checkbox" data-mt="${esc(x.r.id)}" ${willDo(kind, x) ? 'checked' : ''}><span><b>${esc(x.o.name)}</b> <span class="mono">${esc(x.o.mssv)}</span><small>bạn ấy điền: ${esc(x.r.name)} · <span class="mono">${esc(x.r.mssv)}</span></small></span></label>`;
    const gone = O.file.length ? O.cur.filter((s) => !O.file.some((p) => dd.keyMssv(p.mssv) === dd.keyMssv(s.mssv))) : [];
    const col = (cls, t, n, body, hint) => (n ? `<div class="gv-vcol"><h4>${t} <span class="pill ${cls}">${n}</span></h4>${hint ? `<p class="hint" style="margin:0 0 6px">${hint}</p>` : ''}${body}</div>` : '');
    const nPick = [...M.rename.filter((x) => willDo('rename', x)), ...M.typo.filter((x) => willDo('typo', x))].length, nm = M.exact.length + nPick;
    return `${O.file.length ? `<div class="gv-note" style="margin-bottom:12px">Đọc được <b>${O.file.length} sinh viên</b>: ${O.add.length ? `<b>${O.add.length}</b> bạn mới sẽ thêm vào lớp` : 'không có bạn nào mới'}${O.file.length - O.add.length ? `, ${O.file.length - O.add.length} bạn đã có sẵn` : ''}.</div>` : ''}
      <div class="gv-vis">
        ${col('ok', 'Khớp hoàn toàn', M.exact.length, names(M.exact, (x) => row(esc(x.o.name), esc(x.o.mssv))))}
        ${col('warn', 'Cùng MSSV, khác tên', M.rename.length, M.rename.map((x) => pick('rename', x)).join(''), 'Tick thì ghép, lớp dùng tên trong danh sách chính thức.')}
        ${col('warn', 'Cùng tên, lệch MSSV', M.typo.length, M.typo.map((x) => pick('typo', x)).join(''), 'Có thể gõ nhầm MSSV. Tick thì ghép.')}
        ${S.regs.length ? col('bad', 'Có trong danh sách, chưa điền', M.absent.length, names(M.absent, (o) => row(esc(o.name), esc(o.mssv))), 'Có thể vắng buổi đó.') : ''}
        ${col('bad', 'Tự điền, không có trong danh sách', M.extra.length, names(M.extra, (x) => row(esc(x.name), esc(x.mssv))), 'Giữ nguyên ở mục bên trên để bạn quyết từng người.')}
        ${col('warn', 'Có trong lớp, không có trong file', gone.length, names(gone, (s) => row(esc(s.name), esc(s.mssv))), 'Không tự xoá. Muốn bỏ thì xoá ở Phòng Hội Đồng.')}
      </div>
      ${O.add.length || nm ? `<div class="acts" style="margin-top:12px"><button class="btn pri" data-act="offApply"${S.busy ? ' disabled' : ''}>${[O.add.length ? `Thêm ${O.add.length} bạn vào lớp` : '', nm ? `${O.add.length ? 'ghép' : 'Ghép'} ${nm} bạn tự điền` : ''].filter(Boolean).join(', ')}</button></div>` : ''}`;
  }
  async function applyOfficial() {
    if (S.busy) return; S.busy = true; setSave('Đang lưu…');
    try {
      const O = official(); let added = 0;
      if (O.add.length) await editBook((g) => {
        const has = new Set(g.students.map((s) => dd.keyMssv(s.mssv))), was = g.students.length; if (was) freezeStt(g.students);
        O.add.forEach((p) => { if (has.has(dd.keyMssv(p.mssv))) return; has.add(dd.keyMssv(p.mssv)); g.students.push({ id: uid(), mssv: p.mssv, name: p.name, group: '', ...(!was && p.stt ? { stt: p.stt } : {}) }); added++; });
      });
      const M = dd.matchRegs(S.regs, inClass()), list = [...M.exact, ...M.rename.filter((x) => willDo('rename', x)), ...M.typo.filter((x) => willDo('typo', x))];
      await doMerge(list); S.offText = ''; S.offSkip.clear(); S.offOk.clear(); setSave('Đã lưu');
      toast(`${added ? `Đã thêm ${added} bạn vào lớp. ` : ''}${list.length ? `Đã ghép ${list.length} bạn tự điền, dấu điểm danh giữ nguyên. ` : ''}${S.regs.length ? `Còn ${S.regs.length} bạn cần xem.` : ''}`);
    } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
    S.busy = false; render();
  }
  async function takeRegs(ids) { // nhận bạn tự điền vào danh sách chính thức
    if (S.busy || !ids.length) return; S.busy = true; setSave('Đang lưu…');
    try {
      const list = S.regs.filter((x) => ids.includes(x.id));
      await editBook((g) => { const has = new Set(g.students.map((s) => dd.keyMssv(s.mssv))); if (g.students.length) freezeStt(g.students); list.forEach((p) => { if (!has.has(dd.keyMssv(p.mssv))) g.students.push({ id: uid(), mssv: p.mssv, name: p.name, group: '' }); }); });
      await doMerge(dd.matchRegs(list, inClass()).exact); setSave('Đã lưu'); toast(`Đã nhận ${list.length} bạn vào danh sách lớp.`);
    } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
    S.busy = false; render();
  }
  function listTab() {
    const o = opt(), n = inClass().length, ss = sess(), by = new Set(inClass().map((s) => dd.keyMssv(s.mssv)));
    const t = (iso) => new Date(iso).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    return `${S.xMiss ? missBox() : `<section class="box"><h3><span>Sinh viên tự điền <small>${S.regs.length ? `${S.regs.length} bạn chưa đối chiếu` : 'chưa có bạn nào cần đối chiếu'}</small></span>${S.regs.length ? `<button class="btn sm" data-act="regAll">Nhận tất cả vào lớp</button>` : ''}</h3>
      <label class="gv-sw" style="margin-bottom:12px"><input type="checkbox" class="gv-tg" data-opt="selfReg" ${o.selfReg ? 'checked' : ''}><span><b>Cho sinh viên tự điền tên khi quét QR</b><span class="hint">Dùng cho buổi đầu chưa có danh sách. Bạn nào chưa có tên trong lớp thì quét QR điểm danh, điền MSSV + họ tên và được điểm danh luôn. Có danh sách thật rồi thì tắt đi.</span></span></label>
      ${S.regs.length ? `<div class="gv-regs">${S.regs.map((x) => `<div class="gv-vrow"><span><b>${esc(x.name)}</b> <span class="mono hint">${esc(x.mssv)}</span><small>buổi ${x.k + 1}${ss[x.k] ? ' · ' + fmtD(ss[x.k]) : ''} · điền lúc ${t(x.created_at)}</small></span><span class="acts">${by.has(dd.keyMssv(x.mssv)) ? '<span class="pill warn">MSSV đã có tên khác</span>' : `<button class="btn sm" data-reg="take" data-id="${esc(x.id)}">Nhận vào lớp</button>`}
        ${n ? `<select class="in" data-regto="${esc(x.id)}" aria-label="Ghép ${esc(x.name)} với sinh viên trong danh sách"><option value="">Ghép với…</option>${inClass().map((s) => `<option value="${esc(s.id)}">${esc(s.name)} · ${esc(s.mssv || '')}</option>`).join('')}</select>` : ''}<button class="btn sm ghost" data-reg="drop" data-id="${esc(x.id)}">Xoá</button></span></div>`).join('')}</div>` : ''}</section>`}
    <section class="box"><h3>${S.regs.length ? 'Đối chiếu với danh sách chính thức' : 'Nhập danh sách chính thức'} <small>lớp đang có ${n} sinh viên · chỉ cần MSSV và Họ tên, chưa có nhóm cũng được</small></h3>
      <div style="display:grid;gap:12px"><label class="lab">File Excel (.xlsx, .csv)<input class="in" type="file" id="gv_offFile" accept=".xlsx,.xls,.csv"></label>
      <label class="lab">…hoặc dán danh sách (mỗi dòng: MSSV, Họ tên)<textarea class="in mono" id="gv_offText" rows="5" placeholder="2273010002	Trần Thị Mai Anh">${esc(S.offText)}</textarea></label>
      <div id="gv_offPrev"></div></div>
      <p class="hint" style="margin:10px 0 0">Sửa tên, xoá sinh viên ở <a href="#council" data-go-council="1" style="color:var(--info)">Phòng Hội Đồng</a>.</p></section>`;
  }

  /* ---------- v146: nhóm ---------- */
  const nat = (a, b) => a.localeCompare(b, 'vi', { numeric: true, sensitivity: 'base' });
  function groupMap() {
    const o = opt(), m = new Map(); for (let i = 1; i <= (+o.grpN || 0); i++) m.set('Nhóm ' + i, []);
    const none = []; studs().forEach((s) => { const g = grpOf(s); if (!g) none.push(s); else { if (!m.has(g)) m.set(g, []); m.get(g).push(s); } });
    return { list: [...m.entries()].sort((a, b) => nat(a[0], b[0])), none };
  }
  const grpDiff = () => inClass().filter((s) => S.grp[s.id] && S.grp[s.id].grp !== String(s.group || '').trim());
  function groupsTab() {
    if (S.xMiss) return missBox();
    const o = opt(), G = groupMap(), st = studs(), df = grpDiff().length, labels = G.list.map((x) => x[0]), tmp = temps().length;
    const mv = (s) => `<select class="in gv-mv" data-gmv="${esc(s.id)}" aria-label="Chuyển nhóm cho ${esc(s.name)}"><option value="">${grpOf(s) ? '⇄' : 'Xếp vào…'}</option>${labels.filter((l) => l !== grpOf(s)).map((l) => `<option value="g:${esc(l)}">${esc(l)}</option>`).join('')}<option value="new">＋ Nhóm mới</option>${grpOf(s) ? '<option value="out">Bỏ khỏi nhóm</option>' : ''}</select>`;
    const person = (s) => `<div class="gv-vrow"><span>${esc(s.name)}${S.grp[s.id] && S.grp[s.id].by_sv ? ' <em class="gv-tmp" title="Sinh viên tự chọn">tự chọn</em>' : ''}<small class="mono">${esc(s.mssv || '')}</small></span>${mv(s)}</div>`;
    return `<section class="box"><h3>Sinh viên tự đăng ký nhóm <small>Quét QR, nhập MSSV + họ tên, chọn nhóm còn chỗ</small></h3>
      <div class="gv-share"><div class="gv-qr" id="gv_grpQR"></div><div style="display:grid;gap:10px;min-width:0">
        <label class="gv-sw"><input type="checkbox" class="gv-tg" data-opt="grpOpen" ${o.grpOpen ? 'checked' : ''}><span><b>${o.grpOpen ? 'Đang mở đăng ký' : 'Mở đăng ký nhóm'}</b><span class="hint">${o.grpOpen ? 'Sinh viên vào nhóm, đổi nhóm được cho tới khi bạn tắt hoặc chốt.' : 'Tắt thì sinh viên chỉ xem được nhóm của mình.'}</span></span></label>
        <div class="gv-sub">Số nhóm <input class="in mono" type="number" data-num="grpN" value="${+o.grpN || 0}" min="0" max="60"> tối đa <input class="in mono" type="number" data-num="grpMax" value="${+o.grpMax || 5}" min="1" max="60"> bạn / nhóm ${+o.grpN && o.grpN * o.grpMax < st.length ? `<span class="pill warn">chỉ đủ chỗ cho ${o.grpN * o.grpMax}/${st.length} bạn</span>` : ''}</div>
        <div class="acts"><button class="btn sm pri" data-act="grpProj">📽 Chiếu QR đăng ký nhóm</button><button class="btn sm" data-act="grpLink">Sao chép link</button></div>
      </div></div></section>
    <section class="box"><div class="gv-tool"><b>${G.list.filter((x) => x[1].length).length} nhóm · ${st.length - G.none.length}/${st.length} bạn đã có nhóm</b>
        <button class="btn sm" data-act="grpRnd"${G.none.length ? '' : ' disabled'}>🎲 Xếp ngẫu nhiên ${G.none.length} bạn còn lại</button><span style="flex:1"></span>
        <button class="btn sm" data-act="grpXlsx">⬇ Xuất Excel</button>${df ? '<button class="btn sm ghost" data-act="grpUndo">Bỏ thay đổi</button>' : ''}<button class="btn sm pri" data-act="grpCommit"${df && !S.busy ? '' : ' disabled'}>✓ Chốt nhóm sang Phòng Hội Đồng${df ? ` (${df})` : ''}</button></div>
      <p class="hint" style="margin:-2px 0 12px">${df ? `${df} bạn vừa được xếp hoặc tự chọn nhóm, <b>chưa chốt</b>. Chốt xong Phòng Hội Đồng mới thấy nhóm mới.` : 'Nhóm ở đây đang giống Phòng Hội Đồng.'}${tmp ? ` ${tmp} bạn tự điền chưa đối chiếu sẽ chốt được sau khi vào danh sách lớp.` : ''}</p>
      <div class="gv-gcards">${G.none.length ? `<div class="gv-vcol none"><h4>Chưa có nhóm <span class="pill bad">${G.none.length}</span></h4>${G.none.map(person).join('')}</div>` : ''}
      ${G.list.map(([l, m]) => `<div class="gv-vcol"><h4>${esc(l)} <span class="pill ${m.length > o.grpMax ? 'warn' : m.length ? 'ok' : ''}">${m.length}/${o.grpMax}</span></h4>${m.map(person).join('') || '<p class="hint" style="margin:0">Còn trống</p>'}</div>`).join('')}</div>
      ${!st.length ? '<p class="hint">Lớp chưa có sinh viên. Nhập danh sách trước.</p>' : ''}</section>`;
  }
  async function putGroups(rows) {
    S.xv++; rows.forEach((x) => { S.grp[x.sid] = { sid: x.sid, grp: x.grp, by_sv: false }; }); render(); setSave('Đang lưu…');
    try { await dd.setGroups(S.gid, rows); S.xv++; setSave('Đã lưu'); } catch (e) { setSave('Lỗi lưu', true); toast(e.message); S.xv++; await loadX().catch(() => {}); render(); }
  }
  function randomGroups() {
    const o = opt(), G = groupMap(), pool = [...G.none]; if (!pool.length) return;
    if (!G.list.length) { const n = Math.max(1, Math.ceil(pool.length / (o.grpMax || 5))); for (let i = 1; i <= n; i++) G.list.push(['Nhóm ' + i, []]); setOpt({ grpN: n }).catch(() => {}); }
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    const cnt = G.list.map(([l, m]) => ({ l, n: m.length })), rows = pool.map((s) => { cnt.sort((a, b) => a.n - b.n || nat(a.l, b.l)); cnt[0].n++; return { sid: s.id, grp: cnt[0].l }; });
    putGroups(rows); const mx = Math.max(...cnt.map((c) => c.n)); toast(`Đã xếp ${rows.length} bạn.${mx > o.grpMax ? ` Không đủ chỗ nên có nhóm ${mx} bạn.` : ''}`);
  }
  async function commitGroups() {
    if (S.busy) return; S.busy = true; setSave('Đang lưu…');
    try {
      if (opt().grpOpen) await setOpt({ grpOpen: false }); // đóng trước để không ai đổi trong lúc chốt
      S.xv++; await loadX(); const ids = grpDiff().map((s) => s.id);
      if (ids.length) {
        if (hasScore(gb())) await hd.backupNow(S.gid).catch((e) => { if (!e.missing) throw e; });
        await editBook((g) => {
          const ch = g.students.filter((s) => S.grp[s.id] && S.grp[s.id].grp !== String(s.group || '').trim()); ch.forEach((s) => { s.group = S.grp[s.id].grp; });
          const cs = new Set(ch.map((s) => s.id)); // cả nhóm chung ngày thuyết trình
          g.asm.forEach((A) => { if (A.type !== 'rubric' || !A.sdate) return; ch.forEach((s) => { const mate = s.group && g.students.find((x) => !cs.has(x.id) && String(x.group || '').trim() === s.group && A.sdate[x.id]); if (mate) A.sdate[s.id] = A.sdate[mate.id]; }); });
        });
      }
      await dd.clearGroups(S.gid, inClass().filter((s) => S.grp[s.id]).map((s) => s.id)); S.xv++; await loadX(); setSave('Đã lưu');
      toast(`Đã chốt nhóm cho ${ids.length} bạn sang Phòng Hội Đồng và đóng đăng ký.`);
    } catch (e) { setSave('Chưa chốt', true); toast(e.message); }
    S.busy = false; render(); paintProj();
  }
  async function groupsXlsx() {
    const X = await import('xlsx'), g = gb(), no = classStt(studs()), rows = studs().map((s, i) => [no[i], s.mssv || '', s.name, grpOf(s)]).sort((a, b) => (!a[3] - !b[3]) || nat(a[3], b[3]) || a[0] - b[0]);
    const ws = X.utils.aoa_to_sheet([['STT', 'MSSV', 'Họ tên', 'Nhóm'], ...rows]); ws['!cols'] = [{ wch: 5 }, { wch: 13 }, { wch: 30 }, { wch: 10 }];
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Nhom'); X.writeFile(wb, `Nhom ${(g.name || 'lop').replace(/[\\/:*?"<>|]/g, '')}.xlsx`);
  }
  function groupProj() {
    const G = groupMap(), o = opt(), n = studs().length, fresh = projEl.hidden || !q('#gv_gpqr');
    const right = `<div class="gv-pjk">${esc(gb().name)} · ĐĂNG KÝ NHÓM</div><h2>Quét để chọn nhóm</h2><div class="hint">Nhập MSSV + họ tên rồi bấm vào nhóm còn chỗ, tối đa ${o.grpMax} bạn mỗi nhóm</div>
      <div class="gv-pjn"><div><b>${n - G.none.length}</b><span>/${n}</span><div class="hint">đã có nhóm</div></div></div>
      <div class="gv-pjg">${G.list.map(([l, m]) => `<div class="${m.length >= o.grpMax ? 'full' : ''}"><b>${esc(l)}</b><span>${m.length >= o.grpMax ? 'Đủ' : `${m.length}/${o.grpMax}`}</span></div>`).join('')}</div>
      <div class="acts"><button class="btn sm danger" data-act="grpClose">Đóng đăng ký</button></div>`;
    projEl.hidden = false;
    if (fresh) { projEl.innerHTML = `<div class="gv-pj"><button class="btn sm gv-pjx" data-act="grpHide">✕ Thu nhỏ</button><div class="gv-pjq" id="gv_gpqr"></div><div class="gv-pjt" id="gv_gpr"></div></div>`; qrInto(q('#gv_gpqr'), grpURL(), Math.min(380, Math.floor(innerWidth * 0.42))); }
    q('#gv_gpr').innerHTML = right;
  }

  function leaveTab() {
    const o = opt(), ss = sess(), by = new Map(studs().map((s) => [s.id, s]));
    // v148: các ngày gửi trong cùng một phiếu (cùng bạn, cùng lý do, gửi sát nhau) gom vào một thẻ
    const cards = []; [...((S.data && S.data.leaves) || [])].sort((a, b) => (b.created_at || '').localeCompare(a.created_at || '')).forEach((l) => {
      const C = cards.find((c) => c[0].sid === l.sid && c[0].reason === l.reason && c[0].proof === l.proof && Math.abs(new Date(c[0].created_at) - new Date(l.created_at)) < 120000); if (C) C.push(l); else cards.push([l]);
    });
    cards.forEach((C) => C.sort((a, b) => a.k - b.k)); const nw = (C) => (C.some((l) => l.status === 'new') ? 0 : 1); cards.sort((a, b) => nw(a) - nw(b));
    const head = `<section class="box"><h3>Phiếu xin nghỉ của lớp ${esc(gb().name)} <small>Một link dùng cho cả lớp, cả học kỳ</small></h3>
      <div class="gv-lvset"><div style="display:grid;gap:12px;align-content:start">
        <label class="gv-sw"><input type="checkbox" class="gv-tg" data-opt="leave" ${o.leave ? 'checked' : ''}><span><b>${o.leave ? 'Đang nhận phiếu xin nghỉ' : 'Nhận phiếu xin nghỉ'}</b><span class="hint">Sinh viên gửi, bạn duyệt ở mục dưới. Được duyệt thì ghi P, tính là có mặt.</span>${o.leave ? `<span class="gv-sub">Tối đa <input class="in mono" type="number" data-num="leaveMax" value="${o.leaveMax}" step="1" min="0" max="10"> lần / học kỳ</span>` : ''}</span></label>
        ${o.leave ? `<div class="gv-share"><div class="gv-qr" id="gv_lvQR"></div><div style="display:grid;gap:8px;min-width:0"><code class="mono" style="font-size:12.5px;color:var(--info);word-break:break-all">${esc(leaveURL())}</code>
          <div class="acts"><button class="btn sm pri" data-act="lvLink">Sao chép link</button><button class="btn sm" data-act="lvMsg">Sao chép tin nhắn kèm link</button><a class="btn sm" href="${esc(leaveURL())}" target="_blank" rel="noopener">Mở trang thật ↗</a></div>
          <p class="hint" style="margin:0">Chỉ cần gửi link này <b>một lần</b>. Ai cần nghỉ thì mở link, nhập MSSV + họ tên, chọn ngày rồi ghi lý do. Ngày nghỉ, ngày bù đổi thì phiếu tự đổi theo.${o.share ? '' : ' <b style="color:var(--warn)">Lớp đang tắt “Cho sinh viên xem” nên link chưa vào được.</b>'}</p></div></div>` : ''}
      </div>
      <div class="gv-phone${o.leave ? '' : ' off'}" aria-label="Xem trước form xin nghỉ"><small>Sinh viên thấy như thế này</small><b>📝 Gửi phiếu xin nghỉ <span class="hint">· còn ${o.leaveMax} lượt</span></b>
        <span class="lab">Chọn ngày xin nghỉ</span><div class="fdays">${(() => { const up = ss.map((d, i) => [d, i]).filter(([d]) => d >= dd.todayISO()); return up.slice(0, 6).map(([d, i], n) => `<span class="${n === 1 || up.length === 1 ? 'on' : ''}"><b>${wday(d)} ${fmtD(d)}</b><small>Buổi ${i + 1}</small></span>`).join('') + (up.length > 6 ? `<span class="more">+${up.length - 6} ngày</span>` : '') || '<span class="hint">Không còn buổi nào</span>'; })()}</div>
        <span class="lab">Lý do (bắt buộc)</span><div class="fk ta"></div><span class="lab">Link minh chứng (không bắt buộc)</span><div class="fk hint">Ảnh giấy khám, lịch thực tập…</div><div class="fb">Gửi phiếu</div>
        <span class="hint">Gửi phiếu chưa có nghĩa là được phép. Thầy xem rồi mới đánh dấu P, và P được tính là có mặt.</span></div></div></section>`;
    return `${head}<section class="box"><h3>Phiếu xin nghỉ sinh viên gửi <small>Bạn đọc rồi tự quyết. “Đánh dấu Có phép” sẽ ghi P vào buổi đó.</small></h3>
      <div class="gv-lv">${cards.length ? cards.map((C) => { const l0 = C[0], s = by.get(l0.sid) || { name: '(SV đã rời lớp)', mssv: '' }, wait = C.some((l) => l.status === 'new');
        return `<div class="gv-lvi one${wait ? '' : ' done'}"><div>
          <div class="gv-meta"><b>${esc(s.name)}</b><span class="mono">${esc(s.mssv)}</span><span class="pill warn">Đã dùng ${usedP(l0.sid, -1)}/${o.leaveMax} lượt</span><span>gửi ${new Date(l0.created_at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</span></div>
          <p>${esc(l0.reason)}</p>${l0.proof ? `<div class="hint">📎 ${/^https?:\/\//.test(l0.proof) ? `<a href="${esc(l0.proof)}" target="_blank" rel="noopener" style="color:var(--info)">${esc(l0.proof)}</a>` : esc(l0.proof)}</div>` : ''}</div>
          <div class="gv-lvdays">${C.map((l) => { const full = usedP(l.sid, l.k) >= o.leaveMax; return `<div><span><b>${ss[l.k] ? `${wday(ss[l.k])} ${fmtD(ss[l.k])}` : ''}</b> <span class="hint">buổi ${l.k + 1}</span> ${l.status === 'done' ? '<span class="pill ok">Đã đánh dấu P</span>' : l.status === 'skip' ? '<span class="pill bad">Không duyệt</span>' : ''}</span><span class="gv-lvacts">${l.status === 'new' ? `<button class="btn sm pri" data-lv="ok" data-id="${l.id}" ${full ? 'disabled' : ''}>${full ? 'Hết lượt phép' : 'Đánh dấu Có phép'}</button><button class="btn sm ghost" data-lv="no" data-id="${l.id}">Không duyệt</button>` : `<button class="btn sm ghost" data-lv="undo" data-id="${l.id}">Hoàn tác</button>`}</span></div>`; }).join('')}</div></div>`; }).join('') : '<p class="hint">Chưa có phiếu nào.</p>'}</div></section>`;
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

  /* ---------- v147: lịch buổi học, nối Thinh's Island ---------- */
  function calWaitBox() {
    const w = S.calWait; if (!w) return '';
    return `<div class="gv-banner" role="alert" style="margin-bottom:12px"><b>Lịch trên Thinh's Island khác với lịch điểm danh</b>${w.text ? ` (${esc(w.text)})` : ''}. ${w.n} dấu điểm danh của ${w.lost.length ? 'buổi ' + w.lost.map((d) => fmtD(d)).join(', ') : 'buổi cũ'} sẽ bị bỏ nếu đổi theo.<div class="acts" style="margin-top:8px"><button class="btn sm danger" data-act="calForce">Đổi theo, bỏ ${w.n} dấu</button><button class="btn sm" data-act="calLater">Giữ lịch hiện tại</button></div></div>`;
  }
  const calSelect = (sug) => { const G = lich.calGroups(S.rows || []), pick = S.calPick !== undefined ? S.calPick : sug ? sug.id : ''; return `<select class="in" data-calpick="1" aria-label="Lớp trên Thinh's Island"><option value="">${G.length ? 'Chọn lớp trên Thinh\'s Island…' : 'Chưa có lịch dạy nào trên Thinh\'s Island'}</option>${G.map((x) => `<option value="${esc(x.id)}" ${x.id === pick ? 'selected' : ''}>${x === sug || (sug && x.id === sug.id) ? '★ ' : ''}${esc(x.label)}</option>`).join('')}</select>`; };
  const suggest = () => lich.guess(lich.calGroups(S.rows || []), gb(), ddc() ? sess() : []);
  const chosen = () => { const id = S.calPick !== undefined ? S.calPick : (suggest() || {}).id; return lich.calGroups(S.rows || []).find((x) => x.id === id) || null; };
  function sessBox() {
    const ss = sess(), c = ddc(), L = c.link, cal = c.cal || {}, mk = cal.mk || {}, offs = (L && cal.off) || [], f = (d) => `${wday(d)} ${fmtD(d)}/${d.slice(2, 4)}`;
    const chips = ss.map((d, i) => `<span class="gv-sd${d === dd.todayISO() ? ' today' : ''}"><b>B${i + 1}</b> ${f(d)}${mk[d] != null ? `<em class="gv-mk" title="${mk[d] ? 'Bù cho ' + fmtD(mk[d]) : 'Buổi bù'}">bù${mk[d] ? ' ' + fmtD(mk[d]) : ''}</em>` : ''}${L ? `<button data-offses="${i}" title="Cho nghỉ buổi này" aria-label="Cho nghỉ buổi ${i + 1}">nghỉ</button>` : `<button data-rmses="${i}" title="Xoá buổi này" aria-label="Xoá buổi ${i + 1}">✕</button>`}</span>`).join('');
    const A = S.offAsk, e = A && (S.rows || []).find((x) => x.id === A.id);
    const ask = A && e ? `<form id="gv_off" class="gv-form gv-offf"><b style="flex-basis:100%">${A.mk ? `Xếp buổi bù cho ${f(A.d)}` : `Cho nghỉ buổi ${f(A.d)}`}</b>
        ${A.mk ? '' : '<label class="lab">Lý do (chỉ bạn thấy)<input class="in" name="reason" placeholder="Nghỉ lễ, công tác…"></label>'}
        <label class="lab">Ngày bù${A.mk ? '' : ' (để trống nếu chưa xếp)'}<input class="in" type="date" name="date"${A.mk ? ' required' : ''}></label><label class="lab">Từ<input class="in" type="time" name="start" value="${esc(e.start)}"></label><label class="lab">Đến<input class="in" type="time" name="end" value="${esc(e.end)}"></label><label class="lab">Phòng<input class="in" name="place" value="${esc(e.place || '')}"></label>
        <button class="btn sm pri" type="submit">${A.mk ? 'Xếp buổi bù' : 'Cho nghỉ'}</button><button class="btn sm" type="button" data-act="offNo">Thôi</button></form>` : '';
    return `<section class="box"><h3><span>Buổi học <small>${ss.length} buổi${offs.length ? ` · ${offs.length} buổi nghỉ` : ''}</small></span>${L ? '<span class="acts"><button class="btn sm" data-act="calSync">↻ Cập nhật từ lịch</button><a class="btn sm" href="/island" target="_blank" rel="noopener">Mở Thinh\'s Island ↗</a><button class="btn sm ghost" data-act="calCut">Ngắt nối</button></span>' : ''}</h3>
      ${calWaitBox()}
      ${L ? `<div class="gv-note" style="margin-bottom:12px">🏝 Đang theo lịch <b>${esc(L.title)}</b>. Cho nghỉ, xếp bù hay kéo buổi sang ngày khác ở Thinh's Island thì ở đây đổi theo, và ngược lại.${S.calGone ? ' <b style="color:var(--warn)">Không còn thấy lớp này trên đảo, lịch đang giữ nguyên.</b>' : ''}</div>`
        : `<div class="gv-calpick"><b>🏝 Nối với lịch Thinh's Island</b>${S.calErr ? `<span class="hint" style="color:var(--warn)">${esc(S.calErr)}</span>` : S.rows ? `${calSelect(suggest())}<button class="btn sm pri" data-act="calLink"${chosen() ? '' : ' disabled'}>Nối lịch</button>` : '<span class="hint">Đang đọc lịch…</span>'}<p class="hint">Nối rồi thì ngày nghỉ, ngày bù lấy từ đảo, dấu điểm danh đi theo đúng buổi.</p></div>`}
      ${ask}
      <div class="gv-sess">${chips}</div>
      ${offs.length ? `<div class="gv-offs"><b>Đã cho nghỉ</b>${offs.map((x) => `<div class="gv-vrow"><span><s>${f(x.d)}</s> ${x.to && x.to.length ? `→ bù ${x.to.map(f).join(', ')}` : '<span class="pill warn">chưa xếp bù</span>'}${x.r ? `<small>${esc(x.r)}</small>` : ''}</span><span class="acts">${x.to && x.to.length ? '' : `<button class="btn sm" data-offmk="${esc(x.id)}" data-d="${x.d}">Xếp buổi bù</button>`}<button class="btn sm ghost" data-offback="${esc(x.id)}">Học lại bình thường</button></span></div>`).join('')}</div>` : ''}
      ${L ? '' : `<form id="gv_addses" class="gv-form" style="margin-top:12px"><label class="lab">Thêm buổi<input class="in" type="date" name="d" required></label><button class="btn sm" type="submit">＋ Thêm</button></form>
      <form id="gv_regen" class="gv-form" style="margin-top:8px"><label class="lab">Tạo lại từ ngày<input class="in" type="date" name="start" value="${ss[0] || dd.todayISO()}" required></label><label class="lab">Số buổi<input class="in" type="number" name="n" value="${ss.length || 15}" min="1" max="60"></label><label class="lab">Cách nhau (ngày)<input class="in" type="number" name="step" value="7" min="1" max="30"></label><button class="btn sm" type="submit">Tạo lại lịch</button></form>
      <p class="hint" style="margin:8px 0 0">Xoá hay thêm buổi thì dấu điểm danh vẫn đi theo đúng ngày. Tạo lại lịch giữ dấu của những ngày còn trong lịch mới.</p>`}
    </section>`;
  }

  function settingsTab() {
    const o = opt(), ss = sess(), g = gb();
    const sw = (key, title, desc, sub = '') => `<label class="gv-sw"><input type="checkbox" class="gv-tg" data-opt="${key}" ${o[key] ? 'checked' : ''}><span><b>${title}</b><span class="hint">${desc}</span>${o[key] && sub ? `<span class="gv-sub">${sub}</span>` : ''}</span></label>`;
    const num = (key, step, min, max) => `<input class="in mono" type="number" data-num="${key}" value="${o[key]}" step="${step}" min="${min}" max="${max}">`;
    return `<section class="box"><h3>Công tắc cho lớp ${esc(g.name)} <small>Mỗi lớp, mỗi trường một kiểu</small></h3>
      <div class="gv-sets">
        ${sw('leave', 'Phiếu xin nghỉ', 'Sinh viên gửi phiếu ở trang điểm danh, bạn xem rồi đánh dấu P. Có phép được tính là có mặt.', `Tối đa ${num('leaveMax', 1, 0, 10)} lần / học kỳ <button type="button" class="btn sm" data-tab="leave">Xem form và lấy link</button>`)}
        ${sw('late', 'Trạng thái Trễ', 'Đánh tay, hoặc tự ghi khi quét QR điểm danh (1 lần) sau thời gian mở.', `Quy đổi <select class="in" data-num="lateRule">${[0, 2, 3, 4].map((v) => `<option value="${v}" ${+o.lateRule === v ? 'selected' : ''}>${v ? `${v} lần trễ = 1 vắng` : 'không trừ'}</option>`).join('')}</select>`)}
        ${sw('early', 'Điểm danh 2 lần: đầu giờ ★ + cuối giờ', 'Đầu giờ (QR đổi mã mỗi 20 giây) tính điểm cộng. Cuối giờ (QR hoặc đánh tay) tính chuyên cần. Tắt thì điểm danh 1 lần, không có điểm cộng.', `QR đầu giờ mở ${num('earlyMin', 1, 1, 60)} phút · đủ đầu giờ +${num('bonusMax', 0.5, 0, 5)} · mỗi buổi thiếu −${num('perAbs', 0.05, 0, 2)}`)}
        ${!o.early ? `<div class="gv-sw"><span class="gv-ic">⏱</span><span><b>Thời gian mở QR điểm danh</b><span class="hint">Quét trong thời gian này ghi ✓, sau đó ghi Trễ (nếu bật Trễ).</span><span class="gv-sub">Mở ${num('earlyMin', 1, 1, 60)} phút</span></span></div>` : ''}
        ${sw('share', 'Cho sinh viên xem', 'Tắt thì lớp này ẩn khỏi trang điểm danh của sinh viên.')}
        ${sw('mask', 'Che bớt MSSV người khác', 'Sinh viên thấy cả lớp, nhưng MSSV người khác hiện dạng 2273•••005.')}
      </div></section>
    ${sessBox()}
    <section class="box"><h3>Link cho sinh viên <small>Một link chung cho mọi lớp, sinh viên nhập MSSV là tự vào đúng lớp</small></h3>
      <div class="gv-share"><div class="gv-qr" id="gv_shareQR"></div><div style="display:grid;gap:8px;min-width:0">
        <code class="mono" style="font-size:15px;color:var(--info);word-break:break-all">${esc(shareURL())}</code>
        <div class="acts"><button class="btn sm" data-act="copyLink">Sao chép link</button><a class="btn sm" href="${esc(shareURL(S.gid))}" target="_blank" rel="noopener">Mở thử trang sinh viên ↗</a></div>
        <p class="hint" style="margin:0">Nhập danh sách ở tab Danh sách lớp. Sinh viên học nhiều lớp sẽ thấy tab để chuyển lớp.</p>
      </div></div></section>
    <section class="box"><h3>Tắt điểm danh lớp này <small>Xoá mọi dấu điểm danh, phiếu xin nghỉ, lượt vào xem, bạn tự điền chưa đối chiếu. Danh sách lớp ở Phòng Hội Đồng giữ nguyên. Muốn xoá hẳn lớp thì bấm 🗑 Xoá lớp ở trên.</small></h3><button class="btn sm danger" data-act="disable">Tắt và xoá dữ liệu điểm danh</button></section>`;
  }

  /* ---------- nhập danh sách lớp → tạo hồ sơ lớp mới (dùng chung Phòng Hội Đồng) ---------- */
  const fixMssv = (x) => String(x || '').replace(/\s+/g, '');
  function parsePeople(txt) {
    // v146: có cột rõ ràng (Excel) thì đọc theo tiêu đề, gộp đúng "Họ và tên lót" + "Tên"
    const lines = String(txt || '').split(/\r?\n/); if (lines.some((l) => l.includes('\t'))) {
      const R = readRoster(lines.map((l) => l.split('\t'))), ok = R.rows.filter((x) => /^[A-Za-z]{0,3}\d{6,12}$/.test(fixMssv(x[0])) && /\p{L}.*\s.*\p{L}/u.test(x[1]));
      if (ok.length && ok.length >= lines.filter((l) => /\d{6,12}/.test(l)).length * 0.8) return ok.map((x) => ({ mssv: fixMssv(x[0]), name: x[1].replace(/\s+/g, ' ').trim(), stt: R.hasStt ? x[2] : null }));
    }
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
    const p = parsePeople(S.impText); if (!p.length) return '<div class="gv-note"><b>Chưa có danh sách?</b> Cứ để trống rồi tạo lớp. Buổi đầu mở QR, sinh viên tự điền MSSV + họ tên, có danh sách thật thì đối chiếu sau.</div>';
    const all = new Map(); S.gbs.forEach((g) => (g.students || []).forEach((s) => { if (s.mssv) all.set(s.mssv, (all.get(s.mssv) || 0) + 1); }));
    const multi = p.filter((x) => all.has(x.mssv));
    return `<div class="gv-note"><b>${p.length} sinh viên</b>, ví dụ ${p.slice(0, 3).map((x) => esc(x.name)).join(', ')}… ${multi.length ? `<b>${multi.length}</b> bạn đã có ở lớp khác, khi đăng nhập sẽ thấy thêm lớp này.` : ''}</div>`;
  }
  function importBox() {
    return `<section class="box"><h3>Nhập danh sách lớp <small>Tạo lớp mới dùng chung cho Phòng Giáo Vụ và Phòng Hội Đồng · cột MSSV + Họ tên, chưa có nhóm cũng được</small></h3>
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
    try { // v147: đổi trong một giao dịch trên máy chủ; chưa chạy SQL v147 thì dùng cách cũ bên dưới
      const bulk = Object.fromEntries(Object.entries((ddc() || {}).bulk || {}).filter(([d]) => map.has(d)));
      const r = await dd.reschedule(S.gid, old, { sessions: next, bulk }, Object.fromEntries(old.map((d, i) => [i, map.has(d) ? map.get(d) : null])), true);
      if (!r.ok) { toast(OFF_ERR[r.err] || 'Chưa đổi được lịch.'); if (r.err === 'changed') { S.dd[S.gid] = await dd.getDD(S.gid); await openClass(S.gid); } return; }
      S.dd[S.gid] = { ...ddc(), sessions: next, bulk }; S.data = await dd.loadClass(S.gid); S.mm = dd.markMap(S.data.marks); S.sel = Math.min(dd.curSession(next), Math.max(0, next.length - 1));
      setSave('Đã lưu'); if (r.n) toast(`Đã bỏ ${r.n} dấu điểm danh của các buổi bị xoá.`); render(); return;
    } catch (e) { if (!e.missing) { setSave('Lỗi lưu', true); toast(e.message); return; } }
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
    if (S.gproj && ddc()) { groupProj(); return; }
    if (!S.proj || !liveOpen()) { projEl.hidden = true; projEl.innerHTML = ''; return; }
    const L = S.live, g = gb(), ss = sess();
    projEl.hidden = false;
    projEl.innerHTML = `<div class="gv-pj">
      <button class="btn sm gv-pjx" data-act="projHide">✕ Thu nhỏ</button>
      <div class="gv-pjq" id="gv_pjqr"></div>
      <div class="gv-pjt">
        <div class="gv-pjk">${esc(g.name)} · BUỔI ${L.k + 1}${ss[L.k] ? ' · ' + fmtD(ss[L.k]) : ''}</div>
        <h2>${L.phase === 'dau' ? 'Điểm danh đầu giờ ★' : L.phase === 'cuoi' ? 'Điểm danh cuối giờ' : 'Quét để điểm danh'}</h2>
        <div class="hint">${opt().selfReg ? '<b style="color:var(--fg)">Lần đầu vào lớp? Quét QR rồi điền MSSV + họ tên đầy đủ có dấu.</b> Đã có tên trong lớp thì' : 'Hoặc'} vào <span class="mono" style="color:var(--info)">${esc(location.host)}/diem-danh</span> và nhập mã</div>
        <div class="gv-code" id="gv_code">····</div>
        <div class="gv-bar"><i id="gv_bar"></i></div>
        <div class="hint">Mã đổi mỗi 20 giây, chụp màn hình gửi bạn sẽ không dùng được</div>
        <div class="gv-pjn"><div><b id="gv_pjn">${projCount()}</b><span id="gv_pjt">/${studs().length}</span><div class="hint">đã điểm danh</div></div><div><b class="mono" id="gv_left">--:--</b><div class="hint" id="gv_leftL"></div></div></div>
        <div class="gv-feed" id="gv_feed">${feedHTML()}</div>
        <div class="acts">${L.phase !== 'cuoi' ? '<button class="btn sm" data-act="liveEnd">⏹ Hết giờ ngay</button>' : ''}<button class="btn sm danger" data-act="liveClose">Đóng điểm danh</button></div>
      </div></div>`;
    S.w = -1; projTick();
  }
  async function projTick() {
    if (!S.proj || S.gproj || !liveOpen() || projEl.hidden) return;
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
    if (t.dataset.tab) { e.preventDefault(); S.tab = t.dataset.tab; render(); needRows(); return; }
    if (t.dataset.bulk != null) { setBulk(t.dataset.bulk); return; }
    if (t.dataset.offses != null || t.dataset.offmk) {
      const d = t.dataset.offmk ? t.dataset.d : sess()[+t.dataset.offses];
      loadRows().then(() => { const ev = t.dataset.offmk ? { id: t.dataset.offmk } : evOn(d); if (!ev) { toast('Không thấy buổi này trên đảo. Bấm “Cập nhật từ lịch”.'); return; } S.offAsk = { id: ev.id, d, mk: !!t.dataset.offmk }; render(); const el = q('#gv_off'); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.querySelector('input').focus({ preventScroll: true }); } }); return;
    }
    if (t.dataset.offback) {
      const o = ((ddc().cal || {}).off || []).find((x) => x.id === t.dataset.offback); t.disabled = true;
      restoreEvent(t.dataset.offback).then(async (r) => { if (!r.ok) { toast(r.error); return; } await syncCal(); if (o && o.to && o.to.length) toast('Đã học lại. Buổi bù vẫn còn trên lịch, không cần thì cho nghỉ hoặc xoá ở Thinh\'s Island.'); render(); }); return;
    }
    if (t.dataset.ses != null && t.matches('th.ses')) { S.sel = +t.dataset.ses; render(); return; }
    const tr = t.closest('tr[data-row]');
    if (tr && (t.dataset.cg != null || t.dataset.eg != null)) {
      const sid = tr.dataset.row, o = opt();
      if (t.dataset.eg != null) { const k = +t.dataset.eg; setCell(sid, k, { dg: !cell(sid, k).dg }); queueMark(sid, k); }
      else {
        const k = +t.dataset.cg, bk = bulkOf(k); let order = ['', 'C']; if (o.late) order.push('T'); order.push('V'); if (o.leave) order.push('P');
        if (bk) order = [bk.m, bk.m === 'C' ? 'V' : 'C', ...(o.late ? ['T'] : []), ...(o.leave ? ['P'] : [])]; // v147: bấm một lần là ra ngoại lệ
        let nx = order[(order.indexOf(cell(sid, k).cg || '') + 1) % order.length];
        if (nx === 'P' && usedP(sid, k) >= o.leaveMax) { nx = bk ? bk.m : ''; toast(`Sinh viên này đã dùng đủ ${o.leaveMax} lần phép, bỏ qua P.`); }
        const patch = { cg: nx || null }; if (!nx || nx === 'V' || nx === 'P') patch.dg = false;
        setCell(sid, k, patch); queueMark(sid, k);
      }
      paintRow(sid); if (+(t.dataset.cg ?? t.dataset.eg) === S.sel) paintHead();
      return;
    }
    if (t.dataset.reg) {
      const id = t.dataset.id; if (t.dataset.reg === 'take') { takeRegs([id]); return; }
      if (!arm(t, 'Xoá cả dấu điểm danh?')) return;
      dd.dropReg(S.gid, id).then(() => { S.xv++; S.regs = S.regs.filter((x) => x.id !== id); delete S.mm[id]; toast('Đã xoá.'); render(); }).catch((er) => toast(er.message)); return;
    }
    if (t.dataset.lv) { onLeave(t.dataset.lv, t.dataset.id); return; }
    if (t.dataset.rmses != null) {
      const i = +t.dataset.rmses, n = Object.values(S.mm).filter((m) => m[i] && (m[i].cg || m[i].dg)).length;
      if (n && !arm(t, `Xoá ${n} dấu?`)) return;
      applySessions(sess().filter((_, j) => j !== i)); return;
    }
    const a = t.dataset.act; if (!a) return;
    e.preventDefault();
    if (a === 'live' && (bulkOf(S.sel) || {}).m === 'C') toast('Buổi này đang để “Có mặt hết” nên ai không quét vẫn tính có mặt. Muốn lọc bằng QR thì chọn “Vắng hết” trước.');
    if (a === 'imp') { S.imp = !S.imp; render(); }
    else if (a === 'reload') { const g = S.gid; init().then(() => { if (g) toast('Đã làm mới.'); }); }
    else if (a === 'delAsk') {
      S.del = S.gid; S.canRestore = null; render(); root.querySelector('.gv-del')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      hd.lockStatus().then(() => { S.canRestore = true; render(); }).catch((er) => { S.canRestore = er.missing ? false : null; if (!er.missing) { S.del = null; toast(er.message); } render(); });
    }
    else if (a === 'clearSes') { if (arm(t, 'Bấm lần nữa để xoá hết')) clearSession(); }
    else if (a === 'lvLink') { navigator.clipboard?.writeText(leaveURL()).then(() => toast('Đã sao chép link xin nghỉ.')).catch(() => toast(leaveURL())); }
    else if (a === 'lvMsg') { const g = gb(), x = `Các bạn lớp ${g.name}${g.course ? ` (${g.course})` : ''} cần xin nghỉ thì điền phiếu ở đây: ${leaveURL()}\nLink này dùng cho cả học kỳ. Nhập MSSV + họ tên, chọn ngày xin nghỉ và ghi lý do. Mỗi bạn tối đa ${opt().leaveMax} buổi trong học kỳ. Phiếu được duyệt mới tính là có phép.`; navigator.clipboard?.writeText(x).then(() => toast('Đã sao chép tin nhắn, dán vào nhóm lớp.')).catch(() => toast(x)); }
    else if (a === 'calLink') { const x = chosen(); if (!x || S.busy) return; S.busy = true; syncCal(lich.newLink(x)).then((ok) => { S.busy = false; if (ok) toast(`Đã nối lịch ${x.title}: ${sess().length} buổi.`); render(); }); }
    else if (a === 'calSync') syncCal(null, false).then((ok) => { if (!ok && !S.calWait) toast(S.calErr || (S.calGone ? 'Không còn thấy lớp này trên đảo.' : 'Lịch đã khớp với Thinh\'s Island.')); render(); });
    else if (a === 'calForce') { const w = S.calWait; syncCal(w && w.link, true).then(() => render()); }
    else if (a === 'calLater') { S.calWait = null; render(); }
    else if (a === 'calCut') { if (!arm(t, 'Ngắt nối? Lịch giữ nguyên')) return; dd.patchDD(S.gid, { link: null }).then((d) => { S.dd[S.gid] = d; S.offAsk = null; S.calPick = ''; toast('Đã ngắt nối, từ giờ sửa buổi bằng tay.'); render(); needRows(); }).catch((er) => toast(er.message)); }
    else if (a === 'offNo') { S.offAsk = null; render(); }
    else if (a === 'delNo') { S.del = null; render(); }
    else if (a === 'delYes') deleteClass();
    else if (a === 'selfOn') setOpt({ selfReg: true }).then(() => { toast('Đã bật. Bấm “Mở QR điểm danh” để chiếu lên lớp.'); render(); }).catch(() => {});
    else if (a === 'regAll') takeRegs(temps().map((x) => x.id));
    else if (a === 'offApply') applyOfficial();
    else if (a === 'grpProj') {
      const o = opt(), p = {}; if (!o.grpOpen) p.grpOpen = true; if (!+o.grpN) p.grpN = defN();
      (Object.keys(p).length ? setOpt(p) : Promise.resolve()).then(() => { S.gproj = true; render(); paintProj(); }).catch(() => {});
    }
    else if (a === 'grpHide') { S.gproj = false; projEl.hidden = true; projEl.innerHTML = ''; paintProj(); render(); }
    else if (a === 'grpClose') setOpt({ grpOpen: false }).then(() => { S.gproj = false; projEl.hidden = true; projEl.innerHTML = ''; toast('Đã đóng đăng ký nhóm. Xem lại rồi bấm Chốt.'); render(); }).catch(() => {});
    else if (a === 'grpLink') { navigator.clipboard?.writeText(grpURL()).then(() => toast('Đã sao chép link đăng ký nhóm.')).catch(() => toast(grpURL())); }
    else if (a === 'grpRnd') randomGroups();
    else if (a === 'grpXlsx') groupsXlsx().catch((er) => toast(er.message));
    else if (a === 'grpUndo') { if (!arm(t, 'Bấm lần nữa để bỏ')) return; dd.clearGroups(S.gid, Object.keys(S.grp)).then(() => { S.xv++; S.grp = {}; toast('Đã trả về nhóm đang có ở Phòng Hội Đồng.'); render(); }).catch((er) => toast(er.message)); }
    else if (a === 'grpCommit') { if (hasScore(gb()) && !arm(t, 'Lớp đã có điểm, đổi nhóm sẽ đổi điểm nhóm. Bấm lần nữa')) return; commitGroups(); }
    else if (a === 'allV') {
      if (liveOpen() && S.live.k === S.sel && !arm(t, 'QR đang mở, vẫn ghi Vắng?')) return;
      const k = S.sel, rows = []; studs().forEach((s) => { if (!cell(s.id, k).cg) { setCell(s.id, k, { cg: 'V', dg: false }); rows.push({ gid: S.gid, sid: s.id, k, cg: 'V', dg: false }); } });
      setSave('Đang lưu…'); dd.setMarks(rows).then(() => setSave('Đã lưu')).catch((er) => { setSave('Lỗi lưu', true); toast(er.message); });
      toast(`Đã ghi Vắng cho ${rows.length} ô trống của buổi ${k + 1}.`); render();
    }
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
      dd.endLive(S.gid, true).then(() => { const k = S.live.k; S.live.closed = true; S.proj = false; paintProj(); const left = studs().filter((s) => !cell(s.id, k).cg).length; toast(`Đã đóng điểm danh.${left ? ` Còn ${left} bạn chưa có dấu: đánh tay, hoặc bấm “Ô trống → Vắng”.` : ''}`); render(); }).catch((er) => toast(er.message));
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
  // đọc lịch trên đảo khi cần hiện ô chọn lớp
  function needRows() { if (S.rows || S.calErr || !S.gid || (ddc() && S.tab !== 'settings')) return; loadRows().then(() => { if (!dead) render(); }); }
  const defN = () => Math.max(1, Math.ceil(studs().length / (+opt().grpMax || 5)) || 8);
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
      if (f.id === 'gv_enable' && S.rows && chosen()) {
        const x = chosen(), no = !(gb().students || []).length, p = lich.planOf({}, S.rows, lich.newLink(x)); if (!p || p.gone) { toast('Lớp này không còn buổi nào trên đảo.'); return; }
        const d = { opt: { ...dd.DEF_OPT, selfReg: no }, ...p.patch };
        try { await dd.saveDD(S.gid, d); S.dd[S.gid] = d; if (no) S.tab = 'grid'; toast(`Đã bật điểm danh theo lịch ${x.title}: ${p.patch.sessions.length} buổi.`); await openClass(S.gid); } catch (er) { toast(er.message); }
        return;
      }
      const list = dd.weekly(String(F.get('start')), Math.max(1, Math.min(60, +F.get('n') || 15)), Math.max(1, +F.get('step') || 7));
      if (f.id === 'gv_enable') {
        const no = !(gb().students || []).length, d = { opt: { ...dd.DEF_OPT, selfReg: no }, sessions: list };
        if (no) S.tab = 'grid';
        try { await dd.saveDD(S.gid, d); S.dd[S.gid] = d; toast('Đã bật điểm danh. Xem tab Cài đặt để bật thêm phiếu xin nghỉ, Trễ, đầu giờ ★.'); await openClass(S.gid); } catch (er) { toast(er.message); }
      } else applySessions(list);
      return;
    }
    if (f.id === 'gv_off') {
      const A = S.offAsk, ev = (S.rows || []).find((x) => x.id === A.id), date = String(F.get('date') || ''); if (!ev || S.busy) return;
      if (date && date === A.d) { toast('Ngày bù trùng với ngày nghỉ.'); return; }
      const k = sess().indexOf(A.d), n = A.mk || k < 0 ? 0 : Object.values(S.mm).filter((m) => m[k] && (m[k].cg || m[k].dg)).length, btn = e.submitter || f.querySelector('[type=submit]');
      if (n && !arm(btn, `Buổi này có ${n} dấu, vẫn cho nghỉ?`)) return; if (liveOpen()) { toast(OFF_ERR.live); return; }
      S.busy = true; setSave('Đang lưu…');
      let r = A.mk ? { ok: true } : await cancelEvent(ev.id, String(F.get('reason') || '')); if (r.ok && date) r = await addMakeup(ev, { date, start: String(F.get('start') || ''), end: String(F.get('end') || ''), place: String(F.get('place') || '') });
      if (!r.ok) toast(r.error || 'Chưa lưu được.'); S.offAsk = null; await syncCal(null, n > 0); S.busy = false; setSave(r.ok ? 'Đã lưu' : 'Lỗi lưu', !r.ok); render(); return;
    }
    if (f.id === 'gv_addses') { const d = String(F.get('d')); if (sess().includes(d)) { toast('Ngày này đã có trong lịch.'); return; } applySessions([...sess(), d]); return; }
    if (f.id === 'gv_push') { pushToCouncil(String(F.get('kind')), String(F.get('col'))); return; }
    if (f.id === 'gv_imp') {
      const ppl = parsePeople(S.impText); if (!ppl.length && S.impText.trim()) { toast('Chưa đọc được sinh viên nào trong danh sách.'); return; }
      const name = String(F.get('name')).trim(), start = String(F.get('start')), same = (g, k) => (g[k] || '').trim() === String(F.get(k) || '').trim(), btn = e.submitter || f.querySelector('button[type=submit]');
      if (S.gbs.some((g) => (g.name || '').trim() === name && same(g, 'school') && same(g, 'term')) && !arm(btn, 'Đã có lớp trùng tên ở học kỳ này, vẫn tạo?')) { toast(`Đã có lớp ${name} ở học kỳ này. Muốn thêm danh sách vào lớp đó thì chọn lớp rồi mở tab Danh sách lớp.`); return; }
      const g = { id: uid(), name, course: String(F.get('course') || '').trim(), school: String(F.get('school') || '').trim(), term: String(F.get('term') || '').trim(), date: start, lecturer: 'ThS. Đỗ Huỳnh Lâm Thịnh', students: ppl.map((p) => ({ id: uid(), mssv: p.mssv, name: p.name, group: '', ...(p.stt ? { stt: p.stt } : {}) })), asm: [] };
      const d = { opt: { ...dd.DEF_OPT, selfReg: !ppl.length }, sessions: dd.weekly(start, Math.max(1, Math.min(60, +F.get('n') || 15)), Math.max(1, +F.get('step') || 7)) };
      setSave('Đang lưu…');
      try { await hd.saveGradebook(g); await dd.saveDD(g.id, d); S.gbs.push(g); S.dd[g.id] = d; S.imp = false; S.impText = ''; S.fs = g.school && S.fs ? g.school : S.fs; S.ft = g.term && S.ft ? g.term : S.ft; S.tab = ppl.length ? 'settings' : 'grid'; setSave('Đã lưu'); opts.onGradebook && opts.onGradebook();
        toast(ppl.length ? `Đã tạo lớp ${name} với ${ppl.length} sinh viên. Bật các công tắc bên dưới cho phù hợp.` : `Đã tạo lớp ${name}. Bấm “Mở QR điểm danh” để sinh viên tự điền tên.`); await openClass(g.id); }
      catch (er) { setSave('Lỗi lưu', true); toast(er.message); }
    }
  }
  async function pushToCouncil(kind, col) {
    const o = opt();
    try {
      if (opts.flush) await opts.flush(); // v146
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
      if (t.dataset.opt) { d.opt[t.dataset.opt] = t.checked; if (t.dataset.opt === 'grpOpen' && t.checked && !+d.opt.grpN) d.opt.grpN = defN(); }
      else if (/^grp/.test(t.dataset.num)) { const v = Math.round(+t.value); if (isNaN(v)) return; d.opt[t.dataset.num] = Math.max(+t.min, Math.min(+t.max, v)); }
      else { const v = parseFloat(t.value); if (isNaN(v)) return; d.opt[t.dataset.num] = v; }
      S.dd[S.gid] = d; setSave('Đang lưu…'); dd.patchDD(S.gid, { opt: d.opt }).then(() => setSave('Đã lưu')).catch((er) => { setSave('Lỗi lưu', true); toast(er.message); });
      if (t.dataset.opt === 'leave' && t.checked) toast('Đã bật. Form và link cho sinh viên nằm ở tab Phiếu xin nghỉ.');
      render(); return;
    }
    if (t.dataset.calpick) { S.calPick = t.value; t.blur(); render(); return; }
    if (t.dataset.gmv) {
      const v = t.value; if (!v) return; t.blur(); const sid = t.dataset.gmv; let l = '';
      if (v === 'new') { let n = 0; groupMap().list.forEach(([x]) => { const m = x.match(/(\d+)\s*$/); if (m) n = Math.max(n, +m[1]); }); l = 'Nhóm ' + (n + 1); if (n + 1 > (+opt().grpN || 0)) setOpt({ grpN: n + 1 }).catch(() => {}); } else if (v !== 'out') l = v.slice(2);
      putGroups([{ sid, grp: l }]); return;
    }
    if (t.dataset.regto) {
      const r = S.regs.find((x) => x.id === t.dataset.regto), o = inClass().find((s) => s.id === t.value); t.blur(); if (!r || !o) return;
      doMerge([{ r, o }]).then(() => { toast(`Đã ghép ${r.name} vào ${o.name}.`); render(); }).catch((er) => toast(er.message)); return;
    }
    if (t.dataset.mt) { const id = t.dataset.mt; S.offOk.delete(id); S.offSkip.delete(id); (t.checked ? S.offOk : S.offSkip).add(id); const pv = q('#gv_offPrev'); if (pv) pv.innerHTML = offPreview(); return; }
    if (t.id === 'gv_impFile' || t.id === 'gv_offFile') { if (!t.files || !t.files[0]) return; const off = t.id === 'gv_offFile';
      const fr = new FileReader();
      fr.onload = async () => { try { const X = await import('xlsx'); const wb = X.read(fr.result, { type: 'array' }); const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: '' }); const tx = rows.map((r) => r.map((x) => String(x ?? '').replace(/\s+/g, ' ').trim()).join('\t')).filter((l) => l.trim()).join('\n'); S[off ? 'offText' : 'impText'] = tx; const ta = q(off ? '#gv_offText' : '#gv_impText'); if (ta) ta.value = tx; const pv = q(off ? '#gv_offPrev' : '#gv_impPrev'); if (pv) pv.innerHTML = off ? offPreview() : importPreview(); } catch (er) { toast('Không đọc được file này.'); } };
      fr.readAsArrayBuffer(t.files[0]);
    }
  }
  function onInput(e) { if (e.target.id === 'gv_offText') { S.offText = e.target.value; const pv = q('#gv_offPrev'); if (pv) pv.innerHTML = offPreview(); return; } if (e.target.id === 'gv_impText') { S.impText = e.target.value; const pv = q('#gv_impPrev'); if (pv) pv.innerHTML = importPreview(); } }
  host.addEventListener('click', onClick);
  host.addEventListener('submit', onSubmit);
  host.addEventListener('change', onChange);
  host.addEventListener('input', onInput);

  /* ---------- làm mới định kỳ: QR mỗi giây, dấu điểm danh 4s khi đang mở QR, phiếu/lượt xem 30s ---------- */
  timer = setInterval(async () => {
    if (dead || !LIVE || !host.offsetParent || document.hidden || !S.gid || !ddc()) return;
    tick++; projTick();
    const live = liveOpen();
    // v146: bạn mới tự điền / vừa chọn nhóm
    if (!S.xMiss && !S.busy && ((tick % 4 === 0 && ((live && opt().selfReg) || S.gproj || (S.tab === 'groups' && opt().grpOpen))) || tick % 30 === 0)) {
      try { if (await loadX()) { if (S.gproj) groupProj(); const nt = q('#gv_pjt'); if (nt) nt.textContent = '/' + studs().length; if (!root.querySelector('input:focus,textarea:focus,select:focus')) render(); } } catch (e) { /* lần sau thử lại */ }
    }
    if ((live && tick % 4 === 0) || tick % 30 === 0) {
      try {
        if (tick % 30 === 0) {
          const nd = await dd.getDD(S.gid); // v147: lịch vừa đổi ở Thinh's Island (tab khác)
          if (nd && !pending.size && !S.busy && JSON.stringify(nd.sessions) !== JSON.stringify(sess()) && !root.querySelector('input:focus,textarea:focus,select:focus')) { S.dd[S.gid] = nd; await openClass(S.gid); return; }
          const r = await dd.loadClass(S.gid); S.data = r;
          if (r.live) { if (!S.live || S.live.secret !== r.live.secret) S.live = { ...r.live }; else { S.live.closed = r.live.closed; S.live.until = r.live.until; } }
          else if (S.live && S.live.gid === S.gid) S.live.closed = true;
          staleLive();
        } else S.data.marks = await dd.loadMarks(S.gid);
        const fresh = dd.markMap(S.data.marks);
        pending.forEach((_, key) => { const [sid, k] = key.split('|'); if (S.mm[sid] && S.mm[sid][k]) (fresh[sid] ||= {})[k] = S.mm[sid][k]; else if (fresh[sid]) delete fresh[sid][k]; });
        const changed = JSON.stringify(fresh) !== JSON.stringify(S.mm); S.mm = fresh;
        if (S.proj) { const n = q('#gv_pjn'); if (n) n.textContent = projCount(); const fd = q('#gv_feed'); if (fd) fd.innerHTML = feedHTML(); if (!liveOpen()) paintProj(); }
        if ((changed || tick % 30 === 0) && !root.querySelector('input:focus,textarea:focus,select:focus')) render();
      } catch (e) { /* bỏ qua, lần sau thử lại */ }
    }
  }, 1000);

  init();
  return {
    refresh() { if (!LIVE) { init(); return; } render(); paintProj(); syncList(); }, // v146: luôn lấy danh sách lớp mới nhất
    count: () => (S.data ? pendingLeaves().length : 0),
    destroy() { dead = true; clearInterval(timer); pending.forEach((t) => clearTimeout(t)); host.removeEventListener('click', onClick); host.removeEventListener('submit', onSubmit); host.removeEventListener('change', onChange); host.removeEventListener('input', onInput); host.innerHTML = ''; },
  };
}
