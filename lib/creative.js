// ---------------------------------------------------------------------------
// v64: CREATIVE CITY — thành phố riêng cho buổi dạy thử với học sinh cấp 3.
// Học sinh không cần tài khoản: vào bằng mã phòng + biệt danh, nhận một "vé" (token)
// lưu trên máy. Mọi thao tác của khách đi qua RPC cc_* (SECURITY DEFINER).
// Màn chiếu (/creative/host) dùng tài khoản admin, đọc/sửa trực tiếp các bảng cc_*.
// Đồng bộ: điện thoại hỏi trạng thái mỗi ~2 giây + nhận "ping" tức thì qua Realtime Broadcast.
// ---------------------------------------------------------------------------
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { shrinkImage } from './home';
import { ISL_ERRORS } from './creativeIslands';

export const CC_BUCKET = 'creative';
export const CC_COLORS = ['#ffd27a', '#ff8fb1', '#5ee0a0', '#7ee8ff', '#c6bfff', '#ffb876'];
export const CC_STATIONS = [
  { id: 'gate', name: 'Cổng', full: 'Cổng thành phố', color: '#ffd27a', icon: 'door_open' },
  { id: 'guess', name: 'Tiên Đoán', full: 'Phòng Tiên Đoán', color: '#7ee8ff', icon: 'photo_camera' }, // v73: đổi tên từ "Ảnh Lạ"
  { id: 'draw', name: 'Xưởng Vẽ', full: 'Xưởng Vẽ Sáng Tạo', color: '#ff8fb1', icon: 'brush' },
  { id: 'wall', name: 'Phòng Tranh', full: 'Phòng Tranh', color: '#5ee0a0', icon: 'collections' },
  { id: 'plaza', name: 'Ngôn Từ', full: 'Quảng trường Ngôn Từ', color: '#c6bfff', icon: 'cloud' }, // v73
  { id: 'ask', name: 'Đảo Câu Hỏi', full: 'Đảo Câu Hỏi', color: '#ffb876', icon: 'forum' }, // v73: hỏi ẩn danh
  // v80: 3 khu mới. zoneOnly = chỉ mở bằng lớp riêng của khu (không nằm trong lộ trình "Cả thành phố").
  { id: 'words', name: 'Chơi Chữ', full: 'Đảo Chơi Chữ', color: '#ffe066', icon: 'spellcheck' },
  { id: 'lab', name: 'Thí Nghiệm', full: 'Tầng Thí Nghiệm', color: '#3cf2c2', icon: 'science', zoneOnly: true },
  { id: 'survey', name: 'Phỏng Vấn', full: 'Đảo Phỏng Vấn', color: '#7fd1ff', icon: 'assignment', zoneOnly: true },
];
export const CC_ADMIN_EMAIL = 'thinh.dhl3105@gmail.com';
// v68: lớp theo khu — quét QR của khu nào thì chỉ vào khu đó. Xưởng Vẽ kèm Phòng Tranh để nộp tranh.
export const CC_ZONES = ['guess', 'draw', 'wall', 'plaza', 'ask', 'words', 'lab', 'survey'];
export const CC_ZONE_VIEWS = { guess: ['guess'], draw: ['draw', 'wall'], wall: ['wall'], plaza: ['plaza'], ask: ['ask'], words: ['words'], lab: ['lab'], survey: ['survey'] };
// v80: lớp "Cả thành phố" đi qua các trạm này (không gồm Tầng Thí Nghiệm và Đảo Phỏng Vấn)
export const CC_CITY_VIEWS = CC_STATIONS.filter((s) => !s.zoneOnly).map((s) => s.id);
export const CC_ANON = 'Ẩn danh'; // v73: Đảo Câu Hỏi không cần biệt danh
// v80: quét QR là vào luôn, không cần biệt danh (Đảo Câu Hỏi, Đảo Phỏng Vấn — khách hàng điền phiếu)
export const CC_ANON_ZONES = ['ask', 'survey'];
// v73: mã phòng tự sinh (6 số, kiểu Kahoot)
export const randomPin = () => String(100000 + Math.floor(Math.random() * 900000));
export const ccZone = (z) => (CC_ZONES.includes(z) ? z : null);
export const ccStation = (id) => CC_STATIONS.find((s) => s.id === id) || null;
export const CC_QUIZ_SECONDS = 5; // v70: mặc định 5 giây/câu, admin chỉnh được
export const CC_QUIZ_COUNT = 10; // v70: mặc định 10 câu mỗi lượt
export function joinLink(origin, code, zone) {
  return `${origin}/creative?r=${encodeURIComponent(code)}${ccZone(zone) ? `&s=${zone}` : ''}`;
}
const zoneKey = (room) => `cc_zone_${room}`;
export function savedZone(room) { try { return ccZone(localStorage.getItem(zoneKey(room))); } catch { return null; } }
export function saveZone(room, z) { try { if (ccZone(z)) localStorage.setItem(zoneKey(room), z); else localStorage.removeItem(zoneKey(room)); } catch { /* ignore */ } }

const ERRORS = {
  room_not_found: 'Không tìm thấy lớp này. Kiểm tra lại mã PIN nhé.',
  name_required: 'Nhập biệt danh để vào thành phố.',
  room_full: 'Phòng đã đủ người.',
  not_joined: 'Phiên của em đã hết. Vào lại phòng nhé.',
  not_running: 'Câu hỏi đã đóng.',
  time_up: 'Hết giờ rồi.',
  too_many: 'Em đã dùng hết lượt.',
  bad_path: 'Ảnh tải lên không hợp lệ.',
  no_brands: 'Chưa có đề vẽ nào.',
  too_long: 'Câu hỏi dài quá, rút gọn chút nhé.',
  empty: 'Viết câu hỏi trước đã.',
  slow_down: 'Em gửi nhanh quá, đợi vài giây nhé.',
  ...ISL_ERRORS,
};
export function ccError(e) {
  const m = String(e?.message || e || '');
  const key = Object.keys(ERRORS).find((k) => m.includes(k));
  return key ? ERRORS[key] : (m || 'Có lỗi, thử lại nhé.');
}

const need = () => { if (!isSupabaseConfigured || !supabase) throw new Error('Supabase chưa được cấu hình.'); };
async function rpc(fn, args) {
  need();
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw error;
  return data;
}

// v67: image_path = "đường-dẫn-hoặc-link#z=3&x=40&y=55" -> phóng z lần quanh điểm (x%, y%).
export function parseQuizImage(p) {
  if (!p) return null;
  const [base, hash = ''] = String(p).split('#');
  const h = new URLSearchParams(hash);
  const num = (k, d) => { const v = Number(h.get(k)); return Number.isFinite(v) && h.has(k) ? v : d; };
  return { base, z: Math.min(8, Math.max(1, num('z', 1))), x: Math.min(100, Math.max(0, num('x', 50))), y: Math.min(100, Math.max(0, num('y', 50))) };
}
export function withZoom(p, z, x, y) {
  const im = parseQuizImage(p); if (!im) return p;
  return z > 1 ? `${im.base}#z=${z}&x=${x ?? im.x}&y=${y ?? im.y}` : im.base;
}

export const normRoom = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, '');
export function publicUrl(path) {
  if (!path || !supabase) return '';
  return supabase.storage.from(CC_BUCKET).getPublicUrl(path).data.publicUrl;
}

/* ---------------- vé trên máy ---------------- */
const tokKey = (room) => `cc_token_${room}`;
export function savedToken(room) { try { return localStorage.getItem(tokKey(room)) || null; } catch { return null; } }
export function saveToken(room, t) { try { localStorage.setItem(tokKey(room), t); localStorage.setItem('cc_last_room', room); } catch { /* ignore */ } }
export function forgetToken(room) { try { localStorage.removeItem(tokKey(room)); } catch { /* ignore */ } }
export function lastRoom() { try { return localStorage.getItem('cc_last_room') || ''; } catch { return ''; } }

/* ---------------- khách ---------------- */
export async function ccJoin(room, name, color, token = null) {
  const d = await rpc('cc_join', { p_room: room, p_name: name, p_color: color, p_token: token });
  saveToken(d.room, d.token);
  return d;
}
export const ccState = (room, token) => rpc('cc_state', { p_room: room, p_token: token || null });
export const ccAnswer = (room, token, choice) => rpc('cc_answer', { p_room: room, p_token: token, p_choice: choice });
export const ccDrawBrand = (room, token) => rpc('cc_draw_brand', { p_room: room, p_token: token });
export const ccWall = (room, token) => rpc('cc_wall', { p_room: room, p_token: token || null });
export const ccHeart = (room, token, artId) => rpc('cc_heart', { p_room: room, p_token: token, p_art: artId });
export const ccWord = (room, token, word) => rpc('cc_word', { p_room: room, p_token: token, p_word: word });
// v73: Đảo Câu Hỏi — câu hỏi ẩn danh (máy chủ không bao giờ trả tên người hỏi)
// v79: p_name = họ tên em tự ghi (tuỳ chọn). Chưa chạy SQL v79 -> gửi như cũ (ẩn danh).
export async function ccAsk(room, token, body, name = null) {
  if (!name) return rpc('cc_ask', { p_room: room, p_token: token, p_body: body });
  try { return await rpc('cc_ask', { p_room: room, p_token: token, p_body: body, p_name: name }); } catch (e) {
    if (/p_name|function|schema cache/i.test(String(e?.message || ''))) return rpc('cc_ask', { p_room: room, p_token: token, p_body: body });
    throw e;
  }
}
export const ccAsks = (room, token) => rpc('cc_ask_list', { p_room: room, p_token: token || null });
export const ccAskVote = (room, token, id) => rpc('cc_ask_vote', { p_room: room, p_token: token, p_ask: id });

const rid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
function dataUrlToFile(dataUrl, name) {
  const [head, b64] = dataUrl.split(',');
  const mime = (head.match(/data:([^;]+)/) || [])[1] || 'image/png';
  const bin = atob(b64); const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new File([arr], name, { type: mime });
}
// src: File (ảnh chụp tranh giấy) hoặc dataURL (tranh vẽ trên điện thoại)
export async function ccSubmitArt(room, token, src, { title, caption, brand }) {
  need();
  let file = typeof src === 'string' ? dataUrlToFile(src, 'drawing.png') : src;
  file = await shrinkImage(file, 1400, 0.82);
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Chỉ nhận ảnh JPG, PNG hoặc WEBP.');
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `art/${room}/${rid()}.${ext}`;
  const { error } = await supabase.storage.from(CC_BUCKET).upload(path, file, { upsert: false, contentType: file.type, cacheControl: '31536000' });
  if (error) throw error;
  return rpc('cc_submit_art', { p_room: room, p_token: token, p_path: path, p_title: title || '', p_caption: caption || '', p_brand: brand || '' });
}

/* ---------------- realtime ping ---------------- */
// Trả về { ping(), close() }. Điện thoại nghe "sync" để hỏi lại trạng thái ngay.
export function ccChannel(room, onSync) {
  if (!isSupabaseConfigured || !supabase || typeof supabase.channel !== 'function') return { ping() {}, close() {} };
  let ch = null; let ready = false;
  try {
    ch = supabase.channel(`cc-${room}`, { config: { broadcast: { self: false, ack: false } } });
    ch.on('broadcast', { event: 'sync' }, (m) => { if (onSync) onSync(m?.payload || {}); });
    ch.subscribe((s) => { ready = s === 'SUBSCRIBED'; });
  } catch { return { ping() {}, close() {} }; }
  return {
    ping(payload = {}) { if (ready) ch.send({ type: 'broadcast', event: 'sync', payload }).catch(() => {}); },
    close() { try { supabase.removeChannel(ch); } catch { /* ignore */ } },
  };
}

// v67: báo ngay cho màn chiếu (quét / vừa vào) — mở kênh, gửi 1 lần rồi đóng.
export function ccAnnounce(room, payload) {
  if (!room || !isSupabaseConfigured || !supabase || typeof supabase.channel !== 'function') return;
  try {
    const ch = supabase.channel(`cc-${room}`, { config: { broadcast: { self: false, ack: false } } });
    let done = false;
    const close = () => { try { supabase.removeChannel(ch); } catch { /* ignore */ } };
    ch.subscribe((s) => {
      if (s === 'SUBSCRIBED' && !done) { done = true; ch.send({ type: 'broadcast', event: 'sync', payload }).catch(() => {}).finally(() => setTimeout(close, 800)); }
    });
    setTimeout(() => { if (!done) close(); }, 8000);
  } catch { /* ignore */ }
}

/* ---------------- admin (màn chiếu) ---------------- */
async function q(p) { need(); const { data, error } = await p; if (error) throw error; return data; }
export const adminRooms = () => q(supabase.from('cc_rooms').select('*').order('created_at', { ascending: false }));
export async function adminCreateRoom(code, title, zone = null) {
  need();
  const row = { code: normRoom(code), title: title || 'Creative City', quiz_seconds: CC_QUIZ_SECONDS, quiz_count: CC_QUIZ_COUNT };
  const z = ccZone(zone);
  if (z) { row.zone = z; row.station = z; }
  const { data, error } = await supabase.from('cc_rooms').insert(row).select().single();
  if (!error) return data;
  // chưa chạy SQL v68/v70 (thiếu cột zone / quiz_count, hoặc 5 giây chưa được phép) -> vẫn tạo được lớp
  if (/zone|quiz_count|quiz_seconds/.test(String(error.message || ''))) {
    delete row.zone; delete row.quiz_count; row.quiz_seconds = 10;
    return q(supabase.from('cc_rooms').insert(row).select().single());
  }
  throw error;
}
// v68: xoá hẳn một lớp (người chơi, điểm, tranh, word cloud đi theo; dọn luôn ảnh tranh trong kho).
export async function adminDeleteRoom(code) {
  need();
  try {
    const { data } = await supabase.storage.from(CC_BUCKET).list(`art/${code}`, { limit: 1000 });
    const files = (data || []).map((f) => `art/${code}/${f.name}`);
    if (files.length) await supabase.storage.from(CC_BUCKET).remove(files);
  } catch { /* ảnh còn sót cũng không sao */ }
  return q(supabase.from('cc_rooms').delete().eq('code', code));
}
// v81: đếm số người đã vào của nhiều lớp một lần (trang tổng quan khu trên màn chiếu)
export async function adminRoomCounts(codes) {
  need();
  if (!codes?.length) return {};
  const rows = await q(supabase.from('cc_players').select('room').in('room', codes).limit(20000));
  const out = {}; (rows || []).forEach((r) => { out[r.room] = (out[r.room] || 0) + 1; });
  return out;
}
export const adminUpdateRoom = (code, patch) => q(supabase.from('cc_rooms').update(patch).eq('code', code).select().single());
export const adminResetRoom = (code) => q(supabase.rpc('cc_admin_reset', { p_room: code }));
export const adminPlayers = (code) => q(supabase.from('cc_players').select('id,name,color,score,brand,joined_at,last_seen').eq('room', code).order('joined_at', { ascending: false }));
export const adminQuestions = () => q(supabase.from('cc_questions').select('*').order('sort').order('created_at'));
export const adminSaveQuestion = (row) => (row.id
  ? q(supabase.from('cc_questions').update({ question: row.question, opts: row.opts, ok: row.ok, sort: row.sort, active: row.active, image_path: row.image_path, builtin: row.builtin }).eq('id', row.id).select().single())
  : q(supabase.from('cc_questions').insert({ question: row.question, opts: row.opts, ok: row.ok, sort: row.sort, active: row.active, image_path: row.image_path || null, builtin: row.builtin || null }).select().single()));
// v67: xáo trộn thứ tự câu hỏi + vị trí 4 đáp án (gọi khi tạo lớp mới hoặc bấm "Xáo trộn").
export async function adminShuffleQuestions() {
  need();
  const rows = await q(supabase.from('cc_questions').select('id,opts,ok'));
  const order = rows.map((r) => ({ r, k: Math.random() })).sort((a, b) => a.k - b.k);
  await Promise.all(order.map(({ r }, i) => {
    const idx = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
    return q(supabase.from('cc_questions').update({ sort: i + 1, opts: idx.map((j) => r.opts[j]), ok: idx.indexOf(r.ok) }).eq('id', r.id));
  }));
}
// v67: học sinh vừa quét QR / mở link (đếm "đã quét" trên màn chiếu). Lỗi thì bỏ qua.
export async function ccScan(room, visitor) {
  try { if (isSupabaseConfigured && supabase) await supabase.rpc('cc_scan', { p_room: room, p_visitor: visitor }); } catch { /* ignore */ }
}
export async function adminScans(code) {
  try { const { data, error } = await supabase.from('cc_scans').select('visitor,at').eq('room', code); if (error) return null; return data; } catch { return null; }
}
export function visitorId() {
  try { let v = localStorage.getItem('cc_visitor'); if (!v) { v = rid(); localStorage.setItem('cc_visitor', v); } return v; } catch { return rid(); }
}
export const adminDeleteQuestion = (id) => q(supabase.from('cc_questions').delete().eq('id', id));
export async function adminUploadQuizImage(file) {
  need();
  const small = await shrinkImage(file, 1600, 0.86);
  const ext = small.type === 'image/png' ? 'png' : small.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `quiz/${rid()}.${ext}`;
  const { error } = await supabase.storage.from(CC_BUCKET).upload(path, small, { upsert: false, contentType: small.type, cacheControl: '31536000' });
  if (error) throw error;
  return path;
}
export const adminArt = (code) => q(supabase.from('cc_art').select('*').eq('room', code).order('created_at', { ascending: false }).limit(400));
export const adminSetArt = (id, status) => q(supabase.from('cc_art').update({ status }).eq('id', id));
export const adminBrands = () => q(supabase.from('cc_brands').select('*').order('sort'));
export const adminSaveBrand = (row, oldName) => (oldName
  ? q(supabase.from('cc_brands').update({ name: row.name, item: row.item, sort: row.sort, active: row.active }).eq('name', oldName))
  : q(supabase.from('cc_brands').insert({ name: row.name, item: row.item, sort: row.sort ?? 99, active: true })));
export const adminDeleteBrand = (name) => q(supabase.from('cc_brands').delete().eq('name', name));
// v73: Đảo Câu Hỏi (màn chiếu)
export const adminAsks = (code) => q(supabase.from('cc_asks').select('id,body,votes,status,pinned,created_at').eq('room', code).order('created_at', { ascending: false }).limit(500));
// v79: tải danh sách câu hỏi kèm họ tên (chỉ admin). Chưa chạy SQL v79 -> không có cột tên.
export async function adminAsksExport(code) {
  need();
  const r = await supabase.from('cc_asks').select('id,body,votes,status,created_at,author_name').eq('room', code).order('created_at', { ascending: true }).limit(2000);
  if (!r.error) return r.data;
  return (await q(supabase.from('cc_asks').select('id,body,votes,status,created_at').eq('room', code).order('created_at', { ascending: true }).limit(2000))).map((x) => ({ ...x, author_name: null }));
}
export const adminSetAsk = (id, patch) => q(supabase.from('cc_asks').update(patch).eq('id', id));
export const adminPinAsk = async (code, id) => { await q(supabase.from('cc_asks').update({ pinned: false }).eq('room', code).eq('pinned', true)); if (id) await q(supabase.from('cc_asks').update({ pinned: true }).eq('id', id)); };
export const adminClearAsks = (code) => q(supabase.from('cc_asks').delete().eq('room', code));
// v73: Xưởng Vẽ — admin bốc MỘT đề chung cho cả lớp (null = bỏ đề)
export const adminSetDrawPrompt = (code, brand) => q(supabase.from('cc_rooms').update({ draw_brand: brand, draw_started_at: null }).eq('code', code).select().single());
export const adminClearWords = (code) => q(supabase.from('cc_words').delete().eq('room', code));
// Bắt đầu / lộ đáp án / bảng điểm theo giờ máy chủ (để điểm tính đúng dù đồng hồ máy chiếu lệch).
export const adminQuiz = (code, phase, index = null) => q(supabase.rpc('cc_admin_quiz', { p_room: code, p_phase: phase, p_index: index }));
// minutes = null -> tắt đồng hồ vẽ
export const adminDraw = (code, minutes) => q(supabase.rpc('cc_admin_draw', { p_room: code, p_minutes: minutes }));
