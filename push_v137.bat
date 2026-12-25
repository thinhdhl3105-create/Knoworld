@echo off
cd /d "%~dp0"
git add app/workstation/controller.js app/workstation/workstation.css lib/workstation/trabai.js lib/changelog.js DEPLOY_v137.md push_v137.bat
git commit -m "v137: Phieu tra bai tung sinh vien"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
