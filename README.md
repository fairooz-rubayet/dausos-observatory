# DAUSOS ECOSYSTEM

**Inspect. Understand. Verify. Build.**

An independent, open-source developer ecosystem for learning about and working around the [Dausos VPN protocol](https://github.com/surfshark/dausos) by Surfshark (Netflow UAB).

> **Independent project. Not an official Surfshark product.** "Dausos" and the Dausos logo are trademarks of Surfshark Holding B.V. This project uses the name only for truthful reference to the protocol, per the upstream [TRADEMARKS.md](https://github.com/surfshark/dausos/blob/main/TRADEMARKS.md). No endorsement by Surfshark is claimed or implied.

## What this repository is

This monorepo contains **10 clearly separated projects** that help developers understand the Dausos protocol, inspect certificate material, diagnose local environments, run reproducible benchmarks, inspect packet captures, prototype integrations, review supply-chain metadata, simulate network conditions, observe local host metrics, and track release/security provenance.

The ecosystem is **spec-driven**: protocol descriptions are based on the official [Dausos Protocol Specification v1.0](https://github.com/surfshark/dausos/blob/main/SPECIFICATION.md) (protocol version 1). Where this repo provides simulations or local-only tooling, it is labeled as such.

## Projects

| # | Project | Path | Stack | Status | Purpose |
|---|---|---|---|---|---|
| 1 | **Protocol Explorer** | [`projects/protocol-explorer/`](projects/protocol-explorer/) | React + TypeScript | Implemented | Interactive, spec-sourced visual explainer for Dausos control/data plane, hybrid PQ crypto, sessions, and glossary. |
| 2 | **CertGuard** | [`projects/certguard/`](projects/certguard/) | Python | Implemented | X.509 certificate inspection, SHA-256 fingerprinting, pin verification, and chain validation CLI. |
| 3 | **Dausos Doctor** | [`projects/dausos-doctor/`](projects/dausos-doctor/) | Rust | Implemented | Read-only diagnostic CLI for environment/dependency/config checks with JSON output. |
| 4 | **Benchmark Lab** | [`projects/benchmark-lab/`](projects/benchmark-lab/) | Python | Implemented | Reproducible latency/command benchmark runner with environment metadata and JSON/CSV export. |
| 5 | **PacketScope** | [`projects/packetscope/`](projects/packetscope/) | Python | Implemented | Safe PCAP/metadata summary and flow inspection with redaction; no decryption. |
| 6 | **SDK Starter** | [`projects/sdk-starter/`](projects/sdk-starter/) | TypeScript | Implemented | Typed integration examples and mock adapter showing the official Dausos client boundary. |
| 7 | **SupplyChain Watch** | [`projects/supplychain-watch/`](projects/supplychain-watch/) | Python | Implemented | Dependency/license/SBOM-style inventory and local provenance report for a project tree. |
| 8 | **Network Sandbox** | [`projects/network-sandbox/`](projects/network-sandbox/) | Python | Implemented | Declarative local network-condition scenario runner (latency/loss/jitter simulation profiles). |
| 9 | **Observatory** | [`backend/`](backend/) + [`frontend/`](frontend/) | Python (FastAPI) + React/TS | Implemented (MVP) | Local host metrics dashboard, protocol reference view, PCAP import, demo/live benchmark, defensive checks, report export. |
| 10 | **Trust Ledger** | [`projects/trust-ledger/`](projects/trust-ledger/) | Python | Implemented | Local release/advisory/audit-reference ledger with hash verification and explicit verification status. |

## Verified Dausos protocol facts (spec-sourced)

These facts are taken from the official Dausos spec (v1.0, protocol version 1) and are used as the source of truth for this ecosystem's documentation:

- **Control plane:** HTTPS over TCP, TLS 1.3, hybrid `SecP384r1MLKEM1024` key share; server presents an ML-DSA-87 cert chain (leaf + intermediate) verified against configured root(s) only (no system trust store). Endpoints: `/connect`, `/rekey`, `/disconnect`, `/check`.
- **Data plane:** UDP, one datagram per inner IPv4 packet. AEADs: AEGIS-256X2 (0), ChaCha20-Poly1305 (1), AES-256-GCM (2). Nonce = 4-byte direction marker (`0x00` client, `0x80` server) + zero pad + LE64(counter starting at 1). AAD = `client-to-server` / `server-to-client`. Replay window >= 1024.
- **Key exchange:** Ephemeral X25519 + ML-KEM-1024. Secret = SHAKE256 over length-prefixed transcript-bound fields (`dausos/v1/exchange`, label, ss_X, ss_M, pk_X_client, pk_X_server, ek_M, ct_M), 32 bytes. HKDF-SHA256 (empty salt) derives `client-to-server`, `server-to-client`, `confirm`, `control` keys.
- **Confirmation:** Server sends `HMAC-SHA256(key_confirm, curve_key_server||ct_M)`; client MUST verify before installing keys.
- **Session:** One tunnel, one /31, leased UDP ports, own keys per session. Rekey rekeys both directions at once (nonce counter resets, replay window cleared). Server learns client endpoint per port from authenticated datagrams. Keepalive is an empty encrypted datagram client->server only.

Source: https://github.com/surfshark/dausos/blob/main/SPECIFICATION.md

## Quick start

### Protocol Explorer (Project 1)
```bash
cd projects/protocol-explorer
npm install
npm run dev
```

### CertGuard (Project 2)
```bash
cd projects/certguard
python -m venv .venv
# Windows: .\.venv\Scripts\activate
pip install -e ".[dev]"
certguard inspect path/to/cert.pem
```

### Dausos Doctor (Project 3)
```bash
cd projects/dausos-doctor
cargo run -- check
```

### Observatory (Project 9)
```bash
# backend
cd backend
python -m venv .venv
# Windows: .\.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

# frontend (separate terminal)
cd frontend
npm install
npm run dev
```

## Repository layout

```text
.
├── backend/                  # Observatory backend (FastAPI) [Project 9]
├── frontend/                 # Observatory frontend (React/TS) [Project 9]
├── docs/                     # Ecosystem/observatory docs and research
├── projects/
│   ├── protocol-explorer/    # Project 1 (React/TS)
│   ├── certguard/            # Project 2 (Python)
│   ├── dausos-doctor/        # Project 3 (Rust)
│   ├── benchmark-lab/        # Project 4 (Python)
│   ├── packetscope/          # Project 5 (Python)
│   ├── sdk-starter/          # Project 6 (TypeScript)
│   ├── supplychain-watch/    # Project 7 (Python)
│   ├── network-sandbox/      # Project 8 (Python)
│   └── trust-ledger/         # Project 10 (Python)
├── .github/                  # CI, issue/PR templates
├── ARCHITECTURE.md
├── THREAT_MODEL.md
├── SECURITY.md
├── CONTRIBUTING.md
├── CODE_OF_CONDUCT.md
├── CHANGELOG.md
├── IMPLEMENTATION_PLAN.md
└── LICENSE
```

## Safety and integrity

- Demo/simulated modes are labeled. No fabricated performance or security claims.
- No decryption of encrypted VPN traffic without legitimate access to keys.
- No attacks against public VPN infrastructure; authorized test environments only.
- No hidden analytics, no undisclosed network requests, no credential collection.
- No custom cryptographic primitives.
- Not an independent security audit. See [SECURITY.md](SECURITY.md) and [THREAT_MODEL.md](THREAT_MODEL.md).

## Upstream Dausos references

- Spec & governance: https://github.com/surfshark/dausos (CC-BY-4.0)
- Crypto: https://github.com/surfshark/dausos-crypto (Apache-2.0)
- Core: https://github.com/surfshark/dausos-core (Apache-2.0)
- Client: https://github.com/surfshark/dausos-client (Apache-2.0)
- CLI: https://github.com/surfshark/dausos-cli (Apache-2.0)
- Server: https://github.com/surfshark/dausos-server (Apache-2.0)

Patent notice: Netflow UAB (Surfshark) holds patent applications that may cover implementations of the Dausos specification. See upstream [PATENTS.md](https://github.com/surfshark/dausos/blob/main/PATENTS.md). This project does not grant patent rights.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Please read [SECURITY.md](SECURITY.md) before reporting vulnerabilities.

## License

This repository's original code is licensed under the Apache License 2.0 — see [LICENSE](LICENSE). Upstream Dausos materials are governed by their respective licenses (spec/docs: CC-BY-4.0; upstream code: Apache-2.0). "Dausos" is a trademark of Surfshark B.V.
