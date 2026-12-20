from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.core.config import settings


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _db_path() -> Path:
    # reuse backend data dir
    p = Path(settings.data_dir) / "quantumguard.db"
    p.parent.mkdir(parents=True, exist_ok=True)
    return p


def _conn() -> sqlite3.Connection:
    conn = sqlite3.connect(str(_db_path()))
    conn.row_factory = sqlite3.Row
    return conn


def init_events_db() -> None:
    conn = _conn()
    try:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS security_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                severity TEXT NOT NULL,
                event_type TEXT NOT NULL,
                source TEXT NOT NULL,
                summary TEXT NOT NULL,
                details_json TEXT NOT NULL
            )
            """
        )
        conn.commit()
    finally:
        conn.close()


SENSITIVE_KEYS = {"password", "token", "secret", "private_key", "credential", "credentials", "api_key"}


def _redact(obj: Any) -> Any:
    if isinstance(obj, dict):
        out = {}
        for k, v in obj.items():
            if str(k).lower() in SENSITIVE_KEYS:
                out[k] = "[REDACTED]"
            else:
                out[k] = _redact(v)
        return out
    if isinstance(obj, list):
        return [_redact(x) for x in obj]
    return obj


def record_event(event_type: str, summary: str, severity: str = "info", source: str = "quantumguard", details: dict[str, Any] | None = None) -> dict[str, Any]:
    init_events_db()
    safe_details = _redact(details or {})
    ts = _now()
    conn = _conn()
    try:
        cur = conn.execute(
            "INSERT INTO security_events (timestamp, severity, event_type, source, summary, details_json) VALUES (?, ?, ?, ?, ?, ?)",
            (ts, severity, event_type, source, summary, json.dumps(safe_details, ensure_ascii=False)),
        )
        conn.commit()
        eid = cur.lastrowid
    finally:
        conn.close()
    return {"id": eid, "timestamp": ts, "severity": severity, "event_type": event_type, "source": source, "summary": summary, "details": safe_details}


def list_events(limit: int = 100) -> list[dict[str, Any]]:
    init_events_db()
    limit = max(1, min(int(limit), 500))
    conn = _conn()
    try:
        rows = conn.execute(
            "SELECT id, timestamp, severity, event_type, source, summary, details_json FROM security_events ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    finally:
        conn.close()
    out = []
    for r in rows:
        try:
            details = json.loads(r["details_json"])
        except Exception:
            details = {}
        out.append({
            "id": r["id"],
            "timestamp": r["timestamp"],
            "severity": r["severity"],
            "event_type": r["event_type"],
            "source": r["source"],
            "summary": r["summary"],
            "details": details,
        })
    return out
