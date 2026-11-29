# DEPLOY v75 — Creative City

## Xưởng Vẽ: sửa lỗi "bấm vẽ không ra nét"
- Nguyên nhân: mỗi lần chuyển giữa khung toàn màn hình và khung thường, khung vẽ bị tạo lại thành
  canvas trống chưa khởi tạo -> vẽ không hiện nét, phải thoát ra vào lại mới vẽ được.
- Sửa: khung vẽ giữ nguyên khi bật/tắt toàn màn hình (không mất cả nét đã vẽ), thêm chốt chặn tự khởi tạo lại nếu cần.
- Đã thử tự động: Đề chung (toàn màn hình → thu nhỏ → mở lại) và Vẽ tiếp 30s (khung thường → toàn màn hình),
  trên điện thoại ngang, điện thoại dọc và máy tính: lần nào cũng vẽ ra nét.

## Phòng Tiên Đoán: chỉ còn ảnh thật
- Xoá hẳn các câu dùng hình minh hoạ tự vẽ (SQL bên dưới), bỏ luôn phần vẽ minh hoạ trong code.
- Thêm câu mới bắt buộc có ảnh thật (tải lên hoặc dán link).

## Supabase (BẮT BUỘC, 1 lần)
SQL Editor → dán toàn bộ `supabase/migration_v75_creative_real_photos_only.sql` → Run.

## Deploy
Bấm đúp `push_v75.bat`.
