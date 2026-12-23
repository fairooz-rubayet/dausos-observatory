# Network Sandbox (QUANTUMGUARD ECOSYSTEM)

Declarative local network-condition simulation (no privileged system changes).

## Features
- JSON profiles for latency/jitter/loss.
- Deterministic simulations via seed.
- Reports delivery/loss/delay stats.
- No `tc`, no firewall rules, no admin privileges.

## Usage
```bash
pip install -e ".[dev]"
network-sandbox run --profile scenarios/high-latency-loss.json --packets 1000 --seed 42
```

## Limitations
- Simulation only; it does not alter real OS networking.
- Use for planning/education and reproducible scenario math, not for claiming real-world VPN performance.

## Tests
```bash
pytest -q
```
