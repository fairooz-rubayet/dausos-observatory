from __future__ import annotations

import argparse
import json
from pathlib import Path

from .core import add_entry, load_ledger, verify_ledger


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="trust-ledger", description="Local release/advisory/audit reference ledger.")
    p.add_argument("--ledger", default="trust-ledger.json", help="Ledger JSON path")
    sub = p.add_subparsers(dest="cmd", required=True)

    sub.add_parser("list", help="List ledger entries")
    sub.add_parser("verify", help="Verify record hashes (and artifact hashes when present)")

    a = sub.add_parser("add", help="Add an entry")
    a.add_argument("--kind", required=True, choices=["release", "advisory", "audit", "note"])
    a.add_argument("--title", required=True)
    a.add_argument("--artifact")
    a.add_argument("--sha256")
    a.add_argument("--source")
    a.add_argument("--status", default="unverified", choices=["verified", "unverified", "not-applicable"])
    a.add_argument("--notes")

    args = p.parse_args(argv)
    if args.cmd == "list":
        print(json.dumps(load_ledger(args.ledger), indent=2))
        return 0
    if args.cmd == "verify":
        res = verify_ledger(args.ledger)
        print(json.dumps(res, indent=2))
        return 0 if res["ok"] else 2
    if args.cmd == "add":
        rec = add_entry(args.ledger, kind=args.kind, title=args.title, artifact=args.artifact, sha256=args.sha256, source=args.source, verification_status=args.status, notes=args.notes)
        print(json.dumps(rec, indent=2))
        return 0
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
