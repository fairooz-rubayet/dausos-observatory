# PHASE 8B — VM Integration Test Runbook (NOT EXECUTED)

Date: 2026-12-19
Status: **RUNBOOK ONLY. Do not execute without explicit owner authorization per risk gate.**

## Goal

Verify a real local Dausos server-client session inside a disposable Ubuntu VM and collect strongest available evidence for connection and post-quantum TLS/authentication behavior.

## Preconditions

- Host: Windows unchanged; Proton VPN untouched.
- Hypervisor: VirtualBox/VMware installed by owner (not installed by agent).
- VM: Ubuntu 24.04 LTS, NAT only, no bridged adapter, no host port forwarding.
- Snapshot taken before tests: `clean-baseline`.

## Verified source revisions (must match)

- dausos-server: `ef2dd9598dad97b0dfd3987f9be5106c576510cc`
- dausos-cli: `0c555a78f8e952eb99c2cebaae1cfce9848e6402`

## Risk categories

### Low risk (read-only / local prep)
- Check OS/kernel/tun presence, versions, hashes.
- Inspect configs/certs metadata (no secret contents).
- `git rev-parse HEAD`, `sha256sum`, `go version`.

### Medium risk (privileged but local to VM)
- Install packages in VM (`apt-get`) with owner approval.
- Start server bound to `127.0.0.1:10000` only (root in VM).

### High risk (VM network state mutation)
- Start dausos-cli (root): creates TUN, adds routes (0.0.0.0/1,128.0.0.0/1), adds IPv6 unreachable, sets DNS via resolvectl, optional nftables firewall.
- Must have snapshot/rollback ready.

## Step-by-step

### A. VM prep (owner/manual)
1. Create Ubuntu 24.04 VM (2 vCPU, 4GB RAM, 20GB disk, NAT).
2. Boot, update OS if desired (owner choice).
3. Take snapshot `clean-baseline`.

### B. Dependencies (requires approval: AUTHORIZE VM BUILD)
```bash
sudo apt-get update
sudo apt-get install -y build-essential ca-certificates curl git jq file iproute2 iputils-ping nftables pkg-config
# Install Go >=1.27.4 from official go.dev after SHA256 verification
```

### C. Build (requires approval: AUTHORIZE VM BUILD)
```bash
cd ~/dausos-build/dausos-server && git rev-parse HEAD
CGO_ENABLED=1 go build -o dausos-server ./runner
cd ~/dausos-build/dausos-cli && git rev-parse HEAD
CGO_ENABLED=1 go build -o dausos-cli .
sha256sum dausos-server dausos-cli
```

### D. Cert/config prep (low risk; secrets local)
- Generate ML-DSA-87 root/intermediate/leaf per official dausos-server docs (OpenSSL >=3.5).
- Create server options/auth and client options/auth in `/opt/dausos-test/`.
- Use localhost SAN (`DNS:localhost,IP:127.0.0.1`), listen/bind `127.0.0.1`.
- `chmod 600` keys/auth files.

### E. Pre-state capture (low risk)
```bash
ip -br link > /tmp/pre.link
ip addr > /tmp/pre.addr
ip route > /tmp/pre.route
ip -6 route > /tmp/pre.route6
resolvectl status > /tmp/pre.dns 2>&1 || true
nft list ruleset > /tmp/pre.nft 2>&1 || true
ss -ltnp > /tmp/pre.ss
```

### F. Server start (requires approval: AUTHORIZE VM SERVER START)
```bash
sudo ./dausos-server -options /opt/dausos-test/server/options.json -auth /opt/dausos-test/server/auth.json
```
Evidence:
- process running
- `ss -ltnp` shows `127.0.0.1:10000` only
- startup logs (redacted)

### G. Client connect (requires approval: AUTHORIZE VM CLIENT CONNECT TEST — HIGH RISK)
```bash
sudo ./dausos-cli -options /opt/dausos-test/client/options.json -auth /opt/dausos-test/client/auth.json
```
Evidence:
- client log: `VPN client connected; tun data: ...`
- `ip addr` shows `utun15` (or configured name) with internal address
- routes include 0.0.0.0/1 and 128.0.0.0/1 via tun
- server shows successful session/connect (redacted)
- client `stats` shows tx/rx counters changing after traffic test

### H. Traffic / PQ evidence (medium)
- Minimal traffic test through tunnel (safe local target). Record counters.
- PQ evidence: successful session through server enforcing SecP384r1MLKEM1024 + ML-DSA-87 root verification configured; non-matching client rejected (Phase 5 evidence). Record as strong evidence unless packet capture confirms named group.

### I. Disconnect / cleanup (required)
- SIGTERM client; wait for route/DNS cleanup.
- SIGTERM server.
- Post-state capture and diff against pre-state.
- Confirm: no tun, no test routes, no inet dausos table, DNS reverted.

## Expected failure conditions

- `/dev/net/tun` missing/unusable.
- `resolvectl`/systemd-resolved unavailable -> DNS setup fails.
- `gateway_interface=lo` rejected by client route lookup.
- DNS server unreachable after tunnel routes applied.
- Cert/key mismatch or wrong PQS root -> auth/TLS failure.
- Missing CAP_NET_ADMIN/root.

## Evidence to record

- commands + exit codes
- commit hashes, binary SHA256
- redacted logs
- `ss`, `ip addr/route`, `resolvectl status`, `nft list ruleset` before/after
- explicit PASS/FAIL/BLOCKED for: server started, client connected, session verified, PQ evidence level, cleanup verified

## Stop conditions

Stop and report if:
- listener binds non-localhost
- unexpected public exposure
- cleanup fails to restore baseline
- any command would affect Windows host networking (should not happen inside VM)