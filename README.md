# DAUSOS OBSERVATORY

**Inspect. Understand. Benchmark. Secure.**

Independent, educational network security research platform for studying the open-source [Dausos VPN protocol](https://github.com/surfshark/dausos) by Surfshark (Netflow UAB).

> **Not an official Surfshark product.** "Dausos" is a trademark of Surfshark Holding B.V. This project uses the name only for truthful reference to the protocol.

## Status (incremental)

- **Stage 1 (complete):** source/spec research + feasibility report: `docs/research/STAGE1_FEASIBILITY_REPORT.md`
- **Stage 2 (complete draft):** architecture/UI design: `docs/ARCHITECTURE.md`
- **Stage 3 (started, usable skeleton):** FastAPI backend + React dashboard/protocol explorer UI.
- **Next:** traffic monitor (PCAP import first, then live capture), crypto explorer, tunnel monitor, benchmark lab, security assessment, reports.

## What works now

- Backend API (real local host metrics, no fake tunnel data):
  - `GET /api/health`
  - `GET /api/overview` (psutil CPU/memory/network counters; tunnel reported as disconnected unless integrated)
  - `GET /api/interfaces` (real OS interface list)
  - `GET /api/protocol/spec` (spec-sourced Dausos v1.0 summary, labeled)
  - `GET /api/settings`
- Frontend (Vite + React + TS + Tailwind + Recharts):
  - Overview dashboard (real host metrics + explicit disconnected/demo state)
  - Protocol Explorer (spec-documented control/data plane, key exchange, rekey flow, limits)
  - Remaining modules shown as honest "not yet implemented" placeholders.

## Safety / integrity rules

- Demo mode is default. Live capture is opt-in and requires privileges.
- No decryption of encrypted VPN traffic without legitimate access to keys.
- No attacks against public VPN infrastructure; authorized test environments only.
- No fabricated performance/security claims. Algorithm display != security proof.
- No collection of private browsing contents or credentials.

## Quick start

### Backend
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173` (Vite proxies `/api` to `http://localhost:8000`).

## Repo layout

- `backend/` — FastAPI backend (collectors/services/API)
- `frontend/` — React + TypeScript + Tailwind + Recharts UI
- `docs/research/STAGE1_FEASIBILITY_REPORT.md` — Stage 1 feasibility report
- `docs/ARCHITECTURE.md` — architecture and UI design draft

## Attribution / legal

- Dausos Protocol Specification by Surfshark (Netflow UAB), CC-BY-4.0: https://github.com/surfshark/dausos
- Referenced Dausos code repositories are Apache-2.0 (see upstream LICENSEs).
- Patent notice: see upstream `PATENTS.md` (Netflow UAB/Surfshark). This project does not grant patent rights.
- Trademarks: "Dausos" and Dausos logo are trademarks of Surfshark Holding B.V. (see upstream `TRADEMARKS.md`). Independent project.
