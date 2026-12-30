@echo off
cd /d "%~dp0"
if not exist "venv\Scripts\python.exe" (
    echo Virtual environment not found in %~dp0venv
    pause
    exit /b 1
)
echo Starting SmartStayX AI service on http://127.0.0.1:8000 (health: /health)
"venv\Scripts\python.exe" -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
