@echo off
cd /d "%~dp0"
git add app/workstation/council.js app/workstation/workstation.css lib/workstation/hoidong.js lib/changelog.js supabase/migration_v140_khoa_sao_luu.sql DEPLOY_v140.md push_v140.bat
git commit -m "v140: Khoa diem va sao luu Phong Hoi Dong"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
echo Nho chay supabase/migration_v140_khoa_sao_luu.sql trong Supabase SQL Editor neu chua chay.
pause
