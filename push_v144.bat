@echo off
cd /d "%~dp0"
git add app/workstation/controller.js app/workstation/council.js app/workstation/workstation.css lib/workstation/diemdanh.js lib/workstation/store.js lib/workstation/trabai.js lib/workstation/hoso.js lib/changelog.js DEPLOY_v144.md push_v144.bat
git commit -m "v144: Xuat ho so day du cua sinh vien"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
