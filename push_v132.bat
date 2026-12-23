@echo off
cd /d "%~dp0"
git rm -q --ignore-unmatch app/characters/controller.js app/characters/characters.css
git add lib/char3d lib/graduation lib/changelog.js app/characters app/tot-nghiep app/tabs/shell.js app/components/DressUp3D.jsx app/components/VisitorGate.jsx app/components/city/HomeCities.jsx DEPLOY_v132.md push_v132.bat
git commit -m "v132: Nhan vat 3D moi - tu do, dang ky, phim tot nghiep"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
