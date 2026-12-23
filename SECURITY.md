# Security Policy

## Scope

QUANTUMGUARD ECOSYSTEM is an independent, community-maintained set of developer/educational tools related to the Dausos VPN protocol. It is **not** an official Surfshark product and has **not** undergone an independent third-party security audit.

## Supported components

| Component | Path | Security posture |
|---|---|---|
| Protocol Explorer | `projects/protocol-explorer/` | Static frontend; no backend secrets; no telemetry. |
| CertGuard | `projects/certguard/` | Local file parsing only; no network transmission; no private key handling. |
| Protocol Doctor | `projects/protocol-doctor/` | Read-only diagnostics by default; redacts sensitive env vars. |
| Benchmark Lab | `projects/benchmark-lab/` | Runs only user-requested local/network measurements; no shell injection. |
| PacketScope | `projects/packetscope/` | Reads local captures; no decryption; redaction supported. |
| SDK Starter | `projects/sdk-starter/` | Example code only; mock adapter by default. |
| SupplyChain Watch | `projects/supplychain-watch/` | Local manifest scanning; no undisclosed uploads. |
| Network Sandbox | `projects/network-sandbox/` | Simulates scenarios; no privileged system changes by default. |
| Observatory | `backend/`, `frontend/` | Local dashboard; demo mode default; live capture opt-in. |
| Trust Ledger | `projects/trust-ledger/` | Local hash-verified records; no implicit trust claims. |

## Security principles (enforced by design)

- **No custom crypto.** Cryptographic operations use maintained libraries (e.g., Python `cryptography`). We do not implement our own primitives.
- **No hidden network behavior.** Tools do not transmit certificates, keys, or captured data anywhere. Any network action must be explicit and user-initiated.
- **No secrets.** No hardcoded credentials, tokens, or private keys. Sensitive env vars are redacted in diagnostics.
- **Safe defaults.** Demo/read-only modes are default. Live capture/privileged actions require explicit opt-in.
- **Input validation.** File paths, certificate inputs, command arguments, and config values are validated; malformed input produces safe errors.
- **Least privilege.** No silent system changes. No routing/firewall/DNS/driver changes without explicit confirmation (and most tools do not perform them at all).
- **Honest claims.** Simulated data is labeled. We do not claim Dausos compatibility beyond what is verified against the official spec/implementation. We do not claim audits that did not happen.

## Reporting a vulnerability

If you find a security issue in this repository:

1. **Do not** open a public GitHub issue with exploit details.
2. Report privately to the repository maintainer/owner with: affected component, version/commit, reproduction steps, impact assessment, and any suggested fix.
3. Allow reasonable time for a fix before public disclosure.

If the issue is in the upstream Dausos protocol/official implementations, report it per upstream guidance: https://github.com/surfshark/dausos/blob/main/SECURITY.md

## Responsible use

- Use only on systems and networks you own or have explicit written authorization to test.
- Do not attack public VPN infrastructure.
- Do not decrypt encrypted VPN traffic without legitimate access to the relevant keys.
- Do not collect private browsing contents, credentials, or unrelated payload data.

## Dependency and supply-chain hygiene

- Dependencies should be pinned where practical and scanned in CI.
- SBOM/provenance tooling is provided by `projects/supplychain-watch/`.
- Review dependency licenses before redistribution.

## Limitations

- This ecosystem provides educational/diagnostic tooling. It is not a VPN client, not a VPN server, and not a replacement for the official Dausos implementation.
- PacketScope and Observatory inspect metadata/local captures; they do not prove protocol security and do not decrypt Dausos traffic.
- CertGuard performs X.509 parsing/verification operations; it does **not** implement ML-DSA certificate validation beyond what the underlying `cryptography` library supports. ML-DSA support is reported honestly by the tool.
