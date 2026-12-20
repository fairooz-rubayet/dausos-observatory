# PHASE 3B — Self-Hosted Dausos Server Design (for QuantumGuard)

Date: 2026-12-19
Basis: verified official `surfshark/dausos-server` README (commit `ef2dd9598dad97b0dfd3987f9be5106c576510cc`) and dausos spec. No server was deployed or started.

## 1. Goal

Enable a user to run **their own** Dausos server (no Surfshark account) and connect with an official Dausos client, managed/guided by QuantumGuard.

## 2. Verified server requirements (official)

- Linux only. Needs `/dev/net/tun` and `CAP_NET_ADMIN` (or equivalent). Server does not drop privileges.
- Go 1.27.4+ to build; cgo (AEGIS-256X2 C lib).
- Two JSON files: options + auth. Unknown fields are errors.
- Control plane: HTTPS/TLS 1.3 (`SecP384r1MLKEM1024`), ML-DSA-87 cert chain (leaf+intermediate) + ML-DSA-87 private key. No plaintext fallback.
- Data plane: UDP ports leased per session; TUN `sunN` interfaces; `/31` per session from `internal_subnet`.

## 3. Configuration fields (official, server options)

Required/important (per README): `listen`, `port_from`, `port_to`, `bind_address`, `interface_name`, `internal_subnet`, `shared_aead_label`, `private_key_file`, `leaf_cert_file`, `intermediate_cert_file`, `peer_expiration_time_in_seconds` (60-3600), `peer_grace_time_in_seconds` (60-1800), `cleanup_ticker_time_in_seconds` (>=1), `session_limit` (>=1), `max_multistream` (1-16), `max_encrypt_transport_count` (>=1), `max_decrypt_transport_count` (>=1, no effect per README), `max_tun_reader_count` (>=1), `max_udp_reader_count` (>=1), `min_protocol_version` (0-1), `read_header_timeout`/`read_timeout`/`write_timeout` (1-60), `requests_per_minute`, `request_burst`, `handshakes_per_minute`, `handshake_burst` (>=1). Optional: `server_exit_ip`.

Auth file (runner example): `{"users":{"alice":"secret"}}` — **plain username/password map, meant for testing** (official README). Not production-grade multi-user auth.

## 4. Certificate/secret requirements

- ML-DSA-87 private key (PEM PKCS#8), leaf cert, intermediate cert. Root cert given to client as `pqs_root_file`.
- Leaf must carry server hostname (SAN) and chain to trusted root. Key/leaf mismatch not detected at startup (clients fail TLS handshake).
- `shared_aead_label` must match exactly between client and server.
- Secrets/private keys must never be logged or stored by QuantumGuard.

## 5. Network/host requirements (user-controlled Linux)

- Open/configure: TCP listen port (control plane), UDP `port_from..port_to` (data plane).
- IP forwarding, NAT/masquerade, and firewall rules must be set up outside server (official docs: forwarding.md, firewall-nftables.md/iptables.md).
- Server binds UDP sockets to `interface_name`/`bind_address`; internal subnet must have room for 2 addresses per port in range plus 2.

## 6. QuantumGuard guided setup (design, not auto-executed)

### Wizard steps (prep-only unless explicitly authorized)
1. **Environment check**: Linux OS, `/dev/net/tun` exists, CAP_NET_ADMIN/privilege model, Go/toolchain if building, ports free, UDP allowed.
2. **Source verification**: show official repo+commit+license; user confirms trust.
3. **Build/install server**: display exact commands; do not run privileged steps automatically.
4. **Certificate plan**: guide ML-DSA-87 key/cert creation per official docs; warn private key handling; never generate silently without explicit secure flow.
5. **Config generation/validation**: generate options/auth templates locally; mark auth as testing-only; validate fields/ranges; redact secrets in UI.
6. **Firewall/NAT plan**: show required rules from official docs; require explicit admin confirmation before applying anything (not implemented).
7. **Start server**: explicit command preview + confirmation; capture redacted logs.
8. **Health check**: HTTPS `/check` returns 200 (reachable check) — only after server started.
9. **Client config**: generate client options/auth template (no secrets displayed back); include `pqs_root_file`, hostname, port, label, gateway_interface, dns.
10. **Connect test**: only with official client, admin consent, and full preflight.

## 7. Safety constraints

- No public exposure by default. Bind/listen as user chooses; warn about internet exposure.
- No automatic firewall/route/DNS changes.
- No production claims for FileAuthorization.
- No fake "connected" or "PQ verified" states. 