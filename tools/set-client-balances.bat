@echo off
rem HAMMER LINE: sets clients' opening balances from tools\client-balances.csv (sent to you).
rem Takes a database backup first. Run update.bat before it (it needs the built API).
setlocal
cd /d "%~dp0.."

if not exist "tools\client-balances.csv" (
  echo tools\client-balances.csv is not there. Put the file you were sent in the tools folder.
  pause
  exit /b 1
)

docker compose up -d db >nul || goto failed
for /f %%t in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm-ss"') do set "STAMP=%%t"
if not exist "apps\api\backups" mkdir "apps\api\backups"
set "DUMP=apps\api\backups\hammer_%STAMP%_before_client_balances.dump"
docker compose exec -T db pg_dump -U hammer --format=custom --no-owner --no-privileges hammer_logistics > "%DUMP%"
if errorlevel 1 goto failed
for %%s in ("%DUMP%") do if %%~zs lss 1000 goto failed
echo Backup saved: %DUMP%
echo.

node tools\set-client-balances.js
if errorlevel 1 (
  echo.
  echo Send a photo of the message above.
  pause
  exit /b 1
)
echo.
pause
exit /b 0

:failed
echo Could not reach the database or take the backup. Nothing was changed.
pause
exit /b 1
