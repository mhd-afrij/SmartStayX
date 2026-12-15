@echo off
cd /d "%~dp0"
if exist "venv\Scripts\python.exe" (
    "venv\Scripts\python.exe" app.py
) else if exist "..\ai-service\venv\Scripts\python.exe" (
    "..\ai-service\venv\Scripts\python.exe" app.py
) else (
    python app.py
)
