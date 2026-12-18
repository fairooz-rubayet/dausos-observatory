import sqlite3
from pathlib import Path
from app.core.config import settings

def get_conn():
    settings.data_dir.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(settings.db_path)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    conn = get_conn()
    cur = conn.cursor()
    cur.executescript("""
    CREATE TABLE IF NOT EXISTS experiments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        type TEXT NOT NULL,
        mode TEXT NOT NULL,
        status TEXT NOT NULL,
        started_at TEXT NOT NULL,
        ended_at TEXT,
        env_json TEXT,
        notes TEXT
    );
    CREATE TABLE IF NOT EXISTS metric_samples (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        experiment_id INTEGER,
        ts TEXT NOT NULL,
        metric TEXT NOT NULL,
        value REAL,
        unit TEXT,
        source TEXT
    );
    CREATE TABLE IF NOT EXISTS findings (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        experiment_id INTEGER,
        severity TEXT,
        category TEXT,
        title TEXT,
        evidence_json TEXT
    );
    """)
    conn.commit()
    conn.close()
