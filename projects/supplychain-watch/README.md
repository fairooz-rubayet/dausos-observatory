# SupplyChain Watch (QUANTUMGUARD ECOSYSTEM)

Local dependency/manifest inventory and provenance reporter.

## Features
- Scans a directory for common manifests (package.json, requirements.txt, pyproject.toml, Cargo.toml, lockfiles).
- Lists declared dependencies (best-effort parsing).
- Computes SHA-256 of each manifest for provenance tracking.
- Outputs JSON report.

## Usage
```bash
pip install -e ".[dev]"
supplychain-watch .
supplychain-watch /path/to/project --out report.json
```

## Limitations
- Local inventory only; no registry lookups.
- Licenses marked `unknown (not resolved)` unless you add resolution (future).
- Not a full SBOM/SPDX generator; it is a lightweight transparency tool.

## Tests
```bash
pytest -q
```
