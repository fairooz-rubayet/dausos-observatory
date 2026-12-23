# Contributing to QUANTUMGUARD ECOSYSTEM

Thank you for contributing. This repository is an independent, community-maintained ecosystem of tools for learning about and working around the open-source Dausos VPN protocol by Surfshark.

## Ground rules

- **Be honest.** Do not claim features are implemented when they are not. Do not claim Dausos compatibility unless verified against the official spec/implementation.
- **Be safe.** No custom cryptographic primitives. No hidden telemetry. No undisclosed network requests. No attacks against public infrastructure.
- **Be respectful.** Follow the [Code of Conduct](CODE_OF_CONDUCT.md).
- **Keep changes scoped.** Prefer small, reviewable pull requests.

## Development setup

### Prerequisites
- Node.js 20+ and npm
- Python 3.11+
- Rust (stable) and Cargo
- Git

### Observatory (existing app)
```bash
cd backend
python -m venv .venv
# Windows: .\.venv\Scripts\activate
# Unix:    source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000

cd frontend
npm install
npm run dev
```

### Protocol Explorer
```bash
cd projects/protocol-explorer
npm install
npm run dev
npm run test
npm run build
```

### CertGuard
```bash
cd projects/certguard
python -m venv .venv
# activate venv
pip install -e ".[dev]"
pytest
ruff check .
```

### Protocol Doctor
```bash
cd projects/protocol-doctor
cargo fmt --check
cargo clippy, -D warnings
cargo test
cargo run, check
```

## Pull requests

1. Fork and create a branch.
2. Make the change with tests.
3. Update documentation if behavior changes.
4. Run relevant tests locally.
5. Open a PR using the template.

## Security issues

Do **not** open a public issue for a suspected vulnerability. See [SECURITY.md](SECURITY.md).

## License

By contributing, you agree that your contributions are licensed under the Apache License 2.0 (see [LICENSE](LICENSE)), unless a file states otherwise.
