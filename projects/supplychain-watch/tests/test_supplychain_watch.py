from __future__ import annotations

from pathlib import Path

from supplychain_watch.core import scan_path


def test_scan_path_finds_manifests(tmp_path: Path):
    (tmp_path / "requirements.txt").write_text("requests==2.31.0\n# comment\ncryptography>=42.0.0\n", encoding="utf-8")
    (tmp_path / "package.json").write_text('{"dependencies":{"react":"^18.3.1"},"devDependencies":{"vitest":"^2.1.5"}}', encoding="utf-8")
    report = scan_path(tmp_path)
    assert report["manifest_count"] == 2
    names = {d['name'] for m in report['manifests'] for d in m['dependencies']}
    assert "requests" in names
    assert "react" in names
