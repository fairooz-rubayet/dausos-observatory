# QuantumGuard Installation (local)

## Prerequisites
- Python 3.11+ (tested with local venv)
- Node.js 18+ / npm
- Windows PowerShell (for Windows VPN detection). Linux/macOS adapters are partial.

## Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Frontend
```powershell
cd frontend
npm install
npm run dev
```

## Production-style local run
```powershell
cd frontend
npm run build
# then run backend and serve built frontend via backend static mount
cd ..\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --port 8000
```

## Dausos (optional, official)
QuantumGuard can detect an official Dausos client if installed. It does not bundle Dausos.
- Spec: https://github.com/surfshark/dausos
- CLI: https://github.com/surfshark/dausos-cli
- Server: https://github.com/surfshark/dausos-server

Only use servers you control or are authorized to use.
