from __future__ import annotations

from pathlib import Path

from trust_ledger.core import add_entry, verify_ledger


def test_add_and_verify(tmp_path: Path):
    ledger = tmp_path / "ledger.json"
    artifact = tmp_path / "artifact.bin"
    artifact.write_bytes(b"hello")
    import hashlib
    sha = hashlib.sha256(b"hello").hexdigest()
    add_entry(str(ledger), kind="release", title="v0.1.0", artifact=str(artifact), sha256=sha, source="local", verification_status="verified", notes="test")
    res = verify_ledger(str(ledger))
    assert res["ok"] is True
    assert res["results"][0]["artifact_hash_match"] is True


def test_tamper_detected(tmp_path: Path):
    ledger = tmp_path / "ledger.json"
    add_entry(str(ledger), kind="note", title="x", artifact=None, sha256=None, source=None, verification_status="unverified")
    data = __import__("json").loads(ledger.read_text(encoding="utf-8"))
    data["entries"][0]["title"] = "tampered"
    ledger.write_text(__import__("json").dumps(data), encoding="utf-8")
    res = verify_ledger(str(ledger))
    assert res["ok"] is False
