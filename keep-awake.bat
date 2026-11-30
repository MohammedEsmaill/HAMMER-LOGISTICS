@echo off
rem HAMMER LINE: this computer is the company's server, so it stays awake while it is on
rem the charger: no sleep, no hibernation, and closing the lid does nothing. The screen
rem still turns off after 10 minutes. On battery, Windows keeps its own settings.
rem Run it once; it asks for administrator rights.
net session >nul 2>&1
if errorlevel 1 (
  echo Asking for administrator rights...
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change monitor-timeout-ac 10
rem the lid on the charger: do nothing
powercfg /setacvalueindex SCHEME_CURRENT SUB_BUTTONS LIDACTION 0
powercfg /setactive SCHEME_CURRENT
echo.
echo Done. On the charger this computer no longer sleeps, and closing the lid keeps it on.
echo The screen still turns off after 10 minutes. On battery nothing changed.
pause
