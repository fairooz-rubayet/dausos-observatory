from __future__ import annotations

import argparse
import json
from pathlib import Path

from .core import scan_path


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="supplychain-watch", description="Local dependency/manifest inventory and provenance reporter.")
    p.add_argument("path", nargs="?", default=".", help="Root path to scan")
    p.add_argument("--out", help="Write JSON report to file")
    args = p.parse_args(argv)
    report = scan_path(args.path)
    text = json.dumps(report, indent=2)
    print(text)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
