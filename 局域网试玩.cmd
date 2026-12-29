@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Parrot Adventure - Private LAN
chcp 65001 >nul
set "PARROT_NODE=%~dp0runtime\node.exe"
if not exist "%PARROT_NODE%" set "PARROT_NODE=node"
"%PARROT_NODE%" -e "const [major,minor]=process.versions.node.split('.').map(Number); if(major<22||(major===22&&minor<14))process.exit(1); require('node:sqlite')" >nul 2>&1
if errorlevel 1 goto need_node
"%PARROT_NODE%" --no-warnings "%~dp0server\lan.mjs"
if not errorlevel 1 exit /b 0
pause
exit /b 1

:need_node
echo Please use the portable game package, or install Node.js 22.14 or newer.
pause
exit /b 1
