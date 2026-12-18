@echo off
cd /d "%~dp0app\server"
set "DB_PATH=%CD%\data\classroom.db"
where node >nul 2>&1
if errorlevel 1 (
 echo Please install Node.js 24 first.
 pause
 exit /b 1
)
echo Opening UniHub on http://localhost:4000
start "" cmd /c "timeout /t 3 >nul & start http://localhost:4000"
node src/index.js
pause
