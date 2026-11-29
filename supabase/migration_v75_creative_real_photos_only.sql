-- =====================================================================
-- v75 · Creative City — Phòng Tiên Đoán chỉ dùng ẢNH THẬT
--   Xoá hẳn các câu hỏi dùng hình minh hoạ tự vẽ (không có ảnh thật: image_path trống).
--   Các câu ảnh thật (Wikimedia hoặc ảnh thầy tải lên) giữ nguyên.
--   cc_answers.q_id tự về null (on delete set null) nên điểm cũ của học sinh không mất.
-- Chạy 1 lần trong Supabase → SQL Editor. Chạy lại cũng không sao.
-- =====================================================================
delete from public.cc_questions
 where coalesce(btrim(image_path), '') = '';

-- kiểm tra: còn bao nhiêu câu ảnh thật
select count(*) filter (where active) as cau_dang_bat, count(*) as tong_cau from public.cc_questions;
