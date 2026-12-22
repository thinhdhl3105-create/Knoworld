// v127: Hội Trường Tốt Nghiệp — quà tốt nghiệp.
// v128: tổ chức theo ĐỢT tốt nghiệp (trường + năm), không theo lớp. Thầy nhập trường + năm rồi tải file danh sách của trường
// (tối thiểu MSSV + họ tên; nếu file có thêm Lớp, Khóa, Nơi sinh, Tín chỉ, Xếp loại, Ngày tốt nghiệp… thì phim tự cá nhân hoá).
// v129: ô “Ngày tốt nghiệp hiện trong phim” ở tab Thiết lập, áp dụng cho cả đợt.
// Hội trường cũ theo lớp (lấy từ Phòng Hội Đồng) vẫn hiện và chạy bình thường.
// JS thuần như giaovu.js: mountGradHall(host, opts) dựng giao diện trong host, trả về { refresh, destroy, count }.
import * as tn from '@/lib/workstation/totnghiep';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const fmtT = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const fmtD = (iso) => { const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? `${m[3]}/${m[2]}/${m[1]}` : ''; };
const shortName = (n) => String(n || '').trim().split(/\s+/).slice(-1)[0] || 'em';
const shortHome = (h) => String(h || '').replace(/^(TP\.?|Thành phố|Tỉnh)\s*/i, '').trim();
const schoolShort = (s) => String(s || '').replace(/\s*\([^)]*\)\s*/g, ' ').trim();
const mode = (arr) => { const c = {}; arr.filter(Boolean).forEach((x) => { c[x] = (c[x] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || ''; };
const DEF_SCHOOL = 'Đại học Hoa Sen (HSU)';

export function mountGradHall(host, opts = {}) {
  const toast = opts.toast || (() => {});
  const setSave = (t, err) => opts.setSave && opts.setSave(t, err);
  let dead = false;
  // imp: false | 'new' | 'merge' · impFile: kết quả đọc file {people, found} · impText: dán tay
  const S = { gbs: [], tn: {}, gid: null, tab: 'setup', data: null, imp: false, impText: '', impFile: null, impName: '', loading: false };
  try { S.gid = localStorage.getItem('ws_tn_gid') || null; } catch (e) { /* ignore */ }
  host.innerHTML = '<div class="tn-root"><p class="hint" style="padding:24px 0">Đang mở Hội Trường Tốt Nghiệp…</p></div>';
  const root = host.querySelector('.tn-root');
  const q = (sel) => host.querySelector(sel);

  const raw = () => (S.gid ? S.tn[S.gid] : null);
  const cfg = () => (raw() ? tn.tnOf(raw()) : null);
  const gbOf = (gid) => S.gbs.find((g) => g.id === gid) || null;
  const studsOf = (gid) => { const d = S.tn[gid]; return ((tn.isCohort(d) ? d.students : (gbOf(gid) || {}).students) || []).filter((s) => s && s.id); };
  const studs = () => (S.gid ? studsOf(S.gid) : []);
  const visitOf = (sid) => ((S.data && S.data.visits) || []).find((v) => v.sid === sid) || null;
  const shareURL = (gid, m) => `${location.origin}/tot-nghiep${gid ? `?l=${encodeURIComponent(gid)}${m ? `&m=${encodeURIComponent(m)}` : ''}` : ''}`;
  const titleOf = (gid) => { const d = S.tn[gid] || {}; return d.title || (gbOf(gid) || {}).name || 'Hội trường'; };

  async function init() {
    if (!tn.tnReady()) { root.innerHTML = '<div class="tn-banner"><b>Chưa kết nối Supabase.</b> Hội Trường Tốt Nghiệp cần Supabase để sinh viên vào được.</div>'; return; }
    try { const r = await tn.loadAdmin(); S.gbs = r.gradebooks; S.tn = r.tn; }
    catch (e) { root.innerHTML = `<div class="tn-banner">${e.missing ? '<b>Chưa chạy migration.</b> Mở Supabase → SQL Editor, chạy <code>supabase/migration_v127_hoi_truong_tot_nghiep.sql</code> rồi <code>supabase/migration_v128_tn_dot_tot_nghiep.sql</code>, sau đó tải lại trang.' : esc(e.message)}</div>`; return; }
    if (dead) return;
    if (!S.tn[S.gid]) S.gid = sortedIds()[0] || null;
    if (!S.gid) S.imp = 'new';
    await openHall(S.gid);
  }
  function sortedIds() {
    return Object.keys(S.tn).sort((a, b) => (+(S.tn[b].year || 0) - +(S.tn[a].year || 0)) || titleOf(a).localeCompare(titleOf(b), 'vi'));
  }
  async function openHall(gid) {
    S.gid = gid; try { localStorage.setItem('ws_tn_gid', gid || ''); } catch (e) { /* ignore */ }
    S.data = null;
    if (gid && S.tn[gid]) { S.loading = true; render(); try { S.data = await tn.loadClass(gid); } catch (e) { toast(e.message); } S.loading = false; }
    render();
  }
  async function saveCfg(patch, quiet) {
    const d = { ...raw(), ...patch }; S.tn[S.gid] = d; setSave('Đang lưu…');
    try { await tn.saveTN(S.gid, d); setSave('Đã lưu'); if (!quiet) toast('Đã lưu.'); } catch (e) { setSave('Lỗi lưu', true); toast(e.message); }
  }

  /* ---------- vẽ ---------- */
  function render() { if (dead) return; const sc = opts.scroller ? opts.scroller.scrollTop : 0; root.innerHTML = page(); after(); if (opts.scroller) opts.scroller.scrollTop = sc; }
  function after() {
    const el = q('#tn_qr'); if (el) qrInto(el, shareURL(S.gid), 150);
    const pv = q('#tn_impPrev'); if (pv) pv.innerHTML = importPreview();
  }
  let QR = null;
  async function qrData(text, size) { QR = QR || (await import('qrcode')); return QR.toDataURL(text, { width: size, margin: 1, errorCorrectionLevel: 'M' }); }
  async function qrInto(el, text, size) { try { const url = await qrData(text, size); if (el.isConnected) el.innerHTML = `<img src="${url}" width="${size}" height="${size}" alt="Mã QR vào hội trường">`; } catch (e) { el.textContent = text; } }

  function chips() {
    const ids = sortedIds(); if (!ids.length) return '<span class="hint">Chưa có đợt nào. Bấm “Tạo đợt tốt nghiệp”.</span>';
    const groups = {};
    ids.forEach((id) => { const d = S.tn[id]; const k = tn.isCohort(d) ? (schoolShort(d.school) || 'Trường khác') : 'Hội trường theo lớp (bản cũ)'; (groups[k] = groups[k] || []).push(id); });
    return Object.entries(groups).map(([k, list]) => `<div class="tn-grp"><span class="tn-gl">${esc(k)}</span><div class="tn-chips">${list.map((id) => {
      const d = tn.tnOf(S.tn[id]), n = studsOf(id).length;
      const sub = tn.isCohort(S.tn[id]) ? `Tốt nghiệp ${esc(d.year || '?')}` : esc((gbOf(id) || {}).course || 'lớp');
      return `<button class="tn-chip${id === S.gid && !S.imp ? ' on' : ''}" data-gid="${esc(id)}"><b>${esc(titleOf(id))}${d.open ? ' <span class="tn-dot">● mở</span>' : ' <span class="hint">· đóng</span>'}</b><small>${sub} · ${n} SV</small></button>`;
    }).join('')}</div></div>`).join('');
  }

  function page() {
    return `
    <div class="ph"><div><h2>Hội Trường Tốt Nghiệp</h2><p>Mỗi <b>đợt tốt nghiệp</b> (trường + năm) là một hội trường. Tải danh sách của trường lên, sinh viên quét QR kèm thư, nhập MSSV + họ tên ở <span class="mono" style="color:var(--info)">${esc(location.host)}/tot-nghiep</span>, đi qua cổng trường, hành lang, vào phòng chiếu <b>Graduation Ceremony</b> một ghế và xem bộ phim có chính mình làm nhân vật chính. File càng nhiều cột (lớp, khóa, nơi sinh, tín chỉ, xếp loại, ngày tốt nghiệp) thì phim càng “của riêng” từng bạn.</p></div>
      <div class="acts"><button class="btn sm ${S.imp === 'new' ? '' : 'pri'}" data-act="new">${S.imp === 'new' ? '✕ Đóng' : '＋ Tạo đợt tốt nghiệp'}</button><a class="btn sm" href="/tot-nghiep?demo=1" target="_blank" rel="noopener">▶ Xem phim mẫu</a><button class="btn sm" data-act="reload">↻ Làm mới</button></div></div>
    ${S.imp === 'new' ? importBox('new') : ''}
    ${chips()}
    ${S.imp === 'new' || !cfg() ? '' : S.loading ? '<p class="hint">Đang tải…</p>' : hallView()}`;
  }

  function hallSvg(seen, n) {
    const lit = n ? Math.round((seen / n) * 12) : 0;
    let seats = ''; for (let i = 0; i < 12; i++) seats += `<rect x="${62 + (i % 6) * 30}" y="${132 + Math.floor(i / 6) * 18}" width="22" height="12" rx="3" fill="${i < lit ? '#e7c27a' : '#3a1420'}"/>`;
    return `<svg viewBox="0 0 300 190" role="img" aria-label="Hội trường tốt nghiệp, ${seen}/${n} bạn đã xem">
      <rect x="20" y="16" width="260" height="164" rx="10" fill="#14070c" stroke="#5a1a28"/>
      <rect x="20" y="16" width="34" height="164" fill="#5a0f1a"/><rect x="246" y="16" width="34" height="164" fill="#5a0f1a"/>
      <rect x="66" y="30" width="168" height="88" rx="4" fill="#24060c" stroke="#e7c27a" stroke-opacity=".6"/>
      <text x="150" y="62" text-anchor="middle" font-family="Playfair Display,Georgia,serif" font-size="15" fill="#f3d796">Graduation Ceremony</text>
      <text x="150" y="88" text-anchor="middle" font-family="Be Vietnam Pro,sans-serif" font-weight="700" font-size="22" fill="#fff">${seen}/${n}</text>
      <text x="150" y="106" text-anchor="middle" font-family="Be Vietnam Pro,sans-serif" font-size="10" fill="#cbbfd3">bạn đã xem hết phim</text>
      ${seats}</svg>`;
  }

  function hallView() {
    const c = cfg(), st = studs(), V = (S.data && S.data.visits) || [], seen = V.filter((v) => v.done).length, came = V.length;
    const notes = (S.data && S.data.notes) || [], lines = Object.values(c.lines || {}).filter((x) => x && x.trim()).length;
    const tabs = [['setup', 'Thiết lập'], ['lines', `Danh sách + lời riêng (${lines}/${st.length})`], ['seen', `Ai đã xem (${came})`], ['notes', `Bảng trắng (${notes.length})`], ['share', 'Link + thẻ QR']];
    return `
    <div class="tn-top">
      <div class="tn-hall">${hallSvg(seen, st.length)}</div>
      <div class="tn-stat">
        <div><b>${st.length}</b><span>tân cử nhân</span></div><div><b>${came}</b><span>đã vào hội trường</span></div>
        <div><b>${seen}</b><span>đã xem hết phim</span></div><div><b>${notes.length}</b><span>lời nhắn trên bảng</span></div>
        <label class="toggle tn-open"><input type="checkbox" data-cfg="open" ${c.open ? 'checked' : ''}> Mở cửa cho sinh viên vào</label>
      </div>
    </div>
    <nav class="seg tn-tabs">${tabs.map(([k, t]) => `<button type="button" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${esc(t)}</button>`).join('')}</nav>
    ${S.tab === 'setup' ? setupTab(c, st) : S.tab === 'lines' ? linesTab(c, st) : S.tab === 'seen' ? seenTab(st) : S.tab === 'notes' ? notesTab(notes) : shareTab(st)}`;
  }

  function insight(st) {
    if (!st.length) return '';
    const prov = new Set(st.map((s) => shortHome(s.hometown)).filter(Boolean)), cls = new Set(st.map((s) => s.cls).filter(Boolean));
    const cr = st.reduce((a, s) => a + (+s.credits || 0), 0), ranks = {}; st.forEach((s) => { if (s.rank) ranks[s.rank] = (ranks[s.rank] || 0) + 1; });
    const now = new Date(), soon = st.filter((s) => { const m = String(s.dob || '').match(/^\d{4}-(\d{2})-(\d{2})/); if (!m) return false; const b = new Date(now.getFullYear(), +m[1] - 1, +m[2]); const d = (b - now) / 864e5; return d >= -1 && d <= 14; });
    const items = [];
    if (prov.size) items.push(`<div><b>${prov.size}</b><span>tỉnh thành quê nhà</span></div>`);
    if (cls.size) items.push(`<div><b>${cls.size}</b><span>lớp gốc</span></div>`);
    if (cr) items.push(`<div><b>${cr.toLocaleString('vi-VN')}</b><span>tín chỉ cả đợt</span></div>`);
    Object.entries(ranks).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => items.push(`<div><b>${v}</b><span>loại ${esc(k)}</span></div>`));
    if (!items.length) return '';
    return `<section class="box"><h3>Đợt này có gì <small>Đọc từ file danh sách · chỉ thầy thấy bảng này</small></h3><div class="tn-stat">${items.join('')}</div>
      ${soon.length ? `<div class="gv-note tn-note">Sinh nhật trong 2 tuần tới: ${soon.map((s) => `<b>${esc(s.name)}</b> (${esc(fmtD(s.dob).slice(0, 5))})`).join(', ')}. Nếu các bạn vào hội trường quanh ngày đó, phim sẽ chúc mừng sinh nhật.</div>` : ''}</section>`;
  }

  // v129: ngày tốt nghiệp của cả đợt
  function dateHint(c) {
    const f = tn.fileDateStats(c); if (!f.length) return 'file của trường không có ngày';
    return `trong file: ${f.slice(0, 3).map(([d, n]) => `${fmtD(d)} (${n} bạn)`).join(', ')}${f.length > 3 ? '…' : ''}`;
  }
  function dateShow(v, c) {
    if (v) return `Cả đợt thấy ngày ${fmtD(v)}${c.show && !c.show.years ? ' (đang bị ẩn: bật mục “Khóa nhập học + ngày tốt nghiệp” bên dưới)' : ''}`;
    return tn.fileDateStats(c).length ? 'Để trống = mỗi bạn theo ngày trong file' : 'Để trống = phim ghi “Hôm nay”';
  }
  function setupTab(c, st) {
    const cohort = tn.isCohort(raw());
    return `${cohort ? insight(st) : ''}
    <section class="box"><h3>Nội dung phim <small>Phim gồm: năm nhất rụt rè → bài tập nhóm → buổi quay phim → bị thầy cô la → những đêm khóc → bảo vệ hội đồng → được gọi tên lên sân khấu nhận bằng → cả hội trường tung mũ</small></h3>
      <form id="tn_setup" class="tn-form">
        <label class="lab">Tên hiển thị (credits)<input class="in" name="title" value="${esc(c.title)}"></label>
        ${cohort ? `<label class="lab">Trường<input class="in" name="school" value="${esc(c.school || DEF_SCHOOL)}"></label>
        <label class="lab">Năm tốt nghiệp<input class="in" name="year" inputmode="numeric" value="${esc(c.year || '')}"></label>
        <label class="lab">Ngày tốt nghiệp hiện trong phim <small>${esc(dateHint(c))}</small><input class="in" type="date" name="gradDate" min="2000-01-01" max="2099-12-31" value="${esc(c.gradDate || '')}"><small data-dshow>${esc(dateShow(c.gradDate, c))}</small></label>
        <label class="lab">Địa chỉ cơ sở (cảnh mở đầu)<input class="in" name="addr" value="${esc(c.addr == null ? '08 Nguyễn Văn Tráng' : c.addr)}"></label>` : ''}
        <label class="lab">Ngành (khi file không có cột Ngành)<input class="in" name="major" value="${esc(c.major)}"></label>
        <label class="lab">Ký tên thư<input class="in" name="teacher" value="${esc(c.teacher)}"></label>
        <label class="lab wide">Thư chung cuối phim <small>hiện sau “Gửi {tên}:” cho những bạn chưa có lời riêng · {ten} = tên gọi của từng bạn</small><textarea class="in" name="letter" rows="4">${esc(c.letter)}</textarea></label>
        <label class="toggle wide"><input type="checkbox" name="credits" ${c.credits ? 'checked' : ''}> Hiện tên cả đợt ở credits cuối phim</label>
        ${cohort ? `<fieldset class="wide tn-show"><legend>Chi tiết cá nhân đưa vào phim <small>Mỗi bạn chỉ thấy thông tin của chính mình</small></legend>
          ${tn.SHOW.map(([k, t, d]) => `<label class="toggle"><input type="checkbox" name="show_${k}" ${c.show[k] ? 'checked' : ''}> <span><b>${esc(t)}</b><small>${esc(d)}</small></span></label>`).join('')}</fieldset>` : ''}
        <div class="wide" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" type="submit">Lưu</button><a class="btn" href="/tot-nghiep?demo=1" target="_blank" rel="noopener">▶ Xem phim mẫu</a></div>
      </form>
      <div class="gv-note tn-note">Xem thử đúng đợt này: mở link ở tab <b>Link + thẻ QR</b> và đăng nhập bằng MSSV + họ tên của một bạn trong danh sách. Lượt xem thử cũng được tính vào “Ai đã xem”.</div>
    </section>
    ${cohort ? (S.imp === 'merge' ? importBox('merge') : `<section class="box"><h3>Cập nhật danh sách <small>Tải file mới (VD trường gửi thêm đợt tháng 12): bạn mới được thêm vào, bạn cũ cập nhật thông tin theo MSSV, lời riêng và lượt xem giữ nguyên</small></h3><button class="btn sm" data-act="merge">Tải danh sách bổ sung</button></section>`) : ''}
    <section class="box"><h3>Xoá hội trường này <small>Xoá thiết lập, danh sách, lời riêng, lượt xem và bảng lời nhắn của hội trường.${cohort ? '' : ' Danh sách lớp ở Phòng Hội Đồng giữ nguyên.'}</small></h3><button class="btn sm danger" data-act="disable">Xoá hội trường và dữ liệu</button></section>`;
  }

  function tags(s) {
    const t = [s.cls, shortHome(s.hometown), s.rank && `loại ${s.rank}`, s.gradDate && `TN ${fmtD(s.gradDate)}`].filter(Boolean);
    return t.length ? `<div class="tn-tags">${t.map((x) => `<span>${esc(x)}</span>`).join('')}</div>` : '';
  }
  function linesTab(c, st) {
    const cohort = tn.isCohort(raw());
    return `<section class="box"><h3>Danh sách + lời riêng cho từng bạn <small>Viết một câu riêng thì cuối phim hiện câu này thay cho thư chung. Tự lưu khi gõ.</small></h3>
      <div class="tw"><table class="tn-lines"><thead><tr><th>#</th><th>Họ tên</th><th>MSSV</th><th>Lời riêng (để trống = dùng thư chung)</th><th>Đã xem</th>${cohort ? '<th></th>' : ''}</tr></thead><tbody>
      ${st.map((s, i) => { const v = visitOf(s.id); return `<tr><td class="num">${i + 1}</td><td><b>${esc(s.name)}</b>${tags(s)}</td><td class="mono">${esc(s.mssv)}</td>
        <td><textarea class="in" rows="2" data-line="${esc(s.id)}" placeholder="Gửi ${esc(shortName(s.name))}: …">${esc((c.lines || {})[s.id] || '')}</textarea></td>
        <td>${v ? (v.done ? '<span class="tn-ok">✓ xem hết</span>' : '<span class="hint">đã vào</span>') : '<span class="hint">–</span>'}</td>
        ${cohort ? `<td><button class="btn sm" data-rm="${esc(s.id)}" title="Bỏ bạn này khỏi danh sách" aria-label="Bỏ ${esc(s.name)} khỏi danh sách">✕</button></td>` : ''}</tr>`; }).join('')}
      </tbody></table></div></section>`;
  }

  function seenTab(st) {
    const not = st.filter((s) => !visitOf(s.id)), mails = not.map((s) => s.email).filter(Boolean);
    return `<section class="box"><h3>Ai đã vào hội trường <small>${st.length - not.length}/${st.length} bạn · ${not.length} bạn chưa vào</small></h3>
      ${not.length ? `<div class="acts" style="margin-bottom:10px"><button class="btn sm" data-act="copyNot">Sao chép danh sách chưa vào</button>${mails.length ? `<button class="btn sm" data-act="copyMail">Sao chép ${mails.length} email chưa vào</button>` : ''}</div>` : ''}
      <div class="tw"><table><thead><tr><th>#</th><th>Họ tên</th><th>MSSV</th><th class="num">Lượt vào</th><th>Xem hết phim</th><th>Lần cuối</th></tr></thead><tbody>
      ${st.map((s, i) => { const v = visitOf(s.id); return `<tr><td class="num">${i + 1}</td><td>${esc(s.name)}</td><td class="mono">${esc(s.mssv)}</td><td class="num">${v ? v.count : 0}</td><td>${v && v.done ? `<span class="tn-ok">✓ ${esc(fmtT(v.done_at))}</span>` : '<span class="hint">–</span>'}</td><td>${v ? esc(fmtT(v.last_at)) : '<span class="hint">chưa vào</span>'}</td></tr>`; }).join('')}
      </tbody></table></div></section>`;
  }

  function notesTab(notes) {
    return `<section class="box"><h3>Bảng trắng của đợt <small>Lời nhắn sinh viên dán sau khi xem phim, cả đợt cùng đọc. Ẩn lời nào không phù hợp.</small></h3>
      ${notes.length ? `<div class="tn-notes">${notes.map((n) => `<div class="tn-n${n.hidden ? ' off' : ''}"><p>${esc(n.body)}</p><small>${esc(n.name)} · ${esc(fmtT(n.created_at))}${n.hidden ? ' · đang ẩn' : ''}</small>
        <div class="acts"><button class="btn sm" data-hide="${esc(n.id)}" data-h="${n.hidden ? 0 : 1}">${n.hidden ? 'Hiện lại' : 'Ẩn'}</button><button class="btn sm danger" data-del="${esc(n.id)}">Xoá</button></div></div>`).join('')}</div>` : '<p class="hint" style="margin:0">Chưa có lời nhắn nào.</p>'}
    </section>`;
  }

  function shareTab(st) {
    return `<section class="box"><h3>Link cho cả đợt <small>Sinh viên nhập MSSV + họ tên là vào đúng hội trường của mình</small></h3>
      <div class="tn-share"><div class="tn-qr" id="tn_qr"></div><div style="display:grid;gap:8px;min-width:0">
        <code class="mono" style="font-size:15px;color:var(--info);word-break:break-all">${esc(shareURL(S.gid))}</code>
        <div class="acts"><button class="btn sm" data-act="copyLink">Sao chép link</button><a class="btn sm" href="${esc(shareURL(S.gid))}" target="_blank" rel="noopener">Mở trang sinh viên ↗</a></div>
      </div></div></section>
    <section class="box"><h3>Thẻ QR in kèm thư <small>Mỗi bạn một thẻ có tên, QR điền sẵn MSSV · ${st.length} thẻ, 8 thẻ mỗi trang A4</small></h3>
      <p class="hint" style="margin:0 0 10px">Bấm nút sẽ mở trang in trong cửa sổ mới. Cắt theo đường viền và kẹp vào thư cảm ơn của từng bạn.</p>
      <button class="btn pri" data-act="cards">Tạo trang in thẻ QR</button></section>`;
  }

  /* ---------- tạo đợt / cập nhật danh sách ---------- */
  function parsePeople(txt) { // dán tay không có dòng tiêu đề: mỗi dòng MSSV + Họ tên
    const out = [], seen = new Set();
    String(txt || '').split(/\r?\n/).forEach((l) => {
      const m = l.match(/([A-Za-z]{0,3}\d{6,12})/); if (!m) return;
      const name = l.replace(m[1], ' ').split(/[\t;,|]+/).map((x) => x.trim()).filter((x) => x && /\p{L}/u.test(x) && !/^\d+[.)]?$/.test(x)).sort((a, b) => b.length - a.length)[0] || '';
      const nm = name.replace(/^\d+[.)\s]+/, '').trim();
      if (nm && !seen.has(m[1])) { seen.add(m[1]); out.push({ mssv: m[1], name: nm }); }
    });
    return out;
  }
  function parsed() {
    if (S.impFile) return S.impFile;
    const t = String(S.impText || '').trim(); if (!t) return { people: [], found: [] };
    const r = tn.parseRoster(t.split(/\r?\n/).map((l) => l.split('\t')));
    return r && r.people.length ? r : { people: parsePeople(t), found: [] };
  }
  function importPreview() {
    const { people: p, found } = parsed();
    if (!p.length) return '<p class="hint" style="margin:0">Chọn file hoặc dán danh sách để xem trước.</p>';
    const cols = found.filter((k) => ['cls', 'hometown', 'rank', 'gradDate'].includes(k));
    return `<div class="gv-note tn-note"><b>${p.length} sinh viên</b>${S.impName ? ` từ <b>${esc(S.impName)}</b>` : ''}.
      ${found.length ? `Đọc được thêm: ${found.map((k) => `<span class="tn-pill">${esc(tn.fieldLabel(k))}</span>`).join(' ')}` : 'Chỉ có MSSV + họ tên: phim vẫn chạy bình thường, chỉ không có chi tiết cá nhân.'}</div>
      <div class="tw" style="margin-top:8px"><table><thead><tr><th>MSSV</th><th>Họ tên</th>${cols.map((k) => `<th>${esc(tn.fieldLabel(k))}</th>`).join('')}</tr></thead><tbody>
      ${p.slice(0, 5).map((x) => `<tr><td class="mono">${esc(x.mssv)}</td><td>${esc(x.name)}</td>${cols.map((k) => `<td>${esc(k === 'gradDate' ? fmtD(x[k]) : x[k] ?? '')}</td>`).join('')}</tr>`).join('')}
      ${p.length > 5 ? `<tr><td colspan="${2 + cols.length}" class="hint">… và ${p.length - 5} bạn nữa</td></tr>` : ''}</tbody></table></div>`;
  }
  function guessYear() { const ys = parsed().people.map((p) => (p.gradDate || '').slice(0, 4)).filter(Boolean); return mode(ys) || String(new Date().getFullYear()); }
  function importBox(kind) {
    const merge = kind === 'merge';
    return `<section class="box"><h3>${merge ? 'Tải danh sách bổ sung' : 'Tạo đợt tốt nghiệp'} <small>${merge ? 'Gộp theo MSSV vào danh sách hiện có' : 'Nhập trường + năm, rồi tải file danh sách tốt nghiệp của trường'}</small></h3>
      <form id="tn_imp" data-kind="${kind}" style="display:grid;gap:12px">
        ${merge ? '' : `<div class="tn-form">
          <label class="lab">Trường<input class="in" name="school" required value="${esc(DEF_SCHOOL)}" list="tn_schools"></label>
          <label class="lab">Năm tốt nghiệp<input class="in" name="year" id="tn_year" required inputmode="numeric" value="${esc(guessYear())}"></label>
          <label class="lab">Tên hiển thị <small>để trống = “Tân cử nhân + trường + năm”</small><input class="in" name="title" placeholder="VD: Tân cử nhân Truyền thông 2026"></label>
          <datalist id="tn_schools"><option value="Đại học Hoa Sen (HSU)"><option value="Đại học Văn Lang (VLU)"><option value="Đại học Kinh tế - Tài chính (UEF)"></datalist>
        </div>`}
        <label class="lab">File Excel (.xlsx) của trường <small>Tối thiểu cột MSSV + Họ tên (hoặc Họ lót + Tên). Các cột Lớp, Khóa, Nơi sinh, Ngày sinh, Units Used / Tín chỉ, TBTL, Xếp loại, Ngành, Email, ngày tốt nghiệp được nhận tự động.</small><input class="in" type="file" id="tn_impFile" accept=".xlsx,.xls,.csv"></label>
        <label class="lab">…hoặc dán từ Excel (kèm dòng tiêu đề để đọc được cột thêm; không có tiêu đề thì mỗi dòng: MSSV, Họ tên)<textarea class="in mono" id="tn_impText" rows="5" placeholder="22207354	Nguyễn Đình Quốc">${esc(S.impText)}</textarea></label>
        <div id="tn_impPrev"></div>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" type="submit">${merge ? 'Gộp vào danh sách' : 'Tạo đợt và mở hội trường'}</button>${merge ? '<button class="btn" type="button" data-act="mergeX">Huỷ</button>' : ''}</div>
      </form></section>`;
  }
  const resetImp = () => { S.imp = false; S.impText = ''; S.impFile = null; S.impName = ''; };

  /* ---------- thẻ QR in kèm thư ---------- */
  async function printCards() {
    const st = studs(); if (!st.length) { toast('Danh sách chưa có sinh viên.'); return; }
    const w = window.open('', '_blank'); if (!w) { toast('Trình duyệt chặn cửa sổ mới. Cho phép pop-up rồi thử lại.'); return; }
    w.document.write('<p style="font:16px sans-serif;padding:24px">Đang tạo thẻ QR…</p>');
    try {
      const imgs = [];
      for (const s of st) imgs.push(await qrData(shareURL(S.gid, s.mssv), 220));
      const c = cfg(), T = c.title || titleOf(S.gid);
      const cards = st.map((s, i) => `<div class="c"><div class="t">Graduation Ceremony</div><img src="${imgs[i]}" alt=""><b>${esc(s.name)}</b><span>Một chiếc ghế và một bộ phim dành riêng cho ${esc(shortName(s.name))}</span><small>${esc(location.host)}/tot-nghiep · MSSV ${esc(s.mssv)}</small></div>`).join('');
      w.document.open();
      w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Thẻ QR · ${esc(T)}</title>
        <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;700&family=Playfair+Display:wght@600&display=swap" rel="stylesheet">
        <style>@page{size:A4;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:"Be Vietnam Pro",sans-serif;color:#1d1d24}
        .bar{padding:12px 16px;display:flex;gap:12px;align-items:center;font-size:14px}.bar button{font:inherit;padding:8px 16px;border-radius:8px;border:0;background:#d0202e;color:#fff;cursor:pointer}
        .g{display:grid;grid-template-columns:1fr 1fr;gap:0}.c{border:1px dashed #b9a;height:68mm;padding:5mm;display:grid;grid-template-columns:34mm 1fr;grid-template-rows:auto auto auto 1fr;column-gap:5mm;row-gap:2mm;align-content:start;break-inside:avoid;background:linear-gradient(135deg,#fff 70%,#fbf1e2)}
        .t{grid-column:1/-1;font:600 15px "Playfair Display",Georgia,serif;color:#9e1425;margin-bottom:3mm}
        .c img{grid-row:2/5;width:34mm;height:34mm}.c b{font-size:15px;line-height:1.25}.c span{font-size:12px;color:#555;line-height:1.35}.c small{font-size:9px;color:#888;word-break:break-all;align-self:end}
        @media print{.bar{display:none}}</style></head><body>
        <div class="bar"><button onclick="print()">In thẻ</button><span>${st.length} thẻ · ${esc(T)}</span></div><div class="g">${cards}</div></body></html>`);
      w.document.close();
    } catch (e) { w.close(); toast('Không tạo được thẻ QR: ' + e.message); }
  }

  /* ---------- sự kiện ---------- */
  const lineT = new Map();
  async function copy(txt, ok) { try { await navigator.clipboard.writeText(txt); toast(ok); } catch (er) { toast('Không sao chép được.'); } }
  async function onClick(e) {
    const t = e.target.closest('button,a'); if (!t || !host.contains(t)) return;
    if (t.dataset.gid) { resetImp(); openHall(t.dataset.gid); return; }
    if (t.dataset.tab) { S.tab = t.dataset.tab; render(); return; }
    if (t.dataset.hide) { try { await tn.setNoteHidden(t.dataset.hide, t.dataset.h === '1'); const n = S.data.notes.find((x) => x.id === t.dataset.hide); if (n) n.hidden = t.dataset.h === '1'; render(); } catch (er) { toast(er.message); } return; }
    if (t.dataset.del) { if (!confirm('Xoá hẳn lời nhắn này?')) return; try { await tn.deleteNote(t.dataset.del); S.data.notes = S.data.notes.filter((x) => x.id !== t.dataset.del); render(); } catch (er) { toast(er.message); } return; }
    if (t.dataset.rm) {
      const s = studs().find((x) => x.id === t.dataset.rm); if (!s || !confirm(`Bỏ ${s.name} khỏi danh sách đợt này? Bạn ấy sẽ không vào hội trường được nữa.`)) return;
      const lines = { ...(cfg().lines || {}) }; delete lines[s.id];
      await saveCfg({ students: raw().students.filter((x) => x.id !== s.id), lines }, true); toast(`Đã bỏ ${s.name}.`); render(); return;
    }
    const a = t.dataset.act; if (!a) return;
    if (a === 'new') { if (S.imp === 'new') { resetImp(); if (!S.gid) S.gid = sortedIds()[0] || null; } else { resetImp(); S.imp = 'new'; } render(); }
    else if (a === 'merge') { resetImp(); S.imp = 'merge'; render(); }
    else if (a === 'mergeX') { resetImp(); render(); }
    else if (a === 'reload') { root.innerHTML = '<p class="hint" style="padding:24px 0">Đang tải…</p>'; init(); }
    else if (a === 'copyLink') copy(shareURL(S.gid), 'Đã sao chép link.');
    else if (a === 'copyNot') copy(studs().filter((s) => !visitOf(s.id)).map((s) => `${s.mssv}\t${s.name}`).join('\n'), 'Đã sao chép danh sách chưa vào.');
    else if (a === 'copyMail') copy(studs().filter((s) => !visitOf(s.id) && s.email).map((s) => s.email).join('; '), 'Đã sao chép email, dán vào ô người nhận (BCC) là gửi được.');
    else if (a === 'cards') printCards();
    else if (a === 'disable') {
      if (!confirm(`Xoá hội trường “${titleOf(S.gid)}” cùng danh sách, lời riêng, lượt xem và bảng lời nhắn?`)) return;
      try { await tn.deleteTN(S.gid); delete S.tn[S.gid]; S.data = null; S.gid = sortedIds()[0] || null; toast('Đã xoá hội trường.'); await openHall(S.gid); } catch (er) { toast(er.message); }
    }
  }
  async function onSubmit(e) {
    const f = e.target; if (!host.contains(f) || !f.id || !f.id.startsWith('tn_')) return;
    e.preventDefault(); const F = new FormData(f);
    if (f.id === 'tn_setup') {
      const patch = { title: String(F.get('title') || '').trim(), major: String(F.get('major') || '').trim(), teacher: String(F.get('teacher') || '').trim(), letter: String(F.get('letter') || '').trim(), credits: !!F.get('credits') };
      if (tn.isCohort(raw())) {
        Object.assign(patch, { school: String(F.get('school') || '').trim() || DEF_SCHOOL, year: String(F.get('year') || '').trim(), addr: String(F.get('addr') ?? '').trim() });
        Object.assign(patch, tn.withGradDate(raw(), String(F.get('gradDate') || '')));
        patch.show = Object.fromEntries(tn.SHOW.map(([k]) => [k, !!F.get('show_' + k)]));
      }
      await saveCfg(patch); render(); return;
    }
    if (f.id === 'tn_imp') {
      const { people: ppl, found } = parsed(); if (!ppl.length) { toast('Chưa đọc được sinh viên nào trong danh sách.'); return; }
      if (f.dataset.kind === 'merge') {
        const r = tn.mergeStudents(raw().students, ppl, uid);
        await saveCfg(tn.withGradDate({ ...raw(), students: r.students }, raw().gradDate, ppl), true); resetImp(); toast(`Đã thêm ${r.added} bạn mới, cập nhật ${r.updated} bạn.`); render(); return;
      }
      const school = String(F.get('school') || '').trim() || DEF_SCHOOL, year = String(F.get('year') || '').trim();
      const title = String(F.get('title') || '').trim() || `Tân cử nhân ${schoolShort(school).replace(/^(Trường\s+)?Đại học\s+/i, '')} ${year}`.replace(/\s+/g, ' ').trim();
      const major = mode(ppl.map((p) => p.major)) || tn.DEF_TN.major;
      const gid = 'tn_' + uid();
      const d = { ...tn.DEF_TN, title, school, year, major, addr: /hoa sen/i.test(school) ? '08 Nguyễn Văn Tráng' : '', show: { ...tn.DEF_SHOW }, lines: {}, students: ppl.map((p) => ({ id: uid(), ...p })) };
      setSave('Đang lưu…');
      try { await tn.saveTN(gid, d); S.tn[gid] = d; resetImp(); S.tab = 'setup'; setSave('Đã lưu');
        toast(`Đã tạo “${title}” với ${ppl.length} tân cử nhân${found.length ? ` (đọc thêm ${found.length} cột)` : ''}.`); await openHall(gid); }
      catch (er) { setSave('Lỗi lưu', true); toast(er.message); }
    }
  }
  async function onChange(e) {
    const t = e.target; if (!host.contains(t)) return;
    if (t.dataset.cfg === 'open') { await saveCfg({ open: t.checked }, true); toast(t.checked ? 'Hội trường đã mở cho sinh viên.' : 'Đã đóng cửa, sinh viên tạm thời không vào được.'); render(); return; }
    if (t.id === 'tn_impFile' && t.files && t.files[0]) {
      const file = t.files[0], fr = new FileReader();
      fr.onload = async () => {
        try {
          const X = await import('xlsx'); const wb = X.read(fr.result, { type: 'array', cellDates: true });
          let best = null;
          for (const nm of wb.SheetNames) { // sheet đầu tiên có dòng tiêu đề MSSV và đọc được nhiều người nhất
            const rows = X.utils.sheet_to_json(wb.Sheets[nm], { header: 1, raw: true, defval: null });
            const r = tn.parseRoster(rows); if (r && r.people.length && (!best || r.people.length > best.people.length)) { best = r; break; }
          }
          if (!best) { // không có tiêu đề: đọc như dán tay
            const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false });
            const ppl = parsePeople(rows.map((r) => r.filter((x) => x != null && x !== '').join('\t')).join('\n'));
            best = { people: ppl, found: [] };
          }
          S.impFile = best; S.impName = file.name;
          const pv = q('#tn_impPrev'); if (pv) pv.innerHTML = importPreview();
          const y = q('#tn_year'); if (y) y.value = guessYear();
        } catch (er) { toast('Không đọc được file này.'); }
      };
      fr.readAsArrayBuffer(file);
    }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'tn_impText') { S.impText = t.value; S.impFile = null; S.impName = ''; const pv = q('#tn_impPrev'); if (pv) pv.innerHTML = importPreview(); return; }
    if (t.name === 'gradDate') { const o = t.parentElement.querySelector('[data-dshow]'); if (o) o.textContent = dateShow(t.value, cfg()); return; }
    if (t.dataset.line) {
      const sid = t.dataset.line, val = t.value, lines = { ...(cfg().lines || {}) }; if (val.trim()) lines[sid] = val; else delete lines[sid]; S.tn[S.gid] = { ...raw(), lines };
      clearTimeout(lineT.get('x')); setSave('Đang lưu…');
      lineT.set('x', setTimeout(() => saveCfg({ lines: cfg().lines }, true), 700));
    }
  }
  host.addEventListener('click', onClick);
  host.addEventListener('submit', onSubmit);
  host.addEventListener('change', onChange);
  host.addEventListener('input', onInput);
  init();

  return {
    refresh() { if (!dead) init(); },
    count() { return Object.values(S.tn).filter((d) => tn.tnOf(d).open).length; },
    destroy() { dead = true; lineT.forEach((t) => clearTimeout(t)); host.removeEventListener('click', onClick); host.removeEventListener('submit', onSubmit); host.removeEventListener('change', onChange); host.removeEventListener('input', onInput); host.innerHTML = ''; },
  };
}
