@echo off
rem HAMMER LINE: starts the finance again from the accounts' opening balances (Dec 2026):
rem every journal operation, custody, transfer, invoice and collection is deleted; the master
rem data and the shipments stay. Takes a database backup first. Run it once.
rem Run update.bat before it (it needs the built API).
setlocal
cd /d "%~dp0.."
echo This deletes EVERY financial operation: the journals, custodies, shipping-line transfers,
echo settlements, invoices, collections, salaries, expenses and transfers.
echo Every cash box, bank and card goes back to its opening balance.
echo The master data and the shipments are kept.
set /p OK=Type YES to go on: 
if /i not "%OK%"=="YES" (
  echo Nothing was changed.
  pause
  exit /b 1
)

docker compose up -d db >nul || goto failed
for /f %%t in ('powershell -NoProfile -Command "Get-Date -Format yyyy-MM-dd_HH-mm-ss"') do set "STAMP=%%t"
if not exist "apps\api\backups" mkdir "apps\api\backups"
set "DUMP=apps\api\backups\hammer_%STAMP%_before_reset_finance.dump"
docker compose exec -T db pg_dump -U hammer --format=custom --no-owner --no-privileges hammer_logistics > "%DUMP%"
if errorlevel 1 goto failed
for %%s in ("%DUMP%") do if %%~zs lss 1000 goto failed
echo Backup saved: %DUMP%
echo.

node tools\reset-finance.js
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
