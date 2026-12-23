# Threat Model

## Purpose

This document describes the threat model for the **QUANTUMGUARD ECOSYSTEM** tools (this repository). It is **not** the Dausos protocol threat model. For the protocol's threat model, see the upstream document: https://github.com/surfshark/dausos/blob/main/THREAT-MODEL.md.

## Assets

- Local certificate files provided by users for inspection.
- Local configuration files and environment metadata.
- Local packet capture (PCAP) files provided by users.
- Benchmark results and generated reports.
- Repository/source integrity and release artifacts.

## Trust boundaries

1. **User-provided files** (certs, PCAPs, configs, manifests), untrusted input.
2. **Local OS/environment**, partially trusted; may contain sensitive env vars.
3. **Network targets** (benchmark ping/HTTP), untrusted; only contacted when explicitly requested.
4. **Upstream Dausos spec/repos**, external reference; verified by humans/maintainers, not blindly trusted at runtime.
5. **Dependencies** (npm/pypi/crates), supply-chain risk.

## Threats and mitigations

| Threat | Impact | Mitigation |
|---|---|---|
| Malformed cert/PCAP/config input causes crash or unsafe behavior | DoS / confusing output | Strict parsing, size/format checks, structured errors, tests with invalid fixtures. |
| Path traversal / arbitrary file read via CLI args | Local file disclosure | Resolve/validate paths; operate only on explicit user-supplied files; no implicit globbing over sensitive dirs. |
| Secret leakage in logs/output | Credential exposure | Redact sensitive env vars; never print private keys; no credential collection. |
| Command injection in diagnostic/benchmark subprocesses | Code execution | Never use shell=True; pass argv lists; validate hostnames/inputs. |
| Supply-chain dependency compromise | RCE / backdoor | Minimal deps, pinned/locked where possible, CI dependency scanning, SBOM tooling. |
| Misleading security claims | User harm / false confidence | Explicit labels for simulated/demo data; no "audited/secure" claims; protocol facts sourced to upstream spec. |
| Accidental network exfiltration | Privacy breach | No telemetry; no undisclosed HTTP requests; network actions explicit. |
| Privileged operation abuse | System damage | Read-only defaults; no silent routing/firewall/driver changes. |
| Fake Dausos protocol compatibility | Interop/security failure | Only state compatibility when verified against official implementation; separate "spec-sourced" from "implemented". |

## Out of scope

- Protecting against a compromised local OS or malicious root user.
- Providing VPN transport, encryption, or anonymity.
- Defending against side-channel attacks in upstream cryptographic libraries.
- Verifying the authenticity of upstream Surfshark infrastructure.

## Assumptions

- Users run tools in environments they control.
- Users review outputs before acting on them.
- Cryptographic correctness is delegated to maintained libraries (e.g., Python `cryptography`) and upstream Dausos implementations.
