@echo off
rem HAMMER LINE: brings the clients from the old system, with their opening balances.
rem Put import-clients.sql (sent to you) next to this file, then run it. A database backup
rem is taken first. A client already in the system (same tax number or name) is skipped,
rem so running it twice adds nothing twice.
setlocal
cd /d "%~dp0.."

if not exist "tools\import-clients.sql" (
  echo tools\import-clients.sql is not there. Put the file you were sent in the tools folder.
  pause
  exit /b 1
)

docker compose up -d db >nul || goto failed
for /f %%t in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm-ss"') do set "STAMP=%%t"
if not exist "apps\api\backups" mkdir "apps\api\backups"
set "DUMP=apps\api\backups\hammer_%STAMP%_before_import.dump"
docker compose exec -T db pg_dump -U hammer --format=custom --no-owner --no-privileges hammer_logistics > "%DUMP%"
if errorlevel 1 goto failed
for %%s in ("%DUMP%") do if %%~zs lss 1000 goto failed
echo Backup saved: %DUMP%

docker compose exec -T db psql -U hammer -d hammer_logistics -v ON_ERROR_STOP=1 -q < tools\import-clients.sql
if errorlevel 1 (
  echo.
  echo The import stopped: nothing was added. Send a photo of the message above.
  pause
  exit /b 1
)
echo.
echo Done. Complete each client's mobile, e-mail and operation employee from the clients screen.
pause
exit /b 0

:failed
echo Could not reach the database or take the backup. Nothing was changed.
pause
exit /b 1
