from __future__ import annotations

import argparse
import json
from pathlib import Path

from .core import PacketScopeError, parse_pcap, to_json


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="packetscope", description="Safe PCAP metadata/flow summary (QUANTUMGUARD ECOSYSTEM).")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("summary", help="Summarize a pcap/pcapng file (metadata only).")
    s.add_argument("capture", help="Path to .pcap/.pcapng file")
    s.add_argument("--no-redact", action="store_true", help="Do not redact IP addresses (use only for trusted/local data)")
    s.add_argument("--json", action="store_true", help="JSON output")
    s.add_argument("--out", help="Write JSON summary to file")
    args = p.parse_args(argv)

    try:
        summary = parse_pcap(args.capture, redact=not args.no_redact)
        if args.out:
            Path(args.out).write_text(to_json(summary), encoding="utf-8")
        if args.json or args.out:
            print(to_json(summary))
        else:
            for k, v in summary.__dict__.items():
                print(f"{k}: {v}")
        return 0
    except PacketScopeError as e:
        print(json.dumps({"error": str(e)}) if args.json else f"error: {e}")
        return 2
