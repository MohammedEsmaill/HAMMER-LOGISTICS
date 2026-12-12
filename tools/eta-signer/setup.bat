@echo off
rem HAMMER LINE: picks each company's certificate on its USB token for the e-invoice
rem signing service, and saves each token's PIN (encrypted for this Windows user) so it
rem signs without asking (once, and again when a token or its PIN changes). Plug the tokens in first.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0eta-signer.ps1" -Setup
pause
