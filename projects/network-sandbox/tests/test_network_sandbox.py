from __future__ import annotations

from network_sandbox.core import NetworkProfile, run_simulation


def test_simulation_deterministic():
    p = NetworkProfile(name="test", latency_ms=50, jitter_ms=10, loss_rate=0.1)
    a = run_simulation(p, packets=100, seed=1, apply_delay=False)
    b = run_simulation(p, packets=100, seed=1, apply_delay=False)
    assert a == b
    assert a["packets"] == 100
    assert 0 <= a["lost"] <= 100


def test_zero_loss():
    p = NetworkProfile(name="clean", latency_ms=10, jitter_ms=0, loss_rate=0.0)
    r = run_simulation(p, packets=20, seed=7, apply_delay=False)
    assert r["lost"] == 0
    assert r["delivered"] == 20
