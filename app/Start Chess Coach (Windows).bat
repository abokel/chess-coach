@echo off
title Chess Coach
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 chess_coach.py
  goto end
)
where python >nul 2>nul
if %errorlevel%==0 (
  python chess_coach.py
  goto end
)
echo Python 3 is not installed.
echo Get it from https://www.python.org/downloads/ and tick "Add python.exe to PATH" during setup.
:end
pause
