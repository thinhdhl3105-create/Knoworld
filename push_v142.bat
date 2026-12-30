@echo off
cd /d "%~dp0"
git add lib/char3d/data.js lib/char3d/character.js lib/char3d/dressup.js lib/char3d/dressupMarkup.js lib/char3d/dressup.css lib/graduation/sets.js app/tot-nghiep/page.js lib/changelog.js DEPLOY_v142.md push_v142.bat
git commit -m "v142: Chon gioi tinh nhan vat"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
