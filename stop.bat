@echo off
setlocal

set "ROOT=%~dp0"
set "PID=%ROOT%logs\app.pid"

if not exist "%PID%" (
  echo No HR WIREFRAME pid file found.
  exit /b 0
)

powershell -NoProfile -ExecutionPolicy Bypass -Command "$pidFile = '%PID%'; $id = Get-Content $pidFile -ErrorAction SilentlyContinue; if ($id) { $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p) { Stop-Process -Id $id; Write-Output 'Stopped HR WIREFRAME.' } else { Write-Output 'Process already stopped.' } }; Remove-Item $pidFile -ErrorAction SilentlyContinue"

endlocal
