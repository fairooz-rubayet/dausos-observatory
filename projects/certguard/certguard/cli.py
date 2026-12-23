from __future__ import annotations

import argparse
import json
import sys
from typing import Any

from .core import CertGuardError, inspect_certificate, to_human, to_json, verify_chain, verify_pin


def _emit(data: dict[str, Any], as_json: bool) -> None:
    if as_json:
        print(to_json(data))
    else:
        print(to_human(data))


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(
        prog="certguard",
        description="CertGuard: X.509 certificate inspection and verification toolkit (QUANTUMGUARD ECOSYSTEM).",
    )
    sub = p.add_subparsers(dest="command", required=True)

    ins = sub.add_parser("inspect", help="Inspect an X.509 certificate (PEM or DER).")
    ins.add_argument("certificate", help="Path to certificate file (.pem/.der/.crt/.cer)")
    ins.add_argument("--json", action="store_true", help="Output JSON")

    fp = sub.add_parser("fingerprint", help="Print SHA-256 fingerprint (DER) of a certificate.")
    fp.add_argument("certificate", help="Path to certificate file")
    fp.add_argument("--json", action="store_true", help="Output JSON")

    pin = sub.add_parser("verify-pin", help="Verify a certificate SHA-256 fingerprint pin.")
    pin.add_argument("certificate", help="Path to certificate file")
    pin.add_argument("--sha256", required=True, help="Expected SHA-256 fingerprint (hex or base64)")
    pin.add_argument("--json", action="store_true", help="Output JSON")

    chain = sub.add_parser("verify-chain", help="Verify certificate against a trusted CA bundle.")
    chain.add_argument("certificate", help="Path to leaf certificate file")
    chain.add_argument("--ca-bundle", required=True, help="Path to trusted CA bundle (PEM; may contain multiple certs)")
    chain.add_argument("--json", action="store_true", help="Output JSON")

    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        if args.command == "inspect":
            data = inspect_certificate(args.certificate).to_dict()
            _emit(data, args.json)
            return 0
        if args.command == "fingerprint":
            summary = inspect_certificate(args.certificate)
            data = {
                "source": summary.source,
                "format": summary.format,
                "sha256": summary.sha256_fingerprint,
                "subject": summary.subject,
                "issuer": summary.issuer,
            }
            _emit(data, args.json)
            return 0
        if args.command == "verify-pin":
            data = verify_pin(args.certificate, args.sha256)
            _emit(data, args.json)
            return 0 if data["match"] else 2
        if args.command == "verify-chain":
            data = verify_chain(args.certificate, args.ca_bundle)
            _emit(data, args.json)
            return 0 if data["verified"] else 2
        parser.print_help()
        return 1
    except CertGuardError as e:
        msg = {"error": str(e), "type": "CertGuardError"}
        if getattr(args, "json", False):
            print(json.dumps(msg, indent=2), file=sys.stdout)
        else:
            print(f"error: {e}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        print("error: interrupted", file=sys.stderr)
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
