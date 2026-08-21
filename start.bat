@echo off
setlocal

set "ROOT=%~dp0"
set "PORT=3230"
if exist "%ROOT%.env" (
  for /f "usebackq tokens=1,* delims==" %%A in ("%ROOT%.env") do (
    if /I "%%A"=="PORT" set "PORT=%%B"
  )
)

if not exist "%ROOT%data" mkdir "%ROOT%data"
if not exist "%ROOT%uploads" mkdir "%ROOT%uploads"
if not exist "%ROOT%uploads\hr-files" mkdir "%ROOT%uploads\hr-files"
if not exist "%ROOT%uploads\resumes" mkdir "%ROOT%uploads\resumes"
if not exist "%ROOT%uploads\documents" mkdir "%ROOT%uploads\documents"
if not exist "%ROOT%logs" mkdir "%ROOT%logs"

if exist "%ROOT%.next\standalone\server.js" (
  if exist "%ROOT%.next\static" (
    if not exist "%ROOT%.next\standalone\.next\static" mkdir "%ROOT%.next\standalone\.next\static"
    xcopy "%ROOT%.next\static" "%ROOT%.next\standalone\.next\static" /E /I /Y >nul
  )
  if exist "%ROOT%public" (
    if not exist "%ROOT%.next\standalone\public" mkdir "%ROOT%.next\standalone\public"
    xcopy "%ROOT%public" "%ROOT%.next\standalone\public" /E /I /Y >nul
  )
)

set "NODE=%ROOT%runtime\node.exe"
if not exist "%NODE%" set "NODE=node"

set "LOG=%ROOT%logs\app.log"
set "ERR=%ROOT%logs\app.err.log"
set "PID=%ROOT%logs\app.pid"

powershell -NoProfile -ExecutionPolicy Bypass -Command "$root = '%ROOT%'; $node = '%NODE%'; $port = '%PORT%'; $log = '%LOG%'; $err = '%ERR%'; $pidFile = '%PID%'; $standalone = Join-Path $root '.next\standalone\server.js'; if (Test-Path $standalone) { $script = $standalone; $rest = @() } else { $script = Join-Path $root 'node_modules\next\dist\bin\next'; $rest = @('dev', '--port', $port) }; $quotedScript = '\"' + $script + '\"'; $args = @($quotedScript) + $rest; $env:PORT = $port; $env:NEXT_TELEMETRY_DISABLED = '1'; $p = Start-Process -FilePath $node -ArgumentList $args -WorkingDirectory $root -RedirectStandardOutput $log -RedirectStandardError $err -WindowStyle Hidden -PassThru; Set-Content -Path $pidFile -Value $p.Id"

start "" powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -Command "$url = 'http://localhost:%PORT%'; for ($i = 0; $i -lt 40; $i++) { try { Invoke-WebRequest -UseBasicParsing ($url + '/api/health') -TimeoutSec 1 | Out-Null; Start-Process $url; exit 0 } catch { Start-Sleep -Milliseconds 500 } }; Start-Process $url"

echo HR WIREFRAME is starting on http://localhost:%PORT%
echo Logs: %LOG%
endlocal
