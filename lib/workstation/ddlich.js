// v147: nối lịch điểm danh (Phòng Giáo Vụ) với Thinh's Island (private_events).
// Lớp lưu link = {key, wd, title, ev:{id buổi trên đảo: ngày}, no:[id cùng chuỗi nhưng thuộc lớp khác]}.
// Nghỉ / bù / kéo sang ngày khác trên đảo → lịch điểm danh đổi theo, dấu điểm danh đi cùng đúng buổi.
import { supabase } from '../supabaseClient';
import { fetchTeachingRows } from '../island';
import { ddReady, reschedule, norm, wday, fmtD } from './diemdanh';

const wdOf = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getDay(); };
const WDN = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
function rooter(rows) {
  const by = new Map(rows.map((r) => [r.id, r]));
  const root = (r, n = 0) => (r.makeup_for && by.has(r.makeup_for) && n < 4 ? root(by.get(r.makeup_for), n + 1) : r);
  return { by, root };
}
const keyOf = (r) => (r.series_id ? `s:${r.series_id}` : `t:${norm(r.school)}|${norm(r.title)}`);

/* các lớp có trên đảo để chọn; chuỗi dạy nhiều thứ thì tách thêm từng thứ (T4 và T6 có thể là hai lớp) */
export function calGroups(rows) {
  const { root } = rooter(rows), m = new Map();
  const put = (key, wd, r, R) => { const id = `${key}#${wd ?? ''}`; if (!m.has(id)) m.set(id, { id, key, wd, title: R.title, school: (R.school || '').trim(), rows: [], wds: new Set(), time: `${R.start}–${R.end}` }); const g = m.get(id); g.rows.push(r); g.wds.add(wdOf(R.date)); };
  rows.forEach((r) => { const R = root(r), k = keyOf(R); put(k, null, r, R); put(k, wdOf(R.date), r, R); });
  const out = [];
  m.forEach((g) => {
    if (g.wd != null && m.get(`${g.key}#`).wds.size < 2) return; // chỉ dạy một thứ: không cần tách
    const on = g.rows.filter((r) => r.status !== 'cancelled').map((r) => r.date).sort(); if (!on.length) return;
    const wds = [...g.wds].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map((w) => WDN[w]).join('+');
    out.push({ ...g, wds, n: new Set(on).size, first: on[0], last: on[on.length - 1], dates: [...new Set(on)], label: `${g.title}${g.school ? ` · ${g.school}` : ''} · ${wds} ${g.time} · ${new Set(on).size} buổi (${fmtD(on[0])} → ${fmtD(on[on.length - 1])})` });
  });
  return out.sort((a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : a.label.localeCompare(b.label, 'vi')));
}
/* đoán nhóm hợp nhất với lớp: tên môn / tên lớp, trường, thứ trong tên ("SMM - T4"), ngày trùng */
export function guess(groups, g, sessions) {
  const nm = norm(g.name), co = norm(g.course), sc = norm(g.school), wd = (nm.match(/\bt([2-7])\b/) || [])[1], ss = new Set(sessions || []);
  let best = null;
  groups.forEach((x) => {
    const t = norm(x.title), ini = co.split(' ').map((w) => w[0]).join(''), code = nm.split(/[^a-z0-9]+/)[0]; let s = 0;
    if (co && (t.includes(co) || co.includes(t))) s += 4; else if ((code.length > 1 && t.split(/[^a-z0-9]+/).includes(code)) || (ini.length > 1 && t.split(/[^a-z0-9]+/).includes(ini))) s += 3; else return;
    if (sc && norm(x.school) === sc) s += 2; else if (sc && x.school) s -= 2;
    if (wd) s += x.wds === `T${wd}` ? 3 : x.wds.includes(`T${wd}`) ? 0 : -3;
    if (ss.size) s += 2 * (x.dates.filter((d) => ss.has(d)).length / ss.size);
    if (!best || s > best.s) best = { s, x };
  });
  return best && best.s >= 5 ? best.x : null;
}
export const newLink = (x) => ({ key: x.key, wd: x.wd ?? null, title: [x.title, x.school, `${x.wds} ${x.time}`].filter(Boolean).join(' · '), ev: {}, no: [] });

/* so lịch trên đảo với lịch đang lưu. null: chưa nối. {gone:true}: không còn buổi nào trên đảo */
export function planOf(data, rows, newLk) {
  const link = newLk || data.link;
  if (!link) return null;
  const { root } = rooter(rows), ev0 = link.ev || {}, no = new Set(link.no || []), mine = [], other = [];
  rows.forEach((r) => {
    const R = root(r);
    if (ev0[r.id] || (r.makeup_for && ev0[R.id])) { mine.push(r); return; }
    if (keyOf(R) !== link.key) return;
    if (no.has(r.id) || no.has(R.id)) { other.push(r.id); return; }
    (link.wd == null || wdOf(R.date) === link.wd ? mine : { push: (x) => other.push(x.id) }).push(r);
  });
  const on = mine.filter((r) => r.status !== 'cancelled'); if (!on.length) return { gone: true };
  const old = data.sessions || [], next = [...new Set(on.map((r) => r.date))].sort(), at = new Map(next.map((d, i) => [d, i]));
  const map = {}, moved = {};
  old.forEach((d, k) => {
    const ids = on.filter((r) => ev0[r.id] === d), known = Object.values(ev0).includes(d);
    const to = ids.length ? (ids.find((r) => r.date === d) || ids[0]).date : known && !on.some((r) => r.date === d) ? null : d;
    map[k] = to != null && at.has(to) ? at.get(to) : null; if (map[k] != null) moved[d] = to;
  });
  const by = new Map(mine.map((r) => [r.id, r])), mk = {}, off = [];
  on.forEach((r) => { if (r.status === 'makeup') mk[r.date] = (r.makeup_for && by.get(r.makeup_for)?.date) || ''; });
  mine.filter((r) => r.status === 'cancelled').sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((r) => off.push({ id: r.id, d: r.date, r: r.cancel_reason || '', to: on.filter((x) => x.makeup_for === r.id).map((x) => x.date).sort() }));
  const bulk = {}; Object.entries(data.bulk || {}).forEach(([d, v]) => { if (moved[d]) bulk[moved[d]] = v; });
  const ev = Object.fromEntries(mine.map((r) => [r.id, r.date]));
  const patch = { sessions: next, cal: { mk, off }, link: { ...link, ev, no: other }, bulk };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b), srt = (o) => Object.entries(o || {}).sort();
  const dates = !same(old, next), c0 = data.cal || { mk: {}, off: [] };
  const changed = dates || !same(srt(c0.mk), srt(mk)) || !same((c0.off || []).map((x) => [x.id, x.d, x.r, x.to]), off.map((x) => [x.id, x.d, x.r, x.to])) || !same(srt(ev0), srt(ev));
  return { patch, map, old, changed, dates, gone: false, lost: old.filter((d, k) => map[k] == null), added: next.filter((d) => !old.includes(d)) };
}
export const diffText = (p) => {
  const rm = p.old.filter((d) => !p.patch.sessions.includes(d)), f = (l) => l.slice(0, 4).map((d) => `${wday(d)} ${fmtD(d)}`).join(', ') + (l.length > 4 ? `… (${l.length})` : '');
  return [rm.length ? `bỏ ${f(rm)}` : '', p.added.length ? `thêm ${f(p.added)}` : ''].filter(Boolean).join(', ');
};
export async function teachRows() { const r = await fetchTeachingRows(); if (!r.ok) throw new Error(r.missing ? 'Chưa có lịch trên Thinh\'s Island (chưa chạy migration_v30, v37).' : r.error); return r.data; }
export const applyPlan = (gid, p, force) => reschedule(gid, p.old, p.patch, p.map, force);

/* gọi từ trang Thinh's Island sau mỗi lần sửa lịch: cập nhật mọi lớp đang nối. Buổi đã có dấu điểm danh thì chờ bạn xác nhận ở Phòng Giáo Vụ. */
export async function syncLinkedClasses() {
  const out = { done: [], wait: [] }; if (!ddReady()) return out;
  const { data, error } = await supabase.from('ws_dd_classes').select('gid,data').limit(500); if (error) return out;
  const L = (data || []).filter((x) => x.data && x.data.link); if (!L.length) return out;
  const rows = await teachRows(), names = await supabase.from('ws_gradebooks').select('id,name').in('id', L.map((x) => x.gid)), nm = new Map((names.data || []).map((x) => [x.id, x.name]));
  for (const c of L) {
    if (!nm.has(c.gid)) continue; const p = planOf(c.data, rows); if (!p || p.gone || !p.changed) continue;
    const r = await applyPlan(c.gid, p, false);
    if (r.ok) { if (p.dates) out.done.push(nm.get(c.gid)); } else if (r.err === 'drop' || r.err === 'live') out.wait.push(nm.get(c.gid));
  }
  return out;
}
