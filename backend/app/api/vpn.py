from fastapi import APIRouter
from app.services.vpn_detection import detect_vpn
from app.services.events import record_event

router = APIRouter(tags=["vpn"])


@router.get("/vpn/status")
def vpn_status():
    result = detect_vpn()
    status = result.get("status")
    primary = result.get("primary_detection") or {}
    provider = primary.get("detected_provider")
    sev = "info"
    if status == "CONNECTED":
        summary = f"VPN detected: {provider or 'unknown provider'}."
    elif status == "DETECTING":
        summary = "Possible VPN software/tunnel detected, but active tunnel not confirmed."
        sev = "warning"
    else:
        summary = "No active VPN tunnel detected."
    try:
        record_event("vpn_status_checked", summary, severity=sev, source="vpn_detection", details={
            "status": status,
            "provider": provider,
            "confidence": primary.get("confidence"),
        })
    except Exception:
        pass
    return result
