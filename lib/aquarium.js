// ---------------------------------------------------------------------------
// v84: AQUARIUM ISLAND — dữ liệu (Supabase). Chạy supabase/migration_v84_aquarium.sql trước.
//   • Học sinh không cần tài khoản: vào bằng mã lớp (QR), vẽ, thả sinh vật (RPC aq_*).
//   • Ảnh sinh vật (đã tách nền, PNG trong suốt) nằm trong bucket 'creative', thư mục art/aquarium/<lớp>/.
//   • Màn chiếu (admin) đọc/sửa trực tiếp bảng aq_*; điện thoại và màn chiếu báo nhau qua Realtime Broadcast.
// ---------------------------------------------------------------------------
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { CC_ADMIN_EMAIL, publicUrl, randomPin, normRoom } from './creative';

export const AQ_ADMIN_EMAIL = CC_ADMIN_EMAIL;
export { publicUrl as aqPublicUrl, randomPin as aqRandomPin, normRoom as aqNormRoom };
const BUCKET = 'creative';

const ERRORS = {
  room_not_found: 'Không tìm thấy bể của lớp này. Kiểm tra lại mã nhé.',
  room_closed: 'Bể đang đóng, chưa thả thêm được.',
  name_required: 'Đặt tên cho con vật trước khi thả nhé.',
  bad_species: 'Loài này không hợp lệ.',
  bad_path: 'Ảnh tải lên không hợp lệ.',
  tank_full: 'Bể đã đầy, không thả thêm được.',
  slow_down: 'Nhiều bạn đang thả cùng lúc, đợi vài giây rồi thử lại nhé.',
  heart_limit: 'Em đã dùng hết 3 tim của bể này. Rút tim ở một con khác để thả cho con này nhé.',
  creature_not_found: 'Con vật này không còn trong bể.',
  bad_voter: 'Trình duyệt chưa có mã người xem, tải lại trang rồi thử nhé.',
  not_owner: 'Chỉ máy đã vẽ con này mới chỉnh được.',
  edit_limit: 'Con này đã chỉnh nhiều lần quá rồi. Vẽ thêm một con mới nhé!',
  aq_release2: 'Chưa chạy SQL v87 (migration_v87_aquarium_edit_draw_wall.sql) trên Supabase.',
  aq_edit: 'Chưa chạy SQL v87 (migration_v87_aquarium_edit_draw_wall.sql) trên Supabase.',
  aq_heart: 'Chưa chạy SQL v85 (migration_v85_aquarium_hearts.sql) trên Supabase.',
  aq_my_hearts: 'Chưa chạy SQL v85 (migration_v85_aquarium_hearts.sql) trên Supabase.',
  aq_rooms: 'Chưa chạy SQL v84 (migration_v84_aquarium.sql) trên Supabase.',
  aq_creatures: 'Chưa chạy SQL v84 (migration_v84_aquarium.sql) trên Supabase.',
  aq_room: 'Chưa chạy SQL v84 (migration_v84_aquarium.sql) trên Supabase.',
};
export function aqError(e) {
  const m = String(e?.message || e || '');
  const key = Object.keys(ERRORS).find((k) => m.includes(k));
  return key ? ERRORS[key] : (m || 'Có lỗi, thử lại nhé.');
}
const need = () => { if (!isSupabaseConfigured || !supabase) throw new Error('Supabase chưa được cấu hình.'); };
async function rpc(fn, args) { need(); const { data, error } = await supabase.rpc(fn, args); if (error) throw error; return data; }
async function q(p) { need(); const { data, error } = await p; if (error) throw error; return data; }
const rid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export const aqDrawLink = (origin, code) => `${origin}/aquarium/draw?r=${encodeURIComponent(code)}`;
export const aqTankLink = (origin, code) => `${origin}/aquarium?r=${encodeURIComponent(code)}`;

/* ---------------- khách ---------------- */
export const aqRoom = (room) => rpc('aq_room', { p_room: normRoom(room) });
export async function aqList(room) { const d = await rpc('aq_list', { p_room: normRoom(room) }); return d || []; }

async function upPng(code, canvas, tag = '') {
  const blob = await new Promise((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Không tạo được ảnh.'))), 'image/png'));
  const path = `art/aquarium/${code}/${rid()}${tag}.png`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, blob, { upsert: false, contentType: 'image/png', cacheControl: '31536000' });
  if (error) throw error;
  return path;
}
// v87: lưu kèm ảnh gốc của khung vẽ (src) + khoá chỉnh sửa (key, giữ trên máy học sinh) để vẽ lại được
export async function aqRelease(room, sprite, { species, move, name, owner, src }) {
  need();
  const code = normRoom(room);
  const path = await upPng(code, sprite);
  const srcPath = src ? await upPng(code, src, '-src').catch(() => null) : null;
  const key = rid();
  const row = await rpc('aq_release2', { p_room: code, p_species: species, p_move: move, p_name: name, p_owner: owner || '', p_path: path, p_src: srcPath, p_key: key });
  return { ...row, edit_key: key };
}
// v87: chỉnh con vật đã thả. sprite/src = null -> giữ hình cũ, chỉ đổi tên / kiểu bơi.
export async function aqEdit(room, { id, key, name, owner, move, sprite, src }) {
  need();
  const code = normRoom(room);
  const path = sprite ? await upPng(code, sprite) : null;
  const srcPath = sprite && src ? await upPng(code, src, '-src').catch(() => null) : null;
  return rpc('aq_edit', { p_id: id, p_key: key, p_name: name, p_owner: owner || '', p_move: move || null, p_path: path, p_src: srcPath });
}
// Tải ảnh gốc của khung vẽ (để mở lại và vẽ tiếp)
export function loadImage(path) {
  return new Promise((resolve, reject) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img); img.onerror = () => reject(new Error('load'));
    img.src = publicUrl(path);
  });
}

// Tải ảnh sinh vật về thành canvas (dùng làm sprite trong bể)
export function loadSprite(path) {
  return new Promise((resolve, reject) => {
    const img = new Image(); img.crossOrigin = 'anonymous';
    img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); resolve(c); };
    img.onerror = () => reject(new Error('load'));
    img.src = publicUrl(path);
  });
}

/* ---------------- thả tim (v85) ---------------- */
export const AQ_HEARTS = 3; // số tim mỗi người cho một bể
export function aqVoter() {
  try { let v = localStorage.getItem('aq_voter'); if (!v) { v = rid(); localStorage.setItem('aq_voter', v); } return v; } catch { return rid(); }
}
export const aqHeart = (id) => rpc('aq_heart', { p_creature: id, p_voter: aqVoter() });
export async function aqMyHearts(room) { try { return (await rpc('aq_my_hearts', { p_room: normRoom(room), p_voter: aqVoter() })) || []; } catch { return []; } }

/* ---------------- realtime ---------------- */
// Sự kiện: new {row}, feed {id}, call {id} (điện thoại -> màn chiếu); stat {id,eat,size}, gone {id} (màn chiếu -> điện thoại); fx {kind}; heart {id,hearts} (mọi máy)
export function aqChannel(room, onEvent) {
  const dead = { send() {}, close() {} };
  if (!room || !isSupabaseConfigured || !supabase || typeof supabase.channel !== 'function') return dead;
  let ch = null; let ready = false; const queue = [];
  try {
    ch = supabase.channel(`aq-${normRoom(room)}`, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'aq' }, (m) => { const p = m?.payload || {}; if (onEvent) onEvent(p.type, p.data || {}); });
    ch.subscribe((s) => {
      ready = s === 'SUBSCRIBED';
      if (ready) while (queue.length) ch.send({ type: 'broadcast', event: 'aq', payload: queue.shift() }).catch(() => {});
    });
  } catch { return dead; }
  return {
    send(type, data = {}) { const payload = { type, data }; if (ready) ch.send({ type: 'broadcast', event: 'aq', payload }).catch(() => {}); else if (queue.length < 20) queue.push(payload); },
    close() { try { supabase.removeChannel(ch); } catch { /* ignore */ } },
  };
}

/* ---------------- admin (màn chiếu) ---------------- */
export const aqAdminRooms = () => q(supabase.from('aq_rooms').select('*').order('created_at', { ascending: false }));
export async function aqAdminCreateRoom(title) {
  need();
  for (let i = 0; i < 5; i++) {
    const { data, error } = await supabase.from('aq_rooms').insert({ code: randomPin(), title: title || 'Aquarium' }).select().single();
    if (!error) return data;
    if (!/duplicate|unique/i.test(String(error.message || ''))) throw error;
  }
  throw new Error('Không tạo được mã lớp, thử lại nhé.');
}
export const aqAdminUpdateRoom = (code, patch) => q(supabase.from('aq_rooms').update(patch).eq('code', code).select().single());
export async function aqAdminDeleteRoom(code) {
  need();
  try {
    const { data } = await supabase.storage.from(BUCKET).list(`art/aquarium/${code}`, { limit: 1000 });
    const files = (data || []).map((f) => `art/aquarium/${code}/${f.name}`);
    if (files.length) await supabase.storage.from(BUCKET).remove(files);
  } catch { /* ảnh còn sót cũng không sao */ }
  return q(supabase.from('aq_rooms').delete().eq('code', code));
}
export async function aqAdminCounts(codes) {
  need(); if (!codes?.length) return {};
  const rows = await q(supabase.from('aq_creatures').select('room').in('room', codes).eq('hidden', false).limit(20000));
  const out = {}; (rows || []).forEach((r) => { out[r.room] = (out[r.room] || 0) + 1; }); return out;
}
export const aqAdminCreatures = (code) => q(supabase.from('aq_creatures').select('*').eq('room', code).eq('hidden', false).order('created_at'));
export const aqAdminHide = (id) => q(supabase.from('aq_creatures').update({ hidden: true }).eq('id', id));
export const aqAdminSaveStat = (id, eat, size) => q(supabase.from('aq_creatures').update({ eat, size: Math.round(size * 1000) / 1000 }).eq('id', id));
export const aqIsAdmin = (user) => (user?.email || '').toLowerCase() === AQ_ADMIN_EMAIL;
