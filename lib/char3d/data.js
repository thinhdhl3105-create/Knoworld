// v132: danh mục đồ + chuyển đổi dữ liệu nhân vật. Giữ khóa cfg cũ (v92) nên nhân vật đã tạo trước đây mở ra vẫn đúng lựa chọn.
export const DEF_CFG = { name: '', gender: '', height: 1, skin: '#fdd3b3', hair: 'messy', hairColor: '#b4532a', eyes: 'round', eyeColor: '#8b4a2b', blush: true, mouth: 'smile', freckles: false, top: 'overall', topColor: '#f4efe6', bottom: 'jeans', bottomColor: '#4d6fa8', shoeStyle: 'sneaker', shoes: '#6b4a3a', hat: 'none', hatColor: '#e86f6f', scarf: true, scarfColor: '#e9b86a', glasses: false, bag: false, held: '', lantern: false, pet: 'bunny', season: null };
export const CFG_KEYS = Object.keys(DEF_CFG);
export const WEAR_KEYS = ['top', 'topColor', 'bottom', 'bottomColor', 'shoeStyle', 'shoes', 'hat', 'hatColor', 'scarf', 'scarfColor', 'glasses', 'bag', 'held', 'season'];
export const COL = {
  skin: ['#ffe6d2', '#fdd3b3', '#f1ba91', '#d99c70', '#ad7550', '#7b5036'], hairColor: ['#2a1f1d', '#5a3a2b', '#b4532a', '#c2362f', '#ece8f3', '#f2c96b', '#7b6cf0', '#ff9ec7'], eyeColor: ['#2b2140', '#3561c9', '#2e8b57', '#8b4a2b', '#8e4fd0'],
  topColor: ['#f4efe6', '#ffffff', '#f6c8d8', '#ffe08a', '#9fd3c7', '#b7f07e', '#8fb3ff', '#a77bd6', '#c9a27a', '#ff8f6b', '#4f8a5b', '#4b4f6b', '#2a2a33', '#d9534f'], bottomColor: ['#4d6fa8', '#6b8cc4', '#3b3f58', '#2a2a33', '#7a5c45', '#e5d5b8', '#f4efe6', '#a77bd6', '#d9534f', '#4f8a5b'],
  shoes: ['#6b4a3a', '#2f2b3a', '#f2efe9', '#d9534f', '#e3a64f'], hatColor: ['#e86f6f', '#f6c8d8', '#8fb3ff', '#ffe08a', '#9fd3c7', '#f4efe6', '#e5d5b8', '#4b4f6b', '#2f2b3a'], scarfColor: ['#e9b86a', '#e86f6f', '#8fb3ff', '#f6c8d8', '#9fd3c7', '#f4efe6'],
};
// [giá trị, tên, giá Sao nếu cần mở khóa]
export const OPT = {
  height: [[.9, 'Nhỏ xíu'], [1, 'Vừa vặn'], [1.12, 'Cao ráo']],
  hair: [['messy', 'Rối nghịch ngợm'], ['short', 'Ngắn gọn'], ['fluffy', 'Xù như mây'], ['bob', 'Bob tròn'], ['long', 'Dài mượt'], ['twin', 'Buộc hai bên'], ['pony', 'Đuôi ngựa'], ['bun', 'Búi củ hành']],
  eyes: [['round', 'Tròn xoe'], ['smile', 'Cười híp'], ['sleepy', 'Lim dim'], ['sparkle', 'Long lanh'], ['wink', 'Nháy mắt'], ['lashes', 'Mi cong'], ['dot', 'Mắt chấm'], ['cool', 'Ngầu'], ['star', 'Mắt sao'], ['heart', 'Mắt tim']],
  mouth: [['smile', 'Cười mỉm'], ['grin', 'Cười tươi'], ['cat', 'Miệng mèo'], ['tongue', 'Lè lưỡi'], ['o', 'Ngạc nhiên'], ['smirk', 'Nhếch mép'], ['flat', 'Bình thản']],
  hat: [['none', 'Không đội'], ['bucket', 'Mũ bucket'], ['straw', 'Mũ cói'], ['beanie', 'Mũ len'], ['cap', 'Lưỡi trai'], ['bow', 'Nơ to'], ['catears', 'Tai mèo'], ['bunnyears', 'Tai thỏ'], ['flowercrown', 'Vòng hoa'], ['beret', 'Mũ nồi', 15], ['headphones', 'Tai nghe', 15], ['nonla', 'Nón lá', 25], ['crown', 'Vương miện', 30]],
  top: [['overall', 'Sơ mi + yếm'], ['tee', 'Áo thun'], ['shirt', 'Sơ mi + cà vạt'], ['hoodie', 'Hoodie'], ['sweater', 'Áo len'], ['cardigan', 'Cardigan'], ['jacket', 'Bomber'], ['vest', 'Vest'], ['sport', 'Áo thể thao'], ['coat', 'Áo khoác dài'], ['raincoat', 'Áo mưa'], ['dress', 'Đầm liền'], ['aodai', 'Áo dài']],
  bottom: [['pants', 'Quần dài'], ['jeans', 'Quần jean'], ['cargo', 'Túi hộp'], ['shorts', 'Quần short'], ['skirt', 'Váy xòe'], ['pleated', 'Váy xếp ly'], ['longskirt', 'Váy dài']],
  shoeStyle: [['sneaker', 'Sneaker'], ['boot', 'Bốt cổ cao'], ['mary', 'Búp bê'], ['sandal', 'Sandal']],
  acc: [['scarf', 'Khăn len'], ['glasses', 'Kính tròn', 20], ['bag', 'Balo da']],
  held: [['', 'Tay không'], ['lantern', 'Đèn lồng'], ['camera', 'Máy ảnh'], ['boba', 'Trà sữa'], ['book', 'Sách']],
  pet: [['none', 'Không'], ['bunny', 'Thỏ Mây'], ['cat', 'Mèo Cam'], ['chick', 'Gà Bông'], ['fish', 'Cá Sao', 40]],
};
const L0 = { scarf: false, glasses: false, bag: false, held: '', hat: 'none', season: null };
export const LOOKS = [
  ['Ngày đầu tiên', { ...L0, top: 'overall', topColor: '#f4efe6', bottom: 'jeans', bottomColor: '#4d6fa8', scarf: true, scarfColor: '#e9b86a', shoeStyle: 'boot', shoes: '#6b4a3a' }],
  ['Đồng phục', { ...L0, top: 'shirt', topColor: '#f4efe6', bottom: 'pleated', bottomColor: '#3b3f58', scarfColor: '#e86f6f', bag: true, shoeStyle: 'mary', shoes: '#2f2b3a' }],
  ['Đi quay phim', { ...L0, top: 'jacket', topColor: '#4f8a5b', bottom: 'cargo', bottomColor: '#7a5c45', hat: 'bucket', hatColor: '#e5d5b8', held: 'camera', shoeStyle: 'boot', shoes: '#6b4a3a' }],
  ['Dạo phố', { ...L0, top: 'hoodie', topColor: '#f6c8d8', bottom: 'shorts', bottomColor: '#6b8cc4', hat: 'beanie', hatColor: '#8fb3ff', held: 'boba', shoeStyle: 'sneaker', shoes: '#d9534f' }],
  ['Mùa thu', { ...L0, top: 'cardigan', topColor: '#c9a27a', bottom: 'longskirt', bottomColor: '#7a5c45', hat: 'flowercrown', held: 'book', shoeStyle: 'mary', shoes: '#6b4a3a' }],
  ['Thể thao', { ...L0, top: 'sport', topColor: '#8fb3ff', scarfColor: '#f4efe6', bottom: 'shorts', bottomColor: '#2a2a33', hat: 'cap', hatColor: '#f4efe6', shoeStyle: 'sneaker', shoes: '#f2efe9' }],
  ['Dự tiệc', { ...L0, top: 'dress', topColor: '#a77bd6', scarfColor: '#f6c8d8', bottom: 'skirt', hat: 'bow', hatColor: '#f6c8d8', shoeStyle: 'mary', shoes: '#f2efe9' }],
  ['Công sở', { ...L0, top: 'vest', topColor: '#4b4f6b', scarfColor: '#e86f6f', bottom: 'pants', bottomColor: '#2a2a33', shoeStyle: 'mary', shoes: '#2f2b3a' }],
  ['Dã ngoại', { ...L0, top: 'tee', topColor: '#ffe08a', scarfColor: '#e86f6f', bottom: 'shorts', bottomColor: '#4f8a5b', hat: 'straw', hatColor: '#e86f6f', shoeStyle: 'sandal', shoes: '#6b4a3a' }],
  ['Ngày mưa', { ...L0, top: 'raincoat', topColor: '#ffe08a', bottom: 'pants', bottomColor: '#3b3f58', shoeStyle: 'boot', shoes: '#d9534f' }],
];
// v142: giới tính nhân vật ('m' | 'f' | '' = nhân vật cũ chưa chọn). Chỉ xếp món hợp lên trước và đổi bộ gợi ý, mọi món trong tủ vẫn chọn được.
export const GENDERS = [['m', 'Nam'], ['f', 'Nữ']];
const HAIR_G = { m: ['short', 'messy', 'fluffy'], f: ['long', 'bob', 'twin', 'pony', 'bun'] };
const LOOK_M = { // thay một phần của bộ phối cùng số thứ tự trong LOOKS
  1: { bottom: 'pants', shoeStyle: 'sneaker' }, 4: { bottom: 'pants', hat: 'none', shoeStyle: 'boot' }, 6: { top: 'vest', topColor: '#a77bd6', scarfColor: '#f6c8d8', bottom: 'pants', bottomColor: '#3b3f58', hat: 'none', shoeStyle: 'boot', shoes: '#2f2b3a' }, 7: { shoeStyle: 'boot' },
};
const LOOKS_M = LOOKS.map(([n, o], i) => [n, { ...o, ...(LOOK_M[i] || {}) }]);
export const looksOf = (g) => (g === 'm' ? LOOKS_M : LOOKS);
const FEM = { hair: HAIR_G.f, top: ['dress'], bottom: ['skirt', 'pleated', 'longskirt'], hat: ['bow', 'flowercrown'], eyes: ['lashes'], shoeStyle: ['mary'] };
// món gợi ý khi bấm Ngẫu nhiên
export const suits = (g, k, v) => (g === 'm' ? !(FEM[k] || []).includes(v) : g === 'f' && k === 'hair' ? HAIR_G.f.includes(v) : true);
export const sortFor = (g, k, l) => (g && k === 'hair' ? [...l.filter(([v]) => suits(g, k, v)), ...l.filter(([v]) => !suits(g, k, v))] : l);
// đổi giới tính: chỉ thay những món không hợp, giữ màu da, màu tóc, mắt miệng
export function genderPatch(c, g) {
  const o = { gender: g }, to = { hair: 'short', top: 'shirt', bottom: 'pants', hat: 'none', eyes: 'round', shoeStyle: 'sneaker' };
  if (g === 'm') { for (const k in to) if (!suits('m', k, c[k])) o[k] = to[k]; } else if (!suits('f', 'hair', c.hair)) o.hair = 'long';
  return o;
}
export const HAT_COLORED = ['beanie', 'beret', 'cap', 'bucket', 'straw', 'bow', 'catears', 'bunnyears', 'headphones'];

// Đồ theo mùa: mở theo ngày thật (giờ Việt Nam). [tháng, ngày] bắt đầu – kết thúc.
export const SEASON = {
  noel: { t: 'Mũ Noel', d: 'Giáng sinh · 24/12', win: [[[12, 15], [12, 26]]], o: { hat: 'noel' } },
  tet: { t: 'Áo dài đỏ ngày Tết', d: 'Tết Nguyên đán', win: [[[1, 15], [2, 25]]], o: { top: 'aodai', topColor: '#d8262e', scarf: false, hat: 'none' } },
  women: { t: 'Cài tóc hoa hồng', d: '8/3 & 20/10', win: [[[3, 1], [3, 9]], [[10, 15], [10, 21]]], o: { flower: true, hat: 'none' } },
  victory: { t: 'Áo đỏ sao vàng', d: '30/4 – 1/5', win: [[[4, 25], [5, 2]]], o: { top: 'sweater', topColor: '#e53935', star: true } },
  teacher: { t: 'Khăn hoa tri ân', d: 'Nhà giáo Việt Nam · 20/11', win: [[[11, 15], [11, 21]]], o: { scarf: true, scarfColor: '#f6a5c0', flower: true, hat: 'none' } },
};
export function seasonStatus(s, today) {
  const [, m, d] = today.split('-').map(Number), v = m * 100 + d, z = (n) => String(n).padStart(2, '0');
  for (const [[m1, d1], [m2, d2]] of s.win) if (v >= m1 * 100 + d1 && v <= m2 * 100 + d2) return { open: true, label: `Đang mở đến ${z(d2)}/${z(m2)}` };
  const [[m1, d1], [m2, d2]] = s.win[0]; return { open: false, label: `Mở ${z(d1)}/${z(m1)} – ${z(d2)}/${z(m2)}` };
}
export const MISS = [
  { id: 'daily', t: 'Ghé My Characters hôm nay', r: 2, daily: true, ok: () => true },
  { id: 'case1', t: 'Xem 1 case study', r: 5, ok: (p) => p.cases_viewed >= 1, href: '/videos' },
  { id: 'concept5', t: 'Khám phá 5 concept', r: 5, ok: (p) => p.concepts_explored >= 5, prog: (p) => [p.concepts_explored, 5], href: '/knowledge-hub' },
  { id: 'heart1', t: 'Thả tim 1 nội dung', r: 3, ok: (p) => p.hearts_given >= 1, href: '/students' },
  { id: 'ask1', t: 'Đặt 1 câu hỏi ở Discussion', r: 5, ok: (p) => p.questions >= 1, href: '/discussion' },
  { id: 'streak3', t: 'Giữ streak 3 ngày', r: 8, ok: (p) => p.streak.best >= 3, prog: (p) => [Math.min(3, p.streak.current), 3] },
  { id: 'streak7', t: 'Giữ streak 7 ngày', r: 15, ok: (p) => p.streak.best >= 7, prog: (p) => [Math.min(7, p.streak.current), 7] },
];

// cfg cũ (v92–v95) → cfg mới: đèn lồng cũ thành món cầm tay, thiếu gì lấy mặc định
export function normCfg(c) {
  const o = { ...DEF_CFG, ...(c || {}) }; if (c && c.held === undefined) o.held = c.lantern ? 'lantern' : ''; o.lantern = o.held === 'lantern'; if (!o.shoeStyle) o.shoeStyle = 'sneaker';
  ['skin', 'hairColor', 'eyeColor', 'topColor', 'bottomColor', 'shoes', 'hatColor', 'scarfColor'].forEach((k) => { if (!/^#[0-9a-f]{6}$/i.test(o[k])) o[k] = DEF_CFG[k]; }); o.height = +o.height || 1; if (!['m', 'f'].includes(o.gender)) o.gender = ''; o.name = String(o.name || '').slice(0, 24); return o;
}
export const worn = (c, season) => ({ ...c, ...((SEASON[season === undefined ? c.season : season] || {}).o || {}) });
export const randomCfg = () => { const p = (l) => l[Math.floor(Math.random() * l.length)], g = p(['m', 'f']); return { ...DEF_CFG, gender: g, ...p(looksOf(g))[1], hair: p(HAIR_G[g]), hairColor: p(COL.hairColor.slice(0, 4)), skin: p(COL.skin.slice(0, 4)), eyes: p(['round', 'sparkle', 'dot', g === 'f' ? 'lashes' : 'round']), mouth: p(['smile', 'grin', 'cat']) }; };

// Nhân vật 2D cũ (thẻ SVG, game Chùa) vẫn cần: suy ra từ nhân vật 3D để giống nhất có thể
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const near = (h, list) => { const a = rgb(h); return list.map(([, c]) => [c, rgb(c).reduce((s, v, i) => s + (v - a[i]) ** 2, 0)]).sort((x, y) => x[1] - y[1])[0][0]; };
export function toCitizenAvatar(c, base, { SKIN, HAIR }) {
  const boy = c.gender ? c.gender === 'm' : HAIR_G.m.includes(c.hair);
  return { ...base, gender: boy ? 'm' : 'f', hairstyle: { short: 'short', messy: 'messy', fluffy: 'messy', bob: 'bob', twin: 'buns', bun: 'buns', long: 'long', pony: 'long' }[c.hair] || (boy ? 'short' : 'bob'), hair: near(c.hairColor, HAIR), skin: near(c.skin, SKIN), expr: { smile: 'smile', wink: 'wink', sleepy: 'sleepy' }[c.eyes] || 'smile' };
}
// "ngoại hình" v127 của phim tốt nghiệp {hair, long, shirt, skin} → cfg
export function fromOldLook(l) { return l && !l.top ? { ...DEF_CFG, ...LOOKS[0][1], hair: l.long ? 'long' : 'short', hairColor: l.hair || '#2a1f1d', skin: l.skin || DEF_CFG.skin, topColor: l.shirt || '#f4efe6' } : l ? normCfg(l) : null; }
