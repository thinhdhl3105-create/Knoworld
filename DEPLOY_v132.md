# v132 — Nhân vật 3D mới (đăng ký · My Characters · phim tốt nghiệp)

- **Một nhân vật dùng chung** (`lib/char3d/`): có tay chân, tóc, vải; luôn cử động, mỗi món đồ có một phản ứng khi thay.
- **Đăng ký:** điền form xong mới tạo nhân vật (toàn màn hình, bỏ qua được). Ảnh nhân vật hiện trên thẻ cư dân. Người cũ chưa có nhân vật cũng dùng màn hình này.
- **My Characters:** căn phòng ấm thay Đồi Sao. Giữ lựa chọn cũ, Sao, nhiệm vụ, đồ mùa, bạn nhỏ, chụp thẻ. 3 bộ đã lưu trước đây chuyển vào "Bộ yêu thích".
- **Phim tốt nghiệp:** tạo nhân vật trước khi vào trường; toàn bộ cảnh dựng lại. Lời thoại, thứ tự và thời lượng giữ nguyên.
- Máy chậm: phim tự bỏ mờ nền, sau đó giảm độ nét.

Supabase: **không cần chạy gì thêm** (dùng lại hàm của v92 và v127, v128).
Deploy: bấm đúp `push_v132.bat`.

Kiểm tra sau deploy: `/characters` · `/tot-nghiep?demo=1` · mở cửa sổ ẩn danh để thử đăng ký.
