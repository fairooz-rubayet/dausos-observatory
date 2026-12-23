# Protocol Doctor (QUANTUMGUARD ECOSYSTEM)

Read-only diagnostic CLI for Dausos development environments.

## Features
- Environment and dependency checks (`git`, `python`, `node`, `cargo`, PATH, home config path).
- Sensitive environment variable redaction (values never printed).
- Config validation for a basic TOML config (`config validate <path>`).
- Human-readable and JSON output.
- Read-only: makes no system changes.

## Usage
```bash
cargo run, check
cargo run, check --json
cargo run, version
cargo run, config validate ./config.toml
```

## Exit codes
- `0` ok / valid
- `1` warnings
- `2` failures / invalid config

## Security
- Never prints secrets.
- Never executes privileged commands.
- Does not modify system configuration.

## Tests
```bash
cargo test
```

## Notes
- This tool does not claim to establish real Dausos connections.
- Config validation is basic and syntactic/semantic for known keys; it does not prove interoperability with official Dausos client/server.
