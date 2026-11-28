@echo off
rem HAMMER LINE: starts the work data over (see reset-data.sql for what stays).
rem Takes a database backup first. Close the system before running it.
setlocal
cd /d "%~dp0.."

netstat -ano | findstr /r /c:":3000 .*LISTENING" >nul
if not errorlevel 1 (
  echo The system is still running. Close the HAMMER windows ^(or run stop.bat^), then run this again.
  pause
  exit /b 1
)

echo ================================================================
echo   This deletes the shipments, every financial operation, the journal,
echo   the invoices, the fixed assets and the closings, and puts the cash
echo   boxes and banks at zero. It cannot be undone (a backup is kept).
echo.
echo   Kept: users, employees, clients and factories, clearers, internal
echo   parties, the accounts themselves, the lists and the settings.
echo ================================================================
set /p OK=Type RESET to go on: 
set "OK=%OK: =%"
if /i not "%OK%"=="RESET" (
  echo Nothing was changed.
  pause
  exit /b 1
)

docker compose up -d db >nul || goto failed
for /f %%t in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm-ss"') do set "STAMP=%%t"
if not exist "apps\api\backups" mkdir "apps\api\backups"
set "DUMP=apps\api\backups\hammer_%STAMP%_before_reset.dump"
docker compose exec -T db pg_dump -U hammer --format=custom --no-owner --no-privileges hammer_logistics > "%DUMP%"
if errorlevel 1 goto failed
for %%s in ("%DUMP%") do if %%~zs lss 1000 goto failed
echo Backup saved: %DUMP%

docker compose exec -T db psql -U hammer -d hammer_logistics -q < tools\reset-data.sql
if errorlevel 1 (
  echo Nothing was changed.
  pause
  exit /b 1
)
echo.
echo Done. Start the system with start.bat.
pause
exit /b 0

:failed
echo Could not reach the database or take the backup. Nothing was changed.
pause
exit /b 1
