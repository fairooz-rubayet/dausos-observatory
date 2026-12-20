from __future__ import annotations

import json
import platform
import socket
import urllib.request
from datetime import datetime, timezone

from fastapi import APIRouter, Query
from app.services.vpn_detection import detect_vpn
from app.services.events import record_event

router = APIRouter(tags=["diagnostics"])


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@router.get("/diagnostics/network")
def network_diagnostics():
    """Read-only local network diagnostics. No system changes."""
    vpn = detect_vpn()
    # summarize routes/dns
    routes = vpn.get("routes", [])
    dns = vpn.get("dns_servers", [])
    interfaces = vpn.get("interfaces", [])
    default_routes = [r for r in routes if str(r.get("DestinationPrefix")) == "0.0.0.0/0"]
    return {
        "timestamp": _now(),
        "platform": platform.platform(),
        "hostname": socket.gethostname(),
        "interfaces": interfaces,
        "default_routes": default_routes,
        "dns_servers": dns,
        "vpn_status": vpn.get("status"),
        "primary_detection": vpn.get("primary_detection"),
        "limitations": [
            "Local read-only snapshot. Routing/DNS can change at any moment.",
            "Public IP check is a separate explicit action and contacts an external service.",
        ],
    }


@router.get("/diagnostics/public-ip")
def public_ip_check(explicit: bool = Query(False)):
    """Explicit user-initiated public IP lookup. Makes an external HTTPS request ONLY when explicit=true."""
    if not explicit:
        return {
            "ok": False,
            "error": "explicit_confirmation_required",
            "message": "This action makes an external HTTPS request to determine public IP. Call with explicit=true after user confirmation.",
        }
    services = [
        "https://api.ipify.org?format=json",
        "https://ifconfig.me/all.json",
    ]
    last_err = None
    for url in services:
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "QuantumGuard/0.1 (local diagnostics)"})
            with urllib.request.urlopen(req, timeout=5) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
            try:
                data = json.loads(raw)
            except Exception:
                data = {"raw": raw[:500]}
            # normalize
            ip = data.get("ip") or data.get("ip_addr") or data.get("query")
            result = {
                "ok": True,
                "timestamp": _now(),
                "source": url,
                "public_ip": ip,
                "data": {k: v for k, v in data.items() if k in ("ip", "ip_addr", "country", "region", "city", "asn", "org")},
                "note": "Public IP is what the external service sees. If a VPN/overlay is active, this may reflect the tunnel exit.",
            }
            try:
                record_event("public_ip_checked", f"Public IP checked via {url}", severity="info", source="diagnostics", details={"source": url, "ip_present": bool(ip)})
            except Exception:
                pass
            return result
        except Exception as e:
            last_err = f"{e.__class__.__name__}: {e}"
    try:
        record_event("public_ip_check_failed", "Public IP check failed", severity="warning", source="diagnostics", details={"error": str(last_err)[:200]})
    except Exception:
        pass
    return {"ok": False, "timestamp": _now(), "error": last_err or "unknown", "message": "Public IP check failed. Network may be unavailable or blocked."}
