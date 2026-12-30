// v141: Kho Điểm — điểm của Phòng Hội Đồng theo từng lớp (mọi cột QT/GK/CK…, tổng kết, xếp loại).
// Đọc thẳng hồ sơ lớp (ws_gradebooks) và tính bằng cùng công thức với Phòng Hội Đồng nên luôn khớp, không cần bấm chuyển.
// Lớp đã xoá ở Phòng Hội Đồng vẫn xem được từ bản sao lưu lúc xoá (v140). Chỉ đọc, không ghi điểm.
import * as hd from '@/lib/workstation/hoidong';
import { classStt } from '@/lib/workstation/stt';
import { makeCalc } from '@/lib/workstation/diemlop';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (x, d = 2) => (x == null || isNaN(x) ? '–' : String(+(+x).toFixed(d)).replace('.', ','));
const colName = (A) => A.short || A.name || '?';

export function mountKhoLop(after, { toast, loadLib, saveFile, flush, openClass }) {
  const box = document.createElement('div'); box.className = 'box khohd'; box.hidden = true; after.before(box);
  let D = null, V = { templates: [], classes: [] }, gone = [], sel = null, view = null, touched = false, seq = 0, err = '';
  const C = makeCalc(() => V);
  const sumOf = (c) => { const recs = c.students.map((s) => ({ s, R: C.record(c, s) })); return { recs, cols: c.asm.map((A, i) => ({ A, n: recs.filter((x) => x.R.parts[i].v != null).length })), done: recs.filter((x) => x.R.total != null).length }; };
  const within = (data, fn) => { const keep = V; V = data; try { return fn(); } finally { V = keep; } };

  function draw() {
    box.hidden = !D && !err; if (box.hidden) return;
    if (!D) { box.innerHTML = `<h3>Điểm Phòng Hội Đồng theo lớp</h3><p class="hint">Chưa tải được: ${esc(err)}</p>`; return; }
    const { list, empty } = within(D, () => { const all = D.classes.map((c) => ({ c, x: sumOf(c) })); return { list: all.filter((r) => r.x.cols.some((k) => k.n)), empty: all.filter((r) => !r.x.cols.some((k) => k.n)).length }; });
    const G = new Map();
    list.sort((a, b) => a.c.name.localeCompare(b.c.name, 'vi', { numeric: true })).forEach((r) => { const k = [r.c.school, r.c.term].map((v) => (v || '').trim()).filter(Boolean).join(' · ') || 'Chưa gán trường, học kỳ'; if (!G.has(k)) G.set(k, []); G.get(k).push(r); });
    const btn = (id, name, sub, small) => `<button type="button" data-hk="${esc(id)}" class="${sel === id ? 'on' : ''}" aria-pressed="${sel === id}"><b>${esc(name)}</b><span>${esc(sub)}</span><small>${esc(small)}</small></button>`;
    box.innerHTML = `<h3>Điểm Phòng Hội Đồng theo lớp <small>tự cập nhật, bấm một lớp để xem</small></h3>
      ${[...G].map(([k, l]) => `<div><h4>${esc(k)}</h4><div class="kholist">${l.map(({ c, x }) => btn(c.id, c.name, c.course || 'Chưa ghi môn', `${x.cols.filter((q) => q.n).map((q) => `${colName(q.A)} ${q.n}/${c.students.length}`).join(' · ')} · Tổng kết ${x.done}/${c.students.length}`)).join('')}</div></div>`).join('') || '<p class="hint" style="margin:0">Chưa lớp nào có điểm. Chấm hoặc nhập điểm ở Phòng Hội Đồng thì điểm tự hiện ở đây.</p>'}
      ${gone.length ? `<div><h4>Lớp đã xoá ở Phòng Hội Đồng, còn bản lưu</h4><div class="kholist">${gone.map((b) => btn('x' + b.id, b.name, b.course || 'Chưa ghi môn', 'Bản lúc xoá ' + new Date(b.created_at).toLocaleDateString('vi-VN'))).join('')}</div></div>` : ''}
      ${empty ? `<p class="hint" style="margin:0">${empty} lớp chưa có điểm nên chưa hiện.</p>` : ''}${table()}`;
  }
  /* lớp đang mở: { data, c, old } — old = bản lưu của lớp đã xoá */
  function opened() {
    if (!sel) return null; if (sel[0] === 'x' && view && view.id === sel) return view;
    const c = D.classes.find((x) => x.id === sel); return c ? { data: D, c, old: false } : null;
  }
  function table() {
    const o = opened(); if (!o) return ''; const { c } = o;
    return within(o.data, () => {
      const x = sumOf(c), no = classStt(c.students), grp = c.students.some((s) => (s.group || '').trim());
      const tot = x.recs.filter((r) => r.R.total != null), avg = tot.length ? tot.reduce((a, r) => a + r.R.total, 0) / tot.length : null;
      return `<div class="khotb"><div class="khotop"><div><b>${esc(c.name)}</b><span>${esc(c.course || '')}${avg == null ? '' : ` · TB tổng kết ${fmt(avg)}`}${x.done < c.students.length ? ` · ${c.students.length - x.done} bạn còn thiếu điểm` : ''}</span></div>
        <div class="acts">${o.old ? '' : '<button class="btn sm" type="button" data-hkopen>Mở hồ sơ lớp</button>'}<button class="btn sm pri" type="button" data-hkxls>Xuất Excel</button></div></div>
        <div class="tw" style="max-height:460px;overflow:auto"><table><thead><tr><th class="num">STT</th><th>MSSV</th><th>Họ tên</th>${grp ? '<th>Nhóm</th>' : ''}${c.asm.map((A) => `<th class="num" title="${esc(A.name)}">${esc(colName(A))} ${esc(A.weight)}%</th>`).join('')}<th class="num">Tổng kết</th><th>Loại</th></tr></thead>
        <tbody>${x.recs.map(({ s, R }, i) => `<tr style="cursor:default"><td class="num">${no[i]}</td><td class="mono">${esc(s.mssv)}</td><td>${esc(s.name)}</td>${grp ? `<td>${esc(s.group || '–')}</td>` : ''}${R.parts.map((p) => `<td class="num"${p.a ? ` title="Thực tế ${fmt(p.b)}, ${p.a.d > 0 ? 'cộng thêm' : 'trừ'} ${fmt(Math.abs(p.a.d))}${p.a.w ? ' · ' + esc(p.a.w) : ''}"` : ''}>${fmt(p.v)}${p.a && p.b != null ? `<small class="khadj">${p.a.d > 0 ? '+' : '−'}${fmt(Math.abs(p.a.d))}</small>` : ''}</td>`).join('')}<td class="num"><span class="score">${fmt(R.total, 1)}</span></td><td>${R.letter || '–'}</td></tr>`).join('')}</tbody></table></div></div>`;
    });
  }
  async function pick(id) {
    sel = sel === id ? null : id; touched = true;
    if (sel && sel[0] === 'x' && !(view && view.id === sel)) {
      const want = sel;
      try { const b = await hd.getBackup(+want.slice(1)); const d = C.prep({ templates: (b.rubrics || []).map((r) => ({ ...r.data, id: r.id })), classes: [{ ...b.data, id: b.gid }] }); if (sel !== want) return; view = { id: want, data: d, c: d.classes[0], old: true }; }
      catch (e) { toast(e.message); if (sel === want) sel = null; }
    }
    draw();
  }
  async function xls() {
    const o = opened(); if (!o) return; const { c } = o;
    const X = await loadLib('xlsx');
    const rows = within(o.data, () => { const no = classStt(c.students); return c.students.map((s, i) => { const R = C.record(c, s); return [no[i], String(s.mssv || ''), s.name, s.group || '', ...R.parts.map((p) => p.v), R.total, R.letter || '']; }); });
    const ws = X.utils.aoa_to_sheet([['STT', 'MSSV', 'Họ tên', 'Nhóm', ...c.asm.map((A) => `${colName(A)} (${A.weight}%)`), 'Tổng kết', 'Xếp loại'], ...rows]);
    ws['!cols'] = [{ wch: 5 }, { wch: 13 }, { wch: 28 }, { wch: 10 }, ...c.asm.map(() => ({ wch: 11 })), { wch: 10 }, { wch: 9 }];
    const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, ws, 'Bảng điểm');
    await saveFile(`Kho diem ${String(c.name || 'lop').replace(/[\\/:*?"<>|]/g, '-')}.xlsx`, X.write(wb, { type: 'array', bookType: 'xlsx' }));
  }
  box.addEventListener('click', (e) => {
    const b = e.target.closest('[data-hk]'); if (b) { pick(b.dataset.hk); return; }
    if (e.target.closest('[data-hkopen]')) openClass(sel);
    else if (e.target.closest('[data-hkxls]')) xls().catch((er) => toast(er.message));
  });
  return {
    async load(cid) {
      if (!hd.hdReady()) return; const my = ++seq;
      try {
        await flush?.();
        const [d, del] = await Promise.all([hd.loadAll(), hd.listDeleted().catch(() => [])]); if (my !== seq) return;
        D = C.prep(d); err = ''; const seen = new Set(D.classes.map((c) => c.id)); gone = del.filter((b) => !seen.has(b.gid) && seen.add(b.gid));
        if (!touched && cid && D.classes.some((c) => c.id === cid)) sel = cid;
      } catch (e) { if (my !== seq) return; err = e.message; if (D) toast(e.message); }
      draw();
    },
    select(cid) { sel = cid; touched = true; if (D) draw(); },
  };
}
