// ---------------------------------------------------------------------------
// v76: TẠP CHÍ GÓC NHÌN — E-Magazine. Mỗi số = một bài học thầy biên soạn.
// Nội dung lưu thành danh sách khối (blocks); trang đọc tự dàn theo layout (1–10 có sẵn,
// số lớn hơn là layout riêng thiết kế thêm sau này). Sạp báo có ở Knoworld City (/magazine)
// và Creative City (/creative/magazine); mỗi số chọn hiện ở thành phố nào.
// ---------------------------------------------------------------------------
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { shrinkImage } from './home';

export const MAG_NAME = 'Góc Nhìn';
export const MAG_BUCKET = 'magazine';
export const MAG_ADMIN_EMAIL = 'thinh.dhl3105@gmail.com';
export const isMagAdmin = (user) => (user?.email || '').toLowerCase() === MAG_ADMIN_EMAIL;

export const MAG_LAYOUTS = [
  { n: 1, name: 'Khối Hình', fit: 'Bài khái niệm, cần một hình biểu tượng.', d: 'Mảng màu lớn, chữ đậm, hình khối minh họa.', color: '#ff4f8b' },
  { n: 2, name: 'Ảnh Tràn Bìa', fit: 'Khi có một ảnh chụp thật đẹp.', d: 'Ảnh phủ hết bìa, tiêu đề trắng đè lên ảnh.', color: '#ff6a3d' },
  { n: 3, name: 'Chữ Khổng Lồ', fit: 'Bài ngắn, cần ấn tượng mạnh.', d: 'Kiểu poster: số báo và tiêu đề chiếm trọn trang.', color: '#ffe14d' },
  { n: 4, name: 'Chia Đôi', fit: 'Bài dài, đọc trên máy tính.', d: 'Bìa chia hai nửa; tên chương ghim bên trái khi đọc.', color: '#2f6bff' },
  { n: 5, name: 'Thanh Lịch', fit: 'Bài lý thuyết, trích dẫn sách nhiều.', d: 'Chữ có chân, căn giữa, viền mảnh như tạp chí in.', color: '#1d3fbf' },
  { n: 6, name: 'Hồ Sơ Case', fit: 'Số chuyên phân tích case study.', d: 'Bìa kẹp hồ sơ, dấu mộc; mỗi chương là một tờ hồ sơ.', color: '#d6312b' },
  { n: 7, name: 'Dòng Thời Gian', fit: 'Quy trình, các bước nối tiếp.', d: 'Các chương nối nhau bằng một đường thời gian.', color: '#00a88f' },
  { n: 8, name: 'Lưới Bento', fit: 'Nhiều ý ngắn, đọc nhanh trên điện thoại.', d: 'Bìa xếp ô như hộp bento; mỗi chương là một thẻ.', color: '#7a5cff' },
  { n: 9, name: 'Zine Cắt Dán', fit: 'Chủ đề sáng tạo, vui, gần gũi.', d: 'Chữ cắt dán, giấy note, băng keo, chữ viết tay.', color: '#e8362f' },
  { n: 10, name: 'Hỏi – Đáp', fit: 'Bài giải đáp thắc mắc, phỏng vấn.', d: 'Mỗi chương mở bằng một câu hỏi lớn.', color: '#ff5a1f' },
];
export const magLayout = (n) => MAG_LAYOUTS.find((l) => l.n === Number(n)) || MAG_LAYOUTS[0];
export const MAG_COLORS = ['#ff4f8b', '#33c6e8', '#ffc43d', '#2fbf8f', '#8d7fff', '#ff6a3d', '#2f6bff', '#e8362f'];

// Các loại khối thầy soạn được.
export const MAG_BLOCKS = [
  { t: 'lede', label: 'Mở bài', icon: 'format_size', hint: 'Đoạn mở đầu, tự có chữ cái lớn.' },
  { t: 'p', label: 'Đoạn văn', icon: 'notes', hint: '' },
  { t: 'chap', label: 'Chương', icon: 'bookmark', hint: 'Tên chương, tự vào mục lục.' },
  { t: 'gal', label: 'Ảnh', icon: 'photo_library', hint: '1 ảnh lớn hoặc bộ 2–3 ảnh có chú thích.' },
  { t: 'pull', label: 'Câu trích lớn', icon: 'format_quote', hint: '' },
  { t: 'note', label: 'Ghi chú', icon: 'sticky_note_2', hint: 'Ô ghi chú nhỏ bên cạnh bài.' },
  { t: 'lst', label: 'Danh sách đối chiếu', icon: 'view_list', hint: 'Các cặp "tên — nội dung".' },
  { t: 'chips', label: 'Thẻ từ khóa', icon: 'label', hint: '' },
  { t: 'try', label: 'Thử ngay', icon: 'timer', hint: 'Hoạt động nhỏ có đồng hồ.' },
  { t: 'chart', label: 'Đồ thị', icon: 'bar_chart', hint: 'Cột, thanh ngang, đường, tròn — nhập số là tự vẽ.' },
  { t: 'diag', label: 'Sơ đồ', icon: 'account_tree', hint: 'Các bước, vòng lặp, tư duy, kim tự tháp, Venn, so sánh.' },
  { t: 'draw', label: 'Hình vẽ tay', icon: 'draw', hint: 'Tự vẽ hình minh họa: bút, hình khối, mũi tên, sticker.' },
  { t: 'case', label: 'Case study', icon: 'movie', hint: 'Video/Image case study từ kho Knoworld.' },
  { t: 'take', label: 'Mang về', icon: 'star', hint: 'Tóm tắt cuối bài + tường câu mang về.' },
  { t: 'refs', label: 'Nguồn tham khảo', icon: 'menu_book', hint: 'Sách, tác giả, năm, trang.' },
];
export const blockMeta = (t) => MAG_BLOCKS.find((b) => b.t === t) || MAG_BLOCKS[1];
export function newBlock(t) {
  switch (t) {
    case 'chap': return { t, title: '', sub: '', q: '' };
    case 'gal': return { t, items: [], cap: '' };
    case 'pull': return { t, x: '', c: '' };
    case 'lst': return { t, items: [['', '']] };
    case 'chips': return { t, items: [] };
    case 'try': return { t, s: 60, h: '', x: '' };
    case 'case': return { t, id: null, kind: 'video', note: '', snap: null };
    case 'take': case 'refs': return { t, items: [] };
    case 'chart': return { t, kind: 'bar', title: '', unit: '', rows: [['Nhóm A', 12], ['Nhóm B', 20], ['Nhóm C', 8]], cap: '', face: true, mono: false };
    case 'diag': return { t, kind: 'flow', title: '', center: '', items: [{ e: '👀', h: 'Quan sát', x: '' }, { e: '💡', h: 'Ý tưởng', x: '' }, { e: '🚀', h: 'Thử nghiệm', x: '' }], cap: '' };
    case 'draw': return { t, path: '', cap: '' };
    default: return { t, x: '' };
  }
}

// ---------------------------------------------------------------- dán bài
// Cú pháp đơn giản để dán cả bài từ Word / Google Docs:
//   # Tên chương | dòng phụ | câu hỏi (cho layout Hỏi–Đáp)
//   > Câu trích -- nguồn
//   [Thử ngay 60] Tiêu đề | nội dung
//   [Ghi chú] nội dung
//   [Danh sách] rồi các dòng "- Tên: nội dung"
//   [Thẻ] rồi các dòng "- từ khóa"
//   [Mang về] rồi các dòng "- ý"
//   [Nguồn] rồi các dòng "- nguồn"
//   Đoạn văn cách nhau bằng một dòng trống. Đoạn đầu tiên trước chương 1 thành Mở bài.
export const PASTE_HELP = `# Tên chương | dòng phụ | câu hỏi (tuỳ chọn)
Đoạn văn thường. Các đoạn cách nhau một dòng trống.

> Câu trích lớn -- Nguồn

[Thử ngay 60] Tiêu đề hoạt động | Nội dung hoạt động

[Ghi chú] Một câu nhắc nhỏ

[Danh sách]
- Em bé 6 tuổi: Cái chai này có chơi được không?
- Bà ngoại: Nắp này vặn có khó không?

[Thẻ]
- Thay
- Ghép

[Mang về]
- Ý thứ nhất
- Ý thứ hai

[Nguồn]
- Tác giả (năm). Tên sách. Nhà xuất bản, trang.

[Đồ thị cột] Tiêu đề đồ thị   (cột / ngang / đường / tròn / vành khuyên)
- TV: 35
- Digital: 50

[Sơ đồ bước] Tiêu đề sơ đồ | chữ ở giữa   (bước / vòng / tư duy / tháp / venn / so sánh)
- 👀 Quan sát: mô tả ngắn
- 💡 Ý tưởng: mô tả ngắn`;

export function parsePaste(text, { hasLede = false } = {}) {
  const lines = String(text || '').replace(/\r/g, '').split('\n');
  const out = [];
  let para = [];
  let list = null; // khối đang gom các dòng "- "
  let ledeDone = hasLede;
  let sawChap = false;
  const flushPara = () => {
    const x = para.join(' ').replace(/\s+/g, ' ').trim(); para = [];
    if (!x) return;
    if (!ledeDone && !sawChap) { out.push({ t: 'lede', x }); ledeDone = true; } else out.push({ t: 'p', x });
  };
  const endList = () => {
    if (!list) return;
    if (list.t === 'chart') { if (list.rows.length) out.push(list); }
    else if (list.items.length) out.push(list);
    list = null;
  };
  for (const raw of lines) {
    const ln = raw.trim();
    if (list) {
      const m = ln.match(/^[-•*–]\s*(.+)$/);
      if (m) {
        if (list.t === 'chart') { const i = m[1].lastIndexOf(':'); list.rows.push(i > 0 ? [m[1].slice(0, i).trim(), Number(m[1].slice(i + 1).replace(/[^\d.,-]/g, '').replace(',', '.')) || 0] : [m[1].trim(), 0]); continue; }
        if (list.t === 'diag') { const mm = m[1].match(/^(\p{Extended_Pictographic}\uFE0F?)?\s*([^:]*)(?::\s*(.*))?$/u) || []; list.items.push({ e: mm[1] || '', h: (mm[2] || '').trim(), x: (mm[3] || '').trim() }); continue; }
        if (list.t === 'lst') { const i = m[1].indexOf(':'); list.items.push(i > 0 ? [m[1].slice(0, i).trim(), m[1].slice(i + 1).trim()] : [m[1].trim(), '']); } else list.items.push(m[1].trim());
        continue;
      }
      if (!ln) continue;
      endList();
    }
    if (!ln) { flushPara(); continue; }
    let m;
    if ((m = ln.match(/^#{1,3}\s+(.+)$/))) {
      flushPara(); sawChap = true;
      const [title = '', sub = '', q = ''] = m[1].split('|').map((s) => s.trim());
      out.push({ t: 'chap', title, sub, q }); continue;
    }
    if ((m = ln.match(/^>\s*(.+)$/))) {
      flushPara();
      const [x, c = ''] = m[1].split(/\s+--\s+|\s+—\s+/);
      out.push({ t: 'pull', x: x.trim(), c: c.trim() }); continue;
    }
    if ((m = ln.match(/^\[thử ngay\s*(\d+)?\]\s*(.*)$/i))) {
      flushPara();
      const [h = '', x = ''] = m[2].split('|').map((s) => s.trim());
      out.push({ t: 'try', s: Math.min(600, Math.max(10, Number(m[1]) || 60)), h, x }); continue;
    }
    if ((m = ln.match(/^\[ghi chú\]\s*(.*)$/i))) { flushPara(); out.push({ t: 'note', x: m[1].trim() }); continue; }
    if ((m = ln.match(/^\[đồ thị\s*(cột|ngang|đường|tròn|bánh|vành khuyên)?\]\s*(.*)$/i))) {
      flushPara();
      const k = (m[1] || 'cột').toLowerCase();
      list = { t: 'chart', kind: { 'cột': 'bar', ngang: 'hbar', 'đường': 'line', 'tròn': 'pie', 'bánh': 'pie', 'vành khuyên': 'donut' }[k] || 'bar', title: m[2].trim(), unit: '', rows: [], cap: '', face: true, mono: false };
      continue;
    }
    if ((m = ln.match(/^\[sơ đồ\s*(bước|vòng|tư duy|tháp|kim tự tháp|venn|so sánh)?\]\s*(.*)$/i))) {
      flushPara();
      const k = (m[1] || 'bước').toLowerCase();
      const [title = '', center = ''] = m[2].split('|').map((x) => x.trim());
      list = { t: 'diag', kind: { 'bước': 'flow', 'vòng': 'cycle', 'tư duy': 'mind', 'tháp': 'pyramid', 'kim tự tháp': 'pyramid', venn: 'venn', 'so sánh': 'compare' }[k] || 'flow', title, center, items: [], cap: '' };
      continue;
    }
    if ((m = ln.match(/^\[(danh sách|thẻ|mang về|nguồn)\]\s*$/i))) {
      flushPara();
      const k = m[1].toLowerCase();
      list = { t: k === 'danh sách' ? 'lst' : k === 'thẻ' ? 'chips' : k === 'mang về' ? 'take' : 'refs', items: [] };
      continue;
    }
    para.push(ln);
  }
  flushPara(); endList();
  return out;
}

// Ước lượng phút đọc (~200 từ/phút).
export function readMinutes(blocks) {
  let words = 0;
  const add = (s) => { words += String(s || '').split(/\s+/).filter(Boolean).length; };
  for (const b of blocks || []) {
    add(b.x); add(b.h); add(b.title); add(b.cap); add(b.note); add(b.center);
    for (const it of b.items || []) {
      if (Array.isArray(it)) it.forEach(add);
      else if (it && typeof it === 'object') { add(it.cap); add(it.h); add(it.x); }
      else add(it);
    }
    if (b.t === 'chart' || b.t === 'diag' || b.t === 'draw') words += 25; // thời gian nhìn hình
  }
  return Math.max(1, Math.round(words / 200));
}

// ---------------------------------------------------------------- ảnh
const rid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);
export function magImg(path) {
  if (!path) return '';
  if (/^(https?:|data:|blob:)/.test(path)) return path;
  if (!isSupabaseConfigured) return '';
  return supabase.storage.from(MAG_BUCKET).getPublicUrl(path).data.publicUrl;
}
export async function uploadMagImage(file) {
  need();
  const small = await shrinkImage(file, 2000, 0.86);
  const ext = small.type === 'image/png' ? 'png' : small.type === 'image/webp' ? 'webp' : 'jpg';
  const path = `img/${rid()}.${ext}`;
  const { error } = await supabase.storage.from(MAG_BUCKET).upload(path, small, { upsert: false, contentType: small.type || 'image/jpeg', cacheControl: '31536000' });
  if (error) throw error;
  return path;
}

// ---------------------------------------------------------------- dữ liệu
const need = () => { if (!isSupabaseConfigured || !supabase) throw new Error('Supabase chưa được cấu hình.'); };
const q = async (p) => { const { data, error } = await p; if (error) throw error; return data; };
const SHELF_COLS = 'id, no, title, dek, lesson, question, author, layout, color, cover_path, in_knoworld, in_creative, status, publish_at, read_min, hearts, created_at, updated_at';

export const visibleNow = (r) => r.status === 'published' || (r.status === 'scheduled' && r.publish_at && Date.parse(r.publish_at) <= Date.now());

export async function fetchShelf(city) {
  if (!isSupabaseConfigured) return { issues: [], upcoming: [] };
  const col = city === 'creative' ? 'in_creative' : 'in_knoworld';
  const [a, b] = await Promise.all([
    supabase.from('mag_issues').select(SHELF_COLS).eq(col, true).order('no', { ascending: false }),
    supabase.rpc('mag_upcoming'),
  ]);
  if (a.error) throw a.error;
  return {
    issues: (a.data || []).filter(visibleNow),
    upcoming: (b.data || []).filter((r) => r[col]),
  };
}
export async function fetchIssue(id) {
  need();
  return q(supabase.from('mag_issues').select('*').eq('id', id).maybeSingle());
}
export async function fetchKeeps(issueId) {
  if (!isSupabaseConfigured) return [];
  const { data } = await supabase.from('mag_keeps').select('id, body, name, city, created_at').eq('issue_id', issueId).order('created_at', { ascending: false }).limit(80);
  return data || [];
}
export function magVisitor() {
  try { let v = localStorage.getItem('mag_visitor'); if (!v) { v = rid(); localStorage.setItem('mag_visitor', v); } return v; } catch { return rid(); }
}
export async function addKeep(issueId, body, name, city) {
  need();
  return q(supabase.rpc('mag_keep', { p_issue: issueId, p_body: body, p_name: name || '', p_city: city, p_visitor: magVisitor() }));
}
export async function toggleHeart(issueId) {
  need();
  return q(supabase.rpc('mag_heart', { p_issue: issueId, p_visitor: magVisitor() }));
}
export async function isHearted(issueId) {
  if (!isSupabaseConfigured) return false;
  const { data } = await supabase.rpc('mag_hearted', { p_issue: issueId, p_visitor: magVisitor() });
  return !!data;
}

// tiến độ đọc trên máy
const progKey = (id) => `mag_prog_${id}`;
export function readProgress(id) { try { return Math.min(1, Number(localStorage.getItem(progKey(id))) || 0); } catch { return 0; } }
export function saveProgress(id, p) { try { if (p > readProgress(id)) localStorage.setItem(progKey(id), String(Math.round(p * 100) / 100)); } catch { /* ignore */ } }

// ---------------------------------------------------------------- admin
export async function adminList() {
  need();
  return q(supabase.from('mag_issues').select(SHELF_COLS).order('no', { ascending: false }));
}
export async function adminSave(row) {
  need();
  const payload = {
    no: Number(row.no) || 1, title: row.title || 'Số mới', dek: row.dek || null, lesson: row.lesson || null,
    question: row.question || null, author: row.author || 'Thầy Thịnh', layout: Number(row.layout) || 1,
    color: row.color || null, cover_path: row.cover_path || null, blocks: row.blocks || [],
    in_knoworld: !!row.in_knoworld, in_creative: !!row.in_creative, status: row.status || 'draft',
    publish_at: row.status === 'scheduled' ? row.publish_at : row.status === 'published' ? (row.publish_at || new Date().toISOString()) : row.publish_at || null,
    read_min: readMinutes(row.blocks), updated_at: new Date().toISOString(),
  };
  if (row.id) return q(supabase.from('mag_issues').update(payload).eq('id', row.id).select().single());
  return q(supabase.from('mag_issues').insert(payload).select().single());
}
export const adminDelete = (id) => q(supabase.from('mag_issues').delete().eq('id', id));
export const adminDeleteKeep = (id) => q(supabase.from('mag_keeps').delete().eq('id', id));
export async function searchCases(kind, term) {
  need();
  let s = supabase.from('content').select('id, kind, title, brand, summary, cover_url, media_url, images').eq('kind', kind).eq('published', true).order('created_at', { ascending: false }).limit(30);
  if (term) s = s.or(`title.ilike.%${term.replace(/[%,()]/g, ' ')}%,brand.ilike.%${term.replace(/[%,()]/g, ' ')}%`);
  return q(s);
}

export function youtubeId(url) {
  const m = String(url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/);
  return m ? m[1] : null;
}
export function caseThumb(snap) {
  if (!snap) return '';
  if (snap.cover) return snap.cover;
  const yt = youtubeId(snap.media);
  if (yt) return `https://img.youtube.com/vi/${yt}/hqdefault.jpg`;
  return (snap.images || [])[0] || '';
}
export const caseLink = (b) => (b.kind === 'image' ? `/images?i=${b.id}` : `/videos?v=${b.id}`);

export const MAG_ERRORS = {
  empty: 'Viết một câu trước đã.', too_long: 'Câu hơi dài, tối đa 100 ký tự.', too_many: 'Mỗi người ghim tối đa 3 câu cho một số.',
  slow_down: 'Đợi vài giây rồi ghim tiếp nhé.', not_found: 'Số này chưa phát hành.',
};
export function magError(e) {
  const m = String(e?.message || e || '');
  const k = Object.keys(MAG_ERRORS).find((x) => m.includes(x));
  return k ? MAG_ERRORS[k] : (m || 'Có lỗi, thử lại nhé.');
}
