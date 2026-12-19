# Changelog

All notable changes to this repository will be documented in this file.

The format is based on Keep a Changelog, and this project aims to follow Semantic Versioning for tagged releases.

## [Unreleased]

### Added
- Ecosystem monorepo structure with 10 project slots under `projects/` plus existing Observatory.
- Project 1: Protocol Explorer (React + TypeScript) — spec-sourced interactive Dausos protocol reference UI.
- Project 2: CertGuard (Python) — X.509 inspect/fingerprint/verify-pin/verify-chain CLI with tests.
- Project 3: Dausos Doctor (Rust) — read-only diagnostic CLI with JSON output and config validation.
- Project 4: Benchmark Lab (Python) — reproducible benchmark runner with environment metadata and exports.
- Project 5: PacketScope (Python) — PCAP metadata/flow summary with redaction.
- Project 6: SDK Starter (TypeScript) — typed interfaces and mock adapter examples.
- Project 7: SupplyChain Watch (Python) — manifest/dependency/license/provenance report.
- Project 8: Network Sandbox (Python) — declarative network-condition simulation scenarios.
- Project 10: Trust Ledger (Python) — hash-verified release/advisory/audit record ledger.
- Ecosystem docs: README, CONTRIBUTING, SECURITY, CODE_OF_CONDUCT, ARCHITECTURE, THREAT_MODEL, IMPLEMENTATION_PLAN.
- GitHub templates and CI workflow scaffolding.

### Changed
- Expanded root README to describe the full DAUSOS ECOSYSTEM and honest project status.
- Hardened Observatory documentation and security messaging.

### Security
- Documented threat model and responsible-use boundaries.
- Default-safe/read-only behavior emphasized across tooling.
