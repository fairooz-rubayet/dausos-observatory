from __future__ import annotations

import json
import random
import time
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any


@dataclass
class NetworkProfile:
    name: str
    latency_ms: float = 0.0
    jitter_ms: float = 0.0
    loss_rate: float = 0.0  # 0..1
    bandwidth_kbps: float | None = None  # informational only in simulation

    def validate(self) -> None:
        if not self.name:
            raise ValueError("profile.name is required")
        if self.latency_ms < 0 or self.jitter_ms < 0:
            raise ValueError("latency/jitter must be >= 0")
        if not (0.0 <= self.loss_rate <= 1.0):
            raise ValueError("loss_rate must be between 0 and 1")
        if self.bandwidth_kbps is not None and self.bandwidth_kbps <= 0:
            raise ValueError("bandwidth_kbps must be > 0 when set")


def load_profile(path: str | Path) -> NetworkProfile:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    profile = NetworkProfile(**data)
    profile.validate()
    return profile


def simulate_packet(profile: NetworkProfile, rng: random.Random) -> dict[str, Any]:
    """Simulate one packet delivery decision. No real network changes."""
    lost = rng.random() < profile.loss_rate
    jitter = rng.uniform(-profile.jitter_ms, profile.jitter_ms) if profile.jitter_ms > 0 else 0.0
    delay = max(0.0, profile.latency_ms + jitter)
    return {"lost": lost, "delay_ms": round(delay, 3)}


def run_simulation(profile: NetworkProfile, packets: int = 100, seed: int = 42, apply_delay: bool = False) -> dict[str, Any]:
    profile.validate()
    if packets < 1 or packets > 100000:
        raise ValueError("packets must be between 1 and 100000")
    rng = random.Random(seed)
    delivered = 0
    lost = 0
    delays: list[float] = []
    for _ in range(packets):
        r = simulate_packet(profile, rng)
        if r["lost"]:
            lost += 1
        else:
            delivered += 1
            delays.append(r["delay_ms"])
            if apply_delay:
                time.sleep(r["delay_ms"] / 1000.0)
    avg_delay = sum(delays) / len(delays) if delays else 0.0
    return {
        "profile": asdict(profile),
        "packets": packets,
        "delivered": delivered,
        "lost": lost,
        "observed_loss_rate": round(lost / packets, 6),
        "avg_delay_ms": round(avg_delay, 3),
        "min_delay_ms": round(min(delays), 3) if delays else None,
        "max_delay_ms": round(max(delays), 3) if delays else None,
        "seed": seed,
        "applied_real_delay": apply_delay,
        "note": "Simulation only. No system network settings were changed.",
    }
