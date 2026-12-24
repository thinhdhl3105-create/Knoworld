@echo off
cd /d "%~dp0"
git add lib/workstation/stt.js lib/changelog.js app/workstation DEPLOY_v133.md push_v133.bat
git commit -m "v133: Do dung STT sinh vien khi cham trac nghiem"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
