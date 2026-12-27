@echo off
setlocal EnableExtensions DisableDelayedExpansion
title Parrot Adventure
set "PARROT_NODE=%~dp0runtime\node.exe"
if not exist "%PARROT_NODE%" set "PARROT_NODE=node"
"%PARROT_NODE%" -e "const [major,minor]=process.versions.node.split('.').map(Number); if(major<22||(major===22&&minor<14))process.exit(1); require('node:sqlite')" >nul 2>&1
if errorlevel 1 goto need_node
"%PARROT_NODE%" --no-warnings "%~dp0server\launch.mjs"
if not errorlevel 1 exit /b 0
echo Please extract the entire game folder before launching.
pause
exit /b 1

:need_node
echo This game requires Node.js 22.14 or newer with SQLite support.
echo Install Node.js from https://nodejs.org/ or use the portable game package.
pause
exit /b 1
