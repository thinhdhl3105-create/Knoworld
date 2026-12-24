# v136 — Đăng nhập lại cho sinh viên và khách

- Cổng vào có nút **Đã có thẻ cư dân? Đăng nhập lại**: sinh viên nhập MSSV + email, khách nhập họ tên + email.
- Trang `/login` có thêm tab **Sinh viên · Khách**.
- Lấy lại nhân vật, streak, công đức và tiến độ cũ. Ai có nhiều hồ sơ thì vào hồ sơ có nhiều lượt ghé nhất.
- Đăng ký trùng đúng thông tin cũ: vào lại luôn. Trùng MSSV nhưng khác email: gợi ý đăng nhập lại.

Supabase: chạy `supabase/migration_v136_dang_nhap_lai.sql` trước. Deploy: bấm đúp `push_v136.bat`.
