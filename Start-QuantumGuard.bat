@echo off
setlocal
cd /d "%~dp0backend"
if exist ".venv\Scripts\python.exe" (
  set "PY=.venv\Scripts\python.exe"
) else (
  set "PY=python"
)
echo Starting QuantumGuard on http://127.0.0.1:8000 ...
start "" http://127.0.0.1:8000
%PY% -m uvicorn app.main:app --host 127.0.0.1 --port 8000
pause
