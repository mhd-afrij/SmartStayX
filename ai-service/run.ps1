# Starts the SmartStayX AI service with the project's own virtual environment.
# Usage:  .\run.ps1            (normal)
#         .\run.ps1 -Reload    (auto-restart while you edit code)

param([switch]$Reload)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$python = Join-Path $root 'venv\Scripts\python.exe'

if (-not (Test-Path $python)) {
    throw "Virtual environment not found at $python. Create it first: python -m venv venv"
}

$port = if ($env:AI_SERVICE_PORT) { $env:AI_SERVICE_PORT } else { '8000' }
$arguments = @('-m', 'uvicorn', 'app.main:app', '--host', '127.0.0.1', '--port', $port)
if ($Reload) { $arguments += '--reload' }

Set-Location $root
Write-Host "Starting AI service on http://127.0.0.1:$port (health: /health)" -ForegroundColor Cyan
& $python @arguments
