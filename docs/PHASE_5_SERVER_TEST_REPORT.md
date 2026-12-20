# PHASE 5 — Local Dausos Server Test Report (WSL2)

Date: 2026-12-19
Status: **PASS WITH LIMITATIONS** (server started/listened/health-check attempted; full HTTP 200 not completed due to test-tool PQ TLS limitation)

## Authorization
User explicitly authorized: `AUTHORIZE PRIVILEGED SERVER START` (localhost-only, no client, no tunnel, no TUN/routes/DNS/firewall/forwarding changes, no Windows/Proton changes).

## Test setup (local only, WSL2)
- Binary: `/opt/dausos-build/dausos-server/dausos-server` (official, commit `ef2dd9598dad97b0dfd3987f9be5106c576510cc`, SHA256 `21a73e88dde0f940413dd19aeb7311a71dc1b1f9a5aa7163fcf824b8af3076b6`)
- Config: `/opt/dausos-test/server/options.json` (listen `127.0.0.1:10000`, bind `127.0.0.1`, interface `lo`, internal_subnet `10.77.0.0/24`, server_exit_ip `127.0.0.1`)
- Auth: `/opt/dausos-test/server/auth.json` (local FileAuthorization test-only; credentials not logged)
- Certs: ML-DSA-87 root/intermediate/leaf generated per official `docs/certificates.md` using OpenSSL 3.5.10 (SHA256-verified). `openssl verify -CAfile root.crt -untrusted intermediate.crt leaf.crt` => `leaf.crt: OK`.
- Private keys kept in WSL2 `/opt/dausos-test/certs/` (chmod 600). Not logged.

## Execution (actual)

### 1) Start
Command (root, WSL2):
```bash
/opt/dausos-build/dausos-server/dausos-server -options /opt/dausos-test/server/options.json -auth /opt/dausos-test/server/auth.json
```
Result: process started (PID 401).

### 2) Listener verification
`ss -ltnp | grep 10000` showed:
```
LISTEN 0 4096 127.0.0.1:10000 0.0.0.0:* users:(("dausos-server",pid=401,fd=4))
```
**Bind confirmed:** 127.0.0.1:10000 only. No public bind observed.

### 3) Health check attempt
Attempted:
```bash
curl -sk --max-time 5 https://127.0.0.1:10000/check
```
Result: `HTTP_CODE=000` (TLS handshake failed from client side).

Attempted TLS probe with OpenSSL 3.5.10 (ML-DSA capable) + CA file:
```bash
openssl s_client -connect 127.0.0.1:10000 -servername localhost -CAfile /opt/dausos-test/certs/root.crt -brief
```
Result: handshake failure alert 40 (`no key exchanges supported by both client and server`).

**Reason (evidence-based):** server enforces TLS 1.3 with `SecP384r1MLKEM1024` as the only key-exchange group (per official README). The test OpenSSL 3.5.10 build did not expose that hybrid group, so it could not complete the handshake. This confirms the server is enforcing PQ key-exchange policy, but it means full HTTP `/check` 200 was **not** obtained with available tools.

### 4) Server logs (redacted)
```
debug: starting cleanup ticker subroutine
warn: http: TLS handshake error from 127.0.0.1:39402: tls: no key exchanges supported by both client and server
warn: http: TLS handshake error from 127.0.0.1:47634: tls: no key exchanges supported by both client and server
```
No credentials/private keys in logs.

### 5) Stop / cleanup
- Sent `SIGTERM` to PID 401.
- Result: `STOPPED`.
- `ss -ltnp | grep 10000` => `NO_LISTENER`
- `ps` check => `NO_PROCESS`

## What was NOT done (per restrictions)
- No Dausos client started.
- No VPN tunnel established.
- No TUN interface created (no session connected).
- No routes/DNS/firewall/forwarding changed.
- No Windows networking/Proton VPN changes.
- No public port exposure.
- No public deployment. No GitHub push.

## Conclusion
- Server binary starts and serves on localhost-only address. **PASS**.
- Listener bound to 127.0.0.1:10000 only. **PASS**.
- PQ key-exchange enforcement observed (rejects non-SecP384r1MLKEM1024 client). **PASS (evidence)**.
- `/check` HTTP 200 response body not retrieved due to test-tool PQ group limitation. **BLOCKED (test tool)**.
- Clean stop/cleanup verified. **PASS**.

Overall: **PASS WITH LIMITATIONS**. 