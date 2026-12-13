@echo off
rem Windows notifications for the claim tool's reminders, even after the page is closed.
rem First, in the tool: Settings > Reminders > Windows notifications > Copy settings.
rem Then double-click this file. See windows-reminders.ps1 for what it sets up.
rem -ExecutionPolicy Bypass applies to this one run only; it changes no setting.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows-reminders.ps1"
echo.
pause
