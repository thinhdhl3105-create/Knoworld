// v122: Điểm danh — dùng chung cho Phòng Giáo Vụ (WorkStation, admin) và trang sinh viên /diem-danh.
// Admin đọc/ghi thẳng các bảng ws_dd_* (RLS cc_is_admin()). Sinh viên chỉ gọi hàm dd_me / dd_view / dd_checkin / dd_leave.
import { supabase, isSupabaseConfigured } from '../supabaseClient';

export const ddReady = () => isSupabaseConfigured && !!supabase;
export const DEF_OPT = { share: true, mask: true, leave: false, leaveMax: 2, late: true, lateRule: 0, early: false, earlyMin: 10, bonusMax: 1, perAbs: 0.2, selfReg: false, grpOpen: false, grpN: 0, grpMax: 5 }; // v146: selfReg (tự điền tên), grp* (đăng ký nhóm)
export const optOf = (d) => ({ ...DEF_OPT, ...((d && d.opt) || {}) });

export const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
const pad2 = (n) => String(n).padStart(2, '0');
export const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
export const fmtD = (iso) => (iso ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}` : '');
const WD = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export const wday = (iso) => { if (!iso) return ''; const [y, m, d] = iso.split('-').map(Number); return WD[new Date(y, m - 1, d).getDay()]; };
export function weekly(start, n, step = 7) {
  const out = []; if (!start) return out; const [y, m, d] = start.split('-').map(Number);
  for (let i = 0; i < n; i++) { const t = new Date(Date.UTC(y, m - 1, d + i * step)); out.push(t.toISOString().slice(0, 10)); }
  return out;
}
/* buổi "hiện tại": hôm nay nếu có, không thì buổi gần nhất sắp tới, không còn thì buổi cuối */
export function curSession(sessions) {
  if (!sessions || !sessions.length) return 0; const t = todayISO();
  const i = sessions.indexOf(t); if (i >= 0) return i;
  const j = sessions.findIndex((d) => d > t); return j >= 0 ? j : sessions.length - 1;
}
export const fx = (n) => (n == null || isNaN(n) ? '–' : (Math.round(n * 100) / 100).toLocaleString('vi-VN'));

/* marks: [{sid,k,cg,dg}] → { sid: { k: {cg,dg} } } */
export function markMap(marks) {
  const m = {}; (marks || []).forEach((r) => { (m[r.sid] ||= {})[r.k] = { cg: r.cg || null, dg: !!r.dg }; }); return m;
}
/* thống kê một sinh viên. mm = markMap[sid] */
export function stats(opt, mm) {
  let C = 0, T = 0, V = 0, P = 0, E = 0, missE = 0;
  Object.values(mm || {}).forEach((x) => {
    if (x.cg === 'C') C++; else if (x.cg === 'T') T++; else if (x.cg === 'V') V++; else if (x.cg === 'P') P++;
    if (x.dg) E++;
    // điểm cộng chỉ tính từ đầu giờ: vắng, hoặc có mặt mà thiếu đầu giờ → trừ; có phép không trừ
    if (x.cg === 'V' || ((x.cg === 'C' || x.cg === 'T') && !x.dg)) missE++;
  });
  const rec = C + T + V + P;
  const lateAsAbs = opt.late && opt.lateRule > 0 ? Math.floor(T / opt.lateRule) : 0;
  const bonus = opt.early ? Math.max(0, (+opt.bonusMax || 0) - (+opt.perAbs || 0) * missE) : null;
  return { C, T, V, P, E, rec, missE, lateAsAbs, absEff: V + lateAsAbs, bonus, present: C + T + P, rate: rec ? Math.round(((C + T + P - lateAsAbs) / rec) * 100) : 100 };
}
export const SYM = { C: '✓', T: 'T', V: '✗', P: 'P' };

/* mã 4 số màn chiếu — y hệt hàm dd_code trong SQL */
export const winOf = (ms) => Math.floor(ms / 20000);
export async function codeAt(secret, w) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${secret}:${w}`));
  const hex = [...new Uint8Array(buf)].slice(0, 4).map((b) => b.toString(16).padStart(2, '0')).join('');
  return String((parseInt(hex, 16) % 9000) + 1000);
}

/* ---------- lỗi ---------- */
const V146 = /ws_dd_(regs|groups)|dd_(gate|join|group|merge)\b/;
const missing = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || e.code === '42883' || /ws_dd_|dd_(me|view|checkin|leave|live|gate|join|group|merge|resched)/.test(e.message || '') && /does not exist|schema cache|Could not find/.test(e.message || ''));
function fail(error) {
  const err = new Error(missing(error) ? /dd_resched/.test(error.message || '') ? 'Chưa chạy migration_v147_lich_va_hang_loat.sql trên Supabase.' : (V146.test(error.message || '') ? 'Chưa chạy migration_v146_tu_dien_va_nhom.sql trên Supabase.' : 'Chưa chạy migration_v122_diem_danh.sql trên Supabase.') : (error?.message || 'Lỗi Supabase'));
  err.missing = missing(error); return err;
}
const chk = ({ data, error }) => { if (error) throw fail(error); return data; };

/* ---------- admin ---------- */
export async function loadAdmin() {
  const [g, d] = await Promise.all([
    supabase.from('ws_gradebooks').select('id,data,created_at').order('created_at', { ascending: true }).limit(500),
    supabase.from('ws_dd_classes').select('gid,data').limit(500),
  ]);
  const gb = chk(g), dd = chk(d);
  return { gradebooks: gb.map((r) => ({ ...r.data, id: r.id })), dd: Object.fromEntries(dd.map((r) => [r.gid, r.data || {}])) };
}
export async function saveDD(gid, data) { chk(await supabase.from('ws_dd_classes').upsert({ gid, data, updated_at: new Date().toISOString() })); }
// v147: chỉ thay phần được sửa, lấy bản mới nhất làm nền (Thinh's Island có thể vừa đổi lịch ở tab khác)
export async function getDD(gid) { const r = chk(await supabase.from('ws_dd_classes').select('data').eq('gid', gid).maybeSingle()); return r ? r.data || {} : null; }
export async function patchDD(gid, patch) { const d = { ...((await getDD(gid)) || {}), ...patch }; await saveDD(gid, d); return d; }
export async function reschedule(gid, old, patch, map, force) { return chk(await supabase.rpc('dd_resched', { p_gid: gid, p_old: old, p_patch: patch, p_map: map, p_force: !!force })); }
export async function delMarks(gid, k, sids) { for (let i = 0; i < sids.length; i += 50) chk(await supabase.from('ws_dd_marks').delete().eq('gid', gid).eq('k', k).in('sid', sids.slice(i, i + 50))); }
export async function deleteDD(gid) {
  for (const t of ['ws_dd_marks', 'ws_dd_leaves', 'ws_dd_visits', 'ws_dd_live']) chk(await supabase.from(t).delete().eq('gid', gid));
  for (const t of ['ws_dd_regs', 'ws_dd_groups']) { const { error } = await supabase.from(t).delete().eq('gid', gid); if (error && !missing(error)) throw fail(error); } // v146
  chk(await supabase.from('ws_dd_classes').delete().eq('gid', gid));
}
export async function loadClass(gid) {
  const [m, l, v, lv] = await Promise.all([
    supabase.from('ws_dd_marks').select('sid,k,cg,dg,updated_at').eq('gid', gid).limit(10000),
    supabase.from('ws_dd_leaves').select('*').eq('gid', gid).order('created_at', { ascending: false }).limit(1000),
    supabase.from('ws_dd_visits').select('sid,count,first_at,last_at').eq('gid', gid).limit(2000),
    supabase.from('ws_dd_live').select('*').eq('gid', gid).maybeSingle(),
  ]);
  return { marks: chk(m), leaves: chk(l), visits: chk(v), live: chk(lv) };
}
// v144: hồ sơ đầy đủ — điểm danh cả lớp, đọc từng trang 1000 dòng; null nếu lớp chưa bật điểm danh
export async function loadForHoso(gid) {
  const d = chk(await supabase.from('ws_dd_classes').select('data').eq('gid', gid).maybeSingle()); if (!d) return null;
  const marks = [];
  for (let i = 0; i < 40; i++) {
    const m = chk(await supabase.from('ws_dd_marks').select('sid,k,cg,dg').eq('gid', gid).order('sid').order('k').range(i * 1000, i * 1000 + 999)) || [];
    marks.push(...m); if (m.length < 1000) break;
  }
  return { opt: optOf(d.data), sessions: (d.data && d.data.sessions) || [], mm: markMap(marks) };
}
export async function loadMarks(gid) { return chk(await supabase.from('ws_dd_marks').select('sid,k,cg,dg,updated_at').eq('gid', gid).limit(10000)); }
export async function setMark(gid, sid, k, cg, dg) {
  if (!cg && !dg) { chk(await supabase.from('ws_dd_marks').delete().match({ gid, sid, k })); return; }
  chk(await supabase.from('ws_dd_marks').upsert({ gid, sid, k, cg: cg || null, dg: !!dg, updated_at: new Date().toISOString() }));
}
export async function setMarks(rows) { if (rows.length) chk(await supabase.from('ws_dd_marks').upsert(rows.map((r) => ({ ...r, updated_at: new Date().toISOString() })))); }
export async function setLeave(id, status) { chk(await supabase.from('ws_dd_leaves').update({ status }).eq('id', id)); }
export async function openLive(gid, k, phase, min) { return chk(await supabase.rpc('dd_live_open', { p_gid: gid, p_k: k, p_phase: phase, p_min: min })); }
export async function endLive(gid, close) { return chk(await supabase.rpc('dd_live_end', { p_gid: gid, p_close: !!close })); }

/* ---------- v146: tự điền tên + nhóm (migration_v146_tu_dien_va_nhom.sql) ---------- */
export async function loadExtra(gid) {
  const [r, g] = await Promise.all([
    supabase.from('ws_dd_regs').select('id,mssv,name,k,created_at').eq('gid', gid).order('created_at', { ascending: true }).limit(500),
    supabase.from('ws_dd_groups').select('sid,grp,by_sv,updated_at').eq('gid', gid).limit(1000),
  ]);
  return { regs: chk(r) || [], groups: Object.fromEntries((chk(g) || []).map((x) => [x.sid, x])) };
}
export async function setGroups(gid, rows) { if (rows.length) chk(await supabase.from('ws_dd_groups').upsert(rows.map((r) => ({ gid, sid: r.sid, grp: r.grp, by_sv: false, updated_at: new Date().toISOString() })))); }
export async function clearGroups(gid, sids) { for (let i = 0; i < sids.length; i += 50) chk(await supabase.from('ws_dd_groups').delete().eq('gid', gid).in('sid', sids.slice(i, i + 50))); }
export async function dropReg(gid, id) {
  for (const t of ['ws_dd_marks', 'ws_dd_leaves', 'ws_dd_visits', 'ws_dd_groups']) chk(await supabase.from(t).delete().eq('gid', gid).eq('sid', id));
  chk(await supabase.from('ws_dd_regs').delete().eq('gid', gid).eq('id', id));
}
export async function mergeRegs(gid, pairs) { return pairs.length ? chk(await supabase.rpc('dd_merge', { p_gid: gid, p_pairs: pairs })) : 0; }
export const keyMssv = (v) => String(v || '').replace(/\s+/g, '').toUpperCase();

/* đối chiếu: regs (bạn tự điền) ↔ official [{mssv,name,id?}] */
export function matchRegs(regs, official) {
  const by = new Map(official.map((o) => [keyMssv(o.mssv), o])), used = new Set(), out = { exact: [], rename: [], typo: [], extra: [], absent: [] }, rest = [];
  regs.forEach((r) => {
    const o = by.get(keyMssv(r.mssv));
    if (o && !used.has(o)) { used.add(o); (norm(o.name) === norm(r.name) ? out.exact : out.rename).push({ r, o }); } else rest.push(r);
  });
  rest.forEach((r) => { // trùng họ tên (chỉ khi tên đó là duy nhất ở cả hai bên) → khả năng gõ nhầm MSSV
    const c = official.filter((o) => !used.has(o) && norm(o.name) === norm(r.name)), twin = rest.filter((x) => norm(x.name) === norm(r.name)).length;
    if (c.length === 1 && twin === 1) { used.add(c[0]); out.typo.push({ r, o: c[0] }); } else out.extra.push(r);
  });
  out.absent = official.filter((o) => !used.has(o));
  return out;
}

/* ---------- sinh viên ---------- */
export async function gate(gid, code) { return chk(await supabase.rpc('dd_gate', { p_gid: gid, p_code: code || null })); }
export async function join(gid, mssv, name, code) { return chk(await supabase.rpc('dd_join', { p_gid: gid, p_mssv: mssv, p_name: name, p_code: code })); }
export async function pickGroup(gid, mssv, name, n) { return chk(await supabase.rpc('dd_group', { p_gid: gid, p_mssv: mssv, p_name: name, p_n: n })); }
export async function me(mssv, name) { return chk(await supabase.rpc('dd_me', { p_mssv: mssv, p_name: name })); }
export async function view(gid, mssv, name, count) { return chk(await supabase.rpc('dd_view', { p_gid: gid, p_mssv: mssv, p_name: name, p_count: !!count })); }
export async function checkin(gid, mssv, name, code) { return chk(await supabase.rpc('dd_checkin', { p_gid: gid, p_mssv: mssv, p_name: name, p_code: code })); }
export async function leave(gid, mssv, name, k, reason, proof) { return chk(await supabase.rpc('dd_leave', { p_gid: gid, p_mssv: mssv, p_name: name, p_k: k, p_reason: reason, p_proof: proof })); }
