// v127: Hội Trường Tốt Nghiệp — quà tốt nghiệp cho cả lớp (dùng chung danh sách lớp với Phòng Hội Đồng: ws_gradebooks).
// JS thuần như giaovu.js: mountGradHall(host, opts) dựng giao diện trong host, trả về { refresh, destroy, count }.
// Sinh viên vào /tot-nghiep bằng MSSV + họ tên → đi qua cổng trường, hành lang, phòng chiếu một ghế → phim hành trình đại học.
import * as tn from '@/lib/workstation/totnghiep';
import * as hd from '@/lib/workstation/hoidong';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
const fmtT = (iso) => { if (!iso) return ''; const d = new Date(iso); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const shortName = (n) => String(n || '').trim().split(/\s+/).slice(-1)[0] || 'em';

export function mountGradHall(host, opts = {}) {
  const toast = opts.toast || (() => {});
  const setSave = (t, err) => opts.setSave && opts.setSave(t, err);
  let dead = false;
  const S = { gbs: [], tn: {}, gid: null, tab: 'setup', data: null, imp: false, impText: '', loading: false };
  try { S.gid = localStorage.getItem('ws_tn_gid') || null; } catch (e) { /* ignore */ }
  host.innerHTML = '<div class="tn-root"><p class="hint" style="padding:24px 0">Đang mở Hội Trường Tốt Nghiệp…</p></div>';
  const root = host.querySelector('.tn-root');
  const q = (sel) => host.querySelector(sel);

  const gb = () => S.gbs.find((g) => g.id === S.gid) || null;
  const cfg = () => (S.gid && S.tn[S.gid] ? tn.tnOf(S.tn[S.gid]) : null);
  const studs = () => ((gb() && gb().students) || []).filter((s) => s && s.id);
  const visitOf = (sid) => ((S.data && S.data.visits) || []).find((v) => v.sid === sid) || null;
  const shareURL = (gid, m) => `${location.origin}/tot-nghiep${gid ? `?l=${encodeURIComponent(gid)}${m ? `&m=${encodeURIComponent(m)}` : ''}` : ''}`;

  async function init() {
    if (!tn.tnReady()) { root.innerHTML = '<div class="tn-banner"><b>Chưa kết nối Supabase.</b> Hội Trường Tốt Nghiệp cần Supabase để sinh viên vào được.</div>'; return; }
    try { const r = await tn.loadAdmin(); S.gbs = r.gradebooks; S.tn = r.tn; }
    catch (e) { root.innerHTML = `<div class="tn-banner">${e.missing ? '<b>Chưa chạy <code>supabase/migration_v127_hoi_truong_tot_nghiep.sql</code>.</b> Mở Supabase → SQL Editor, dán file đó và bấm Run, rồi tải lại trang.' : esc(e.message)}</div>`; return; }
    if (dead) return;
    if (!S.gbs.find((g) => g.id === S.gid)) S.gid = (S.gbs.find((g) => S.tn[g.id]) || S.gbs[S.gbs.length - 1] || {}).id || null;
    await openClass(S.gid);
  }
  async function openClass(gid) {
    S.gid = gid; try { localStorage.setItem('ws_tn_gid', gid || ''); } catch (e) { /* ignore */ }
    S.data = null;
    if (gid && S.tn[gid]) { S.loading = true; render(); try { S.data = await tn.loadClass(gid); } catch (e) { toast(e.message); } S.loading = false; }
    render();
  }
  async function saveCfg(patch, quiet) {
    const d = { ...cfg(), ...patch }; S.tn[S.gid] = d; setSave('Đang lưu…');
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

  function page() {
    const g = gb();
    return `
    <div class="ph"><div><h2>Hội Trường Tốt Nghiệp</h2><p>Quà tốt nghiệp cho cả lớp: mỗi sinh viên quét QR kèm thư, nhập MSSV + họ tên ở <span class="mono" style="color:var(--info)">${esc(location.host)}/tot-nghiep</span>, tự đi qua cổng trường, hành lang các phòng học, vào phòng chiếu <b>Graduation Ceremony</b> chỉ có một ghế và xem bộ phim về hành trình đại học có chính mình làm nhân vật chính. Danh sách lớp dùng chung với <b>Phòng Hội Đồng</b>.</p></div>
      <div class="acts"><button class="btn sm ${S.imp ? '' : 'pri'}" data-act="imp">${S.imp ? '✕ Đóng' : '＋ Nhập danh sách lớp'}</button><a class="btn sm" href="/tot-nghiep?demo=1" target="_blank" rel="noopener">▶ Xem phim mẫu</a><button class="btn sm" data-act="reload">↻ Làm mới</button></div></div>
    ${S.imp ? importBox() : ''}
    <div class="tn-chips">${S.gbs.slice().reverse().map((c) => `<button class="tn-chip${c.id === S.gid ? ' on' : ''}" data-gid="${esc(c.id)}"><b>${esc(c.name || 'Lớp')}${S.tn[c.id] ? (tn.tnOf(S.tn[c.id]).open ? ' <span class="tn-dot">● mở</span>' : ' <span class="hint">· đóng</span>') : ' <span class="hint">· chưa mở</span>'}</b><small>${esc(c.course || '')}${c.school ? ' · ' + esc(c.school) : ''}${c.term ? ' · ' + esc(c.term) : ''} · ${(c.students || []).length} SV</small></button>`).join('') || '<span class="hint">Chưa có lớp nào. Bấm “Nhập danh sách lớp”.</span>'}</div>
    ${!g ? '' : !cfg() ? enableBox(g) : S.loading ? '<p class="hint">Đang tải…</p>' : classView(g)}`;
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

  function enableBox(g) {
    const d = tn.DEF_TN;
    return `<section class="box tn-enable">
      <h3>${esc(g.name)} chưa có hội trường <small>${(g.students || []).length} sinh viên · từ Phòng Hội Đồng</small></h3>
      <form id="tn_enable" class="tn-form">
        <label class="lab">Tên hiển thị<input class="in" name="title" value="${esc(g.name || '')}" placeholder="VD: Lớp Truyền thông K15"></label>
        <label class="lab">Ngành (hiện trên màn LED)<input class="in" name="major" value="${esc(d.major)}"></label>
        <label class="lab">Ký tên thư<input class="in" name="teacher" value="${esc(d.teacher)}"></label>
        <label class="lab wide">Thư chung cuối phim <small>hiện sau “Gửi {tên}:” · {ten} = tên gọi của từng bạn</small><textarea class="in" name="letter" rows="3">${esc(d.letter)}</textarea></label>
        <div class="wide"><button class="btn pri" type="submit">Mở hội trường cho lớp này</button></div>
      </form>
    </section>`;
  }

  function classView(g) {
    const c = cfg(), st = studs(), V = (S.data && S.data.visits) || [], seen = V.filter((v) => v.done).length, came = V.length;
    const notes = (S.data && S.data.notes) || [], lines = Object.values(c.lines || {}).filter((x) => x && x.trim()).length;
    const tabs = [['setup', 'Thiết lập'], ['lines', `Lời riêng (${lines}/${st.length})`], ['seen', `Ai đã xem (${came})`], ['notes', `Bảng trắng (${notes.length})`], ['share', 'Link + thẻ QR']];
    return `
    <div class="tn-top">
      <div class="tn-hall">${hallSvg(seen, st.length)}</div>
      <div class="tn-stat">
        <div><b>${st.length}</b><span>sinh viên</span></div><div><b>${came}</b><span>đã vào hội trường</span></div>
        <div><b>${seen}</b><span>đã xem hết phim</span></div><div><b>${notes.length}</b><span>lời nhắn trên bảng</span></div>
        <label class="toggle tn-open"><input type="checkbox" data-cfg="open" ${c.open ? 'checked' : ''}> Mở cửa cho sinh viên vào</label>
      </div>
    </div>
    <nav class="seg tn-tabs">${tabs.map(([k, t]) => `<button type="button" data-tab="${k}" class="${S.tab === k ? 'on' : ''}">${esc(t)}</button>`).join('')}</nav>
    ${S.tab === 'setup' ? setupTab(c) : S.tab === 'lines' ? linesTab(c, st) : S.tab === 'seen' ? seenTab(st) : S.tab === 'notes' ? notesTab(notes) : shareTab(st)}`;
  }

  function setupTab(c) {
    return `<section class="box"><h3>Nội dung phim <small>Phim gồm: năm nhất rụt rè → bài tập nhóm → buổi quay phim → bị thầy cô la → những đêm khóc → bảo vệ hội đồng → lễ tốt nghiệp tung mũ</small></h3>
      <form id="tn_setup" class="tn-form">
        <label class="lab">Tên hiển thị (credits)<input class="in" name="title" value="${esc(c.title)}"></label>
        <label class="lab">Ngành (màn LED, slide khóa luận)<input class="in" name="major" value="${esc(c.major)}"></label>
        <label class="lab">Ký tên thư<input class="in" name="teacher" value="${esc(c.teacher)}"></label>
        <label class="lab wide">Thư chung cuối phim <small>hiện sau “Gửi {tên}:” cho những bạn chưa có lời riêng · {ten} = tên gọi của từng bạn</small><textarea class="in" name="letter" rows="4">${esc(c.letter)}</textarea></label>
        <label class="toggle wide"><input type="checkbox" name="credits" ${c.credits ? 'checked' : ''}> Hiện tên cả lớp ở credits cuối phim</label>
        <div class="wide" style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn pri" type="submit">Lưu</button><a class="btn" href="/tot-nghiep?demo=1" target="_blank" rel="noopener">▶ Xem phim mẫu</a></div>
      </form>
      <div class="gv-note tn-note">Xem thử đúng lớp này: mở link ở tab <b>Link + thẻ QR</b> và đăng nhập bằng MSSV + họ tên của một bạn trong lớp. Lượt xem thử cũng được tính vào “Ai đã xem”.</div>
    </section>
    <section class="box"><h3>Đóng hội trường lớp này <small>Xoá thiết lập, lời riêng, lượt xem và bảng lời nhắn của lớp. Danh sách lớp ở Phòng Hội Đồng giữ nguyên.</small></h3><button class="btn sm danger" data-act="disable">Đóng và xoá dữ liệu hội trường</button></section>`;
  }

  function linesTab(c, st) {
    return `<section class="box"><h3>Lời riêng cho từng bạn <small>Viết một câu riêng thì cuối phim hiện câu này thay cho thư chung. Tự lưu khi rời ô.</small></h3>
      <div class="tw"><table class="tn-lines"><thead><tr><th>#</th><th>Họ tên</th><th>MSSV</th><th>Lời riêng (để trống = dùng thư chung)</th><th>Đã xem</th></tr></thead><tbody>
      ${st.map((s, i) => { const v = visitOf(s.id); return `<tr><td class="num">${i + 1}</td><td><b>${esc(s.name)}</b></td><td class="mono">${esc(s.mssv)}</td>
        <td><textarea class="in" rows="2" data-line="${esc(s.id)}" placeholder="Gửi ${esc(shortName(s.name))}: …">${esc((c.lines || {})[s.id] || '')}</textarea></td>
        <td>${v ? (v.done ? '<span class="tn-ok">✓ xem hết</span>' : '<span class="hint">đã vào</span>') : '<span class="hint">–</span>'}</td></tr>`; }).join('')}
      </tbody></table></div></section>`;
  }

  function seenTab(st) {
    const not = st.filter((s) => !visitOf(s.id));
    return `<section class="box"><h3>Ai đã vào hội trường <small>${st.length - not.length}/${st.length} bạn · ${not.length} bạn chưa vào</small></h3>
      ${not.length ? `<div class="acts" style="margin-bottom:10px"><button class="btn sm" data-act="copyNot">Sao chép danh sách chưa vào</button></div>` : ''}
      <div class="tw"><table><thead><tr><th>#</th><th>Họ tên</th><th>MSSV</th><th class="num">Lượt vào</th><th>Xem hết phim</th><th>Lần cuối</th></tr></thead><tbody>
      ${st.map((s, i) => { const v = visitOf(s.id); return `<tr><td class="num">${i + 1}</td><td>${esc(s.name)}</td><td class="mono">${esc(s.mssv)}</td><td class="num">${v ? v.count : 0}</td><td>${v && v.done ? `<span class="tn-ok">✓ ${esc(fmtT(v.done_at))}</span>` : '<span class="hint">–</span>'}</td><td>${v ? esc(fmtT(v.last_at)) : '<span class="hint">chưa vào</span>'}</td></tr>`; }).join('')}
      </tbody></table></div></section>`;
  }

  function notesTab(notes) {
    return `<section class="box"><h3>Bảng trắng của lớp <small>Lời nhắn sinh viên dán sau khi xem phim, cả lớp cùng đọc. Ẩn lời nào không phù hợp.</small></h3>
      ${notes.length ? `<div class="tn-notes">${notes.map((n) => `<div class="tn-n${n.hidden ? ' off' : ''}"><p>${esc(n.body)}</p><small>${esc(n.name)} · ${esc(fmtT(n.created_at))}${n.hidden ? ' · đang ẩn' : ''}</small>
        <div class="acts"><button class="btn sm" data-hide="${esc(n.id)}" data-h="${n.hidden ? 0 : 1}">${n.hidden ? 'Hiện lại' : 'Ẩn'}</button><button class="btn sm danger" data-del="${esc(n.id)}">Xoá</button></div></div>`).join('')}</div>` : '<p class="hint" style="margin:0">Chưa có lời nhắn nào.</p>'}
    </section>`;
  }

  function shareTab(st) {
    return `<section class="box"><h3>Link cho cả lớp <small>Sinh viên nhập MSSV + họ tên là vào đúng hội trường của mình</small></h3>
      <div class="tn-share"><div class="tn-qr" id="tn_qr"></div><div style="display:grid;gap:8px;min-width:0">
        <code class="mono" style="font-size:15px;color:var(--info);word-break:break-all">${esc(shareURL(S.gid))}</code>
        <div class="acts"><button class="btn sm" data-act="copyLink">Sao chép link</button><a class="btn sm" href="${esc(shareURL(S.gid))}" target="_blank" rel="noopener">Mở trang sinh viên ↗</a></div>
      </div></div></section>
    <section class="box"><h3>Thẻ QR in kèm thư <small>Mỗi bạn một thẻ có tên, QR điền sẵn MSSV · ${st.length} thẻ, 8 thẻ mỗi trang A4</small></h3>
      <p class="hint" style="margin:0 0 10px">Bấm nút sẽ mở trang in trong cửa sổ mới. Cắt theo đường viền và kẹp vào thư cảm ơn của từng bạn.</p>
      <button class="btn pri" data-act="cards">Tạo trang in thẻ QR</button></section>`;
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
    return `<div class="gv-note tn-note"><b>${p.length} sinh viên</b>, ví dụ ${p.slice(0, 3).map((x) => esc(x.name)).join(', ')}…</div>`;
  }
  function importBox() {
    return `<section class="box"><h3>Nhập danh sách lớp tốt nghiệp <small>Tạo lớp mới dùng chung với Phòng Hội Đồng · cột MSSV + Họ tên</small></h3>
      <form id="tn_imp" style="display:grid;gap:12px">
        <div class="tn-form">
          <label class="lab">Tên lớp<input class="in" name="name" required placeholder="VD: TTĐPT K15 tốt nghiệp"></label>
          <label class="lab">Ngành / môn<input class="in" name="course" placeholder="VD: Truyền thông đa phương tiện"></label>
          <label class="lab">Trường<input class="in" name="school" value="Đại học Hoa Sen (HSU)"></label>
          <label class="lab">Năm / học kỳ<input class="in" name="term" placeholder="VD: Tốt nghiệp 2027"></label>
        </div>
        <label class="lab">File Excel (.xlsx) — cột MSSV và Họ tên<input class="in" type="file" id="tn_impFile" accept=".xlsx,.xls,.csv"></label>
        <label class="lab">…hoặc dán danh sách (mỗi dòng: MSSV, Họ tên)<textarea class="in mono" id="tn_impText" rows="6" placeholder="2273010002	Trần Thị Mai Anh">${esc(S.impText)}</textarea></label>
        <div id="tn_impPrev"></div>
        <div><button class="btn pri" type="submit">Tạo lớp và mở hội trường</button></div>
      </form></section>`;
  }

  /* ---------- thẻ QR in kèm thư ---------- */
  async function printCards() {
    const st = studs(); if (!st.length) { toast('Lớp chưa có sinh viên.'); return; }
    const w = window.open('', '_blank'); if (!w) { toast('Trình duyệt chặn cửa sổ mới. Cho phép pop-up rồi thử lại.'); return; }
    w.document.write('<p style="font:16px sans-serif;padding:24px">Đang tạo thẻ QR…</p>');
    try {
      const imgs = [];
      for (const s of st) imgs.push(await qrData(shareURL(S.gid, s.mssv), 220));
      const c = cfg();
      const cards = st.map((s, i) => `<div class="c"><div class="t">Graduation Ceremony</div><img src="${imgs[i]}" alt=""><b>${esc(s.name)}</b><span>Một chiếc ghế và một bộ phim dành riêng cho ${esc(shortName(s.name))}</span><small>${esc(location.host)}/tot-nghiep · MSSV ${esc(s.mssv)}</small></div>`).join('');
      w.document.open();
      w.document.write(`<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Thẻ QR · ${esc(c.title || gb().name)}</title>
        <link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;700&family=Playfair+Display:wght@600&display=swap" rel="stylesheet">
        <style>@page{size:A4;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:"Be Vietnam Pro",sans-serif;color:#1d1d24}
        .bar{padding:12px 16px;display:flex;gap:12px;align-items:center;font-size:14px}.bar button{font:inherit;padding:8px 16px;border-radius:8px;border:0;background:#d0202e;color:#fff;cursor:pointer}
        .g{display:grid;grid-template-columns:1fr 1fr;gap:0}.c{border:1px dashed #b9a;height:68mm;padding:5mm;display:grid;grid-template-columns:34mm 1fr;grid-template-rows:auto auto auto 1fr;column-gap:5mm;row-gap:2mm;align-content:start;break-inside:avoid;background:linear-gradient(135deg,#fff 70%,#fbf1e2)}
        .t{grid-column:1/-1;font:600 15px "Playfair Display",Georgia,serif;color:#9e1425;margin-bottom:3mm}
        .c img{grid-row:2/5;width:34mm;height:34mm}.c b{font-size:15px;line-height:1.25}.c span{font-size:12px;color:#555;line-height:1.35}.c small{font-size:9px;color:#888;word-break:break-all;align-self:end}
        @media print{.bar{display:none}}</style></head><body>
        <div class="bar"><button onclick="print()">In thẻ</button><span>${st.length} thẻ · ${esc(c.title || gb().name)}</span></div><div class="g">${cards}</div></body></html>`);
      w.document.close();
    } catch (e) { w.close(); toast('Không tạo được thẻ QR: ' + e.message); }
  }

  /* ---------- sự kiện ---------- */
  const lineT = new Map();
  async function onClick(e) {
    const t = e.target.closest('button,a'); if (!t || !host.contains(t)) return;
    if (t.dataset.gid) { S.imp = false; openClass(t.dataset.gid); return; }
    if (t.dataset.tab) { S.tab = t.dataset.tab; render(); return; }
    if (t.dataset.hide) { try { await tn.setNoteHidden(t.dataset.hide, t.dataset.h === '1'); const n = S.data.notes.find((x) => x.id === t.dataset.hide); if (n) n.hidden = t.dataset.h === '1'; render(); } catch (er) { toast(er.message); } return; }
    if (t.dataset.del) { if (!confirm('Xoá hẳn lời nhắn này?')) return; try { await tn.deleteNote(t.dataset.del); S.data.notes = S.data.notes.filter((x) => x.id !== t.dataset.del); render(); } catch (er) { toast(er.message); } return; }
    const a = t.dataset.act; if (!a) return;
    if (a === 'imp') { S.imp = !S.imp; render(); }
    else if (a === 'reload') { root.innerHTML = '<p class="hint" style="padding:24px 0">Đang tải…</p>'; init(); }
    else if (a === 'copyLink') { try { await navigator.clipboard.writeText(shareURL(S.gid)); toast('Đã sao chép link.'); } catch (er) { toast(shareURL(S.gid)); } }
    else if (a === 'copyNot') { const txt = studs().filter((s) => !visitOf(s.id)).map((s) => `${s.mssv}\t${s.name}`).join('\n'); try { await navigator.clipboard.writeText(txt); toast('Đã sao chép danh sách chưa vào.'); } catch (er) { toast('Không sao chép được.'); } }
    else if (a === 'cards') printCards();
    else if (a === 'disable') {
      if (!confirm('Đóng hội trường lớp này và xoá lời riêng, lượt xem, bảng lời nhắn?')) return;
      try { await tn.deleteTN(S.gid); delete S.tn[S.gid]; S.data = null; toast('Đã đóng hội trường.'); render(); } catch (er) { toast(er.message); }
    }
  }
  async function onSubmit(e) {
    const f = e.target; if (!host.contains(f) || !f.id || !f.id.startsWith('tn_')) return;
    e.preventDefault(); const F = new FormData(f);
    if (f.id === 'tn_enable') {
      const d = { ...tn.DEF_TN, title: String(F.get('title') || '').trim(), major: String(F.get('major') || '').trim(), teacher: String(F.get('teacher') || '').trim(), letter: String(F.get('letter') || '').trim(), lines: {} };
      setSave('Đang lưu…');
      try { await tn.saveTN(S.gid, d); S.tn[S.gid] = d; setSave('Đã lưu'); S.tab = 'share'; toast('Đã mở hội trường. Gửi link hoặc in thẻ QR cho lớp nhé.'); await openClass(S.gid); }
      catch (er) { setSave('Lỗi lưu', true); toast(er.message); }
      return;
    }
    if (f.id === 'tn_setup') {
      await saveCfg({ title: String(F.get('title') || '').trim(), major: String(F.get('major') || '').trim(), teacher: String(F.get('teacher') || '').trim(), letter: String(F.get('letter') || '').trim(), credits: !!F.get('credits') });
      render(); return;
    }
    if (f.id === 'tn_imp') {
      const ppl = parsePeople(S.impText); if (!ppl.length) { toast('Chưa đọc được sinh viên nào trong danh sách.'); return; }
      const name = String(F.get('name')).trim();
      const g = { id: uid(), name, course: String(F.get('course') || '').trim(), school: String(F.get('school') || '').trim(), term: String(F.get('term') || '').trim(), date: '', lecturer: 'ThS. Đỗ Huỳnh Lâm Thịnh', students: ppl.map((p) => ({ id: uid(), mssv: p.mssv, name: p.name, group: '' })), asm: [] };
      const d = { ...tn.DEF_TN, title: name, lines: {} };
      setSave('Đang lưu…');
      try { await hd.saveGradebook(g); await tn.saveTN(g.id, d); S.gbs.push(g); S.tn[g.id] = d; S.imp = false; S.impText = ''; S.tab = 'setup'; setSave('Đã lưu'); opts.onGradebook && opts.onGradebook();
        toast(`Đã tạo lớp ${name} với ${ppl.length} sinh viên và mở hội trường.`); await openClass(g.id); }
      catch (er) { setSave('Lỗi lưu', true); toast(er.message); }
    }
  }
  async function onChange(e) {
    const t = e.target; if (!host.contains(t)) return;
    if (t.dataset.cfg === 'open') { await saveCfg({ open: t.checked }, true); toast(t.checked ? 'Hội trường đã mở cho sinh viên.' : 'Đã đóng cửa, sinh viên tạm thời không vào được.'); render(); return; }
    if (t.id === 'tn_impFile' && t.files && t.files[0]) {
      const fr = new FileReader();
      fr.onload = async () => { try { const X = await import('xlsx'); const wb = X.read(fr.result, { type: 'array' }); const rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false }); S.impText = rows.map((r) => r.filter((x) => x != null && x !== '').join('\t')).join('\n'); const ta = q('#tn_impText'); if (ta) ta.value = S.impText; const pv = q('#tn_impPrev'); if (pv) pv.innerHTML = importPreview(); } catch (er) { toast('Không đọc được file này.'); } };
      fr.readAsArrayBuffer(t.files[0]);
    }
  }
  function onInput(e) {
    const t = e.target;
    if (t.id === 'tn_impText') { S.impText = t.value; const pv = q('#tn_impPrev'); if (pv) pv.innerHTML = importPreview(); return; }
    if (t.dataset.line) {
      const sid = t.dataset.line, val = t.value, c = cfg(); c.lines = { ...(c.lines || {}) }; if (val.trim()) c.lines[sid] = val; else delete c.lines[sid]; S.tn[S.gid] = c;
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
