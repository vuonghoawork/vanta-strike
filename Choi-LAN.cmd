@echo off
cd /d "%~dp0"
set "NODE=node.exe"
if exist "%ProgramFiles%\nodejs\node.exe" set "NODE=%ProgramFiles%\nodejs\node.exe"
"%NODE%" LAN.cjs --open
if errorlevel 1 pause
