// ---------------------------------------------------------------------------
// v92: MY CHARACTERS (Đồi Sao) — lưu nhân vật 3D qua các RPC kw_char_* (migration_v92_my_characters.sql).
// Luôn có bản sao trong localStorage để mở ra là thấy ngay và vẫn chạy khi chưa chạy migration.
// ---------------------------------------------------------------------------
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { getAnonId } from './reviews';
import { fetchMyProgress, computeStreak } from './engagement';

const LS = 'kw_mychar_v1';
const hasWindow = () => typeof window !== 'undefined';

export function localCharacter() {
  if (!hasWindow()) return null;
  try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch { return null; }
}
function setLocal(rec) {
  try { localStorage.setItem(LS, JSON.stringify(rec)); } catch { /* ignore */ }
}

// -> { rec, remote: true|false, missing: true nếu chưa có bảng }
export async function loadCharacter() {
  const local = localCharacter();
  if (!isSupabaseConfigured || !hasWindow()) return { rec: local, remote: false };
  const { data, error } = await supabase.rpc('kw_char_get', { p_anon_id: getAnonId() });
  if (error) return { rec: local, remote: false, missing: /kw_char_get|function/i.test(error.message) };
  if (!data) return { rec: local, remote: true };
  const rec = { id: data.id, name: data.name, cfg: data.cfg, state: data.state, created_at: data.created_at };
  // bản trên máy mới hơn (vd. sửa lúc mất mạng) thì giữ bản trên máy
  if (local && local.savedAt && data.state?.savedAt && local.savedAt > data.state.savedAt) return { rec: { ...local, id: data.id, created_at: data.created_at }, remote: true };
  setLocal({ ...rec, savedAt: data.state?.savedAt || 0 });
  return { rec, remote: true };
}

export async function saveCharacter({ name, cfg, state }) {
  const savedAt = Date.now();
  const st = { ...state, savedAt };
  const prev = localCharacter() || {};
  setLocal({ ...prev, name, cfg, state: st, savedAt });
  if (!isSupabaseConfigured) return { ok: false };
  const { data, error } = await supabase.rpc('kw_char_save', { p_anon_id: getAnonId(), p_name: name || '', p_cfg: cfg, p_state: st });
  if (error || !data) return { ok: false, error: error?.message };
  setLocal({ ...prev, name, cfg, state: st, savedAt, id: data.id, created_at: data.created_at });
  return { ok: true, id: data.id, created_at: data.created_at };
}

export function pingCharacter() {
  if (!isSupabaseConfigured || !hasWindow()) return;
  supabase.rpc('kw_char_ping', { p_anon_id: getAnonId() }).then(() => {}, () => {});
}

export async function fetchNeighbors(limit = 3) {
  if (!isSupabaseConfigured || !hasWindow()) return [];
  const { data, error } = await supabase.rpc('kw_char_neighbors', { p_anon_id: getAnonId(), p_limit: limit });
  if (error || !Array.isArray(data)) return [];
  return data;
}

// Tiến độ thật trên Knoworld -> nhiệm vụ nhận Sao, số ngày đã ghé (cho bạn đồng hành lớn lên), streak.
export async function fetchCharacterProgress() {
  const p = await fetchMyProgress();
  const streak = computeStreak(p.days || [], p.today);
  return { ...p, streak, activeDays: new Set(p.days || []).size };
}
