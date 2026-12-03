@echo off
SETLOCAL

:: To create the logs folder if is not available
:: if not exist "%~dp0logs" mkdir "%~dp0logs"

:: Set local Node.js path
set NODE_PATH=%~dp0\Conciliar\nodejs
set PATH=%NODE_PATH%;%PATH%

:: Start dmconciliar and log output
cd /d %~dp0\Conciliar\dmconciliar
start node server.js

:: Start second server in the same cmd and log output
:: cd /d %~dp0app2
:: /b will run the app in a new background so ctrl + c will not work
:: start /b node server.js >> "%~dp0logs\app2.log" 2>&1
:: >> "%~dp0logs\app2.log" 2>&1 to add the log file if needed

ENDLOCAL