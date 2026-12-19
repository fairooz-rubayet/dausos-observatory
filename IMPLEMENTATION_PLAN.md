# IMPLEMENTATION_PLAN.md — DAUSOS ECOSYSTEM

## Audit snapshot (2026-12-19)

### Repository inspected
- `C:\Users\Sam\dausos-observatory` (git repo, `master`, 1 commit: "Add Dausos Observatory stage 1-3 research and MVP")
- Existing components: `backend/` (FastAPI, Python), `frontend/` (Vite+React+TS+Tailwind+Recharts), `docs/` (ARCHITECTURE.md, STAGE1_FEASIBILITY_REPORT.md), `README.md`, `SECURITY.md`, `.gitignore`.

### What exists (working / partial)
- **Observatory backend (FastAPI)**: real local host metrics (`/api/overview`), interface listing, spec-sourced protocol summary, settings, PCAP import/metadata analysis (scapy optional), demo/live ping benchmark, local/defensive security checks (DNS heuristic, cert fingerprint), JSON/CSV/PDF report export, SQLite init. No fake tunnel data; demo mode default.
- **Observatory frontend**: Vite + React + TS + Tailwind dashboard with pages (Overview, Protocol Explorer, Traffic, Tunnel, Crypto, Benchmarks, Security, Reports, Settings) and honest "not yet implemented" placeholders for some modules.
- **Docs**: Stage 1 feasibility report + architecture draft. Attribution and trademark notices present.

### Gaps / issues found
1. **Not a monorepo ecosystem** — only one project (Observatory). Missing the 9 other required projects (Protocol Explorer standalone, CertGuard, Dausos Doctor, Benchmark Lab, PacketScope, SDK Starter, SupplyChain Watch, Network Sandbox, Trust Ledger).
2. **No ecosystem-level docs** — missing CONTRIBUTING.md, CODE_OF_CONDUCT.md, LICENSE (repo-level), ARCHITECTURE.md (ecosystem), THREAT_MODEL.md, CHANGELOG.md, IMPLEMENTATION_PLAN.md, per-project READMEs.
3. **No CI** — no `.github/workflows`, no issue/PR templates, no Dependabot, no release workflow.
4. **No root license file** — LICENSE absent (upstream Dausos spec is CC-BY-4.0; upstream code Apache-2.0; this repo needs its own clear license). Will add Apache-2.0 for code with notices.
5. **Backend gaps**: no pinned dev/test deps file (pytest/ruff/mypy not declared), no pyproject for the backend, no type-check config, no tests beyond maybe none; `__pycache__`/`.venv`/`node_modules` committed-adjacent (gitignored but present locally).
6. **Frontend gaps**: no tests, no eslint config, no prettier config, no vitest config; `react-router-dom` is v7 (fine) but no typecheck script beyond `tsc`; some placeholder pages.
7. **Protocol accuracy**: backend protocol summary is simplified (misses nonce details, confirmation tag, control key, port flow hash, /check endpoint, keepalive direction, error codes). Must align with official SPECIFICATION.md (v1.0, protocol version 1) without inventing features.
8. **Security hardening**: CORS allows localhost only (ok); PDF export builds raw PDF (hand-rolled, small attack surface but should be safe); cert fingerprint endpoint reads local path (must validate path, no traversal surprises); no secret scanning config; no dependency scanning.
9. **No CertGuard** (Python cert tool), **No Dausos Doctor** (Rust CLI) — required as fully usable.
10. **No shared design system / monorepo config** for the 10 projects.

### Official Dausos spec (verified, source of truth)
- Source: https://github.com/surfshark/dausos (SPECIFICATION.md v1.0, protocol version 1, CC-BY-4.0). Code repos Apache-2.0. Patent notice applies (see PATENTS.md). "Dausos" is a trademark of Surfshark B.V.
- Control plane: HTTPS/TLS 1.3, hybrid `SecP384r1MLKEM1024` key share, ML-DSA-87 server cert chain (leaf+intermediate) verified against configured root(s) only; endpoints `/connect`, `/rekey`, `/disconnect`, `/check`.
- Data plane: UDP, one datagram per inner IPv4 packet, AEAD {AEGIS-256X2(0), ChaCha20-Poly1305(1), AES-256-GCM(2)}; nonce = 4-byte direction marker (0x00 client, 0x80 server) + zero pad + LE64(counter starting at 1); AAD `client-to-server` / `server-to-client`; replay window >= 1024.
- Key exchange: ephemeral X25519 + ML-KEM-1024; secret = SHAKE256 over length-prefixed transcript-bound fields (domain, label, ss_X, ss_M, pk_X_client, pk_X_server, ek_M, ct_M), 32 bytes; HKDF-SHA256 (empty salt) for client-to-server, server-to-client, confirm, control keys.
- Confirmation: server sends HMAC-SHA256(key_confirm, curve_key_server||ct_M); client MUST verify before installing keys.
- Session: one tunnel, one /31, leased UDP ports, own keys per session; rekey rekeys both directions at once (counter resets, replay window cleared); roaming learned from authenticated datagrams; keepalive = empty encrypted datagram client->server only.
- Reference: Surfshark root cert fingerprint published (SHA-256 34:CF:5B:8B:77:10:34:26:8A:C3:A6:59:2E:4B:0B:49:6F:17:41:55:CF:D2:D5:F3:0A:BC:7C:7F:0B:8F:93:E9). Independent audit by Cure53 (March 2026) per upstream SECURITY.md.

### Security/accuracy risks to avoid
- Do NOT claim real Dausos tunnel connectivity, ML-DSA signing/verification, or decryption of real traffic unless actually implemented against official code.
- Do NOT implement custom crypto primitives; use `cryptography` / standard libs.
- Do NOT present simulated data as real measurements.
- Do NOT advertise as Surfshark-endorsed or independently audited (this ecosystem).

## Prioritized implementation plan

### Phase 1 — Audit & plan (this file) ✅
- Record audit, spec facts, gaps, risks.

### Phase 2 — Shared architecture & repo hygiene
- Add top-level ecosystem README, LICENSE (Apache-2.0), CONTRIBUTING, CODE_OF_CONDUCT, SECURITY, ARCHITECTURE, THREAT_MODEL, CHANGELOG.
- Add `.editorconfig`, `.gitignore` updates, root `package.json` workspace helpers (optional) / Makefile-style scripts.
- Create `projects/` layout for 10 projects; keep existing `backend/`+`frontend/` as Observatory (project 9) to avoid breaking existing work.

### Phase 3 — Project 1: Protocol Explorer (React + TS, standalone)
- New Vite+React+TS app in `projects/protocol-explorer/` with professional security aesthetic.
- Pages/sections: Overview, Control Plane, Data Plane, Key Exchange, Crypto Primitives (ML-KEM-1024, X25519, ML-DSA-87, AEADs), Session/Rekey/Roaming, Tunnel Architecture diagram, Glossary, Search.
- Spec-sourced data model (`src/data/spec.ts`) with source links; clearly labeled illustrative simulations.
- Tests (Vitest + Testing Library), strict TS, build.

### Phase 4 — Project 2: CertGuard (Python)
- Python package + CLI (`certguard`) in `projects/certguard/`.
- Commands: `inspect`, `fingerprint`, `verify-pin`, `verify-chain`.
- X.509 parsing via `cryptography`; PEM/DER; SHA-256 DER fingerprint; pin verify; chain verify against CA bundle; JSON + human output; safe errors; no key material printed.
- Pytest tests with generated fixtures (valid, expired, self-signed, malformed).

### Phase 5 — Project 3: Dausos Doctor (Rust)
- Rust CLI in `projects/dausos-doctor/`.
- Commands: `check`, `check --json`, `version`, `config validate <path>`.
- Env/dependency/config/permission/executable checks; redacted env; read-only by default; actionable output; proper exit codes.
- Unit/integration tests (`cargo test`).

### Phase 6 — Projects 4-10 (meaningful standalone implementations)
- 4 Benchmark Lab (Python): reproducible ping/HTTP latency runs, resource sampling, JSON/CSV export, env metadata.
- 5 PacketScope (Python): PCAP/metadata inspection & flow summary, redaction, JSON export (no live capture by default).
- 6 SDK Starter (TypeScript): typed interfaces + example client wrapper + mock adapter showing official-integration boundary; runnable examples.
- 7 SupplyChain Watch (Python): dependency/license/SBOM report from local manifests, checksum/provenance record, JSON output.
- 8 Network Sandbox (Python): declarative scenario runner that simulates latency/loss/jitter profiles for local test commands (no privileged system changes).
- 9 Observatory (existing): harden, fix docs, add tests/lint config, keep working.
- 10 Trust Ledger (Python/TS): signed-style (hashed) release/advisory ledger records, verification status, JSON store + CLI.

### Phase 7 — Security hardening
- SECURITY.md, THREAT_MODEL.md, secure defaults, input validation review, no secrets, no undisclosed network calls.

### Phase 8 — Testing & CI
- GitHub Actions: frontend typecheck/lint/test/build; python lint/type/test; rust fmt/clippy/test; dependency/secret scan.
- Make all runnable tests pass locally.

### Phase 9 — Docs & GitHub readiness
- Per-project READMEs, templates, changelog, publication checklist, exact git commands (no push).

## Status legend
- ✅ done
- 🟡 in progress / partial
- ⬜ not started

## Execution log
- [x] Repo audited (files, structure, existing behavior, gaps).
- [x] Official Dausos spec/resources reviewed (SPECIFICATION.md, README, PATENTS).
- [x] Plan written.
- [ ] Implementation in progress.
