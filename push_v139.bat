@echo off
cd /d "%~dp0"
git add app/workstation/controller.js app/workstation/workstation.css lib/workstation/cotdiem.js lib/changelog.js DEPLOY_v139.md push_v139.bat
git commit -m "v139: Diem moi bai thi chi nam o mot cot"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
