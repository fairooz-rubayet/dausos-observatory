from __future__ import annotations

import argparse
import json
from pathlib import Path

from .core import run_command_benchmark, save_csv, save_json


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="benchmark-lab", description="Reproducible local command benchmark runner (QUANTUMGUARD ECOSYSTEM).")
    p.add_argument("--name", default="benchmark", help="Benchmark name")
    p.add_argument("--runs", type=int, default=3, help="Number of runs (1-100)")
    p.add_argument("--timeout", type=int, default=30, help="Timeout seconds per run")
    p.add_argument("--json-out", help="Write JSON result to file")
    p.add_argument("--csv-out", help="Write CSV samples to file")
    p.add_argument("command", nargs=argparse.REMAINDER, help="Command to run (prefix with --). Example: benchmark-lab --runs 5 -- python -c \"print('hi')\"")
    args = p.parse_args(argv)

    cmd = list(args.command)
    if cmd and cmd[0] == "--":
        cmd = cmd[1:]
    if not cmd:
        p.error("a command is required. Example: benchmark-lab --name echo --runs 3 -- python -c \"print('ok')\"")

    result = run_command_benchmark(args.name, cmd, runs=args.runs, timeout_s=args.timeout)
    payload = result.__dict__
    print(json.dumps(payload, indent=2))
    if args.json_out:
        save_json(result, Path(args.json_out))
    if args.csv_out:
        save_csv(result, Path(args.csv_out))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
