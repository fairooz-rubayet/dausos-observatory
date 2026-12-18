# Roadmap

## Completed

- [x] Stage 1: Research official Dausos spec/source and produce feasibility report.
- [x] Stage 2: Architecture and UI design draft.
- [x] Stage 3: Initial implementation — FastAPI backend + React UI skeleton, Overview dashboard, Protocol Explorer, PCAP import API, benchmark/security/report APIs, docs.

## Next (hardening / full lab)

- [ ] Install frontend deps and verify build (`npm install && npm run build`).
- [ ] Add SQLite persistence for benchmark/capture/report runs.
- [ ] Add live capture (Scapy/tshark) with explicit privilege checks and metadata-only mode.
- [ ] Add dausos-cli/client log-event bridge for real session telemetry.
- [ ] Add controlled Dausos/WireGuard/OpenVPN benchmark profiles and charts.
- [ ] Add PDF report templating with charts/tables.
- [ ] Add unit/integration tests and CI.
- [ ] Docker packaging (where supported).
- [ ] Optional: controlled Linux lab VM scripts for self-hosted Dausos server/client testing.
