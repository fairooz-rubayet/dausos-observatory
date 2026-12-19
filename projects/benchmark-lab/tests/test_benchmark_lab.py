from __future__ import annotations

import json
import sys
from pathlib import Path

from benchmark_lab.core import run_command_benchmark, save_csv, save_json


def test_run_command_benchmark():
    result = run_command_benchmark("py", [sys.executable, "-c", "print('ok')"], runs=2)
    assert result.runs == 2
    assert len(result.durations_ms) == 2
    assert result.return_codes == [0, 0]
    assert result.mean_ms >= 0


def test_save_outputs(tmp_path: Path):
    result = run_command_benchmark("py", [sys.executable, "-c", "pass"], runs=1)
    jp = save_json(result, tmp_path / "r.json")
    cp = save_csv(result, tmp_path / "r.csv")
    data = json.loads(jp.read_text(encoding="utf-8"))
    assert data["name"] == "py"
    assert cp.exists()
    lines = cp.read_text(encoding="utf-8").strip().splitlines()
    assert lines[0] == "run,duration_ms,return_code"
    assert len(lines) == 2
