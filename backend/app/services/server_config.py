from __future__ import annotations

import json
from typing import Any

# Based on verified official surfshark/dausos-server README (not authoritative schema).
REQUIRED_SERVER_FIELDS = {
    "listen": str,
    "port_from": int,
    "port_to": int,
    "bind_address": str,
    "interface_name": str,
    "internal_subnet": str,
    "shared_aead_label": str,
    "peer_expiration_time_in_seconds": int,
    "peer_grace_time_in_seconds": int,
    "cleanup_ticker_time_in_seconds": int,
    "session_limit": int,
    "max_multistream": int,
    "max_encrypt_transport_count": int,
    "max_decrypt_transport_count": int,
    "max_tun_reader_count": int,
    "max_udp_reader_count": int,
    "min_protocol_version": int,
    "private_key_file": str,
    "leaf_cert_file": str,
    "intermediate_cert_file": str,
    "read_header_timeout": int,
    "read_timeout": int,
    "write_timeout": int,
    "requests_per_minute": int,
    "request_burst": int,
    "handshakes_per_minute": int,
    "handshake_burst": int,
}
OPTIONAL_SERVER_FIELDS = {"server_exit_ip": str}
KNOWN_SERVER_FIELDS = set(REQUIRED_SERVER_FIELDS) | set(OPTIONAL_SERVER_FIELDS)
SENSITIVE_FIELDS = {"shared_aead_label", "password", "private_key", "private_key_file"}


def validate_server_config_text(text: str) -> dict[str, Any]:
    res = {"ok": False, "errors": [], "warnings": [], "parsed_keys": [], "missing_required": [], "recognized_fields": [], "unrecognized_fields": []}
    if not text or len(text) > 200_000:
        res["errors"].append("Config is empty or too large (max 200KB).")
        return res
    try:
        obj = json.loads(text)
    except Exception as e:
        res["errors"].append(f"Not valid JSON: {e.__class__.__name__}.")
        return res
    if not isinstance(obj, dict):
        res["errors"].append("Config root must be a JSON object.")
        return res
    keys = [str(k) for k in obj.keys()]
    res["parsed_keys"] = sorted(keys)
    res["recognized_fields"] = sorted([k for k in keys if k in KNOWN_SERVER_FIELDS])
    res["unrecognized_fields"] = sorted([k for k in keys if k not in KNOWN_SERVER_FIELDS])
    for k, typ in REQUIRED_SERVER_FIELDS.items():
        if k not in obj:
            res["missing_required"].append(k)
        elif not isinstance(obj[k], typ):
            res["errors"].append(f"{k} must be of type {typ.__name__}.")
    if res["missing_required"]:
        res["errors"].append(f"Missing required fields: {', '.join(sorted(res['missing_required']))}.")
    # range checks from README
    def _int(name, lo=None, hi=None):
        v = obj.get(name)
        if isinstance(v, int):
            if lo is not None and v < lo: res["errors"].append(f"{name} must be >= {lo}.")
            if hi is not None and v > hi: res["errors"].append(f"{name} must be <= {hi}.")
    _int("port_from", 1, 65535); _int("port_to", 1, 65535)
    if isinstance(obj.get("port_from"), int) and isinstance(obj.get("port_to"), int) and obj["port_from"] > obj["port_to"]:
        res["errors"].append("port_from must be <= port_to.")
    _int("peer_expiration_time_in_seconds", 60, 3600)
    _int("peer_grace_time_in_seconds", 60, 1800)
    _int("cleanup_ticker_time_in_seconds", 1)
    _int("session_limit", 1)
    _int("max_multistream", 1, 16)
    for n in ("max_encrypt_transport_count","max_decrypt_transport_count","max_tun_reader_count","max_udp_reader_count","requests_per_minute","request_burst","handshakes_per_minute","handshake_burst"):
        _int(n, 1)
    _int("min_protocol_version", 0, 1)
    for n in ("read_header_timeout","read_timeout","write_timeout"):
        _int(n, 1, 60)
    for k in keys:
        if k.lower() in SENSITIVE_FIELDS:
            res["warnings"].append(f"Field '{k}' may reference sensitive material. QuantumGuard must not log or store secret values.")
    if res["unrecognized_fields"]:
        res["warnings"].append("Unknown fields present. Official server rejects unknown fields in options/auth files.")
    res["notes"] = [
        "Structural validation only (based on official dausos-server README). Not a guarantee the server will start.",
        "Do not use FileAuthorization username/password map as production-grade multi-user auth (official README states testing-only).",
    ]
    res["ok"] = len(res["errors"]) == 0
    return res


def validate_auth_file_text(text: str) -> dict[str, Any]:
    res = {"ok": False, "errors": [], "warnings": [], "user_count": 0}
    if not text or len(text) > 100_000:
        res["errors"].append("Auth file is empty or too large (max 100KB).")
        return res
    try:
        obj = json.loads(text)
    except Exception as e:
        res["errors"].append(f"Not valid JSON: {e.__class__.__name__}.")
        return res
    if not isinstance(obj, dict) or "users" not in obj or not isinstance(obj.get("users"), dict):
        res["errors"].append("Auth file must be an object with a 'users' map (per official example).")
        return res
    users = obj["users"]
    res["user_count"] = len(users)
    for k, v in users.items():
        if not isinstance(k, str) or not isinstance(v, str):
            res["errors"].append("Each users entry must map string username to string password.")
            break
    if res["user_count"] == 0:
        res["warnings"].append("No users defined.")
    res["warnings"].append("FileAuthorization is plain username/password for testing (official README). Do not treat as production-grade multi-user auth.")
    res["warnings"].append("Credentials are sensitive; QuantumGuard must not store or log them.")
    res["ok"] = len(res["errors"]) == 0
    return res
