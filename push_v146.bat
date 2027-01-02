@echo off
cd /d "%~dp0"
git add app/workstation/giaovu.js app/workstation/council.js app/workstation/controller.js app/workstation/workstation.css app/diem-danh/page.js app/diem-danh/diemdanh.css lib/workstation/diemdanh.js lib/changelog.js supabase/migration_v146_tu_dien_va_nhom.sql DEPLOY_v146.md push_v146.bat
git commit -m "v146: Xoa lop, tu dien ten bang QR, dang ky nhom"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
