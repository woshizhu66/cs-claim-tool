@echo off
rem Refresh the UCD term dates (writes ucd-live.js). Double-click to run.
rem -ExecutionPolicy Bypass applies to this one run only; it changes no setting.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0update-ucd.ps1"
echo.
pause
