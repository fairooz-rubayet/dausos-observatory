from fastapi import APIRouter
from app.services.vpn_detection import detect_vpn
from app.services.pq_tunnel_integration import detect_dausos
from app.services.security_assessment import assess_post_quantum, assess_connection
from app.services.events import record_event

router = APIRouter(tags=["assessment"])


@router.get("/assessment/security")
def security_assessment():
    vpn = detect_vpn()
    dausos = detect_dausos()
    conn = assess_connection(vpn)
    pq = assess_post_quantum(vpn, dausos)
    try:
        record_event("security_assessment_run", f"PQ status: {pq.get('status')}", severity="info", source="assessment", details={
            "vpn_status": vpn.get("status"),
            "pq_status": pq.get("status"),
            "pq_confidence": pq.get("confidence"),
        })
    except Exception:
        pass
    return {
        "vpn": conn,
        "post_quantum": pq,
        "pq_tunnel_local": {
            "client_installed": dausos.get("client_installed"),
            "binaries_found": len(dausos.get("binaries", [])),
            "session_status": dausos.get("session_status"),
        },
        "honesty_notice": "UNKNOWN means evidence is insufficient to confirm negotiation; it is not proof of absence or presence.",
    }
