// v130: Viện Nghiên Cứu — giao diện (JS thuần, trong Shadow DOM) + nối kho thẻ Supabase và thư mục trên máy.
import { CSS } from './styles';
import { createOffice } from './office';
import { loadItems, syncItems, parseKho, setStatus, resolveProposal } from '@/lib/vien/store';
import * as FD from '@/lib/vien/folder';

const ROOMS = [['home', 'Toàn cảnh'], ['chair', 'Chủ tịch'], ['intake', 'Nhập kho'], ['verify', 'Kiểm chứng'], ['method', 'Phương pháp'], ['lib', 'Thư viện'], ['links', 'Kết nối'], ['memory', 'Ký ức phản biện'], ['defend', 'Bảo vệ thử'], ['how', 'Cách vận hành']];
const KN = { paper: 'thẻ bài', lib: 'bài tải về', theory: 'lý thuyết', concept: 'khái niệm', taxo: 'loại gap', gap: 'gap', method: 'phương pháp', link: 'kết nối', memory: 'nhóm lỗi', case: 'hồ sơ bảo vệ' };
const STR = ['', 'Yếu nếu đứng một mình', 'Trung bình đến mạnh', 'Thường mạnh'];
const STC = { 'Đã đăng': 'ok', 'Sách': 'ok', 'Đang sửa': 'warn', 'Sắp nộp': 'bad', 'Đang viết': 'no' };
const GC = { 'Đã kiểm tra': 'no', 'Đang làm': 'ok', 'Yếu': 'bad', 'Đã lấp': 'warn' };
const VERIFY = 'Phòng Kiểm chứng';

// Thẻ do máy soạn từ PDF: thoát HTML toàn bộ, chỉ giữ <b> để in đậm.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clean = (v) => typeof v === 'string' ? esc(v).replace(/&lt;(\/?)b&gt;/g, '<$1b>') : Array.isArray(v) ? v.map(clean) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)])) : v;
const raw = (s) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const A = (x) => (Array.isArray(x) ? x : []);

export function mountVien(host) {
  const box = document.createElement('div'); host.appendChild(box);
  const root = box.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${CSS}</style><div class="app"><header><button class="brand" data-go="home">Viện Nghiên Cứu</button><nav id="nav" aria-label="Các phòng">${ROOMS.map((r) => `<button data-go="${r[0]}">${r[1]}</button>`).join('')}</nav><a class="home" href="/workstation">WorkStation</a><a class="home" href="/">Knoworld</a></header>
<div id="world"><canvas id="cv" role="img" aria-label="Văn phòng 3D của Viện Nghiên Cứu"></canvas><div id="labels"></div><div class="ctl" role="group" aria-label="Điều khiển góc nhìn"><button data-v="in" aria-label="Phóng to">+</button><button data-v="out" aria-label="Thu nhỏ">−</button><button data-v="l" aria-label="Xoay trái">↺</button><button data-v="r" aria-label="Xoay phải">↻</button><button data-v="n" id="dn">Đêm</button></div>
<div id="panel" aria-label="Nội dung phòng"><div class="pbar"><button id="wide">Mở rộng</button><button id="close">Về văn phòng</button></div><main id="main" tabindex="-1"></main></div><div id="toast" class="toast" role="status" hidden></div></div></div>`;
  const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)];
  const main = $('#main'), panel = $('#panel'), world = $('#world');
  const S = { libTab: 'papers', q: '', st: '', me: '', gap: '', cs: '', file: '', timers: [], dir: null, dirOk: false, inbox: null, busy: false, last: '' };
  let rows = [], db = {}, office = null, cur = 'home', dead = false, loaded = false, loadErr = null;

  // ---------- dữ liệu ----------
  function build() {
    const by = (k) => rows.filter((r) => r.kind === k).map((r) => ({ ...clean(r.data), _k: k, _id: r.id, _s: r.status, _p: !!r.proposed, _c: r.created_at }));
    db = { papers: by('paper'), lib: by('lib').sort((a, b) => String(b._c).localeCompare(String(a._c))), theories: by('theory'), concepts: by('concept'), taxo: by('taxo'), gaps: by('gap'), methods: by('method'), links: by('link'), mem: by('memory'), cases: by('case') };
    if (!db.cases.some((c) => c._id === S.cs)) S.cs = db.cases[0]?._id || '';
  }
  const errs = () => db.cases.flatMap((c) => A(c.must).filter((m) => m[4] === VERIFY).map((m) => [c._id, m]));
  const urgent = () => db.cases.filter((c) => c.alert);
  const pend = () => rows.filter((r) => r.proposed);

  // ---------- mảnh giao diện ----------
  const head = (t, p) => `<div class="head"><h1>${t}</h1><p>${p}</p></div>`;
  const tag = (t, c = '') => `<span class="tag ${c}">${t}</span>`;
  const pid = (p) => `<span class="pid">${p === 'LA' ? 'Luận án' : esc(raw(p))}</span>`;
  const stt = (x) => (x._s === 'approved' ? tag('Đã duyệt', 'ok') : tag('Nháp', 'no')) + (x._p ? ' ' + tag('Có bản mới', 'warn') : '');
  const act = (x) => `<div class="act"><button data-ap="${x._k}|${esc(x._id)}|${x._s === 'approved' ? 'draft' : 'approved'}">${x._s === 'approved' ? 'Bỏ duyệt' : 'Duyệt thẻ này'}</button></div>`;
  const empty = (t) => `<div class="card"><p>${t}</p></div>`;
  const thName = (k) => { const t = db.theories.find((x) => x.k === k); return t ? t.n : k; };

  const V = {
    chair() {
      const u = urgent(), p = pend(), kinds = ['paper', 'lib', 'theory', 'concept', 'gap', 'method', 'link', 'memory', 'case'];
      const where = { paper: ['lib', 'papers'], lib: ['lib', 'down'], theory: ['lib', 'theory'], concept: ['lib', 'concept'], gap: ['lib', 'gap'], method: ['method', ''], link: ['links', ''], memory: ['memory', ''], case: ['defend', ''] };
      return head('Phòng Chủ tịch', 'Bàn của bạn. Viện đề xuất, bạn quyết định.') + syncBox()
        + (u.length ? `<h2>Việc gấp</h2><div style="display:grid;gap:12px">${u.map((c) => `<div class="card alert"><h3>${c.alert.t}</h3><p style="margin:8px 0 14px">${c.alert.p}</p><button class="btn" data-case="${esc(c._id)}">Xem hồ sơ ${esc(c._id)}</button></div>`).join('')}</div>` : '')
        + (p.length ? `<h2>Bản mới cho thẻ đã duyệt</h2><div style="display:grid;gap:12px">${p.map((r) => { const o = r.data, n = r.proposed, ks = [...new Set([...Object.keys(o), ...Object.keys(n)])].filter((k) => JSON.stringify(o[k]) !== JSON.stringify(n[k])); const show = (v) => esc(typeof v === 'string' ? v : v === undefined ? '(không có)' : JSON.stringify(v)); return `<div class="card">${pid(r.id)} ${tag(KN[r.kind], 'no')}${ks.map((k) => `<div class="quote"><div><span class="src">Đang dùng</span><br>${show(o[k])}</div><div><span class="src">Đề xuất</span><br><mark>${show(n[k])}</mark></div></div>`).join('')}<div class="act"><button data-pr="${r.kind}|${esc(r.id)}|1">Nhận bản mới</button><button data-pr="${r.kind}|${esc(r.id)}|">Giữ bản cũ</button></div></div>`; }).join('')}</div>` : '')
        + (rows.length ? `<h2>Tình trạng duyệt</h2><div class="tw"><table><tbody>${kinds.map((k) => { const l = rows.filter((r) => r.kind === k), a = l.filter((r) => r.status === 'approved').length; return l.length ? `<tr><td><b>${l.length}</b> ${KN[k]}</td><td>${a === l.length ? tag('Đã duyệt hết', 'ok') : `${l.length - a} chờ duyệt`}</td><td style="text-align:right"><button class="btn alt" data-go="${where[k][0]}" data-tab="${where[k][1]}">Xem</button></td></tr>` : ''; }).join('')}</tbody></table></div>` : '');
    },
    intake() {
      const l = db.lib;
      return head('Nhập kho', 'Thả bài tải về vào Hộp thư. Lần nhập kho kế tiếp, Claude đọc và trả lời: bài này giúp gì cho bài nào của bạn.')
        + inboxBox() + `<h2>Bài đã nhập</h2>` + (l.length ? `<div class="two" style="align-items:start"><div>${l.map((f) => `<button class="file" data-file="${esc(f._id)}" aria-pressed="${S.file === f._id}" style="margin:0 0 8px"><i>PDF</i><span>${f.f}<br><span class="src">Nhập ngày ${f.date || ''}</span></span></button>`).join('')}</div><div id="inOut">${S.file ? libCard(l.find((x) => x._id === S.file)) : empty('Chọn một bài để xem thẻ.')}</div></div>` : empty('Chưa có bài nào.'));
    },
    verify() {
      const l = errs();
      return head('Phòng Kiểm chứng', 'Dò xem trích dẫn có đúng ý, con số trong lời văn có khớp với bảng.') + (l.length ? `<h2 style="margin-top:0">${l.length} lỗi đã tìm thấy</h2><ol class="must">${l.map(([k, m]) => `<li>${pid(k)}<h3>${m[0]}</h3><p class="src">${m[1]}</p><p style="margin-top:6px">${m[2]}</p><p class="fix">Cách sửa: ${m[3]}</p></li>`).join('')}</ol>` : empty('Chưa có lỗi nào được ghi nhận.'));
    },
    method() {
      return head('Phòng Phương pháp', 'Checklist rút từ những gì reviewer từng yêu cầu bạn bổ sung.') + (db.methods.length ? `<div class="grid" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,420px),1fr))">${db.methods.map((m) => `<article class="card">${stt(m)}<h3 style="font-size:19px;margin-top:8px">${m.n}</h3><p style="margin:8px 0">${m.when || ''}</p><p class="src">Bạn dùng: ${m.use || ''}${m.lib ? `. Trong kho: ${m.lib} tài liệu` : ''}</p><p style="margin-top:10px"><b>Kiểm tra trước khi nộp</b></p><ul class="pl">${A(m.ck).map((c) => `<li>${c}</li>`).join('')}</ul>${act(m)}</article>`).join('')}</div>` : empty('Chưa có thẻ phương pháp.'));
    },
    lib() {
      const T = [['papers', 'Bài của tôi'], ['down', 'Bài tải về'], ['theory', 'Lý thuyết'], ['concept', 'Khái niệm'], ['gap', 'Research gap']];
      return head('Thư viện', 'Mỗi thẻ sinh ra từ bài thật. Thẻ đã duyệt sẽ không bị ghi đè khi nhập kho.') + `<div class="tabs">${T.map((t) => `<button data-lib="${t[0]}" aria-pressed="${t[0] === S.libTab}">${t[1]}</button>`).join('')}</div><div id="shelf">${SH[S.libTab]()}</div>`;
    },
    links() {
      return head('Phòng Kết nối', 'Nối ở mức luận điểm, luôn kèm câu gốc ở cả hai phía. Không có câu gốc thì không nối.') + (db.links.map((l) => `<article class="card" style="margin-bottom:14px">${tag(l.ty, l.c)} ${stt(l)}<h3 style="font-size:20px;margin-top:8px">${l.h}</h3><div class="quote"><div><q><mark>${l.qa}</mark></q><span class="src">${l.la}</span></div><div><q><mark>${l.qb}</mark></q><span class="src">${l.lb}</span></div></div><p><b>Vậy thì sao?</b> ${l.so}</p>${act(l)}</article>`).join('') || empty('Chưa có kết nối nào.'));
    },
    memory() {
      const cols = [...new Set(db.mem.flatMap((m) => Object.keys(m.c || {})))].sort((a, b) => (a === 'LA') - (b === 'LA') || a.localeCompare(b, 'vi', { numeric: true }));
      return head('Ký ức phản biện', 'Mỗi ô đậm là một bài từng bị nhắc lỗi đó. Bấm vào ô để xem reviewer nói gì.') + (db.mem.length ? `<div class="tw"><table class="mx"><thead><tr><th>Nhóm lỗi</th>${cols.map((c) => `<th class="c">${c === 'LA' ? 'Luận án' : c}</th>`).join('')}<th class="c">Số bài</th></tr></thead><tbody>${db.mem.map((m, i) => `<tr><td><b>${m.t}</b></td>${cols.map((c) => `<td class="c">${m.c?.[c] ? `<button data-cell="${i}|${c}" aria-pressed="false" aria-label="${c}: ${m.t}">✓</button>` : '<span></span>'}</td>`).join('')}<td class="c"><b>${Object.keys(m.c || {}).length}</b></td></tr>`).join('')}</tbody></table></div><div id="cell" class="card" style="margin-top:14px" aria-live="polite"><p style="color:var(--mut)">Bấm một ô để xem chi tiết.</p></div><p class="src" style="margin-top:14px">PB1, PB2, PB3 là phản biện số 1, 2, 3 ở vòng đầu. R2, R3 là vòng sửa sau.</p>` : empty('Chưa có nhận xét nào.'));
    },
    defend() {
      const c = db.cases.find((x) => x._id === S.cs); if (!c) return head('Bảo vệ thử', 'Bản thảo đi qua bốn cổng trước khi nộp.') + empty('Chưa có hồ sơ nào. Thả bản thảo vào thư mục Bao ve thu rồi nhờ Claude kiểm tra.');
      return head('Bảo vệ thử', 'Bản thảo đi qua bốn cổng. Kết quả là một trang quyết định, không phải một danh sách nhận xét dài.') + `<div class="tabs">${db.cases.map((k) => `<button data-case="${esc(k._id)}" aria-pressed="${k._id === S.cs}">${k.n}</button>`).join('')}</div>
<div class="card"><h3 style="font-size:21px">${c.t}</h3><p class="src" style="margin:4px 0 14px">${c.v}</p><button class="btn" id="run">Họp hội đồng</button> <button class="btn alt" id="skip">Xem ngay kết quả</button></div>
<div class="gates">${A(c.gates).map((g, i) => `<div class="gate ${g[1]}"><b>${i + 1}. ${g[0]}</b><p>Đang chờ</p></div>`).join('')}</div><div id="res" aria-live="polite"></div>`;
    },
    how() {
      return head('Cách vận hành', 'Claude đọc và soạn thẻ trên máy bạn. Trang này hiển thị, bạn duyệt.') + `<h2 style="margin-top:0">Ba việc bạn sẽ nhờ Claude</h2><div class="tw"><table><thead><tr><th>Việc</th><th>Bạn nói</th><th>Viện trả lại</th></tr></thead><tbody>
<tr><td><b>Nhập kho</b></td><td>"Nhập kho đi"</td><td>Thẻ bài, kết nối kèm câu gốc, phần "vậy thì sao"</td></tr><tr><td><b>Bảo vệ thử</b></td><td>"Kiểm tra bản thảo trong Bao ve thu"</td><td>Trang quyết định, lỗi phải sửa, câu reviewer dễ hỏi</td></tr><tr><td><b>Ghi nhớ phản biện</b></td><td>"Tạp chí vừa trả nhận xét, lưu lại"</td><td>Nhận xét được xếp nhóm, thêm vào Ký ức phản biện</td></tr></tbody></table></div>
<h2>Thư mục Vien Nghien Cuu trên máy</h2><pre>Hop thu\\        thả PDF mới vào đây
Da doc\\         PDF đã nhập xong
Trung lap\\      bài đã có trong kho
Can xem lai\\    PDF máy không đọc được chữ
Bao ve thu\\     bản thảo cần kiểm tra
kho-vien.json   toàn bộ thẻ, trang này đọc file này
da-duyet.json   danh sách thẻ bạn đã duyệt</pre>
<h2>Đường đi của một bài</h2><ul class="pl"><li>Bạn thả PDF vào Hop thu, hoặc thả ngay trên phòng Nhập kho.</li><li>Claude đọc, soạn thẻ và cập nhật kho-vien.json.</li><li>Mở trang này là thẻ mới được đồng bộ, nếu thư mục đã kết nối.</li><li>Bạn duyệt. Thẻ đã duyệt không bị ghi đè, chỉ nhận đề xuất.</li></ul>`;
    },
  };
  const libCard = (f) => f ? `<div class="card"><p>${stt(f)} ${tag('Liên quan: ' + f.rel, f.rel === 'Cao' ? 'ok' : 'no')}${f.depth ? ' ' + tag(f.depth, 'no') : ''}</p><h3 style="margin-top:10px">${f.card?.a || f.f}</h3><dl class="k"><dt>Dữ liệu</dt><dd>${f.card?.d || ''}</dd><dt>Phương pháp</dt><dd>${f.card?.m || ''}</dd><dt>Kết quả</dt><dd>${f.card?.r || ''} <span class="src">(${f.card?.p || ''})</span></dd></dl><h3 style="margin-top:16px">Vậy thì sao?</h3>${A(f.use).map((u) => `<p style="margin-top:10px">${pid(u[0])} ${tag(u[1], /ngược|Mâu/.test(u[1]) ? 'warn' : '')}<br>${u[2]}</p>`).join('') || '<p>Không liên quan trực tiếp đến bài nào đang có.</p>'}<p style="margin-top:12px"><b>Gap:</b> ${f.gap || 'Không có'}</p><p><b>Việc nên làm:</b> ${f.act || 'Không có'}</p>${act(f)}</div>` : '';
  const ul = (a) => `<ul class="pl">${A(a).map((x) => `<li>${x}</li>`).join('')}</ul>`;
  const more = (p) => (p.cite || A(p.r).length || A(p.note).length) ? `<details class="more"><summary>Kết quả, trích dẫn${A(p.note).length ? ' và lưu ý' : ''}</summary>${A(p.r).length ? `<h4>Kết quả chính</h4>${ul(p.r)}` : ''}${A(p.note).length ? `<h4>Lưu ý khi dùng lại</h4>${ul(p.note)}` : ''}${A(p.lim).length ? `<h4>Hạn chế, hướng tiếp</h4>${ul(p.lim)}` : ''}${p.cite ? `<h4>Trích dẫn</h4><p>${p.cite}</p>` : ''}${/^10\.[\w./()-]+$/.test(raw(p.doi)) ? `<p><a href="https://doi.org/${p.doi}" target="_blank" rel="noopener noreferrer">doi.org/${p.doi}</a></p>` : ''}</details>` : '';
  const SH = {
    papers() {
      const f = db.papers.filter((p) => (!S.st || p.s === S.st) && (!S.me || A(p.me).includes(S.me)) && (!S.q || JSON.stringify(p).toLowerCase().includes(esc(S.q).toLowerCase()))), u = (k) => [...new Set(db.papers.flatMap(k))].filter(Boolean);
      return `<div class="filters"><input id="q" placeholder="Tìm theo biến, tên bài, dữ liệu…" aria-label="Tìm bài" value="${esc(S.q)}"><select id="fs" aria-label="Trạng thái"><option value="">Mọi trạng thái</option>${u((p) => p.s).map((s) => `<option ${s === S.st ? 'selected' : ''}>${s}</option>`).join('')}</select><select id="fm" aria-label="Phương pháp"><option value="">Mọi phương pháp</option>${u((p) => A(p.me)).map((s) => `<option ${s === S.me ? 'selected' : ''}>${s}</option>`).join('')}</select><span class="src">${f.length} bài</span></div><div class="grid">${f.map((p) => `<article class="card">${pid(p.id)} ${tag(p.s, STC[raw(p.s)] || '')} ${stt(p)}${p.alert ? ' ' + tag('Có lỗi cần sửa', 'bad') : ''}<h3 style="font-size:17px;margin-top:8px">${p.t}</h3><p class="src">${p.where || ''}</p><dl class="k">${p.x ? `<dt>Tác động</dt><dd>${p.x}</dd>` : ''}${p.m ? `<dt>Điều tiết</dt><dd>${p.m}</dd>` : ''}${p.y ? `<dt>Kết quả</dt><dd>${p.y}</dd>` : ''}<dt>Dữ liệu</dt><dd>${p.data || ''}</dd><dt>Phương pháp</dt><dd>${A(p.me).join(', ')}</dd>${A(p.th).length ? `<dt>Lý thuyết</dt><dd>${p.th.map(thName).join(', ')}</dd>` : ''}</dl>${more(p)}${act(p)}</article>`).join('') || '<p>Không có bài nào khớp. Thử xóa bớt bộ lọc.</p>'}</div>`;
    },
    down: () => db.lib.length ? `<div class="grid">${db.lib.map((f) => `<div>${libCard(f)}</div>`).join('')}</div>` : empty('Chưa có bài tải về nào.'),
    theory: () => db.theories.length ? `<div class="grid">${db.theories.map((t) => `<article class="card">${stt(t)}<h3 style="font-size:19px;margin-top:8px">${t.n}</h3><p style="margin:8px 0">${t.vi || ''}</p>${t.q ? `<p>${t.para ? t.q : `<q><mark>${t.q}</mark></q>`}</p>` : ''}${t.src ? `<p class="src">${t.src}</p>` : ''}${t.miss ? `<p style="margin-top:6px">${tag('Thiếu bài gốc trong kho', 'warn')} ${t.miss}</p>` : ''}<dl class="k"><dt>Bạn dùng</dt><dd>${db.papers.filter((p) => A(p.th).includes(t.k)).map((p) => pid(p.id)).join(', ') || 'Chưa dùng'}</dd>${t.lib ? `<dt>Trong kho</dt><dd>${t.lib} tài liệu nhắc từ 3 lần</dd>` : ''}</dl>${t.warn ? `<p style="margin-top:10px;font-size:14px"><b>Từng bị nhắc:</b> ${t.warn}</p>` : ''}${act(t)}</article>`).join('')}</div>` : empty('Chưa có thẻ lý thuyết.'),
    concept: () => db.concepts.length ? `<div class="grid">${db.concepts.map((c) => `<article class="card">${stt(c)}<h3 style="font-size:19px;margin-top:8px">${c.n}</h3><p class="src">${c.en || ''}</p><dl class="k">${A(c.v).map((v) => `<dt class="pid">${v[0].replace(/\bLA\b/, 'Luận án')}</dt><dd>${v[1]}</dd>`).join('')}</dl><p style="margin-top:10px"><b>Lưu ý:</b> ${c.c || ''}</p>${act(c)}</article>`).join('')}</div>` : empty('Chưa có thẻ khái niệm.'),
    gap() {
      const st = [...new Set(db.gaps.map((g) => g.st))], f = db.gaps.filter((g) => !S.gap || g.st === S.gap);
      return (db.taxo.length ? `<h2 style="margin-top:0">Các loại gap</h2><div class="tw"><table><thead><tr><th>Loại (Miles, 2017)</th><th>Dấu hiệu</th><th>Gần với loại của Müller-Bloch & Kranz (2015)</th><th>Sức thuyết phục</th><th>Trong kho của bạn</th></tr></thead><tbody>${db.taxo.map((t) => `<tr><td><b>${t.n}</b><br><span class="src">${t.en}</span></td><td>${t.d}</td><td>${t.mb}</td><td>${tag(STR[t.s] || '', ['', 'bad', '', 'ok'][t.s])}</td><td>${db.gaps.filter((g) => g.ty === t.n).map((g) => g.id).join(', ') || 'Chưa có'}</td></tr>`).join('')}</tbody></table></div><p class="src" style="margin-top:8px">Cột đối chiếu và cột sức thuyết phục là nhận định của Claude, không phải của hai nhóm tác giả.</p>` : '')
        + `<h2>Ngân hàng gap</h2><div class="tabs"><button data-gap="" aria-pressed="${!S.gap}">Tất cả</button>${st.map((s) => `<button data-gap="${s}" aria-pressed="${S.gap === s}">${s}</button>`).join('')}</div><div style="display:grid;gap:12px">${f.map((g) => `<article class="card gap"><span class="pid">${g.id}</span><div><h3 style="font-size:18px">${g.t}</h3><p style="margin:8px 0">${tag(g.st, GC[raw(g.st)] || '')} ${tag(g.ty, 'no')} ${tag(g.by, 'no')} ${stt(g)} ${A(g.p).map(pid).join(' ')}</p><p><b>Bằng chứng:</b> ${g.ev}</p><p><b>Có làm được không:</b> ${g.f}</p>${act(g)}</div></article>`).join('')}</div>`;
    },
  };

  // ---------- đồng bộ ----------
  function syncBox() {
    const d = S.dir, can = FD.canFolder();
    return `<div class="card sync"><h3>Kho thẻ</h3><p>${loadErr ? esc(loadErr.message) : rows.length ? `Đang có ${rows.length} thẻ trên Supabase.${S.last ? ' ' + esc(S.last) : ''}` : 'Kho đang trống. Nối thư mục Vien Nghien Cuu, hoặc chọn file kho-vien.json, để đưa thẻ vào.'}</p><div class="row">${can ? (d && S.dirOk ? `<button class="btn" data-sy="now">Đồng bộ ngay</button><button class="btn alt" data-sy="pick">Đổi thư mục</button>` : d ? `<button class="btn" data-sy="allow">Mở lại thư mục ${esc(d.name)}</button>` : `<button class="btn" data-sy="pick">Nối thư mục Vien Nghien Cuu</button>`) : ''}<button class="btn alt" data-sy="file">Chọn file kho-vien.json</button><input type="file" id="kf" accept=".json,application/json" hidden></div>${can ? '' : '<p class="src">Nối thẳng thư mục cần Chrome hoặc Edge trên máy tính. Ở đây bạn vẫn xem và duyệt thẻ được.</p>'}</div>`;
  }
  function inboxBox() {
    if (!FD.canFolder()) return `<div class="drop"><h3>Thả bài từ máy tính</h3><p>Trên điện thoại chỉ xem được. Mở trang này bằng Chrome hoặc Edge trên máy tính để thả PDF vào Hộp thư.</p></div>`;
    if (!S.dir || !S.dirOk) return `<div class="drop"><h3>Chưa nối thư mục</h3><p style="margin:6px 0 12px">Nối thư mục Vien Nghien Cuu để thả PDF ngay tại đây.</p><button class="btn" data-sy="${S.dir ? 'allow' : 'pick'}">${S.dir ? 'Mở lại thư mục' : 'Nối thư mục'}</button></div>`;
    const n = S.inbox || [];
    return `<div class="drop" id="drop"><h3>Thả PDF vào đây</h3><p style="margin:6px 0 12px">${n.length ? `<b>${n.length} bài đang chờ đọc.</b> Nhắn Claude "nhập kho đi" để đọc ngay.` : 'Hộp thư đang trống.'}</p><button class="btn alt" data-sy="pdf">Chọn PDF</button><input type="file" id="pf" accept="application/pdf,.pdf" multiple hidden>${n.length ? `<ul class="pl">${n.slice(0, 12).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>${n.length > 12 ? `<p class="src">và ${n.length - 12} bài khác</p>` : ''}` : ''}</div>`;
  }
  let tt = 0;
  const toast = (t) => { const e = $('#toast'); e.textContent = t; e.hidden = false; clearTimeout(tt); tt = setTimeout(() => { e.hidden = true; }, 5200); };
  async function guard(fn) { if (S.busy) return; S.busy = true; try { await fn(); } catch (e) { if (e?.name !== 'AbortError') toast(e?.message || 'Có lỗi, thử lại giúp.'); } finally { S.busy = false; } }
  async function reload() { try { rows = await loadItems(); loadErr = null; } catch (e) { loadErr = e; rows = []; } if (dead) return; loaded = true; build(); labels(); }
  async function sync(text) {
    const r = await syncItems(parseKho(text));
    S.last = r.added + r.updated + r.proposed ? `Lần đồng bộ vừa rồi: ${r.added} thẻ mới, ${r.updated} cập nhật, ${r.proposed} chờ bạn quyết.` : 'Kho đã mới nhất.';
    await reload(); return r;
  }
  async function useFolder(d, quiet) {
    S.dir = d; S.dirOk = true; S.inbox = await FD.inbox(d).catch(() => null);
    const k = await FD.readKho(d);
    if (!k) { if (!quiet) toast('Không thấy kho-vien.json trong thư mục này. Hãy chọn đúng thư mục Vien Nghien Cuu.'); return; }
    let seen = null; try { seen = localStorage.getItem('vn_at'); } catch { /* ignore */ }
    if (quiet && seen === String(k.at) && rows.length) return;
    const r = await sync(k.text); try { localStorage.setItem('vn_at', String(k.at)); } catch { /* ignore */ }
    if (!quiet || r.added + r.updated + r.proposed) toast(S.last);
    await saveApproved();
  }
  async function saveApproved() { if (S.dir && S.dirOk) await FD.writeApproved(S.dir, rows.filter((r) => r.status === 'approved')).catch(() => toast('Đã lưu trên web, nhưng chưa ghi được da-duyet.json vào thư mục.')); }
  const redraw = () => { if (dead || cur === 'home') return; const y = main.scrollTop; main.innerHTML = V[cur](); main.scrollTop = y; };
  async function addPdfs(files) {
    const l = [...files].filter((f) => /\.pdf$/i.test(f.name)); if (!l.length) { toast('Chỉ nhận file PDF.'); return; }
    let n = 0; for (const f of l) if (await FD.putPdf(S.dir, f)) n++;
    S.inbox = await FD.inbox(S.dir); redraw(); labels(); office?.deliver();
    toast(n === l.length ? `Đã đưa ${n} bài vào Hộp thư.` : `Đã đưa ${n} bài, bỏ qua ${l.length - n} bài trùng tên trong Hộp thư.`);
  }

  // ---------- 3D + điều hướng ----------
  function labels() {
    if (!office) return; const u = urgent().length, w = S.inbox?.length || 0;
    [['chair', pend().length ? `${pend().length} đề xuất mới` : u ? `${u} việc gấp` : loadErr ? 'Cần thiết lập' : 'Không có việc gấp', u || pend().length || loadErr], ['lib', `${db.papers?.length || 0} bài, ${db.gaps?.length || 0} gap`], ['links', `${db.links?.length || 0} kết nối`], ['memory', `${db.mem?.length || 0} nhóm lỗi`], ['verify', `${errs().length} lỗi tìm thấy`], ['method', `${db.methods?.length || 0} checklist`], ['intake', w ? `${w} bài chờ đọc` : `${db.lib?.length || 0} bài đã nhập`], ['defend', `${db.cases?.length || 0} hồ sơ`, u]].forEach((a) => office.label(...a));
  }
  const clearT = () => { S.timers.forEach(clearTimeout); S.timers = []; };
  function pads() { const o = panel.classList.contains('open'), f = panel.classList.contains('full'); if (!office) return; const m = world.clientWidth <= 760; office.pad(o && !f && !m ? panel.offsetWidth / 2 : 0, o && !f && m ? panel.offsetHeight / 2 : 0); office.pause(o && f); }
  function go(r, push = true) {
    clearT(); if (r !== 'home' && !V[r]) r = 'home'; const was = cur; cur = r; const open = r !== 'home';
    if (open) { main.innerHTML = loaded ? V[r]() : '<p>Đang tải kho thẻ…</p>'; main.scrollTop = 0; if (r === 'how') panel.classList.add('full'); } else panel.classList.remove('full');
    if (r !== 'how' && was === 'how') panel.classList.remove('full');
    panel.classList.toggle('open', open); $('#wide').textContent = panel.classList.contains('full') ? 'Thu gọn' : 'Mở rộng'; pads(); office?.fly(open ? r : null);
    if (r === 'defend') office?.gates(raw(db.cases?.find((c) => c._id === S.cs)?.n || ''), [0, 0, 0, 0]);
    $$('#nav button').forEach((b) => (b.dataset.go === r ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    const n = $('#nav [aria-current]'); if (n) $('#nav').scrollTo({ left: n.offsetLeft - $('#nav').clientWidth / 2 });
    if (push) try { history.replaceState(history.state, '', r === 'home' ? location.pathname : `#${r}`); } catch { /* ignore */ }
  }
  const theCase = () => db.cases.find((c) => c._id === S.cs);
  function result() {
    const c = theCase(); if (!c) return; office?.gates(raw(c.n), A(c.gates).map((g) => g[1]));
    $$('.gate').forEach((g, i) => { g.classList.add('show'); $('p', g).innerHTML = c.gates[i][2]; });
    $('#res').innerHTML = `<div class="verdict"><div class="st">${c.verdict}</div><div><h3 style="font-size:21px">${A(c.must).length} chỗ phải sửa</h3><p>${c.vs || ''}</p></div></div><ol class="must">${A(c.must).map((m) => `<li><h3>${m[0]}</h3><p class="src">${m[1]}. ${m[4] || ''}</p><p style="margin-top:6px">${m[2]}</p><p class="fix">Cách sửa: ${m[3]}</p></li>`).join('')}</ol>
<div class="two" style="margin-top:16px;align-items:start"><div class="card"><h3>Nên sửa thêm</h3><ul class="pl">${A(c.should).map((s) => `<li>${s}</li>`).join('')}</ul></div><div class="card"><h3>Câu reviewer dễ hỏi</h3>${A(c.ask).map((a) => `<p style="margin-top:10px"><b>${a[0]}</b><br>${a[1]}</p>`).join('')}</div></div>${c.good ? `<div class="card" style="margin-top:16px;border-left:5px solid var(--ok)"><h3>Tin tốt</h3><p style="margin-top:6px">${c.good}</p></div>` : ''}${act(c)}`;
  }
  function meeting() {
    clearT(); const c = theCase(); if (!c) return; $('#res').innerHTML = ''; const G = [0, 0, 0, 0]; office?.gates(raw(c.n), G);
    $$('.gate').forEach((g) => { g.classList.remove('show'); $('p', g).textContent = 'Đang chờ'; });
    A(c.gates).forEach((g, i) => S.timers.push(setTimeout(() => { const e = $$('.gate')[i]; if (!e) return; e.classList.add('show'); $('p', e).innerHTML = g[2]; G[i] = g[1]; office?.gates(raw(c.n), G); }, 700 * (i + 1))));
    S.timers.push(setTimeout(() => $('#res') && result(), 700 * A(c.gates).length + 800));
  }

  // ---------- sự kiện ----------
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.go) { if (d.tab) S.libTab = d.tab; go(d.go); }
    else if (d.case) { const from = cur; S.cs = d.case; go('defend'); if (from !== 'defend') result(); }
    else if (d.file) { S.file = d.file; $$('[data-file]').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#inOut').innerHTML = libCard(db.lib.find((x) => x._id === d.file)); office?.deliver(); }
    else if (d.lib) { S.libTab = d.lib; redraw(); }
    else if ('gap' in d) { S.gap = raw(d.gap); $('#shelf').innerHTML = SH.gap(); }
    else if (d.cell) { const [i, c] = d.cell.split('|'), m = db.mem[i]; $$('[data-cell]').forEach((x) => x.setAttribute('aria-pressed', x === b)); $('#cell').innerHTML = `${pid(c)}<h3 style="margin:4px 0 8px">${m.t}</h3><p>${m.c[c]}</p><p class="fix">Cách phòng: ${m.fix}</p>${act(m)}`; }
    else if (d.ap) guard(async () => { const [k, id, s] = d.ap.split('|'); await setStatus(k, id, s); rows.find((r) => r.kind === k && r.id === id).status = s; build(); const c = cur === 'defend'; redraw(); if (c) result(); labels(); await saveApproved(); });
    else if (d.pr) guard(async () => { const [k, id, y] = d.pr.split('|'); await resolveProposal(rows.find((r) => r.kind === k && r.id === id), !!y); await reload(); redraw(); });
    else if (d.sy === 'pick') guard(async () => { await useFolder(await FD.pickFolder()); redraw(); labels(); });
    else if (d.sy === 'allow') guard(async () => { if (await FD.ask(S.dir)) await useFolder(S.dir); redraw(); labels(); });
    else if (d.sy === 'now') guard(async () => { await useFolder(S.dir); redraw(); labels(); });
    else if (d.sy === 'file') $('#kf').click();
    else if (d.sy === 'pdf') $('#pf').click();
    else if (b.id === 'run') meeting();
    else if (b.id === 'skip') { clearT(); result(); }
    else if (b.id === 'close') go('home');
    else if (b.id === 'wide') { panel.classList.toggle('full'); b.textContent = panel.classList.contains('full') ? 'Thu gọn' : 'Mở rộng'; pads(); if (cur !== 'home') office?.fly(cur); }
    else if (d.v && office) { if (d.v === 'in') office.zoom(1.3); if (d.v === 'out') office.zoom(1 / 1.3); if (d.v === 'l') office.turn(-0.28); if (d.v === 'r') office.turn(0.28); if (d.v === 'n') { office.light(!office.isNight()); dn(); } }
  });
  root.addEventListener('input', (e) => { if (e.target.id === 'q') { S.q = e.target.value; $('#shelf').innerHTML = SH.papers(); const q = $('#q'); q.focus(); q.setSelectionRange(S.q.length, S.q.length); } });
  root.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'fs' || t.id === 'fm') { if (t.id === 'fs') S.st = t.value; else S.me = t.value; $('#shelf').innerHTML = SH.papers(); }
    else if (t.id === 'kf' && t.files[0]) guard(async () => { await sync(await t.files[0].text()); redraw(); toast(S.last); });
    else if (t.id === 'pf' && t.files.length) guard(() => addPdfs(t.files));
  });
  root.addEventListener('dragover', (e) => { e.preventDefault(); const z = $('#drop'); if (z) z.classList.toggle('over', !!e.target.closest?.('#drop')); });
  root.addEventListener('drop', (e) => { e.preventDefault(); $('#drop')?.classList.remove('over'); if (e.target.closest?.('#drop') && e.dataTransfer.files.length) { const f = [...e.dataTransfer.files]; guard(() => addPdfs(f)); } });
  const onKey = (e) => { if (e.key === 'Escape' && cur !== 'home') go('home'); };
  window.addEventListener('keydown', onKey);
  const dn = () => { $('#dn').textContent = office?.isNight() ? 'Ngày' : 'Đêm'; };

  // ---------- khởi động ----------
  (async () => {
    await reload(); if (dead) return;
    try {
      const bl = db.links.find((l) => A(l.bub).length === 2);
      office = createOffice(root, { cork: db.links.slice(0, 3).flatMap((l) => [raw(l.a), raw(l.b).replace(/ và cộng sự.*| &.*|,.*/, '')]).slice(0, 6), bubbles: bl ? bl.bub.map(raw) : null });
    } catch (e) { console.error('[vien] 3D', e); office = null; }
    if (office) { office.onPick = (k) => go(k); office.start(); labels(); dn(); } else { $('#cv').remove(); $('.ctl').remove(); if (cur === 'home') cur = 'chair'; }
    go(cur !== 'home' ? cur : rows.length ? location.hash.slice(1) || 'home' : 'chair', false);
    const d = FD.canFolder() ? await FD.savedFolder() : null; if (dead || !d) return;
    S.dir = d;
    if (await FD.allowed(d).catch(() => false)) { S.dirOk = true; await guard(() => useFolder(d, true)); }
    if (dead) return; labels(); if (['chair', 'intake'].includes(cur)) redraw();
  })();

  return () => { dead = true; clearT(); clearTimeout(tt); window.removeEventListener('keydown', onKey); office?.destroy(); box.remove(); };
}
