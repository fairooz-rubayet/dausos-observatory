# CertGuard (QUANTUMGUARD ECOSYSTEM)

CertGuard is a local X.509 certificate inspection and verification CLI.

It is designed for defensive inspection workflows (for example checking a certificate fingerprint before trusting it). It does **not** transmit certificates anywhere.

## Features

- Inspect X.509 certificates (PEM or DER).
- Show subject/issuer, validity, SANs, key type, extensions.
- Compute SHA-256 fingerprint over DER-encoded certificate.
- Verify a certificate against an expected SHA-256 pin.
- Verify a certificate against a provided trusted CA bundle (basic chain/signature/time checks).
- Human-readable output or JSON (`--json`).
- Safe errors for malformed input.

## Non-goals / limitations

- Not a full PKI auditor.
- Does not use the system trust store.
- Does not claim Dausos ML-DSA certificate-chain validation unless the underlying `cryptography` library supports the algorithm. If an algorithm is unsupported, CertGuard reports a clear error.
- Does not fetch certificates from the network.
- Never prints or handles private keys.

## Install

```bash
cd projects/certguard
python -m venv .venv
# Windows: .\.venv\Scripts\activate
# Unix:    source .venv/bin/activate
pip install -e ".[dev]"
```

## Usage

```bash
certguard inspect certificate.pem
certguard inspect certificate.pem --json

certguard fingerprint certificate.pem

certguard verify-pin certificate.pem --sha256 FINGERPRINT

certguard verify-chain certificate.pem --ca-bundle roots.pem
```

### Exit codes

- `0` success / verification passed
- `2` verification failed or user-facing input error
- `130` interrupted

## Security considerations

- Input files are read locally; max size 2 MiB.
- Certificate bytes are parsed by `cryptography`; malformed inputs are handled as errors.
- No network access.
- No private key parsing/output.

## Testing

```bash
pytest -q
```

## License

Apache-2.0 (see repository root `LICENSE`).
