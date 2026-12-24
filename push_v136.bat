@echo off
cd /d "%~dp0"
git add app/components/VisitorGate.jsx app/components/ReturnLogin.jsx app/components/returnLogin.css app/login/page.js lib/returnLogin.js lib/changelog.js supabase/migration_v136_dang_nhap_lai.sql DEPLOY_v136.md push_v136.bat
git commit -m "v136: Dang nhap lai bang MSSV va email"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
pause
