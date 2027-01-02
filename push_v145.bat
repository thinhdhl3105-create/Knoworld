@echo off
cd /d "%~dp0"
git add app/workstation/council.js app/workstation/workstation.css lib/workstation/hoso.js lib/changelog.js DEPLOY_v145.md push_v145.bat
git commit -m "v145: Rubric chi tiet trong phieu diem"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
