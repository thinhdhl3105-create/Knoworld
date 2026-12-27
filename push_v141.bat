@echo off
cd /d "%~dp0"
git add app/workstation/council.js app/workstation/controller.js app/workstation/kholop.js app/workstation/workstation.css lib/workstation/diemlop.js lib/changelog.js DEPLOY_v141.md push_v141.bat
git commit -m "v141: Kho Diem co diem Hoi Dong, nhap cot diem bang Excel"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
