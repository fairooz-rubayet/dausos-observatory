# Benchmark Lab (QUANTUMGUARD ECOSYSTEM)

Reproducible local command benchmark runner with environment metadata and JSON/CSV export.

## Features
- Runs a user-specified command N times (no shell).
- Captures duration stats (min/max/mean/median/stdev) and return codes.
- Records environment metadata (OS, machine, Python version).
- Exports JSON and CSV.

## Usage
```bash
pip install -e ".[dev]"
benchmark-lab --name python-noop --runs 5 --json-out result.json --csv-out result.csv, python -c "pass"
```

## Safety / honesty
- Results are environment-dependent. Compare only like-for-like runs.
- No fabricated performance claims.
- No network access unless the command you choose uses network.

## Tests
```bash
pytest -q
```
