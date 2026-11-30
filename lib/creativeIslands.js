// ---------------------------------------------------------------------------
// v80: 3 KHU MỚI CỦA CREATIVE CITY
//   • Đảo Chơi Chữ (words)  — nối ca dao tục ngữ theo ý mình + nối từ cả lớp (và luyện riêng với Lumi)
//   • Tầng Thí Nghiệm (lab) — basement B3: đề phỏng vấn nhân sự creative, đếm giờ, chấm 4 tiêu chí
//   • Đảo Phỏng Vấn (survey) — phiếu khảo sát khách hàng kiểu Google Form, mỗi lớp/phòng = 1 phiếu, có QR riêng
// Khách đi qua RPC cc_wp_* / cc_lab_* / cc_form_* (SECURITY DEFINER); màn chiếu (admin) đọc/sửa bảng trực tiếp.
// ---------------------------------------------------------------------------
import { supabase, isSupabaseConfigured } from './supabaseClient';

const need = () => { if (!isSupabaseConfigured || !supabase) throw new Error('Supabase chưa được cấu hình.'); };
async function rpc(fn, args) { need(); const { data, error } = await supabase.rpc(fn, args); if (error) throw error; return data; }
async function q(p) { need(); const { data, error } = await p; if (error) throw error; return data; }

/* ============================ Đảo Chơi Chữ ============================ */
// Vế đầu (a) cho cả lớp nối tiếp; vế gốc (b) chỉ hiện khi thầy bấm "Hiện câu gốc".
export const WP_CADAO = [
  { k: 'Ca dao', a: 'Công cha như núi Thái Sơn,', b: 'Nghĩa mẹ như nước trong nguồn chảy ra.' },
  { k: 'Tục ngữ', a: 'Có công mài sắt,', b: 'có ngày nên kim.' },
  { k: 'Tục ngữ', a: 'Gần mực thì đen,', b: 'gần đèn thì rạng.' },
  { k: 'Ca dao', a: 'Một cây làm chẳng nên non,', b: 'Ba cây chụm lại nên hòn núi cao.' },
  { k: 'Tục ngữ', a: 'Đi một ngày đàng,', b: 'học một sàng khôn.' },
  { k: 'Ca dao', a: 'Bầu ơi thương lấy bí cùng,', b: 'Tuy rằng khác giống nhưng chung một giàn.' },
  { k: 'Tục ngữ', a: 'Uống nước', b: 'nhớ nguồn.' },
  { k: 'Tục ngữ', a: 'Tốt gỗ hơn', b: 'tốt nước sơn.' },
  { k: 'Tục ngữ', a: 'Ăn quả', b: 'nhớ kẻ trồng cây.' },
  { k: 'Thành ngữ', a: 'Ếch ngồi', b: 'đáy giếng.' },
  { k: 'Ca dao', a: 'Nhiễu điều phủ lấy giá gương,', b: 'Người trong một nước phải thương nhau cùng.' },
  { k: 'Tục ngữ', a: 'Học thầy không tày', b: 'học bạn.' },
  { k: 'Tục ngữ', a: 'Không thầy', b: 'đố mày làm nên.' },
  { k: 'Ca dao', a: 'Lời nói chẳng mất tiền mua,', b: 'Lựa lời mà nói cho vừa lòng nhau.' },
  { k: 'Ca dao', a: 'Ai ơi bưng bát cơm đầy,', b: 'Dẻo thơm một hạt, đắng cay muôn phần.' },
  { k: 'Tục ngữ', a: 'Có chí', b: 'thì nên.' },
  { k: 'Ca dao', a: 'Muốn sang thì bắc cầu kiều,', b: 'Muốn con hay chữ thì yêu lấy thầy.' },
  { k: 'Tục ngữ', a: 'Cái khó', b: 'ló cái khôn.' },
  { k: 'Tục ngữ', a: 'Nước chảy', b: 'đá mòn.' },
  { k: 'Tục ngữ', a: 'Trăm hay không bằng', b: 'tay quen.' },
  { k: 'Tục ngữ', a: 'Một con ngựa đau,', b: 'cả tàu bỏ cỏ.' },
  { k: 'Tục ngữ', a: 'Lá lành', b: 'đùm lá rách.' },
  { k: 'Tục ngữ', a: 'Ăn cây nào', b: 'rào cây ấy.' },
  { k: 'Tục ngữ', a: 'Thương người như thể', b: 'thương thân.' },
];

// Từ điển nhỏ cho Lumi (luyện riêng) + đánh dấu "từ lạ" trên chuỗi cả lớp.
const DICT = 'học sinh|sinh viên|viên chức|chức năng|năng lượng|lượng giác|giác quan|quan tâm|tâm hồn|hồn nhiên|nhiên liệu|liệu pháp|pháp luật|luật sư|sư tử|tử tế|tế bào|bào chữa|chữa cháy|cháy nắng|nắng mai|mai mối|mối tình|tình yêu|yêu thương|thương hiệu|hiệu quả|quả cam|cam kết|kết bạn|bạn bè|phái đẹp|đẹp trai|trai tráng|tráng miệng|sáng tạo|tạo hình|hình ảnh|ảnh hưởng|hưởng thụ|thụ động|động vật|vật lý|lý do|do dự|dự báo|báo chí|chí khí|khí hậu|hậu quả|quả bóng|bóng đá|bóng đèn|đèn đỏ|đỏ mặt|mặt trời|trời mưa|mưa rào|rào cản|cản trở|trở về|về nhà|nhà cửa|cửa sổ|sổ tay|tay chân|chân thành|thành phố|phố cổ|cổ tích|tích cực|cực kỳ|kỳ lạ|lạ lùng|lùng sục|sục sôi|sôi nổi|nổi tiếng|tiếng nói|nói dối|dối trá|trá hình|hình thức|thức ăn|ăn uống|uống nước|nước mắm|mắm tôm|tôm hùm|con mèo|mèo con|con người|người yêu|yêu đời|đời sống|sống động|động lực|lực sĩ|sĩ quan|quan sát|sát thủ|thủ đô|đô thị|thị trường|trường học|học hành|hành động|cà phê|phê bình|bình minh|minh họa|họa sĩ|sĩ diện|diện mạo|mạo hiểm|hiểm họa|ý tưởng|tưởng tượng|tượng đài|truyền thông|thông minh|minh bạch|bạch tuộc|màu sắc|sắc đẹp|đẹp lòng|lòng tin|tin tưởng|quảng cáo|cáo già|già nua|khách hàng|hàng hóa|hóa học|nghệ thuật|thuật ngữ|ngữ pháp|pháp sư|giấc mơ|mơ mộng|mộng mơ|mơ ước|ước mơ|bánh mì|mì gói|gói quà|quà tặng|tặng phẩm|phẩm chất|chất lượng|lượng tử|tử vi|vi khuẩn|sân khấu|bạn đời|đời thường|thường xuyên|xuyên suốt|suốt đời|nhà hàng|hàng xóm|xóm làng|làng quê|quê hương|hương vị|vị trí|trí tuệ|tình bạn|bè bạn|mặt nạ|học trò|trò chơi|chơi vơi|vơi đầy|đầy đủ|đủ đầy|tin nhắn|nhắn tin|tin học|cửa hàng|năng động|tạo dáng|dáng vẻ|vẻ đẹp|đẹp đôi|đôi mắt|mắt kính|kính trọng|trọng tâm|tâm lý|lý tưởng|hoa hồng|hồng hào|hào hứng|hứng thú|thú vị|vị giác|giác ngộ|ngộ nghĩnh|nghĩnh ngãng|sách vở|vở kịch|kịch bản|bản đồ|đồ chơi|chơi đùa|đùa giỡn|xe đạp|đạp xe|xe buýt|nghỉ ngơi|ngơi nghỉ|nghỉ hè|hè phố|phố phường|phường xã|xã hội|hội họa|hội thảo|thảo luận|luận văn|văn hóa|hóa đơn|đơn giản|giản dị|dị thường|trường thi|thi đua|đua xe|xe máy|máy bay|bay bổng|bổng lộc|lộc non|non nước|nước ngọt|ngọt ngào|ngào ngạt|bông hoa|hoa quả|quả thật|thật thà|thà rằng|rằng thì|thì giờ|giờ giấc|giấc ngủ|ngủ ngon|ngon lành|lành mạnh|mạnh mẽ|mẽ ngoài|ngoài trời|trời đất|đất nước|nước mắt|mắt xích|xích lô|lô gô|gô tích|mùa xuân|xuân sắc|sắc màu|màu mè|mè đen|đen tối|tối tăm|tăm tối|tối ưu|ưu điểm|điểm danh|danh sách|sách báo|báo cáo|cáo phó|phó mát';
export const normWord = (s) => String(s || '').normalize('NFC').toLowerCase().trim().replace(/\s+/g, ' ');
export const WP_DICT = DICT.split('|').map(normWord);
export const WP_DSET = new Set(WP_DICT);
export const WP_BY_FIRST = WP_DICT.reduce((m, w) => { const f = w.split(' ')[0]; (m[f] = m[f] || []).push(w); return m; }, {});
export const WP_STARTS = ['sáng tạo', 'quảng cáo', 'thành phố', 'ý tưởng', 'học sinh', 'truyền thông', 'cà phê', 'màu sắc', 'bánh mì', 'trường học'];
export const lastSyl = (w) => normWord(w).split(' ').pop();

/* ============================ Tầng Thí Nghiệm ============================ */
// [nhóm, đề, ràng buộc (tuỳ chọn)]
export const LAB_TESTS = [
  ['Hóa thân', 'Bạn là một công tắc đèn. Có người sắp tắt bạn mãi mãi. Hãy thuyết phục họ giữ bạn lại.', 'Không được nói “vì tôi có ích”.'],
  ['Hóa thân', 'Bạn là chiếc ô bị bỏ quên ở quán cà phê. Viết tin nhắn gửi chủ cũ.', 'Tin nhắn phải khiến họ quay lại trong hôm nay.'],
  ['Hóa thân', 'Bạn là cục tẩy cuối cùng trên Trái Đất. Bạn chọn xóa thứ gì, và vì sao sau đó bạn hối hận?', ''],
  ['Hóa thân', 'Bạn là đèn giao thông ở ngã tư đông nhất thành phố. Bạn đặt ra luật đổi màu mới nào?', 'Luật phải khiến người ta vui hơn khi chờ.'],
  ['Hóa thân', 'Bạn là cái nút “Bỏ qua quảng cáo”. Kể một ngày làm việc của bạn.', ''],
  ['Tình huống', 'Bạn đang kẹt đèn đỏ 90 giây. Mô tả những gì bạn thấy, rồi biến một thứ trong đó thành ý tưởng kinh doanh.', 'Ít nhất 3 ý trong 90 giây.'],
  ['Tình huống', 'Thang máy kẹt giữa tầng 7 và 8 với một người lạ trong 10 phút. Biến nó thành trải nghiệm cả hai nhớ mãi.', ''],
  ['Tình huống', 'Cả thành phố mất điện một đêm. Một thương hiệu nước giải khát nên làm gì?', 'Không dùng mạng xã hội.'],
  ['Tình huống', 'Bạn có 0 đồng và 24 giờ để cả trường biết tên mình. Kế hoạch là gì?', 'Không được làm gì vi phạm nội quy.'],
  ['Tình huống', 'Khách vào cửa hàng của bạn, nhìn 5 giây rồi bỏ đi. Đoán 5 lý do và sửa từng cái.', ''],
  ['Công dụng lạ', 'Kể 10 công dụng của đôi dép tổ ong, trừ việc mang vào chân.', 'Đếm số ý: bài này đo độ trôi chảy.'],
  ['Công dụng lạ', 'Một chiếc ghế chỉ có 3 chân. Bán nó cho ai, với giá bao nhiêu, bằng câu nào?', ''],
  ['Công dụng lạ', 'Bạn được tặng 1.000 cái nắp chai. Làm gì để kiếm được tiền hoặc tạo được tiếng vang?', ''],
  ['Ghép ngẫu nhiên', 'Ghép “bánh mì” với “vệ tinh”: thiết kế một sản phẩm hoặc dịch vụ.', 'Đặt tên và viết slogan.'],
  ['Ghép ngẫu nhiên', 'Ghép “chợ nổi” với “trí tuệ nhân tạo”: ý tưởng gì cho du lịch miền Tây?', ''],
  ['Ghép ngẫu nhiên', 'Ghép “mùa mưa” với “thời trang”: một bộ sưu tập hoặc chiến dịch.', ''],
  ['Đảo ngược', 'Làm sao để một quán cà phê bị ghét nhất khu phố? Liệt kê, rồi lật ngược thành ý tưởng hay.', 'Ít nhất 5 ý tệ trước.'],
  ['Đảo ngược', 'Thiết kế quảng cáo khiến người ta KHÔNG muốn mua điện thoại mới. Ai sẽ trả tiền cho quảng cáo đó?', ''],
  ['Giác quan', 'Nếu thứ Hai có mùi, nó mùi gì? Dùng mùi đó để bán sản phẩm nào?', ''],
  ['Giác quan', 'Mô tả màu xanh lá cho một người chưa từng nhìn thấy màu.', 'Không dùng từ “cây” hay “lá”.'],
  ['Giải thích', 'Giải thích TikTok cho bà nội năm 1965 qua một lá thư tay.', ''],
  ['Giải thích', 'Hà Nội và Sài Gòn là hai người bạn cùng phòng. Họ cãi nhau vì chuyện gì?', 'Viết thành đoạn hội thoại 4 câu.'],
  ['Viết ngắn', 'Viết review 1 sao cho mặt trời.', 'Hài nhưng có lý.'],
  ['Viết ngắn', 'Viết slogan cho một bệnh viện dành cho đồ vật bị hỏng.', 'Tối đa 8 chữ.'],
  ['Viết ngắn', 'Tóm tắt cuộc đời bạn thành 6 chữ, rồi biến nó thành tên một thương hiệu.', ''],
];
export const LAB_CATS = [...new Set(LAB_TESTS.map((t) => t[0]))];
export const LAB_RUBRIC = [
  ['Độ trôi chảy', 'Nghĩ ra được bao nhiêu ý'],
  ['Độ linh hoạt', 'Các ý có đi theo nhiều hướng khác nhau không'],
  ['Độ độc đáo', 'Có ý nào người khác khó nghĩ ra'],
  ['Độ chi tiết', 'Phát triển ý thành thứ dùng được'],
];
export const LAB_TIMES = [[60, '60 giây'], [90, '90 giây'], [180, '3 phút'], [300, '5 phút']];

/* ============================ Đảo Phỏng Vấn ============================ */
export const SV_TYPES = { text: 'Trả lời ngắn', long: 'Đoạn văn', choice: 'Trắc nghiệm', multi: 'Chọn nhiều', scale: 'Thang 1–5' };
export const svId = () => Math.random().toString(36).slice(2, 9);
const Q = (t, type, opts) => ({ id: svId(), t, type, ...(opts ? { opts } : {}) });
export const SV_TEMPLATES = [
  { id: 'cx', name: 'Trải nghiệm khách hàng', sub: 'Sau khi mua hoặc dùng dịch vụ', make: () => ({
    title: 'Bạn thấy trải nghiệm hôm nay thế nào?', desc: 'Mất khoảng 2 phút. Câu trả lời giúp chúng tôi phục vụ bạn tốt hơn.',
    qs: [Q('Bạn biết đến chúng tôi qua đâu?', 'choice', ['TikTok', 'Facebook', 'Bạn bè giới thiệu', 'Đi ngang qua', 'Khác']),
      Q('Mức độ hài lòng chung', 'scale'),
      Q('Bạn có giới thiệu cho bạn bè không? (1 = chắc chắn không, 5 = chắc chắn có)', 'scale'),
      Q('Điều bạn thích nhất là gì?', 'text'),
      Q('Nếu được thay đổi một điều, bạn sẽ đổi gì?', 'long')] }) },
  { id: 'need', name: 'Khám phá nhu cầu', sub: 'Trước khi làm sản phẩm mới', make: () => ({
    title: 'Kể cho chúng tôi về thói quen của bạn', desc: 'Không có câu trả lời đúng hay sai.',
    qs: [Q('Bạn là…', 'choice', ['Học sinh', 'Sinh viên', 'Người đi làm', 'Khác']),
      Q('Lần gần nhất bạn gặp vấn đề này là khi nào? Chuyện gì đã xảy ra?', 'long'),
      Q('Hiện bạn giải quyết nó bằng cách nào?', 'text'),
      Q('Vấn đề này phiền bạn đến mức nào?', 'scale'),
      Q('Bạn sẵn sàng thử giải pháp mới qua kênh nào?', 'multi', ['Ứng dụng', 'Website', 'Cửa hàng', 'Mạng xã hội'])] }) },
  { id: 'event', name: 'Phản hồi sau sự kiện', sub: 'Workshop, lớp demo, hội thảo', make: () => ({
    title: 'Cảm nhận của bạn về buổi hôm nay', desc: 'Bạn có thể bỏ trống tên.',
    qs: [Q('Tên (không bắt buộc)', 'text'),
      Q('Phần bạn thích nhất', 'choice', ['Phòng Tiên Đoán', 'Xưởng Vẽ', 'Đảo Câu Hỏi', 'Đảo Chơi Chữ', 'Tầng Thí Nghiệm']),
      Q('Buổi học có giúp bạn hiểu ngành Truyền thông đa phương tiện hơn không?', 'scale'),
      Q('Bạn muốn hỏi gì thêm?', 'long')] }) },
  { id: 'brand', name: 'Nhận diện thương hiệu', sub: 'Phỏng vấn nhanh ngoài đường', make: () => ({
    title: 'Khảo sát nhanh 1 phút', desc: 'Cảm ơn bạn đã dành thời gian!',
    qs: [Q('Khi nghĩ đến thương hiệu này, 3 từ đầu tiên bạn nghĩ tới là gì?', 'text'),
      Q('Bạn đã từng mua sản phẩm của thương hiệu chưa?', 'choice', ['Thường xuyên', 'Thỉnh thoảng', 'Một lần', 'Chưa bao giờ']),
      Q('Bạn thấy quảng cáo của thương hiệu ở đâu?', 'multi', ['TikTok', 'YouTube', 'Facebook', 'Biển quảng cáo', 'Trong cửa hàng', 'Chưa thấy']),
      Q('Mức độ yêu thích thương hiệu', 'scale'),
      Q('Thương hiệu nên làm gì để bạn thích hơn?', 'long')] }) },
];
export const svBlank = () => ({ title: 'Phiếu khảo sát mới', desc: '', qs: [Q('Câu hỏi đầu tiên', 'text')] });

/* ---------------- khách (điện thoại) ---------------- */
export const wpState = (room, token) => rpc('cc_wp_state', { p_room: room, p_token: token || null });
export const wpLine = (room, token, body) => rpc('cc_wp_line', { p_room: room, p_token: token, p_body: body });
export const wpHeart = (room, token, id) => rpc('cc_wp_heart', { p_room: room, p_token: token, p_line: id });
export const wpWord = (room, token, word) => rpc('cc_wp_word', { p_room: room, p_token: token, p_word: normWord(word) });
export const labState = (room, token) => rpc('cc_lab_state', { p_room: room, p_token: token || null });
export const labAnswer = (room, token, body) => rpc('cc_lab_answer', { p_room: room, p_token: token, p_body: body });
export const formGet = (room) => rpc('cc_form_get', { p_room: room });
export const formSubmit = (room, token, answers) => rpc('cc_form_submit', { p_room: room, p_token: token, p_answers: answers });

export const ISL_ERRORS = {
  two_syllables: 'Từ phải có đúng 2 tiếng, VD: “sáng tạo”.',
  wrong_start: 'Từ phải bắt đầu bằng tiếng cuối của từ trước.',
  word_used: 'Từ này cả lớp dùng rồi.',
  not_your_turn: 'Em vừa nối rồi, nhường bạn khác một lượt nhé.',
  chain_over: 'Hết giờ, chuỗi đã đứt. Chờ thầy mở ván mới nhé.',
  chain_not_started: 'Thầy chưa mở ván nối từ.',
  own_line: 'Không tự thả tim cho câu của mình được.',
  no_form: 'Phiếu khảo sát chưa sẵn sàng.',
  bad_answers: 'Câu trả lời không hợp lệ.',
  closed: 'Phiếu đang tạm đóng.',
};

/* ---------------- admin (màn chiếu) ---------------- */
// Đảo Chơi Chữ
export const adminWpLines = (code) => q(supabase.from('cc_wp_lines').select('id,round,author,first,body,hearts,created_at').eq('room', code).order('created_at', { ascending: true }).limit(3000));
export const adminWpDelLine = (id) => q(supabase.from('cc_wp_lines').delete().eq('id', id));
export const adminWpChainAll = (code) => q(supabase.from('cc_wp_chain').select('round,author,word,created_at').eq('room', code).order('created_at', { ascending: true }).limit(5000));
export async function adminWpNewChain(code, nextRound, startWord) {
  await q(supabase.from('cc_rooms').update({ wp_mode: 'chain', wp_chain_round: nextRound }).eq('code', code));
  await q(supabase.from('cc_wp_chain').insert({ room: code, round: nextRound, author: 'Thầy', word: normWord(startWord) }));
}
// Tầng Thí Nghiệm
export const adminLabAnswers = (code) => q(supabase.from('cc_lab_answers').select('*').eq('room', code).order('created_at', { ascending: true }).limit(3000));
export const adminLabStart = (code, seconds) => q(supabase.rpc('cc_admin_lab_start', { p_room: code, p_seconds: seconds }));
export async function adminLabScore(row) {
  if (row.id) return q(supabase.from('cc_lab_answers').update({ scores: row.scores, note: row.note ?? '' }).eq('id', row.id).select().single());
  return q(supabase.from('cc_lab_answers').insert({ room: row.room, round: row.round, player_id: row.player_id, author: row.author, prompt: row.prompt, body: '', scores: row.scores, note: row.note ?? '' }).select().single());
}
// Đảo Phỏng Vấn
export const adminFormResponses = (code) => q(supabase.from('cc_form_responses').select('id,answers,created_at').eq('room', code).order('created_at', { ascending: true }).limit(5000));
export const adminFormClear = (code) => q(supabase.from('cc_form_responses').delete().eq('room', code));
export const adminFormDel = (id) => q(supabase.from('cc_form_responses').delete().eq('id', id));

// chuẩn hoá câu trả lời một ô (để tóm tắt + xuất Excel)
export function svCell(q0, v) {
  if (v == null || v === '') return '';
  if (Array.isArray(v)) return v.join('; ');
  return String(v);
}
