from __future__ import annotations

import argparse
import json
from pathlib import Path

from .core import load_profile, run_simulation


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="network-sandbox", description="Declarative local network-condition simulation (no system changes).")
    sub = p.add_subparsers(dest="cmd", required=True)
    run = sub.add_parser("run", help="Run a simulation scenario")
    run.add_argument("--profile", required=True, help="Path to profile JSON")
    run.add_argument("--packets", type=int, default=100)
    run.add_argument("--seed", type=int, default=42)
    run.add_argument("--apply-delay", action="store_true", help="Actually sleep delays (slow, but demonstrates timing). Default is dry simulation.")
    run.add_argument("--out", help="Write JSON report")
    args = p.parse_args(argv)

    profile = load_profile(args.profile)
    result = run_simulation(profile, packets=args.packets, seed=args.seed, apply_delay=args.apply_delay)
    text = json.dumps(result, indent=2)
    print(text)
    if args.out:
        Path(args.out).write_text(text, encoding="utf-8")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
