from fastapi import APIRouter
from app.core.config import settings

router = APIRouter()

@router.get("/settings")
def get_settings():
    return {
        "demo_mode": settings.demo_mode,
        "allow_live_capture": settings.allow_live_capture,
        "data_dir": str(settings.data_dir),
        "note": "Demo mode is default. Live capture/monitoring requires explicit opt-in and appropriate privileges. No system routing/firewall changes are performed by this API."
    }
