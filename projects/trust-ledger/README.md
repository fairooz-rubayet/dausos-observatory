# Trust Ledger (QUANTUMGUARD ECOSYSTEM)

Local ledger for release, advisory, and audit-reference records with hash verification.

## Features
- Add entries (`release`, `advisory`, `audit`, `note`) with explicit verification status.
- Stores a SHA-256 `record_hash` per entry for tamper detection.
- `verify` checks record hashes and, when an artifact path + expected SHA-256 are provided, verifies the artifact.

## Usage
```bash
pip install -e ".[dev]"
trust-ledger --ledger ledger.json add --kind release --title "v0.1.0" --status unverified --source "local build"
trust-ledger --ledger ledger.json list
trust-ledger --ledger ledger.json verify
```

## Honesty
- `verification_status` is explicit (`verified` / `unverified` / `not-applicable`).
- The ledger does not prove an external audit happened unless a verifiable reference is recorded.

## Tests
```bash
pytest -q
```
