# QuantumGuard

**Understand your VPN. Verify your protection. Explore post-quantum security.**

QuantumGuard is an independent, open-source VPN security analysis and post-quantum tunnel management platform. It inspects local VPN signals, explains what can and cannot be verified, and provides a safe workflow for using an official Dausos post-quantum tunnel to a server you control.

> **Independent project. Not affiliated with or endorsed by Surfshark.** "Dausos" and the Dausos logo are trademarks of Surfshark Holding B.V. This project uses the name only for truthful reference to the protocol (see upstream [TRADEMARKS.md](https://github.com/surfshark/dausos/blob/main/TRADEMARKS.md)).

## What it does (current, verifiable)

- **VPN detection (read-only):** detects tunnel-like interfaces, routes, DNS servers, Windows VPN connections, and known VPN processes with heuristic evidence + confidence.
- **Evidence-based PQ assessment:** reports `VERIFIED`, `NOT DETECTED`, or `UNKNOWN` (and explains why). It does **not** guess negotiated crypto.
- **Dausos integration (honest):** detects official Dausos binaries/config candidates locally, probes version, validates config structure locally. **No fake connect.**
- **Network diagnostics:** local routes/DNS/interfaces snapshot; explicit public-IP check (user-initiated external request).
- **Security events:** local SQLite event log with sensitive-field redaction.
- **Dashboard:** React + TypeScript UI (QuantumGuard) backed by a local FastAPI API.

## What it does NOT do

- Does not modify a third-party VPN provider's server-side cryptography or handshake.
- Does not claim "quantum-proof", "unhackable", or "100% anonymous".
- Does not collect VPN credentials, private keys, browsing history, or telemetry by default.
- Does not silently change routes/DNS/firewall settings.
- Does not fake Dausos tunnel connectivity.

## Architecture (high level)

- `frontend/` — QuantumGuard dashboard (Vite + React + TypeScript)
- `backend/` — local FastAPI API (read-only diagnostics, assessment, events, reports)
- `projects/certguard/` — X.509 certificate inspection (reusable)
- `projects/protocol-doctor/` — Rust diagnostic CLI
- `projects/*` — other QUANTUMGUARD ECOSYSTEM tools (protocol explorer, benchmark lab, etc.)
- `docs/` — audit, Dausos source review, research notes

See: [ARCHITECTURE.md](ARCHITECTURE.md), [THREAT_MODEL.md](THREAT_MODEL.md), [docs/REPOSITORY_AUDIT.md](docs/REPOSITORY_AUDIT.md), [docs/DAUSOS_SOURCE_REVIEW.md](docs/DAUSOS_SOURCE_REVIEW.md), [FINAL_REPORT.md](FINAL_REPORT.md).

## Quick start (local)

### Backend
```bash
cd backend
python -m venv .venv
# Windows: .\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
npm install
npm run dev
```

Open the frontend dev URL (Vite) and ensure backend is on `http://localhost:8000`.

## Tests / build (verified in this pass)

```bash
# Backend tests (Windows)
cd backend
.\.venv\Scripts\python.exe -m pytest -q

# Frontend build
cd frontend
npm run build
```

## Dausos (official)

Official Dausos sources (Surfshark): https://github.com/surfshark/dausos (spec, CC-BY-4.0) and component repos including `dausos-core`, `dausos-cli`, `dausos-server` (Apache-2.0). QuantumGuard detects official binaries when present but does not bundle or impersonate them.

## Safety & privacy

- Local-first, read-only by default.
- No VPN credentials/private keys/config contents stored.
- Public IP check is explicit and user-initiated.
- See [SECURITY.md](SECURITY.md) and [THREAT_MODEL.md](THREAT_MODEL.md).

## License

See [LICENSE](LICENSE) (project) and upstream Dausos licenses/notices referenced in docs. 
## Current status (Phase 8A)

- Backend/frontend/docs hardened locally. Automated tests: 23 passed. Frontend build: PASS.
- Official Dausos server/CLI built in WSL2 from verified commits (artifacts local). No live tunnel started.
- **Not verified:** real client-server connection, real tunnel traffic, real post-quantum handshake/session.
- Next: VM-isolated Phase 8B runbook (docs/PHASE_8B_VM_RUNBOOK.md) — requires owner-installed VM and explicit authorization gates.
