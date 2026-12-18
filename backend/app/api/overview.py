from fastapi import APIRouter
import psutil
import platform
from datetime import datetime, timezone
from app.core.config import settings

router = APIRouter()

@router.get("/health")
def health():
    return {"status": "ok", "app": settings.app_name, "demo_mode": settings.demo_mode}

@router.get("/overview")
def overview():
    # Real local metrics only; tunnel/protocol status is unknown unless integrated.
    net = psutil.net_io_counters()
    mem = psutil.virtual_memory()
    return {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "mode": "demo" if settings.demo_mode else "live",
        "tunnel": {
            "status": "disconnected",  # Honest default: no Dausos integration active
            "detail": "No Dausos client integration active. Connect dausos-cli/client in an authorized test environment to observe live session state."
        },
        "system": {
            "platform": platform.platform(),
            "cpu_percent": psutil.cpu_percent(interval=0.1),
            "memory_percent": mem.percent,
            "memory_used_mb": round(mem.used / 1024 / 1024, 1),
            "memory_total_mb": round(mem.total / 1024 / 1024, 1),
        },
        "network": {
            "bytes_sent": net.bytes_sent,
            "bytes_recv": net.bytes_recv,
            "packets_sent": net.packets_sent,
            "packets_recv": net.packets_recv,
        },
        "capture": {
            "active": False,
            "packets_captured": 0,
            "note": "Live capture disabled by default. Enable explicitly and run with required privileges."
        }
    }
