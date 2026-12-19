from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
import statistics
import platform
import subprocess
import shutil

router = APIRouter()

class BenchmarkRequest(BaseModel):
    name: str = "manual-benchmark"
    target_host: Optional[str] = None  # e.g. 1.1.1.1 for ping; must be authorized/appropriate
    ping_count: int = 4
    mode: str = "demo"  # demo|live
    notes: Optional[str] = None

def _ping(host: str, count: int):
    # Cross-platform ping. No shell injection: list args only.
    if not host or len(host) > 253:
        return {"error": "invalid host"}
    exe = shutil.which("ping")
    if not exe:
        return {"error": "ping not found on system"}
    sys = platform.system().lower()
    args = [exe, "-n", str(count), host] if "windows" in sys else [exe, "-c", str(count), host]
    try:
        p = subprocess.run(args, capture_output=True, text=True, timeout=60)
        out = (p.stdout or "") + "\n" + (p.stderr or "")
        # crude parse of times: "time=XXms" or "time<1ms"
        import re
        times = []
        for m in re.finditer(r"time[=<]([0-9.]+)\s*ms", out, re.IGNORECASE):
            times.append(float(m.group(1)))
        return {
            "host": host, "count": count, "returncode": p.returncode,
            "samples_ms": times,
            "min_ms": min(times) if times else None,
            "max_ms": max(times) if times else None,
            "avg_ms": round(statistics.mean(times),2) if times else None,
            "median_ms": round(statistics.median(times),2) if times else None,
            "stdev_ms": round(statistics.pstdev(times),2) if len(times) > 1 else 0.0 if times else None,
            "raw_output_tail": "\n".join(out.splitlines()[-10:]),
        }
    except Exception as e:
        return {"error": str(e)}

@router.post("/benchmarks/run")
def run_benchmark(req: BenchmarkRequest):
    # Honest: only runs what is requested; demo mode returns labeled simulated sample.
    if req.mode == "demo" or not req.target_host:
        samples = [24.1, 25.0, 23.8, 24.6, 25.3, 24.2]
        return {
            "status": "ok", "mode": "demo", "simulated": True,
            "name": req.name,
            "target_host": req.target_host,
            "notes": req.notes,
            "latency_ms": {"samples": samples, "avg": statistics.mean(samples), "median": statistics.median(samples), "stdev": statistics.pstdev(samples)},
            "disclaimer": "SIMULATED demo data. Not a real network measurement."
        }
    res = _ping(req.target_host, max(1, min(req.ping_count, 20)))
    return {"status": "ok", "mode": "live", "simulated": False, "name": req.name, "notes": req.notes, "latency": res, "disclaimer": "Real ping measurement only. No throughput/VPN comparison was fabricated."}
