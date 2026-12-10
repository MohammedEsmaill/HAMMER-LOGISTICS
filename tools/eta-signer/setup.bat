@echo off
rem HAMMER LINE: picks each company's certificate on its USB token for the e-invoice
rem signing service (once, and again when a token is replaced). Plug the tokens in first.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0eta-signer.ps1" -Setup
pause
