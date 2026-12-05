@echo off
rem HAMMER LINE: stops the API, the web app and the link (the database stays in Docker).
rem The watchdog goes first: otherwise it starts the API again a moment later and the next
rem start finds port 3000 taken (EADDRINUSE). It is stopped by its window and by its process
rem (a scheduled or hidden one has no window), then every HAMMER node process.
taskkill /fi "WINDOWTITLE eq HAMMER - WATCHDOG*" /t /f >nul 2>&1
powershell -NoProfile -Command ^
  "Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(powershell|pwsh)\.exe$' -and $_.CommandLine -match 'watchdog\.ps1' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
taskkill /fi "WINDOWTITLE eq HAMMER - *" /t /f >nul 2>&1
powershell -NoProfile -Command ^
  "Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'node.exe' -and $_.CommandLine -match 'dist[\\/]main\.js|apps[\\/]web[\\/]node_modules[\\/]vite' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
for /f "tokens=5" %%p in ('netstat -ano ^| findstr /r /c:":3000 .*LISTENING" /c:":4173 .*LISTENING"') do taskkill /pid %%p /t /f >nul 2>&1
echo HAMMER LINE stopped.
timeout /t 3 >nul
