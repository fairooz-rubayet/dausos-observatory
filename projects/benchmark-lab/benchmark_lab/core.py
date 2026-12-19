from __future__ import annotations

import csv
import json
import platform
import statistics
import subprocess
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


@dataclass
class BenchmarkResult:
    name: str
    command: list[str]
    runs: int
    durations_ms: list[float]
    min_ms: float
    max_ms: float
    mean_ms: float
    median_ms: float
    stdev_ms: float
    return_codes: list[int]
    started_at_utc: str
    finished_at_utc: str
    environment: dict[str, Any]
    note: str


def environment_metadata() -> dict[str, Any]:
    return {
        "platform": platform.platform(),
        "system": platform.system(),
        "release": platform.release(),
        "machine": platform.machine(),
        "python_version": platform.python_version(),
    }


def run_command_benchmark(name: str, command: list[str], runs: int = 3, timeout_s: int = 30) -> BenchmarkResult:
    if not command or not all(isinstance(c, str) and c for c in command):
        raise ValueError("command must be a non-empty list of strings")
    if runs < 1 or runs > 100:
        raise ValueError("runs must be between 1 and 100")
    if timeout_s < 1 or timeout_s > 300:
        raise ValueError("timeout_s must be between 1 and 300")

    started = datetime.now(timezone.utc)
    durations: list[float] = []
    codes: list[int] = []
    for _ in range(runs):
        t0 = time.perf_counter()
        proc = subprocess.run(command, capture_output=True, text=True, timeout=timeout_s, shell=False)
        t1 = time.perf_counter()
        durations.append((t1 - t0) * 1000.0)
        codes.append(proc.returncode)
    finished = datetime.now(timezone.utc)

    return BenchmarkResult(
        name=name,
        command=command,
        runs=runs,
        durations_ms=[round(d, 3) for d in durations],
        min_ms=round(min(durations), 3),
        max_ms=round(max(durations), 3),
        mean_ms=round(statistics.mean(durations), 3),
        median_ms=round(statistics.median(durations), 3),
        stdev_ms=round(statistics.pstdev(durations), 3) if len(durations) > 1 else 0.0,
        return_codes=codes,
        started_at_utc=started.isoformat(),
        finished_at_utc=finished.isoformat(),
        environment=environment_metadata(),
        note="Local command benchmark. Results are environment-dependent; compare only like-for-like runs.",
    )


def save_json(result: BenchmarkResult, path: str | Path) -> Path:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(asdict(result), indent=2), encoding="utf-8")
    return p


def save_csv(result: BenchmarkResult, path: str | Path) -> Path:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    with p.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["run", "duration_ms", "return_code"])
        for i, (d, c) in enumerate(zip(result.durations_ms, result.return_codes), start=1):
            w.writerow([i, d, c])
    return p
