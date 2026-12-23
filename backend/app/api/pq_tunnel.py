from fastapi import APIRouter, Body
from app.services.pq_tunnel_integration import detect_dausos, validate_config_text
from app.services.server_config import validate_server_config_text, validate_auth_file_text
from app.services.events import record_event
from app.services import tunnel_manager

router = APIRouter(tags=["pq-tunnel"])


@router.get("/pq-tunnel/status")
def pq_tunnel_status():
    result = detect_dausos()
    try:
        record_event("pq_tunnel_status_checked", "Dausos local status checked", severity="info", source="pq_tunnel", details={
            "client_installed": result.get("client_installed"),
            "binaries_found": len(result.get("binaries", [])),
        })
    except Exception:
        pass
    return result


@router.post("/pq-tunnel/validate-config")
def pq_tunnel_validate_config(payload: dict = Body(...)):
    # Accepts { "content": "...", "filename": "..." } - does NOT store content.
    content = str(payload.get("content") or "")
    filename = str(payload.get("filename") or "config.json")[:128]
    # basic filename safety
    filename = "".join(c for c in filename if c.isalnum() or c in "._-") or "config.json"
    res = validate_config_text(content, filename=filename)
    try:
        record_event("pq_tunnel_config_validated", f"Config validation {'ok' if res.get('ok') else 'failed'}: {filename}", severity="info" if res.get("ok") else "warning", source="pq_tunnel", details={
            "ok": res.get("ok"),
            "error_count": len(res.get("errors", [])),
            "warning_count": len(res.get("warnings", [])),
        })
    except Exception:
        pass
    return res


@router.post("/pq-tunnel/validate-server-config")
def pq_tunnel_validate_server_config(payload: dict = Body(...)):
    content = str(payload.get("content") or "")
    filename = str(payload.get("filename") or "server-options.json")[:128]
    filename = "".join(c for c in filename if c.isalnum() or c in "._-") or "server-options.json"
    res = validate_server_config_text(content)
    res["filename"] = filename
    try:
        record_event("pq_tunnel_server_config_validated", f"Server config validation {'ok' if res.get('ok') else 'failed'}: {filename}", severity="info" if res.get("ok") else "warning", source="pq_tunnel", details={"ok": res.get("ok"), "errors": len(res.get("errors", [])), "warnings": len(res.get("warnings", []))})
    except Exception:
        pass
    return res


@router.post("/pq-tunnel/validate-server-auth")
def pq_tunnel_validate_server_auth(payload: dict = Body(...)):
    content = str(payload.get("content") or "")
    res = validate_auth_file_text(content)
    try:
        record_event("pq_tunnel_server_auth_validated", f"Server auth validation {'ok' if res.get('ok') else 'failed'}", severity="info" if res.get("ok") else "warning", source="pq_tunnel", details={"ok": res.get("ok"), "user_count": res.get("user_count", 0)})
    except Exception:
        pass
    return res


@router.get("/pq-tunnel/tunnel/status")
def pq_tunnel_tunnel_status():
    return tunnel_manager.status()


@router.post("/pq-tunnel/server/start")
def pq_tunnel_server_start(payload: dict = Body(...)):
    res = tunnel_manager.start_server(
        options_path=str(payload.get("options_path") or ""),
        auth_path=str(payload.get("auth_path") or ""),
        binary_path=str(payload.get("binary_path") or ""),
        confirm=bool(payload.get("confirm")),
        confirm_token=str(payload.get("confirm_token") or ""),
    )
    try:
        record_event("pq_tunnel_server_start", f"Server start {'ok' if res.get('ok') else 'failed'}", severity="info" if res.get('ok') else "warning", source="pq_tunnel", details={"ok": res.get("ok"), "error": res.get("error")})
    except Exception:
        pass
    return res


@router.post("/pq-tunnel/server/stop")
def pq_tunnel_server_stop():
    res = tunnel_manager.stop_server(confirm=True)
    try:
        record_event("pq_tunnel_server_stop", f"Server stop {'ok' if res.get('ok') else 'failed'}", severity="info" if res.get("ok") else "warning", source="pq_tunnel", details={"ok": res.get("ok")})
    except Exception:
        pass
    return res


@router.post("/pq-tunnel/client/connect")
def pq_tunnel_client_connect(payload: dict = Body(...)):
    res = tunnel_manager.connect_client(
        options_path=str(payload.get("options_path") or ""),
        auth_path=str(payload.get("auth_path") or ""),
        binary_path=str(payload.get("binary_path") or ""),
        confirm=bool(payload.get("confirm")),
        confirm_token=str(payload.get("confirm_token") or ""),
        risk_ack=str(payload.get("risk_ack") or ""),
    )
    try:
        record_event("pq_tunnel_client_connect", f"Client connect {'ok' if res.get('ok') else 'failed'}", severity="info" if res.get("ok") else "warning", source="pq_tunnel", details={"ok": res.get("ok"), "error": res.get("error")})
    except Exception:
        pass
    return res


@router.post("/pq-tunnel/client/disconnect")
def pq_tunnel_client_disconnect():
    res = tunnel_manager.disconnect_client(confirm=True)
    try:
        record_event("pq_tunnel_client_disconnect", f"Client disconnect {'ok' if res.get('ok') else 'failed'}", severity="info" if res.get("ok") else "warning", source="pq_tunnel", details={"ok": res.get("ok")})
    except Exception:
        pass
    return res


@router.post("/pq-tunnel/cleanup")
def pq_tunnel_cleanup():
    res = tunnel_manager.cleanup_all()
    try:
        record_event("pq_tunnel_cleanup", f"Cleanup {'ok' if res.get('ok') else 'failed'}", severity="info" if res.get("ok") else "warning", source="pq_tunnel", details={"ok": res.get("ok")})
    except Exception:
        pass
    return res
