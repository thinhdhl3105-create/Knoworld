// v130: Viện Nghiên Cứu — đọc/ghi kho thẻ trên Supabase (bảng vn_items, RLS: chỉ admin).
// Nội dung nghiên cứu KHÔNG nằm trong mã nguồn: chỉ có trong Supabase và file kho-vien.json trên máy.
import { supabase, isSupabaseConfigured } from '../supabaseClient';

export const KINDS = ['paper', 'lib', 'theory', 'concept', 'taxo', 'gap', 'method', 'link', 'memory', 'case'];
const missing = (e) => !!e && (['42P01', 'PGRST205', 'PGRST202'].includes(e.code) || /schema cache|does not exist/.test(e.message || ''));
function fail(e) { const err = new Error(missing(e) ? 'Chưa chạy migration_v130_vien_nghien_cuu.sql trên Supabase.' : (e?.message || 'Lỗi Supabase')); err.missing = missing(e); return err; }

export async function loadItems() {
  if (!isSupabaseConfigured) throw new Error('Chưa cấu hình Supabase.');
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from('vn_items').select('*').order('kind').order('ord').order('id').range(from, from + 999);
    if (error) throw fail(error);
    out.push(...(data || []));
    if (!data || data.length < 1000) return out;
  }
}

// file kho-vien.json: { version:1, items:[{kind,id,ord,data}] }
export function parseKho(text) {
  let j; try { j = JSON.parse(text); } catch { throw new Error('File không đúng định dạng JSON.'); }
  const items = Array.isArray(j?.items) ? j.items : null;
  if (!items) throw new Error('Đây không phải file kho-vien.json.');
  const bad = items.find((x) => !x || !KINDS.includes(x.kind) || !x.id || typeof x.data !== 'object' || x.data === null);
  if (bad) throw new Error(`Có thẻ sai cấu trúc: ${bad?.kind || '?'} / ${bad?.id || '?'}`);
  return items.map((x, i) => ({ kind: x.kind, id: String(x.id), ord: Number.isFinite(x.ord) ? x.ord : i, data: x.data }));
}

export async function syncItems(items) {
  const sum = { added: 0, updated: 0, proposed: 0, same: 0 };
  for (let i = 0; i < items.length; i += 200) {
    const { data, error } = await supabase.rpc('vn_sync', { p_items: items.slice(i, i + 200) });
    if (error) throw fail(error);
    Object.keys(sum).forEach((k) => { sum[k] += data?.[k] || 0; });
  }
  return sum;
}

export async function setStatus(kind, id, status) {
  const { error } = await supabase.from('vn_items').update({ status, updated_at: new Date().toISOString() }).eq('kind', kind).eq('id', id);
  if (error) throw fail(error);
}
// bản mới do Viện đề xuất cho thẻ đã duyệt: nhận hoặc bỏ
export async function resolveProposal(row, accept) {
  const patch = accept ? { data: row.proposed, proposed: null, dismissed: null } : { proposed: null, dismissed: row.proposed };
  const { error } = await supabase.from('vn_items').update({ ...patch, updated_at: new Date().toISOString() }).eq('kind', row.kind).eq('id', row.id);
  if (error) throw fail(error);
}
