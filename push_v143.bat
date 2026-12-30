@echo off
cd /d "%~dp0"
git add app/workstation/council.js app/workstation/kholop.js app/workstation/workstation.css lib/workstation/diemlop.js lib/changelog.js DEPLOY_v143.md push_v143.bat
git commit -m "v143: Cong diem, van giu diem thuc te"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
