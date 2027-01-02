@echo off
cd /d "%~dp0"
git add app/workstation/giaovu.js app/workstation/workstation.css app/diem-danh/page.js app/diem-danh/diemdanh.css app/island/page.js lib/island.js lib/workstation/diemdanh.js lib/workstation/ddlich.js lib/changelog.js supabase/migration_v147_lich_va_hang_loat.sql DEPLOY_v147.md push_v147.bat DEPLOY_v148.md push_v148.bat
git commit -m "v148: Mot phieu xin nghi cho ca lop"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
