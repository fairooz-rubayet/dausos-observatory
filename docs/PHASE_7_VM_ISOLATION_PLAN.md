# PHASE 7 — VM-Isolated Dausos Client Test Plan (PREPARATION ONLY)

Date: 2026-12-19
Status: **PLAN ONLY. No VM created. No client/server started. No TUN/routes/DNS/firewall changes. No Windows/Proton changes.**

## 0. Objective

Prepare a safe, reproducible, disposable Ubuntu VM environment to verify the official Dausos server-client connection and collect the strongest available evidence about post-quantum TLS/authentication behavior.

This plan exists because Phase 6 showed the official Linux client **mutates routes/DNS and may create firewall rules** inside its host environment. WSL2 default namespace is not isolated enough.

## 1. Safety constraints (hard)

- Do NOT execute client/server during this phase.
- Do NOT create TUN, change routes/DNS/firewall, run privileged networking commands.
- Do NOT modify Windows networking/Proton VPN.
- Do NOT deploy publicly. No GitHub push.
- Use test-only credentials/certs. Never expose real credentials/private keys.
- Any command in this document is **PROPOSED** and requires explicit owner authorization before execution.

## 2. Existing verified baseline (from prior phases)

- Official dausos-server built (PASS): commit `ef2dd9598dad97b0dfd3987f9be5106c576510cc`.
- Official dausos-cli built (PASS): commit `0c555a78f8e952eb99c2cebaae1cfce9848e6402`.
- Linux build artifacts: `build/dausos/dausos-server` (SHA256 `21a73e88dde0f940413dd19aeb7311a71dc1b1f9a5aa7163fcf824b8af3076b6`), `build/dausos/dausos-cli` (SHA256 `355a2b5cc1cd0b60d93f7aa8e81e2912b7785b59e46e2998d59dc7d2435652c8`).
- Backend tests 21 passed. Phase 5 server localhost test: server started/listened 127.0.0.1:10000, PQ-only TLS policy enforced, clean stop (PASS WITH LIMITATIONS).
- Phase 6 audit: client requires root, creates TUN, adds 0.0.0.0/1+128.0.0.0/1 routes, adds IPv6 unreachable routes, sets resolvectl DNS, optional nftables firewall; no safe dry-run.

**Commit note:** the Phase 7 request text included server commit `ef2dd9598dad97b0dfd398f7be5106c576510cc` (likely typo: `f7`). The verified/correct commit used in builds is `ef2dd9598dad97b0dfd3987f9be5106c576510cc`. Use the verified commit only.

## 3. Host readiness (current machine)

- Windows 11 Home 10.0.26300 x64. WSL2 Ubuntu 24.04 installed.
- VM tools detected: **none** (`VBoxManage`, `vmware`, `vmrun`, `qemu-system-x86_64`, `multipass`, `virt-install` = MISSING).
- Hyper-V: not verified (requires elevation; Windows 11 Home typically lacks Hyper-V). 
- **Blocker:** owner must choose/install a VM hypervisor (no auto-install).

## 4. VM isolation design

### Recommended hypervisor (owner choice)
- Preferred: **VirtualBox** or **VMware Workstation Player** (user-friendly NAT). 
- Alternative: **Multipass** (simple Ubuntu VMs) — verify it supports TUN/CAP_NET_ADMIN in its backend.
- Not recommended here: WSL2 namespace hack (insufficient isolation).

### VM spec (minimal/disposable)
- Name: `qg-dausos-test` (disposable)
- OS: Ubuntu 24.04 LTS server/desktop (ISO checksum verified)
- CPU: 2 vCPU; RAM: 2-4 GB; Disk: 20 GB dynamic
- Network adapter: **NAT only** (default). No bridged adapter. No port forwarding to Windows host.
- Optional: host-only adapter only if needed for debugging (not required for localhost test).

### Isolation properties
- VM has its own virtual NIC/routes/DNS/firewall/kernel TUN namespace.
- Dausos client route/DNS changes affect **only VM**.
- Windows host routes/DNS/firewall/adapters/Proton VPN remain untouched.
- No shared folders required (copy artifacts via scp/VM shared clipboard only if approved; prefer `python -m http.server` inside VM NAT or manual copy).

### Network diagram (text)

```text
Windows 11 Host (Proton VPN may be active)  -- UNCHANGED
  |
  +-- VirtualBox/VMware NAT (virtual switch)  -- host not modified
        |
        +-- Ubuntu VM "qg-dausos-test" (isolated network stack)
              lo 127.0.0.1
              eth0 (VM NAT, e.g. 10.0.2.15)  [normal VM internet via NAT]
              tunX (created only during authorized test)
              
              Processes (only when authorized):
                dausos-server  listen 127.0.0.1:10000 (localhost only)
                dausos-cli     connects to 127.0.0.1:10000, creates tunX, changes VM routes/DNS
```

Test target is localhost inside VM: server and client on same VM, so no public exposure and no dependency on VM external routing for the Dausos control plane.

## 5. Reproducible build instructions (PROPOSED, inside VM)

```bash
# PROPOSED - DO NOT EXECUTE WITHOUT AUTHORIZATION
set -euo pipefail
sudo apt-get update
sudo apt-get install -y build-essential ca-certificates curl git jq file iproute2 iputils-ping nftables pkg-config

# Go (verify checksum on go.dev before install)
cd /tmp
curl -LO https://go.dev/dl/go1.27.5.linux-amd64.tar.gz
echo "174b28eaedab04ef98bf14ee72d24122d14f66fcde618c76028b61d9f88fff91  go1.27.5.linux-amd64.tar.gz" | sha256sum -c -
sudo rm -rf /usr/local/go && sudo tar -C /usr/local -xzf go1.27.5.linux-amd64.tar.gz
export PATH=/usr/local/go/bin:$PATH
go version

mkdir -p ~/dausos-build && cd ~/dausos-build
git clone https://github.com/surfshark/dausos-server.git
cd dausos-server && git checkout ef2dd9598dad97b0dfd3987f9be5106c576510cc
CGO_ENABLED=1 go build -o dausos-server ./runner

cd ~/dausos-build
git clone https://github.com/surfshark/dausos-cli.git
cd dausos-cli && git checkout 0c555a78f8e952eb99c2cebaae1cfce9848e6402
CGO_ENABLED=1 go build -o dausos-cli .

sha256sum ~/dausos-build/dausos-server/dausos-server ~/dausos-build/dausos-cli/dausos-cli
```

Expected SHA256 (from Phase 4 build, same source/compiler family may differ if environment differs): server `21a73e8...76b6`, cli `355a2b5...62c8`. If hashes differ, record as "different build environment" (acceptable) but commit hashes must match.

## 6. Test configuration (PROPOSED)

### Certs (official ML-DSA-87 method)
- Use OpenSSL >= 3.5 (verify checksum). Generate root/intermediate/leaf per official dausos-server `docs/certificates.md`.
- Leaf SAN must include `DNS:localhost,IP:127.0.0.1`.
- Keep private keys local in VM only (`chmod 600`).

### Server options (localhost-only test)
```json
{
  "listen": "127.0.0.1:10000",
  "port_from": 10001, "port_to": 10010,
  "bind_address": "127.0.0.1",
  "interface_name": "lo",
  "internal_subnet": "10.77.0.0/24",
  "shared_aead_label": "qg-local-test-v1",
  "server_exit_ip": "127.0.0.1",
  "peer_expiration_time_in_seconds": 300,
  "peer_grace_time_in_seconds": 120,
  "cleanup_ticker_time_in_seconds": 10,
  "session_limit": 2,
  "max_multistream": 2,
  "max_encrypt_transport_count": 1,
  "max_decrypt_transport_count": 1,
  "max_tun_reader_count": 1,
  "max_udp_reader_count": 1,
  "min_protocol_version": 1,
  "private_key_file": "/opt/dausos-test/certs/leaf.key",
  "leaf_cert_file": "/opt/dausos-test/certs/leaf.crt",
  "intermediate_cert_file": "/opt/dausos-test/certs/intermediate.crt",
  "read_header_timeout": 10, "read_timeout": 10, "write_timeout": 10,
  "requests_per_minute": 60, "request_burst": 10,
  "handshakes_per_minute": 60, "handshake_burst": 10
}
```

### Client options (localhost test)
```json
{
  "server_hostname": "localhost",
  "server_address": "127.0.0.1",
  "server_port": 10000,
  "pqs_root_file": "/opt/dausos-test/certs/root.crt",
  "shared_aead_label": "qg-local-test-v1",
  "gateway_interface": "lo",
  "tun_name": "utun15",
  "dns": ["1.1.1.1"],
  "firewall": false,
  "link_mtu": 1500,
  "encryption": "aegis256x2",
  "server_timeout": 10,
  "workers": 1,
  "streams": 1,
  "tun_readers": 1,
  "keepalive_seconds": 15,
  "log_level": -4
}
```

**Notes/risks in config:**
- `gateway_interface":"lo"` is unusual; must be validated (client resolves route to server and binds). For localhost server it may work but is not a typical deployment.
- DNS `1.1.1.1` with `firewall=false` and tunnel routes will route DNS through tunnel once connected; if tunnel data path fails, DNS may break inside VM.
- `firewall:false` for first test (lower blast radius).

### Client auth
```json
{"username":"qgtest","password":"local-test-password-not-for-production"}
```

## 7. Verification criteria (evidence required)

| Claim | Required evidence | Not sufficient |
|---|---|---|
| Server started | process alive, log shows startup, `ss -ltnp` shows `127.0.0.1:10000` | binary exists |
| Client authenticated | server log shows successful auth/session; no auth error | process started |
| TLS 1.3 handshake succeeded | client connects without TLS error; server accepts; session established | health check alone |
| SecP384r1MLKEM1024 compatible/enforced | server configured/enforces PQ group (README) + non-compatible client was rejected in Phase 5 + successful official client handshake through same server | config text only |
| ML-DSA-87 PQS root verification succeeded | client uses configured `pqs_root_file`; bad/missing root would fail; successful connect with only this root configured | cert files present |
| TUN established | `ip -br link`/`ip addr` shows `utun15` with assigned internal address | client process started |
| Tunnel traffic passes | ping/HTTP to server-side reachable test endpoint through tunnel or observed encrypted counters increase (`stats`); requires careful target selection | TUN exists |
| Disconnect/cleanup restored baseline | after SIGTERM: no utun15, no 0/1 routes, no unreachable ::/1 8000::/1, DNS reverted, no inet dausos table, baseline diff clean | client exited |

**PQ negotiation proof level:** STRONG EVIDENCE (not packet-capture proof) unless TLS key-exchange is captured with a tool that can decode/display hybrid group. Report as "VERIFIED BY COMPATIBLE SESSION THROUGH PQ-ENFORCED SERVER" unless stronger artifact captured.

## 8. Proposed test sequence (PROPOSED — REQUIRES SEPARATE AUTHORIZATION)

1. Owner installs VM hypervisor and creates Ubuntu 24.04 VM (manual).
2. Snapshot VM ("clean baseline").
3. Build/copy verified binaries into VM; record hashes/commits.
4. Generate certs/configs in `/opt/dausos-test/`.
5. Capture pre-state (`ip addr/route`, `resolvectl status`, `nft list ruleset`).
6. Start server (root), confirm localhost listener.
7. Start client (root) — **HIGH RISK (VM network mutation)**.
8. Collect evidence (logs, `ip addr/route`, `ss`, client `stats`, server logs).
9. Run minimal traffic test (define safe local target).
10. SIGTERM client; verify cleanup.
11. SIGTERM server; verify cleanup.
12. Diff pre/post state.
13. Revert VM snapshot / destroy VM.

## 9. Rollback / destruction

- In-VM rollback: stop processes, remove routes/DNS/tun/nft table (commands in Phase 6 plan), restore snapshot.
- Full rollback: delete VM + virtual disk + NAT network created for test.
- Windows host: no changes expected; verify no new host adapters/routes/DNS after VM deletion.

## 10. Risk assessment

| Risk | Impact | Mitigation |
|---|---|---|
| Client breaks VM networking | Medium (VM only) | Disposable VM + snapshot + firewall=false first |
| nftables rules persist if killed | Medium (VM only) | firewall=false; cleanup command; snapshot revert |
| resolvectl/systemd-resolved absent | Test failure | Check before run; document blocker |
| gateway_interface=lo not accepted | Test failure | Pre-check `ip route get 127.0.0.1`; adjust plan |
| DNS 1.1.1.1 unreachable through tunnel | DNS break in VM | Use local/VM-safe DNS or accept risk in disposable VM |
| Wrong commit built | Invalid evidence | verify `git rev-parse HEAD` |
| Secret leakage in logs | Security issue | redact; keep test creds only |
| Hypervisor install affects Windows networking | Low/medium | user installs manually; prefer defaults; no bridged mode |

## 11. Remaining dependencies

- VM hypervisor installed on Windows (owner action) — **MISSING**.
- Ubuntu 24.04 ISO (checksum verified).
- Owner authorization for: VM creation, dependency install in VM, cert generation, server start, client start (privileged/network-changing).

## 12. Authorization gates

- `AUTHORIZE VM SETUP` — owner installs hypervisor/creates VM manually.
- `AUTHORIZE VM BUILD` — install deps/Go and build in VM.
- `AUTHORIZE VM SERVER START` — start localhost server in VM.
- `AUTHORIZE VM CLIENT CONNECT TEST` — run client in VM (privileged; mutates VM network). 
- `STOP` at any point.

**No actions executed.**