@echo off
cd /d "%~dp0"
git add public/student-cases supabase/migration_v138_student_cases.sql DEPLOY_v138.md push_v138.bat
git commit -m "v138: Them 7 student case study"
git push origin HEAD
echo.
echo Xong. Vercel se tu build trong 1-2 phut.
echo Sau do chay supabase/migration_v138_student_cases.sql trong Supabase SQL Editor.
pause
