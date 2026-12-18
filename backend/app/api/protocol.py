from fastapi import APIRouter

router = APIRouter()

# Static, spec-sourced summary for the Protocol Explorer MVP.
# Labeled as documented behavior (Dausos Specification v1.0 / inspected source).
SPEC = {
    "protocol": "Dausos",
    "spec_version": "1.0",
    "protocol_version": 1,
    "source": "https://github.com/surfshark/dausos (SPECIFICATION.md)",
    "summary": "Client-server VPN protocol. Control plane over TLS 1.3 with ML-DSA-87 cert chain and hybrid SecP384r1MLKEM1024 key share. Data plane over UDP with AEAD-sealed IPv4 packets. Hybrid X25519+ML-KEM-1024 session key exchange.",
    "control_plane": {
        "transport": "HTTPS over TCP, TLS 1.3 only",
        "endpoints": ["/connect", "/rekey", "/disconnect", "/check"],
        "auth": "Server ML-DSA-87 X.509 chain (leaf+intermediate); client verifies against configured root(s) only; no system trust store.",
        "alpn_note": "Reference client offers http/1.1; server serves http/1.1."
    },
    "data_plane": {
        "transport": "UDP, one datagram per inner IPv4 packet",
        "aead_algorithms": ["AEGIS-256X2 (0)", "ChaCha20-Poly1305 (1)", "AES-256-GCM (2)"],
        "nonce": "4-byte direction marker (0x00 client, 0x80 server) + zero pad + LE64(counter starting at 1)",
        "aad": ["client-to-server", "server-to-client"],
        "replay_window": ">=1024 counters, checked after authentication"
    },
    "key_exchange": {
        "kex": "Ephemeral X25519 + ML-KEM-1024",
        "secret": "SHAKE256 over length-prefixed transcript-bound fields (domain, label, ss_X, ss_M, pk_X_client, pk_X_server, ek_M, ct_M), 32 bytes",
        "kdf": "HKDF-SHA256 (empty salt) for client-to-server, server-to-client, confirm, control keys",
        "confirmation": "Server sends HMAC-SHA256(key_confirm, curve_key_server||ct_M); client MUST verify before installing keys"
    },
    "session": {
        "model": "One tunnel, one /31, leased UDP ports, own keys per session",
        "rekey": "Both directions rekeyed at once; nonce counter resets; replay window cleared; old key not kept by reference impl",
        "roaming": "Server learns client endpoint per port from authenticated datagrams",
        "keepalive": "Empty encrypted datagram client->server only"
    },
    "notes": [
        "This view is documentation-derived. It does not prove runtime security.",
        "Inner traffic is IPv4 only (per spec).",
        "Server is trusted with traffic/credentials (per threat model)."
    ]
}

@router.get("/protocol/spec")
def get_spec():
    return SPEC
