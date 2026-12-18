@echo off
cd /d "%~dp0app"
if not exist "client\node_modules" call npm run setup
echo Starting UniHub BUKC... the site opens at http://localhost:4000 (press Ctrl+C here to stop)
start "" cmd /c "timeout /t 6 >nul & start http://localhost:4000"
call npm start
pause
