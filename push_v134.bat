@echo off
cd /d "%~dp0"
git add lib/workstation lib/changelog.js app/workstation DEPLOY_v134.md push_v134.bat
git commit -m "v134: Phieu theo lop va Kho Diem theo lop"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
