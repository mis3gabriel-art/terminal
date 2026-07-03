@echo off
title MACRO/TERMINAL
cd /d "%~dp0"
set FRED_API_KEY=75577c663d7b6c0ae6e9bf1db202b68b
echo Starting MACRO/TERMINAL ... your browser will open in a moment.
echo (Keep this window open while using the terminal. Close it to stop.)
start /b cmd /c "timeout /t 2 >nul & start http://localhost:3000"
node server.js
echo.
echo The server stopped. If there is an error above, take a screenshot of it.
pause
