from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


@dataclass
class LedgerEntry:
    id: str
    kind: str  # release | advisory | audit | note
    title: str
    artifact: str | None
    sha256: str | None
    source: str | None
    verification_status: str  # verified | unverified | not-applicable
    created_at_utc: str
    notes: str | None = None


def _hash_record(record: dict[str, Any]) -> str:
    blob = json.dumps(record, sort_keys=True, separators=(',', ':')).encode('utf-8')
    return hashlib.sha256(blob).hexdigest()


def load_ledger(path: str | Path) -> dict[str, Any]:
    p = Path(path)
    if not p.exists():
        return {"version": 1, "entries": []}
    return json.loads(p.read_text(encoding="utf-8"))


def save_ledger(path: str | Path, ledger: dict[str, Any]) -> None:
    p = Path(path)
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(ledger, indent=2), encoding="utf-8")


def add_entry(path: str | Path, *, kind: str, title: str, artifact: str | None, sha256: str | None, source: str | None, verification_status: str, notes: str | None = None) -> dict[str, Any]:
    if kind not in {"release", "advisory", "audit", "note"}:
        raise ValueError("kind must be release|advisory|audit|note")
    if verification_status not in {"verified", "unverified", "not-applicable"}:
        raise ValueError("verification_status must be verified|unverified|not-applicable")
    ledger = load_ledger(path)
    entry = LedgerEntry(
        id=f"{kind}-{len(ledger.get('entries', [])) + 1:04d}",
        kind=kind,
        title=title,
        artifact=artifact,
        sha256=sha256.lower() if sha256 else None,
        source=source,
        verification_status=verification_status,
        created_at_utc=datetime.now(timezone.utc).isoformat(),
        notes=notes,
    )
    rec = asdict(entry)
    rec["record_hash"] = _hash_record(rec)
    ledger.setdefault("entries", []).append(rec)
    save_ledger(path, ledger)
    return rec


def verify_ledger(path: str | Path) -> dict[str, Any]:
    ledger = load_ledger(path)
    results = []
    ok = True
    for e in ledger.get("entries", []):
        recorded = e.get("record_hash")
        copy = {k: v for k, v in e.items() if k != "record_hash"}
        actual = _hash_record(copy)
        match = recorded == actual
        if not match:
            ok = False
        # optional artifact verification
        artifact_ok = None
        if e.get("artifact") and e.get("sha256"):
            p = Path(e["artifact"])
            if p.exists() and p.is_file():
                h = hashlib.sha256(p.read_bytes()).hexdigest()
                artifact_ok = (h.lower() == str(e["sha256"]).lower())
                if artifact_ok is False:
                    ok = False
            else:
                artifact_ok = None
        results.append({"id": e.get("id"), "record_hash_match": match, "artifact_hash_match": artifact_ok, "verification_status": e.get("verification_status")})
    return {"ok": ok, "entry_count": len(results), "results": results}
