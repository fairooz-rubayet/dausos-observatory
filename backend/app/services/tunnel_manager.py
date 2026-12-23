from __future__ import annotations

import json
import os
import platform
import shlex
import signal
import subprocess
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.services.pq_tunnel_integration import _redact_text, _safe_run, find_dausos_binaries

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
STATE_PATH = DATA_DIR / "tunnel_state.json"
LOG_DIR = DATA_DIR / "logs"
SERVER_LOG = LOG_DIR / "dausos-server.log"
CLIENT_LOG = LOG_DIR / "dausos-client.log"


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _ensure_dirs() -> None:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    LOG_DIR.mkdir(parents=True, exist_ok=True)


def _load_state() -> dict[str, Any]:
    _ensure_dirs()
    if STATE_PATH.exists():
        try:
            return json.loads(STATE_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {"server": {}, "client": {}, "updated_at": _now()}


def _save_state(state: dict[str, Any]) -> None:
    _ensure_dirs()
    state["updated_at"] = _now()
    STATE_PATH.write_text(json.dumps(state, indent=2), encoding="utf-8")


def _pid_alive(pid: int | None) -> bool:
    if not pid or pid <= 0:
        return False
    try:
        os.kill(pid, 0)
        return True
    except Exception:
        return False


def _tail(path: Path, limit: int = 4000) -> str:
    if not path.exists():
        return ""
    try:
        data = path.read_text(encoding="utf-8", errors="replace")
        return _redact_text(data[-limit:])
    except Exception:
        return ""


def _linux() -> bool:
    return platform.system().lower() == "linux"


def _net_snapshot() -> dict[str, Any]:
    if not _linux():
        return {"supported": False, "reason": "network snapshot only supported on Linux"}
    return {
        "supported": True,
        "captured_at": _now(),
        "ip_br_link": _safe_run(["ip", "-br", "link"], timeout=5),
        "ip_addr": _safe_run(["ip", "addr"], timeout=5),
        "ip_route": _safe_run(["ip", "route"], timeout=5),
        "ip6_route": _safe_run(["ip", "-6", "route"], timeout=5),
        "dns": _safe_run(["sh", "-lc", "resolvectl status 2>/dev/null || cat /etc/resolv.conf 2>/dev/null || true"], timeout=5),
        "ss_tun_listen": _safe_run(["sh", "-lc", "ss -ltnp 2>/dev/null | head -n 50 || true"], timeout=5),
    }


def _find_binary(preferred: str) -> str | None:
    # preferred explicit path
    if preferred:
        p = Path(preferred)
        if p.exists() and p.is_file():
            return str(p)
    for b in find_dausos_binaries():
        name = (b.get("name") or "").lower()
        path = b.get("path") or ""
        if not path:
            continue
        if "server" in preferred.lower() and "server" in name:
            return path
        if "cli" in preferred.lower() and ("cli" in name or "client" in name):
            return path
    # fallback by role
    for b in find_dausos_binaries():
        name = (b.get("name") or "").lower()
        path = b.get("path") or ""
        if "server" in preferred.lower() and "server" in name:
            return path
    for b in find_dausos_binaries():
        name = (b.get("name") or "").lower()
        path = b.get("path") or ""
        if "cli" in preferred.lower() and ("cli" in name or "client" in name):
            return path
    return None


def _tun_exists(name: str = "") -> dict[str, Any]:
    if not _linux():
        return {"supported": False, "exists": False, "name": name}
    res = _safe_run(["ip", "-br", "link"], timeout=5)
    out = res.get("stdout", "")
    found = []
    for line in out.splitlines():
        if "utun" in line.lower() or "tun" in line.lower() or "dausos" in line.lower():
            found.append(line.strip())
    match = bool(found)
    if name:
        match = any(name in line for line in out.splitlines())
    return {"supported": True, "exists": match, "name": name, "matches": found[:10]}


def status() -> dict[str, Any]:
    st = _load_state()
    srv = st.get("server") or {}
    cli = st.get("client") or {}
    srv_pid = srv.get("pid")
    cli_pid = cli.get("pid")
    srv_alive = _pid_alive(srv_pid)
    cli_alive = _pid_alive(cli_pid)
    # heal stale state
    if srv_pid and not srv_alive:
        srv["status"] = "STOPPED"
    if cli_pid and not cli_alive and cli.get("status") == "RUNNING":
        cli["status"] = "EXITED"
    st["server"] = srv
    st["client"] = cli
    tun = _tun_exists(cli.get("tun_name") or "utun")
    server_listen = None
    if _linux():
        ss = _safe_run(["sh", "-lc", "ss -ltnp 2>/dev/null | head -n 60 || true"], timeout=5)
        server_listen = ss.get("stdout", "")
    return {
        "timestamp": _now(),
        "platform": platform.system(),
        "supported_runtime": _linux(),
        "server": {
            **srv,
            "pid_alive": srv_alive,
            "log_tail": _tail(SERVER_LOG),
        },
        "client": {
            **cli,
            "pid_alive": cli_alive,
            "log_tail": _tail(CLIENT_LOG),
        },
        "evidence": {
            "tun": tun,
            "server_listen": server_listen,
        },
        "safety": {
            "requires_explicit_confirmation": True,
            "server_start_requires_approval": True,
            "client_connect_requires_approval": True,
            "changes_routes_dns_firewall_when_client_connects": True,
            "no_auto_connect": True,
        },
        "notes": [
            "This manager runs official dausos binaries as local subprocesses. It does not simulate connections.",
            "Client connect may change routes/DNS/firewall inside the Linux VM and must be explicitly approved.",
            "PQ negotiation is NOT marked verified from process/tun state alone; handshake evidence is required.",
        ],
    }


def start_server(*, options_path: str, auth_path: str, binary_path: str = "", confirm: bool = False, confirm_token: str = "") -> dict[str, Any]:
    if not _linux():
        return {"ok": False, "error": "UNSUPPORTED_RUNTIME", "message": "Server lifecycle is supported only on Linux (use the Ubuntu VM)."}
    if not confirm or confirm_token != "AUTHORIZE_VM_SERVER_START":
        return {"ok": False, "error": "CONFIRMATION_REQUIRED", "message": "Server start requires explicit confirmation token AUTHORIZE_VM_SERVER_START."}
    _ensure_dirs()
    st = _load_state()
    cur = st.get("server") or {}
    if _pid_alive(cur.get("pid")):
        return {"ok": False, "error": "ALREADY_RUNNING", "message": "Server already running.", "server": cur}
    bin_path = _find_binary(binary_path or "dausos-server")
    if not bin_path:
        return {"ok": False, "error": "BINARY_NOT_FOUND", "message": "dausos-server binary not found."}
    opt = Path(options_path)
    auth = Path(auth_path)
    if not opt.exists():
        return {"ok": False, "error": "OPTIONS_NOT_FOUND", "message": f"Options file not found: {options_path}"}
    if not auth.exists():
        return {"ok": False, "error": "AUTH_NOT_FOUND", "message": f"Auth file not found: {auth_path}"}
    # capture pre-state
    pre = _net_snapshot()
    cmd = [bin_path, "-options", str(opt), "-auth", str(auth)]
    logf = open(SERVER_LOG, "ab")
    logf.write(f"\n\n=== SERVER START {_now()} ===\nCMD: {_redact_text(' '.join(shlex.quote(c) for c in cmd))}\n".encode())
    logf.flush()
    try:
        proc = subprocess.Popen(cmd, stdout=logf, stderr=subprocess.STDOUT, cwd=str(Path(bin_path).parent))
    except Exception as e:
        logf.write(f"START ERROR: {e}\n".encode())
        logf.close()
        return {"ok": False, "error": "START_FAILED", "message": f"{e.__class__.__name__}: {e}"}
    # don't close logf handle? keep for subprocess; but we opened separately - let OS manage via proc; close our handle
    logf.close()
    time.sleep(1.0)
    alive = _pid_alive(proc.pid)
    st["server"] = {
        "status": "RUNNING" if alive else "EXITED",
        "pid": proc.pid,
        "binary": bin_path,
        "options_path": str(opt),
        "auth_path": str(auth),
        "started_at": _now(),
        "cmd_redacted": _redact_text(" ".join(shlex.quote(c) for c in cmd)),
        "pre_state": pre,
    }
    _save_state(st)
    return {"ok": alive, "server": st["server"], "message": "Server started." if alive else "Server exited immediately; check logs."}


def stop_server(*, confirm: bool = False) -> dict[str, Any]:
    if not _linux():
        return {"ok": False, "error": "UNSUPPORTED_RUNTIME", "message": "Server lifecycle is supported only on Linux."}
    st = _load_state()
    srv = st.get("server") or {}
    pid = srv.get("pid")
    if not pid or not _pid_alive(pid):
        srv["status"] = "STOPPED"
        st["server"] = srv
        _save_state(st)
        return {"ok": True, "message": "Server not running.", "server": srv}
    try:
        os.kill(pid, signal.SIGTERM)
    except Exception as e:
        return {"ok": False, "error": "STOP_FAILED", "message": f"{e.__class__.__name__}: {e}"}
    # wait briefly
    for _ in range(20):
        if not _pid_alive(pid):
            break
        time.sleep(0.25)
    if _pid_alive(pid):
        try:
            os.kill(pid, signal.SIGKILL)
        except Exception:
            pass
    srv["status"] = "STOPPED" if not _pid_alive(pid) else "RUNNING"
    srv["stopped_at"] = _now()
    srv["post_state"] = _net_snapshot()
    st["server"] = srv
    _save_state(st)
    return {"ok": not _pid_alive(pid), "server": srv, "message": "Server stopped." if not _pid_alive(pid) else "Server did not stop."}


def connect_client(*, options_path: str, auth_path: str, binary_path: str = "", confirm: bool = False, confirm_token: str = "", risk_ack: str = "") -> dict[str, Any]:
    if not _linux():
        return {"ok": False, "error": "UNSUPPORTED_RUNTIME", "message": "Client connect is supported only on Linux (use the Ubuntu VM)."}
    if not confirm or confirm_token != "AUTHORIZE_VM_CLIENT_CONNECT_TEST":
        return {"ok": False, "error": "CONFIRMATION_REQUIRED", "message": "Client connect requires explicit confirmation token AUTHORIZE_VM_CLIENT_CONNECT_TEST."}
    if risk_ack != "I_UNDERSTAND_ROUTE_DNS_FIREWALL_CHANGE":
        return {"ok": False, "error": "RISK_ACK_REQUIRED", "message": "Client connect requires risk_ack=I_UNDERSTAND_ROUTE_DNS_FIREWALL_CHANGE."}
    _ensure_dirs()
    st = _load_state()
    cur = st.get("client") or {}
    if _pid_alive(cur.get("pid")):
        return {"ok": False, "error": "ALREADY_RUNNING", "message": "Client already running.", "client": cur}
    bin_path = _find_binary(binary_path or "dausos-cli")
    if not bin_path:
        return {"ok": False, "error": "BINARY_NOT_FOUND", "message": "dausos-cli binary not found."}
    opt = Path(options_path)
    auth = Path(auth_path)
    if not opt.exists():
        return {"ok": False, "error": "OPTIONS_NOT_FOUND", "message": f"Options file not found: {options_path}"}
    if not auth.exists():
        return {"ok": False, "error": "AUTH_NOT_FOUND", "message": f"Auth file not found: {auth_path}"}
    pre = _net_snapshot()
    cmd = [bin_path, "-options", str(opt), "-auth", str(auth)]
    logf = open(CLIENT_LOG, "ab")
    logf.write(f"\n\n=== CLIENT CONNECT {_now()} ===\nCMD: {_redact_text(' '.join(shlex.quote(c) for c in cmd))}\n".encode())
    logf.flush()
    try:
        proc = subprocess.Popen(cmd, stdout=logf, stderr=subprocess.STDOUT, cwd=str(Path(bin_path).parent))
    except Exception as e:
        logf.write(f"START ERROR: {e}\n".encode()); logf.close()
        return {"ok": False, "error": "START_FAILED", "message": f"{e.__class__.__name__}: {e}"}
    logf.close()
    time.sleep(2.0)
    alive = _pid_alive(proc.pid)
    post = _net_snapshot()
    tun = _tun_exists()
    st["client"] = {
        "status": "RUNNING" if alive else "EXITED",
        "pid": proc.pid,
        "binary": bin_path,
        "options_path": str(opt),
        "auth_path": str(auth),
        "started_at": _now(),
        "cmd_redacted": _redact_text(" ".join(shlex.quote(c) for c in cmd)),
        "pre_state": pre,
        "post_state": post,
        "tun_evidence": tun,
    }
    _save_state(st)
    return {"ok": alive, "client": st["client"], "message": "Client started (process alive). Verify tunnel/crypto evidence separately." if alive else "Client exited immediately; check logs."}


def disconnect_client(*, confirm: bool = False) -> dict[str, Any]:
    if not _linux():
        return {"ok": False, "error": "UNSUPPORTED_RUNTIME", "message": "Client lifecycle is supported only on Linux."}
    st = _load_state()
    cli = st.get("client") or {}
    pid = cli.get("pid")
    if not pid or not _pid_alive(pid):
        cli["status"] = "DISCONNECTED"
        st["client"] = cli
        _save_state(st)
        post = _net_snapshot()
        return {"ok": True, "message": "Client not running.", "client": cli, "post_state": post, "tun": _tun_exists()}
    try:
        os.kill(pid, signal.SIGTERM)
    except Exception as e:
        return {"ok": False, "error": "STOP_FAILED", "message": f"{e.__class__.__name__}: {e}"}
    for _ in range(40):
        if not _pid_alive(pid):
            break
        time.sleep(0.25)
    if _pid_alive(pid):
        try:
            os.kill(pid, signal.SIGKILL)
        except Exception:
            pass
    post = _net_snapshot()
    cli["status"] = "DISCONNECTED" if not _pid_alive(pid) else "RUNNING"
    cli["stopped_at"] = _now()
    cli["post_disconnect_state"] = post
    cli["post_disconnect_tun"] = _tun_exists()
    st["client"] = cli
    _save_state(st)
    return {"ok": not _pid_alive(pid), "client": cli, "post_state": post, "tun": _tun_exists(), "message": "Client stopped." if not _pid_alive(pid) else "Client did not stop."}


def cleanup_all() -> dict[str, Any]:
    c = disconnect_client(confirm=True)
    s = stop_server(confirm=True)
    return {"ok": bool(c.get("ok")) and bool(s.get("ok")), "client": c, "server": s, "post_state": _net_snapshot(), "tun": _tun_exists()}
