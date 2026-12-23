from __future__ import annotations

import json
import os
import platform
import re
import shutil
import subprocess
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


KNOWN_BINARIES = [
    "dausos-cli",
    "dausos-client",
    "dausos",
    "dausos-server",
]

COMMON_PATHS_WINDOWS = [
    Path(os.environ.get("ProgramFiles", r"C:\Program Files")) / "Dausos",
    Path(os.environ.get("ProgramFiles(x86)", r"C:\Program Files (x86)")) / "Dausos",
    Path(os.environ.get("LOCALAPPDATA", "")) / "Dausos",
    Path.home() / ".dausos",
]

# Local build artifacts (from this repo's verified build)
REPO_BUILD_PATHS = [
    Path(__file__).resolve().parents[3] / "build" / "dausos",
]

# Official config fields from verified Surfshark dausos-cli README (best-effort hints, not authoritative schema).
KNOWN_CONFIG_FIELDS = {
    # options.json
    "server_hostname", "server_address", "server_port", "alpn", "pqs_root_file", "shared_aead_label",
    "gateway_interface", "tun_name", "dns", "firewall", "link_mtu", "encryption", "server_timeout",
    "workers", "streams", "tun_readers", "keepalive_seconds", "log_level",
    # auth.json
    "username", "password",
    # generic hints
    "server", "endpoint", "config", "credentials",
}
SENSITIVE_KEYS = {"private_key", "password", "token", "secret", "credential", "credentials", "api_key"}


def _safe_run(cmd: list[str], timeout: int = 5) -> dict[str, Any]:
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, encoding="utf-8", errors="replace")
        return {"ok": proc.returncode == 0, "rc": proc.returncode, "stdout": (proc.stdout or "").strip()[:4000], "stderr": (proc.stderr or "").strip()[:2000]}
    except FileNotFoundError:
        return {"ok": False, "rc": 127, "stdout": "", "stderr": "not found"}
    except Exception as e:
        return {"ok": False, "rc": 1, "stdout": "", "stderr": f"{e.__class__.__name__}: {e}"}


def _redact_text(text: str) -> str:
    if not text:
        return text
    # redact obvious key/value secrets in command output
    redacted = re.sub(r'(?i)(password|token|secret|api[_-]?key|credential)\s*[:=]\s*\S+', r'\1=[REDACTED]', text)
    return redacted[:4000]


def find_dausos_binaries() -> list[dict[str, Any]]:
    found: list[dict[str, Any]] = []
    seen: set[str] = set()
    for name in KNOWN_BINARIES:
        for candidate in (name, name + ".exe") if platform.system() == "Windows" else (name,):
            p = shutil.which(candidate)
            if p and p.lower() not in seen:
                seen.add(p.lower())
                found.append({"name": name, "path": p, "source": "PATH"})
    if platform.system() == "Windows":
        for base in COMMON_PATHS_WINDOWS:
            if not base or not base.exists():
                continue
            for pat in ("dausos*.exe", "dausos-cli*", "dausos-client*", "dausos-server*"):
                for p in base.rglob(pat):
                    if p.is_file() and str(p).lower() not in seen:
                        seen.add(str(p).lower())
                        found.append({"name": p.name, "path": str(p), "source": "common_path"})
    # repo build artifacts (may be Linux binaries; still report as detected artifacts)
    for base in REPO_BUILD_PATHS:
        if not base.exists():
            continue
        for p in base.glob("dausos*"):
            if p.is_file() and str(p).lower() not in seen:
                seen.add(str(p).lower())
                found.append({"name": p.name, "path": str(p), "source": "local_build_artifact"})
    return found


def _is_runnable_on_this_os(path: str) -> tuple[bool, str]:
    p = Path(path)
    name = p.name.lower()
    if platform.system() == "Windows":
        # Windows can execute .exe; WSL/Linux ELF artifacts are not directly runnable by Windows host.
        if name.endswith('.exe'):
            return True, 'windows executable'
        try:
            with p.open('rb') as f:
                head = f.read(4)
            if head.startswith(b'\x7fELF'):
                return False, 'linux ELF binary (not runnable on Windows host; use WSL/Linux VM)'
            if head.startswith(b'MZ'):
                return True, 'windows PE binary'
        except Exception:
            pass
        return False, 'unknown binary format for this OS'
    else:
        # On Linux, allow non-exe binaries; actual exec bit checked by OS.
        return True, 'posix binary'


def probe_binary(path: str) -> dict[str, Any]:
    runnable, reason = _is_runnable_on_this_os(path)
    if not runnable:
        return {
            "path": path,
            "runnable_on_this_os": False,
            "runnable_reason": reason,
            "version": {"ok": False, "rc": None, "stdout": "", "stderr": f"Skipped probe: {reason}"},
            "help": {"ok": False, "rc": None, "stdout": "", "stderr": f"Skipped probe: {reason}"},
        }
    version = _safe_run([path, "--version"], timeout=5)
    if not version.get("ok"):
        version = _safe_run([path, "version"], timeout=5)
    help_probe = _safe_run([path, "--help"], timeout=5)
    if not help_probe.get("ok"):
        help_probe = _safe_run([path, "help"], timeout=5)
    return {
        "path": path,
        "runnable_on_this_os": True,
        "runnable_reason": reason,
        "version": {
            "ok": version.get("ok"),
            "rc": version.get("rc"),
            "stdout": _redact_text(version.get("stdout", "")),
            "stderr": _redact_text(version.get("stderr", "")),
        },
        "help": {
            "ok": help_probe.get("ok"),
            "rc": help_probe.get("rc"),
            "stdout": _redact_text(help_probe.get("stdout", ""))[:2000],
            "stderr": _redact_text(help_probe.get("stderr", ""))[:1000],
        },
    }


def _evidence(status: str, detail: str, source: str = "local_detection") -> dict[str, Any]:
    return {"status": status, "detail": detail, "source": source, "observed_at": _now()}


def detect_dausos() -> dict[str, Any]:
    binaries = find_dausos_binaries()
    probes = []
    for b in binaries[:3]:  # limit probing
        probes.append({"name": b.get("name"), "source": b.get("source"), **probe_binary(b["path"])})

    config_candidates = []
    for base in [Path.home() / ".dausos", Path(os.environ.get("APPDATA", "")) / "Dausos"]:
        if base.exists():
            for ext in ("*.json", "*.yaml", "*.yml", "*.toml"):
                for p in base.glob(ext):
                    config_candidates.append(str(p))

    installed = len(binaries) > 0
    runnable = any(p.get("runnable_on_this_os") for p in probes) if probes else False
    # readiness is conservative: a Linux ELF on Windows is detected but not runnable on this host.
    if not installed:
        readiness = "NOT_INSTALLED"
        lifecycle_status = "NOT_INSTALLED"
    elif installed and not runnable and probes:
        readiness = "UNSUPPORTED"
        lifecycle_status = "INSTALLED"  # artifact present, but not runnable here
    elif len(config_candidates) == 0:
        readiness = "NOT_CONFIGURED"
        lifecycle_status = "CONFIGURATION_REQUIRED"
    else:
        readiness = "READY"
        lifecycle_status = "READY"

    # Distinct states (honest). We do not manage live processes in this build.
    server_config_present = False
    client_config_present = len(config_candidates) > 0
    server_running = "NOT_DETECTED"  # no process inspection / no managed server
    client_running = "NOT_DETECTED"
    tunnel_established = "NOT_DETECTED"  # no live tunnel probe
    pq_verified = "UNKNOWN"  # no live handshake evidence

    return {
        "timestamp": _now(),
        "client_installed": installed,  # backward compat
        "binary_installed": installed,
        "binary_artifact_present": installed,
        "binary_runnable_on_host": runnable,
        "binaries": binaries,
        "probes": probes,
        "config_candidates": config_candidates,
        "config_present": client_config_present,
        "config_validated": False,  # only true after explicit validation request; not persisted
        "config_valid": False,  # backward compat alias
        "server_config_present": server_config_present,
        "server_config_validated": False,
        "session_status": "NOT_DETECTED",
        "server_status": server_running,
        "client_status": client_running,
        "tunnel_status": tunnel_established,
        "lifecycle_status": lifecycle_status,
        "readiness": readiness,
        "pq_negotiation": {
            "status": pq_verified,
            "algorithm": "UNKNOWN",
            "evidence": "No live handshake evidence. A configured PQ-only policy or installed binary is not proof of negotiated PQ cryptography.",
        },
        "evidence": {
            "binary_detection": _evidence("VERIFIED" if installed else "NOT_DETECTED", f"Found {len(binaries)} binary/artifact candidate(s)." if installed else "No Dausos binary/artifact found on PATH, common locations, or repo build folder."),
            "binary_runnable": _evidence("VERIFIED" if runnable else ("UNSUPPORTED" if installed else "NOT_DETECTED"), "At least one detected binary is runnable on this OS." if runnable else ("Detected artifact(s) are not runnable on this OS." if installed else "No binary to probe.")),
            "config": _evidence("NOT_DETECTED" if not client_config_present else "DETECTED", f"Found {len(config_candidates)} local config candidate(s)." if client_config_present else "No local Dausos config candidate found in default locations."),
            "server_process": _evidence("NOT_DETECTED", "No managed Dausos server process. QuantumGuard does not start/stop servers without explicit authorized action."),
            "client_process": _evidence("NOT_DETECTED", "No managed Dausos client process. QuantumGuard does not start/stop clients without explicit authorized action."),
            "tunnel": _evidence("NOT_DETECTED", "No live Dausos tunnel was detected or established by QuantumGuard."),
            "pq_handshake": _evidence("UNKNOWN", "No protocol-level handshake capture/log evidence available. Prior Phase 5 result: PQ-only policy was enforced by server, but test client failed to negotiate mutually supported key exchange (TLS alert 40) — NOT a successful handshake."),
        },
        "status_model": ["NOT_INSTALLED","NOT_CONFIGURED","READY","STARTING","CONNECTED","DISCONNECTED","ERROR","UNKNOWN","UNSUPPORTED","NOT_DETECTED","VERIFIED"],
        "lifecycle_model": ["NOT_INSTALLED","INSTALLED","CONFIGURATION_REQUIRED","READY","STARTING","CONNECTED","STOPPING","DISCONNECTED","ERROR","UNKNOWN","UNSUPPORTED"],
        "capabilities": {
            "can_detect_binary": True,
            "can_probe_version": runnable,
            "can_validate_config": True,
            "can_connect": False,  # no real connect implemented without explicit confirmed command flow
            "can_disconnect": False,
            "can_manage_server": False,
            "can_verify_pq_handshake": False,
        },
        "safety": {
            "no_auto_connect": True,
            "no_auto_server_start": True,
            "no_privileged_actions": True,
            "no_route_dns_firewall_changes": True,
            "no_secret_storage": True,
        },
        "notes": [
            "Detection is local and read-only. No connection was attempted.",
            "Dausos is an external official dependency (Surfshark). QuantumGuard does not bundle or impersonate it.",
            "Linux build artifacts detected on Windows are reported as artifacts, not runnable Windows host binaries.",
            "A successful connection alone would not prove post-quantum negotiation; protocol-level evidence is required.",
        ],
        "limitations": [
            "A detected binary does not prove a live tunnel.",
            "Version/help output format depends on the official client; unrecognized output is reported as-is.",
            "Live connect/disconnect requires an installed official client, a valid user-owned config, and explicit confirmation. Not auto-executed.",
            "Windows-native Dausos client execution requires signed driver/Admin and was not verified here.",
            "PQ negotiation status is UNKNOWN unless real handshake evidence is captured.",
        ],
    }


def validate_config_text(text: str, filename: str = "config.json") -> dict[str, Any]:
    """Validate a user-supplied Dausos config shape (basic, non-destructive)."""
    result = {"ok": False, "filename": filename, "errors": [], "warnings": [], "parsed_keys": [], "recognized_fields": [], "unrecognized_fields": []}
    if not text or len(text) > 200_000:
        result["errors"].append("Config is empty or too large (max 200KB).")
        return result
    try:
        obj = json.loads(text)
    except Exception as e:
        result["errors"].append(f"Not valid JSON: {e.__class__.__name__}. (YAML/TOML configs must be validated by the official client.)")
        return result
    if not isinstance(obj, dict):
        result["errors"].append("Config root must be a JSON object.")
        return result
    keys = [str(k) for k in obj.keys()]
    result["parsed_keys"] = sorted(keys)[:100]
    result["recognized_fields"] = sorted([k for k in keys if k in KNOWN_CONFIG_FIELDS])
    result["unrecognized_fields"] = sorted([k for k in keys if k not in KNOWN_CONFIG_FIELDS])[:50]

    for k in keys:
        if k.lower() in SENSITIVE_KEYS:
            result["warnings"].append(f"Field '{k}' may contain sensitive material. QuantumGuard will not store it.")
    # basic hints based on public docs
    if "server_hostname" in obj and not isinstance(obj.get("server_hostname"), str):
        result["errors"].append("server_hostname must be a string.")
    if "server_port" in obj:
        port = obj.get("server_port")
        if not isinstance(port, int) or port <= 0 or port > 65535:
            result["errors"].append("server_port must be an integer between 1 and 65535.")
    if "alpn" in obj and not isinstance(obj.get("alpn"), list):
        result["errors"].append("alpn must be a list.")
    if "server_hostname" not in obj and "server" not in obj and "endpoint" not in obj:
        result["warnings"].append("No obvious server endpoint field found (expected server_hostname/server/endpoint). Verify against official Dausos docs.")
    result["ok"] = len(result["errors"]) == 0
    result["notes"] = [
        "Basic structural check only. The official Dausos client is the authority on config validity.",
        "QuantumGuard does not transmit or persist config contents.",
        "Known field hints are based on official public Dausos docs and may be incomplete.",
    ]
    return result
