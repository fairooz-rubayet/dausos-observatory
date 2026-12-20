# Repository Audit — QuantumGuard

Date: 2026-12-19
Auditor: automated engineering pass (OpenCode)
Repository: `C:\Users\Sam\dausos-observatory` (git repo, branch `master`)

## 1. Existing structure (inspected)

```
.
├── backend/                  # FastAPI app (Observatory MVP) + SQLite
│   ├── app/api/              # overview, protocol, network, settings, traffic, benchmarks, security, reports
│   ├── app/collectors/       # system/network collectors
│   ├── app/core/             # config, storage
│   ├── app/services/         # benchmark_runner, dns_check, pcap, reporting
│   ├── requirements.txt
│   └── tests/ (present but minimal)
├── frontend/                 # Vite + React + TypeScript + Tailwind dashboard (Observatory)
│   └── src/pages/            # Overview, ProtocolExplorer, TrafficMonitor, CryptoExplorer, TunnelMonitor, BenchmarkLab, SecurityAssessment, Reports, Settings
├── projects/
│   ├── certguard/            # Python X.509 inspection CLI/package (working, tested) — REUSABLE
│   ├── dausos-doctor/        # Rust diagnostic CLI (working) — REUSABLE as diagnostics base
│   ├── protocol-explorer/    # standalone React/TS spec explorer
│   ├── benchmark-lab/        # Python benchmark runner
│   ├── packetscope/          # PCAP/flow inspector
│   ├── sdk-starter/          # TS typed examples/mock adapter
│   ├── supplychain-watch/    # dependency/SBOM reporter
│   ├── network-sandbox/      # scenario simulator
│   └── trust-ledger/         # release/advisory ledger
├── docs/                     # architecture/research notes (pre-existing)
├── .github/workflows/        # CI present
└── ARCHITECTURE.md, IMPLEMENTATION_PLAN.md, THREAT_MODEL.md, README.md, SECURITY.md, ...
```

## 2. Existing capabilities (real / working)

- **Backend (FastAPI)**: local host metrics (`/api/overview`), interface listing, spec-sourced protocol summary, PCAP import/metadata analysis (scapy optional), demo/live ping benchmark, local defensive checks (DNS heuristic, cert fingerprint), JSON/CSV/PDF report export, SQLite init. Binds localhost by default. Demo mode default.
- **Frontend**: Vite+React+TS+Tailwind dashboard with 9 pages. Honest placeholder states for unimplemented modules. No fake live tunnel data.
- **CertGuard (`projects/certguard`)**: real X.509 parse/inspect, SHA-256 DER fingerprint, pin verify, basic chain verify against provided CA bundle. Uses `cryptography` (no custom crypto). Has tests.
- **Dausos Doctor (`projects/dausos-doctor`)**: Rust read-only diagnostic CLI (env/dependency/config checks, JSON output). Safe, no privilege escalation.
- **Protocol Explorer / other projects**: spec-sourced education/tooling; no fake live claims.

## 3. Gaps against QuantumGuard mission

| Required (QuantumGuard) | Current state | Gap |
|---|---|---|
| VPN detection (interfaces/routes/processes/DNS) | Generic interface listing only | Missing provider/protocol/tunnel classification, Windows VPN detection, confidence+evidence model |
| Post-quantum evidence analyzer (VERIFIED/NOT DETECTED/UNKNOWN) | Static protocol text only | Missing evidence model, status engine, honest config-vs-negotiated distinction |
| Dausos client integration (detect/start/stop/status) | None | Missing; must be real (detect installed binary/config) and honest when absent |
| Dausos server management workflow | None | Missing; can provide validated workflow/scripts + checks, no fake deploy |
| VPN-over-VPN routing verification | None | Missing; can implement route/DNS/exit-IP diagnostics |
| Network safety / rollback | None | Missing; must record state before changes and verify rollback |
| Security event system | None | Missing; needs SQLite-backed event log |
| Secure local API (explicit sensitive-op authZ) | CORS localhost only, no op-level auth | Needs request validation hardening + sensitive-operation guard |
| Frontend QuantumGuard IA (11 pages per spec) | 9 Observatory pages | Needs rebrand + pages: VPN Connections, Dausos Tunnel, Server Management, Network Diagnostics, Security Events, Documentation, About |
| Reports (JSON/MD/CSV, no secrets) | JSON/CSV/PDF basic | Needs structured assessment reports, redaction guarantees |
| Rust diagnostics engine (structured JSON, Windows/Linux adapters) | dausos-doctor basic | Needs network-interface/route/DNS/VPN-process diagnostics for detection |
| Tests for new modules | Partial | Missing tests for detection/assessment/events/API |
| Dausos source review doc | Not present | Required |

## 4. Security concerns observed

- Backend has no authentication on sensitive endpoints (acceptable only while read-only/local; any privileged op must add explicit guard). CORS restricted to localhost.
- Cert fingerprint endpoint reads local path — must validate/normalize path and restrict to allowed roots.
- PDF export is hand-rolled (small surface) — keep inputs sanitized.
- No secrets collected today (good). Must keep it that way.
- `__pycache__`/`.venv`/`node_modules` exist locally (gitignored) — do not commit.
- No custom crypto; CertGuard uses `cryptography` (good).

## 5. Build / environment (verified)

- OS: Windows (win32). Python available. Node/npm available (frontend built previously, `node_modules` present). Rust toolchain present (dausos-doctor exists). 
- No Dausos client/server binaries detected on this machine (to be confirmed by diagnostics). No Surfshark/Proton process assumed running.

## 6. Technical debt

- Backend `requirements.txt` unpinned for dev/test tools; no pyproject for backend.
- Frontend lacks test runner config in some areas; Observatory branding differs from QuantumGuard mission.
- Some placeholder pages.
- Protocol summary previously simplified (noted in old plan) — must remain spec-accurate.

## 7. Recommended architecture (migration)

- **Evolve the Observatory backend+frontend into QuantumGuard** (the main product) while preserving existing `projects/` tools.
- Add `backend/app/services/vpn_detection.py` (Windows-first, evidence-based), `security_assessment.py` (VERIFIED/NOT_DETECTED/UNKNOWN model), `dausos_integration.py` (real binary/config detection, no fake connect), `events.py`, `network_diagnostics.py`.
- Add `backend/app/api/` routers: `vpn`, `assessment`, `dausos`, `diagnostics`, `events` (and keep compatible existing routes).
- Extend Rust `dausos-doctor` (or add `projects/quantumguard-diagnostics/`) to emit structured JSON for interfaces/routes/DNS/processes/adapters on Windows; Python consumes it.
- Rebrand frontend to **QuantumGuard** and add required pages while keeping honest evidence/unknown states.
- Reuse `projects/certguard` for certificate inspection (import/call via package/CLI).
- Keep all privileged network changes behind explicit, confirmed, validated, rollback-verified operations (default: read-only diagnostics).

## 8. Migration plan (safe, incremental)

1. Add audit + Dausos source review docs (this pass).
2. Add backend evidence/assessment models + VPN/network detection (read-only) + events + tests.
3. Add Dausos integration layer (detect/validate only; no fake connect) + docs.
4. Rebrand frontend and wire new pages to real API.
5. Add Rust diagnostics JSON commands and wire into backend.
6. Add CI/test hardening and docs (THREAT_MODEL, INSTALLATION, etc.).
7. Run tests, fix, report honestly.

No existing useful project will be deleted. Existing Observatory routes remain functional.