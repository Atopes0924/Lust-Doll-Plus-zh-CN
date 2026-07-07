@echo off
setlocal EnableExtensions
cd /d "%~dp0"

set "CMD=%~1"
if not defined CMD goto err_no_cmd
shift

set "NODE_CMD="
if exist "tools\node\node.exe" set "NODE_CMD=tools\node\node.exe"
if not defined NODE_CMD where node >nul 2>nul && set "NODE_CMD=node"
if not defined NODE_CMD if exist "%ProgramFiles%\nodejs\node.exe" set "NODE_CMD=%ProgramFiles%\nodejs\node.exe"
if not defined NODE_CMD if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "NODE_CMD=%ProgramFiles(x86)%\nodejs\node.exe"
if not defined NODE_CMD if exist "%LocalAppData%\Programs\node\node.exe" set "NODE_CMD=%LocalAppData%\Programs\node\node.exe"

if not defined NODE_CMD goto err_no_node
if not exist "js\%CMD%.js" goto err_unknown

"%NODE_CMD%" "js\%CMD%.js" %*
set "EXIT_CODE=%ERRORLEVEL%"
goto finish

:err_no_cmd
echo.
echo [ERROR] Missing command. Usage: _bootstrap.bat apply
echo.
pause
exit /b 1

:err_no_node
echo.
echo [ERROR] Node.js not found.
echo.
echo This pack should include: tools\node\node.exe
echo Or install Node.js from https://nodejs.org
echo.
pause
exit /b 1

:err_unknown
echo.
echo [ERROR] Unknown command: %CMD%
echo Missing file: js\%CMD%.js
echo.
pause
exit /b 1

:finish
if not "%EXIT_CODE%"=="0" (
  echo.
  echo [FAILED] exit code %EXIT_CODE%
)
echo.
pause
exit /b %EXIT_CODE%
