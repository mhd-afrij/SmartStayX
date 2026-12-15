# Starts the SmartStayX Hotel Chatbot on http://127.0.0.1:8000
# Usage: .\hotel-chatbot\run.ps1   (from repo root)
#    or: .\run.ps1                 (from inside hotel-chatbot)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$repoRoot = Split-Path -Parent $root

$localPython = Join-Path $root 'venv\Scripts\python.exe'
$sharedPython = Join-Path $repoRoot 'venv\Scripts\python.exe'
$python = if (Test-Path $localPython) { $localPython } elseif (Test-Path $sharedPython) { $sharedPython } else { 'python' }

Set-Location $root
if (-not (Test-Path (Join-Path $root '.env'))) {
    Write-Warning "hotel-chatbot/.env not found. Copy .env.example to .env and add your LLM_API_KEY."
}

$port = if ($env:PORT) { $env:PORT } else { '8000' }
Write-Host "Starting Hotel Chatbot on http://127.0.0.1:$port (health: /health)" -ForegroundColor Cyan
& $python app.py
