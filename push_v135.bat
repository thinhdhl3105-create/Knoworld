@echo off
cd /d "%~dp0"
git add lib/workstation lib/changelog.js app/workstation DEPLOY_v135.md push_v135.bat
git commit -m "v135: Chuyen sinh vien thi ghep ca ve dung lop"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
