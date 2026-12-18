# DAUSOS OBSERVATORY — Stage 2 Architecture & UI Design (Draft)

**Status:** Draft design (no runtime code yet). Based on Stage 1 feasibility findings.

## 1. Design goals

- Educational/research platform for understanding and benchmarking Dausos in authorized environments.
- Honest observability: never present simulated data as live; never claim decryption/PQ "verification".
- Modular collectors so missing privileges/tools degrade gracefully.
- Independent from Surfshark branding (nominative references only, with attribution).

## 2. High-level architecture

```text
+---------------------------+        HTTP/WS (localhost)        +-------------------------------+
|  Frontend (React/TS/Vite) | <--------------------------------> |  Backend (FastAPI, Python)    |
|  Tailwind + Recharts      |                                    |  API + orchestration + jobs   |
|  Pages: dashboard/explorer|                                    |                               |
|  monitor/crypto/tunnel/   |                                    |  Collectors (pluggable):      |
|  benchmark/security/report|                                    |   - system_metrics (psutil)   |
+---------------------------+                                    |   - interface/tunnel (OS)     |
                                                                  |   - capture (scapy/tshark)    |
                                                                  |   - pcap_import               |
                                                                  |   - dausos_client_bridge      |
                                                                  |   - benchmark_runner          |
                                                                  |   - security_checks           |
                                                                  |                               |
                                                                  |  Storage: SQLite (runs,       |
                                                                  |  captures metadata, reports)  |
                                                                  +---------------+---------------+
                                                                                  |
                                                                                  | subprocess / read-only
                                                                                  v
                                                                  +-------------------------------+
                                                                  | External tools (optional)     |
                                                                  | tshark/dumpcap, dausos-cli,   |
                                                                  | wg/openvpn tools, ping/iperf  |
                                                                  +-------------------------------+
```

## 3. Backend modules (proposed)

- `app/main.py` — FastAPI app, CORS for local dev, static mount for built UI.
- `app/api/` — routers: `overview`, `protocol`, `traffic`, `crypto`, `tunnel`, `benchmarks`, `security`, `reports`, `settings`.
- `app/core/config.py` — settings (data dir, capture dir, tool paths, demo mode, auth token for local API).
- `app/core/models.py` — Pydantic schemas (typed, explicit units).
- `app/core/storage.py` — SQLite (SQLModel/SQLAlchemy) for experiments, captures, findings, reports.
- `app/collectors/system.py` — psutil CPU/mem/net counters (no privileges).
- `app/collectors/interfaces.py` — interface list/status, TUN detection (platform-specific adapters).
- `app/collectors/capture.py` — Scapy sniff (privileged) or tshark subprocess; writes PCAP; emits aggregated stats; never stores payload bytes by default.
- `app/collectors/pcap.py` — PCAP/PCAPNG import + analysis (scapy/tshark).
- `app/collectors/dausos_bridge.py` — optional: parse dausos-cli logs / integrate client events when available; clearly "unavailable" otherwise.
- `app/services/benchmark.py` — orchestrates repeated runs; stores raw samples + summary stats (mean/median/stddev). No fabricated defaults.
- `app/services/security.py` — config/cert inspection, DNS/IPv6 leak checks, routing checks; destructive/system-changing actions gated by explicit confirmation flag.
- `app/services/reports.py` — CSV/PDF export (ReportLab/WeasyPrint or simple PDF) with methodology + environment metadata.

## 4. Data model (SQLite, initial)

- `experiments`: id, type, started_at, ended_at, status, mode(live/demo), env_json, notes.
- `metric_samples`: experiment_id, ts, metric, value, unit, source.
- `captures`: id, experiment_id, interface, pcap_path, started_at, ended_at, filter, packet_count, byte_count.
- `findings`: id, experiment_id, severity, category, title, evidence_json.
- `reports`: id, experiment_id, format, path, created_at.

## 5. Frontend information architecture

Global shell: left nav + top status bar (mode: LIVE / DEMO / DISCONNECTED, active interface, capture state). Dark SOC theme.

1. **Overview Dashboard** — cards: tunnel status (unknown/disconnected/connected), active interface, throughput, packets captured, latency, CPU/mem, recent events. Empty/disconnected states explicit.
2. **Protocol Explorer** — interactive diagrams (control plane, data plane, handshake/key schedule, rekey, roaming). Each panel labeled: "Spec-documented (Dausos v1.0)" vs "Implementation note (source)".
3. **Traffic Monitor** — interface selector, start/stop capture, PCAP/PCAPNG import, charts (throughput, packet size hist, protocol/UDP stats), table (metadata only). Privilege warning.
4. **Cryptography Explorer** — algorithm cards (ML-KEM-1024, X25519, ML-DSA-87, SHAKE256, HKDF-SHA256, AEGIS/ChaCha20-Poly1305/AES-GCM), key schedule visualization, transcript binding. "Experimental local crypto micro-benchmark" panel (separate, labeled).
5. **Tunnel Monitor** — interface/address/MTU/routes/DNS/endpoints/reconnect events. Read-only by default.
6. **Benchmark Laboratory** — scenario builder (target, duration, repeats, tool), run history, charts with mean/median/stddev. Dausos/WireGuard/OpenVPN profiles only when detected/configured.
7. **Security Assessment** — checks list with pass/warn/fail/unknown + evidence; explicit "authorized environment" confirmation. No public attack features.
8. **Research Reports** — select run/capture, export PDF/CSV, include methodology/environment.
9. **Settings** — tool paths (tshark, dausos-cli), data dir, demo mode toggle, privilege/capture options, redaction defaults.

## 6. Visual system

- Palette: `#0B0D10` bg, `#14181D` panels, `#8B1E2D`/`#C0392B` accent, `#4E9A6A` muted terminal green, `#C9D1D9` text, `#7A828C` muted.
- Typography: UI sans (Inter/system) + monospace (JetBrains Mono/Consolas) for technical values.
- Components: sharp cards, thin borders, subtle glow only on active/live indicators, restrained transitions.
- Data integrity cues: LIVE (green dot), DEMO (amber, striped badge), DISCONNECTED (red/gray), UNAVAILABLE (gray).

## 7. API surface (initial)

- `GET /api/health`
- `GET /api/overview`
- `GET /api/interfaces`
- `GET /api/tunnel/status`
- `POST /api/capture/start` / `POST /api/capture/stop` / `GET /api/capture/{id}` / `POST /api/pcap/import`
- `GET /api/protocol/spec` (static structured content)
- `POST /api/benchmarks/run` / `GET /api/benchmarks/{id}`
- `POST /api/security/checks/run` / `GET /api/security/checks/{id}`
- `POST /api/reports/export`
- `GET/PUT /api/settings`

## 8. Safety/privilege rules

- Capture requires explicit user action; show required capability/admin note.
- No payload storage by default; only headers/metadata/stats.
- No routing/firewall/DNS changes unless a specific action is invoked with `confirm=true`.
- Redact secrets (passwords, private keys) in logs/reports.
- Demo mode uses bundled deterministic sample data, labeled SIMULATED.

## 9. Testing strategy

- Unit: parsers, stats calculators, report generators, config validators.
- Integration: API endpoints with temp SQLite and fixture PCAPs.
- UI: component tests for state badges and chart rendering (later).
- E2E/manual: only in authorized lab; documented, not assumed in CI.

## 10. Delivery phases mapped to code

- Phase A (MVP skeleton): backend+frontend scaffold, settings, overview with real psutil metrics + demo mode.
- Phase B: protocol explorer static content from spec.
- Phase C: PCAP import + traffic analysis (no live capture dependency first).
- Phase D: live capture + tunnel monitor.
- Phase E: benchmark runner + reports.
- Phase F: security checks + hardening/docs.
