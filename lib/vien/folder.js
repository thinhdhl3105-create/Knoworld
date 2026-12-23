// v130: nối trang Viện với thư mục "Vien Nghien Cuu" trên máy (File System Access API: Chrome, Edge trên máy tính).
// Trình duyệt chỉ nhớ quyền tới đúng thư mục đã chọn, không gửi đường dẫn hay file đi đâu ngoài kho-vien.json.
const DB = 'kw-vien', ST = 'h', KEY = 'dir';
export const canFolder = () => typeof window !== 'undefined' && 'showDirectoryPicker' in window;

function idb(mode, fn) {
  return new Promise((ok, no) => {
    const o = indexedDB.open(DB, 1);
    o.onupgradeneeded = () => o.result.createObjectStore(ST);
    o.onerror = () => no(o.error);
    o.onsuccess = () => { const t = o.result.transaction(ST, mode), q = fn(t.objectStore(ST)); t.oncomplete = () => { ok(q.result); o.result.close(); }; t.onerror = () => no(t.error); };
  });
}
export const savedFolder = () => idb('readonly', (s) => s.get(KEY)).catch(() => null);
export async function pickFolder() {
  const d = await window.showDirectoryPicker({ id: 'vien', mode: 'readwrite' });
  await idb('readwrite', (s) => s.put(d, KEY)).catch(() => {});
  return d;
}
export const allowed = async (d) => (await d.queryPermission({ mode: 'readwrite' })) === 'granted';
export const ask = async (d) => (await d.requestPermission({ mode: 'readwrite' })) === 'granted';

export async function readKho(d) {
  const h = await d.getFileHandle('kho-vien.json').catch(() => null);
  if (!h) return null;
  const f = await h.getFile();
  return { text: await f.text(), at: f.lastModified };
}
export async function inbox(d) {
  const h = await d.getDirectoryHandle('Hop thu', { create: true }); const n = [];
  for await (const [name, x] of h.entries()) if (x.kind === 'file' && /\.pdf$/i.test(name)) n.push(name);
  return n.sort();
}
export async function putPdf(d, file) {
  const h = await d.getDirectoryHandle('Hop thu', { create: true });
  if (await h.getFileHandle(file.name).then(() => true, () => false)) return false;
  const w = await (await h.getFileHandle(file.name, { create: true })).createWritable(); await w.write(file); await w.close(); return true;
}
// để lần nhập kho sau Claude biết thẻ nào đã duyệt
export async function writeApproved(d, rows) {
  const w = await (await d.getFileHandle('da-duyet.json', { create: true })).createWritable();
  await w.write(JSON.stringify({ updated: new Date().toISOString(), approved: rows.map((r) => ({ kind: r.kind, id: r.id })) }, null, 1)); await w.close();
}
