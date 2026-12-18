# Installation

## Prerequisites

- Python 3.11+ (for FastAPI backend)
- Node.js 20+ / npm (for frontend)
- Optional (later stages): Wireshark/tshark, Scapy privileges, Go toolchain for building Dausos components, Docker.

## Backend

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

## Frontend

```powershell
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` to `http://localhost:8000`.

## Notes

- The dashboard shows real local host metrics (CPU/memory/network counters) via psutil.
- Tunnel status is reported as disconnected until a Dausos integration is connected.
- Live packet capture features (future) require elevated privileges and explicit opt-in.
- Do not use this tool against systems/networks without explicit authorization.
