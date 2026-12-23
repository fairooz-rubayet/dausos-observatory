from __future__ import annotations

from app.services.security_assessment import assess_post_quantum, assess_connection
from app.services.pq_tunnel_integration import validate_config_text, detect_dausos
from app.services.vpn_detection import detect_vpn
from app.services.server_config import validate_server_config_text, validate_auth_file_text
from app.services.pq_tunnel_integration import _redact_text, _is_runnable_on_this_os


def test_assess_no_vpn():
    vpn = {"status": "DISCONNECTED", "primary_detection": None}
    r = assess_post_quantum(vpn, None)
    assert r["status"] == "NOT_DETECTED"
    assert r["confidence"] == "high"
    assert r["evidence"]


def test_assess_third_party_vpn_is_unknown():
    vpn = {"status": "CONNECTED", "primary_detection": {"detected_provider": "Proton VPN", "detected_protocol": "WireGuard (Wintun)", "confidence": "high", "evidence": []}}
    r = assess_post_quantum(vpn, None)
    assert r["status"] == "UNKNOWN"
    assert r["status"] != "VERIFIED"


def test_assess_dausos_with_local_config():
    vpn = {"status": "CONNECTED", "primary_detection": {"detected_provider": "Dausos", "detected_protocol": "Dausos", "confidence": "high", "evidence": []}}
    r = assess_post_quantum(vpn, {"client_installed": True, "config_valid": True})
    assert r["status"] == "VERIFIED"


def test_assess_dausos_without_config_is_unknown():
    vpn = {"status": "CONNECTED", "primary_detection": {"detected_provider": "Dausos", "detected_protocol": "Dausos", "confidence": "medium", "evidence": []}}
    r = assess_post_quantum(vpn, {"client_installed": False, "config_valid": False})
    assert r["status"] == "UNKNOWN"


def test_connection_assessment_no_vpn():
    r = assess_connection({"primary_detection": None})
    assert r["status"] == "NOT_DETECTED"


def test_connection_assessment_detected_vpn():
    r = assess_connection({"primary_detection": {"detected_provider": "Proton VPN", "confidence": "high", "evidence": []}})
    assert r["status"] == "VERIFIED"


def test_validate_config_text_basic():
    bad = validate_config_text("not json", "c.json")
    assert bad["ok"] is False
    good = validate_config_text('{"server_hostname": "example.com", "server_port": 17000}', "c.json")
    assert good["ok"] is True
    assert "server_hostname" in good["parsed_keys"]


def test_validate_config_text_warns_on_secret():
    r = validate_config_text('{"server":"x","private_key":"abc"}', "c.json")
    assert r["ok"] is True
    assert any("sensitive" in w.lower() for w in r["warnings"])


def test_validate_config_invalid_empty():
    r = validate_config_text('', 'c.json')
    assert r["ok"] is False


def test_validate_config_bad_port():
    r = validate_config_text('{"server_hostname":"x","server_port":99999}', "c.json")
    assert r["ok"] is False
    assert any("server_port" in e for e in r["errors"])


def test_validate_config_recognizes_official_fields():
    r = validate_config_text('{"server_hostname":"us-lax.prod.surfshark.com","server_port":17000,"alpn":["dausos-pq/1"],"pqs_root_file":"surfshark-ml-dsa-root.pem","shared_aead_label":"some_sort_of_shared_secret_v1"}', "c.json")
    assert r["ok"] is True
    assert "server_hostname" in r["recognized_fields"]
    assert "alpn" in r["recognized_fields"]


def test_detect_vpn_runs_locally():
    r = detect_vpn()
    assert isinstance(r, dict)
    assert r["status"] in ("CONNECTED", "DISCONNECTED", "DETECTING")
    assert "interfaces" in r


def test_assess_unknown_provider_is_unknown():
    vpn = {"status": "CONNECTED", "primary_detection": {"detected_provider": "Unknown VPN/tunnel", "detected_protocol": "Unknown", "confidence": "low", "evidence": []}}
    r = assess_post_quantum(vpn, None)
    assert r["status"] == "UNKNOWN"


def test_assess_incomplete_evidence_fixture():
    vpn = {"status": "DETECTING", "primary_detection": {"detected_provider": "SomeVPN", "detected_protocol": "WireGuard", "confidence": "low", "evidence": [{"detail": "config mentions pq", "confidence": "low"}]}}
    r = assess_post_quantum(vpn, None)
    assert r["status"] != "VERIFIED"


def test_dausos_detect_reports_missing_binary():
    r = detect_dausos()
    assert isinstance(r, dict)
    assert "client_installed" in r
    assert "capabilities" in r
    # on this machine it should be not installed
    # but don't hard-fail if environment differs
    assert r["session_status"] in ("NOT_DETECTED", "UNKNOWN")

def test_validate_realistic_dausos_options_shape():
    # Based on official dausos-cli README fields (no secrets). Structural check only.
    options = '{"server_hostname":"vpn.example.test","server_port":17000,"alpn":["dausos-pq/1"],"pqs_root_file":"root.pem","shared_aead_label":"label","gateway_interface":"Ethernet","dns":["1.1.1.1"],"firewall":false,"encryption":"aes256gcm"}'
    r = validate_config_text(options, "options.json")
    assert r["ok"] is True
    assert "server_hostname" in r["recognized_fields"]
    assert "gateway_interface" in r["recognized_fields"]


def test_validate_auth_warns_on_password():
    # Auth file shape per README; password is sensitive and must not be stored.
    r = validate_config_text('{"username":"alice","password":"secret"}', "auth.json")
    assert r["ok"] is True
    assert any("sensitive" in w.lower() for w in r["warnings"])


def test_validate_server_config_minimal_valid():
    cfg = {
        "listen": ":10000","port_from":10001,"port_to":10010,"bind_address":"0.0.0.0","interface_name":"eth0",
        "internal_subnet":"10.46.192.0/18","shared_aead_label":"label","peer_expiration_time_in_seconds":300,
        "peer_grace_time_in_seconds":120,"cleanup_ticker_time_in_seconds":10,"session_limit":10,
        "max_multistream":4,"max_encrypt_transport_count":1,"max_decrypt_transport_count":1,
        "max_tun_reader_count":1,"max_udp_reader_count":1,"min_protocol_version":1,
        "private_key_file":"key.pem","leaf_cert_file":"leaf.pem","intermediate_cert_file":"intermediate.pem",
        "read_header_timeout":10,"read_timeout":10,"write_timeout":10,
        "requests_per_minute":60,"request_burst":10,"handshakes_per_minute":60,"handshake_burst":10
    }
    import json
    r = validate_server_config_text(json.dumps(cfg))
    assert r["ok"] is True
    assert r["missing_required"] == []


def test_validate_server_config_missing_required():
    r = validate_server_config_text('{"listen":":10000"}')
    assert r["ok"] is False
    assert "missing_required" in " ".join(r["errors"]).lower() or len(r["missing_required"]) > 0


def test_validate_server_config_bad_port_range():
    import json
    cfg = {"listen":":1","port_from":200,"port_to":100,"bind_address":"0.0.0.0","interface_name":"eth0","internal_subnet":"10.0.0.0/24","shared_aead_label":"x","peer_expiration_time_in_seconds":300,"peer_grace_time_in_seconds":120,"cleanup_ticker_time_in_seconds":10,"session_limit":1,"max_multistream":1,"max_encrypt_transport_count":1,"max_decrypt_transport_count":1,"max_tun_reader_count":1,"max_udp_reader_count":1,"min_protocol_version":1,"private_key_file":"k","leaf_cert_file":"l","intermediate_cert_file":"i","read_header_timeout":10,"read_timeout":10,"write_timeout":10,"requests_per_minute":1,"request_burst":1,"handshakes_per_minute":1,"handshake_burst":1}
    r = validate_server_config_text(json.dumps(cfg))
    assert r["ok"] is False
    assert any("port_from" in e for e in r["errors"])


def test_validate_server_auth_file():
    ok = validate_auth_file_text('{"users":{"alice":"secret"}}')
    assert ok["ok"] is True
    assert ok["user_count"] == 1
    assert any("testing" in w.lower() for w in ok["warnings"])
    bad = validate_auth_file_text('{"nope":{}}')
    assert bad["ok"] is False


def test_redact_text_masks_secrets():
    out = _redact_text("password=hunter2 token: abcdef api_key=XYZ")
    assert "hunter2" not in out
    assert "abcdef" not in out
    assert "XYZ" not in out
    assert "[REDACTED]" in out


def test_runnable_check_marks_elf_as_not_runnable_on_windows(tmp_path):
    p = tmp_path / "dausos-cli"
    p.write_bytes(b"\x7fELF" + b"\x00" * 20)
    runnable, reason = _is_runnable_on_this_os(str(p))
    # On Windows host this should be False; on Linux it would be True.
    import platform
    if platform.system() == "Windows":
        assert runnable is False
        assert "ELF" in reason or "linux" in reason.lower()
    else:
        assert isinstance(runnable, bool)

def test_detect_dausos_reports_distinct_states():
    r = detect_dausos()
    assert isinstance(r, dict)
    # distinct honest states
    for k in ("readiness","lifecycle_status","session_status","server_status","client_status","tunnel_status"):
        assert k in r
    assert r["tunnel_status"] in ("NOT_DETECTED","UNKNOWN","DISCONNECTED")
    assert r["pq_negotiation"]["status"] in ("UNKNOWN","NOT_DETECTED","VERIFIED","ERROR","UNSUPPORTED")
    assert "evidence" in r and isinstance(r["evidence"], dict)
    assert "safety" in r and r["safety"]["no_auto_connect"] is True
    assert r["capabilities"]["can_verify_pq_handshake"] is False
