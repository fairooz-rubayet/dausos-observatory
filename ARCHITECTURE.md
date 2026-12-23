# Architecture

## Overview

QUANTUMGUARD ECOSYSTEM is a monorepo containing 10 independent-but-consistent projects around the Dausos VPN protocol. Projects are separated by directory and toolchain; they share conventions (docs, security posture, CI, naming) but do not have hidden runtime coupling.

## Design principles

- **Separation of concerns.** Each project has a single clear purpose and its own README/tests.
- **Spec honesty.** Protocol-facing content is sourced from the official Dausos specification; simulations are labeled.
- **Safe by default.** Read-only/demo modes default; privileged or network actions are explicit.
- **No fake integration.** No project claims live Dausos tunnel control unless it actually integrates the official client/server.
- **Small, auditable components.** Prefer standard libraries and maintained crypto libraries.

## Monorepo layout

```text
backend/ + frontend/          Project 9: Observatory (existing MVP)
projects/
  protocol-explorer/          Project 1: React+TS spec explorer
  certguard/                  Project 2: Python X.509 CLI
  protocol-doctor/              Project 3: Rust diagnostic CLI
  benchmark-lab/              Project 4: Python benchmark runner
  packetscope/                Project 5: Python PCAP/flow inspector
  sdk-starter/                Project 6: TS typed SDK examples/mock adapter
  supplychain-watch/          Project 7: Python dependency/SBOM/provenance reporter
  network-sandbox/            Project 8: Python scenario simulator
  trust-ledger/               Project 10: Python release/advisory ledger
docs/                         Research and architecture notes
.github/                      CI workflows and templates
```

## Project boundaries

| Project | Inputs | Outputs | Network | Privileged |
|---|---|---|---|---|
| Protocol Explorer | Static spec data | UI | None | No |
| CertGuard | Cert files (PEM/DER) | Text/JSON reports | None | No |
| Protocol Doctor | Local env/config paths | Text/JSON diagnostics | None (local checks) | No |
| Benchmark Lab | User-selected host/command | JSON/CSV results | Only when user runs benchmark | No |
| PacketScope | PCAP files | JSON/text summaries | None | No |
| SDK Starter | Developer code | Examples/tests | Mock only by default | No |
| SupplyChain Watch | Local manifests/lockfiles | JSON/SBOM-style report | None | No |
| Network Sandbox | Scenario JSON/YAML-like JSON | Simulated run reports | None (local simulation) | No |
| Observatory | Local system metrics, PCAP imports | Dashboard/API/report files | Localhost; optional user ping | Live capture opt-in |
| Trust Ledger | Local ledger records | JSON/verified records | None | No |

## Data flow (Observatory)

```text
Browser (React) -> /api/* -> FastAPI routers -> collectors/services -> local OS / local files / SQLite
```

Observatory remains local-first. Demo mode is default. PCAP parsing uses scapy when available and degrades safely.

## Protocol reference model

Protocol Explorer and Observatory use a shared *conceptual* data model derived from the official Dausos spec:

- Control plane: TLS 1.3 + `SecP384r1MLKEM1024`, ML-DSA-87 cert chain, `/connect /rekey /disconnect /check`.
- Data plane: UDP, AEAD (AEGIS-256X2 / ChaCha20-Poly1305 / AES-256-GCM), nonce/counter, replay window.
- Key exchange: X25519 + ML-KEM-1024, SHAKE256 transcript-bound secret, HKDF-SHA256 keys, HMAC-SHA256 confirmation.

The model is documentation/education oriented; it is not a wire-compatible implementation.

## Build/test strategy

- TypeScript projects: `npm` + `tsc` + `vitest`/build.
- Python projects: `pytest` + `ruff` (where configured) + `mypy`/pyright optional.
- Rust project: `cargo fmt`, `cargo clippy`, `cargo test`.
- CI runs per-project checks on push/PR (see `.github/workflows/ci.yml`).

## Versioning / releases

- Repository uses semantic versioning for tagged ecosystem releases (`v0.x.y` until stabilized).
- CHANGELOG.md tracks notable changes.
- Trust Ledger can record release hashes/provenance metadata; it does not replace Git tags.
