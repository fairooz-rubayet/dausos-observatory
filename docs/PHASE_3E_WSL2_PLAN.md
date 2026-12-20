# PHASE 3E — WSL2 + Ubuntu Local Private Test Plan (PLAN ONLY)

Date: 2026-12-19
Status: **PLAN ONLY — NO COMMANDS EXECUTED. No software installed, no server deployed, no network/VPN changes made.**

## 0. Current machine state (verified)

- Windows 11 Home 10.0.26300 x64
- WSL present (`C:\Windows\system32\wsl.exe`) but **no distro installed** (`wsl -l -v` showed none).
- Docker: not installed. Go: not installed. GCC: MinGW 6.3.0 (Windows). 
- Active VPN: Proton VPN detected (do not disturb).

## 1. Exact WSL2 + Ubuntu setup instructions (USER RUNS MANUALLY)

> Run in **Windows PowerShell (Admin)** only if you decide to proceed. These commands can change Windows features/system state; review first.

```powershell
# 1) Confirm WSL status (read-only)
wsl --status
wsl -l -v

# 2) Install WSL2 + Ubuntu (requires admin + reboot may be required)
wsl --install -d Ubuntu-24.04

# If WSL is already installed but no distro:
# wsl --install -d Ubuntu-24.04

# 3) After reboot/install completes, launch Ubuntu and create Linux user when prompted
wsl -d Ubuntu-24.04

# 4) Inside Ubuntu, confirm basics
uname -a
cat /etc/os-release
```

**Do not** change Windows networking/VPN settings. Installing WSL2/Ubuntu is a Windows feature change; it does **not** require changing Proton VPN config, but a reboot may be needed.

## 2. WSL2 support for Dausos server requirements (assessment)

| Requirement | WSL2 (Ubuntu) expectation | Verdict | Notes |
|---|---|---|---|
| Linux userspace | Yes | **SUPPORTED** | Real Linux kernel/userspace via WSL2. |
| `/dev/net/tun` | Usually available; may need `sudo mkdir -p /dev/net && sudo mknod /dev/net/tun c 10 200 && sudo chmod 666 /dev/net/tun` if missing | **SUITABLE WITH LIMITATIONS** | Not guaranteed in every WSL config; check first. |
| `CAP_NET_ADMIN` | Available to root inside WSL2 | **SUPPORTED (inside WSL2)** | Running server/CLI will require sudo/root inside WSL2. |
| UDP/TCP localhost/private networking | Yes | **SUPPORTED** | Localhost between WSL2 processes works. |
| cgo build (server runner uses cgo/AEGIS C lib) | Yes if gcc/build-essential installed | **SUPPORTED WITH SETUP** | Need gcc, make, libc headers. |
| Go 1.27.4+ | Install manually | **SUPPORTED WITH SETUP** | Must match official go.mod requirement. |
| Public inbound internet reachability | NATed behind Windows; not default | **NOT SUITABLE** | Fine for local private test only. |
| Systemd/firewall/nftables parity | Limited/varies by WSL config | **LIMITATION** | Not needed for minimal localhost test; needed for full deployment realism. |
| Kernel modules/Windows driver interaction | No Windows kernel driver inside WSL2 | **LIMITATION** | Dausos Windows kernel driver path is not testable in WSL2. |

**Conclusion:** WSL2 is suitable for a **private localhost control-plane/build test** (server + CLI binaries, config validation, `/check`, possibly local loopback connection if TUN/caps work). It is **not** sufficient for Windows-kernel-driver testing, full host networking realism, or public hosting.

## 3. Verified build dependencies (Ubuntu, inside WSL2) — USER RUNS MANUALLY

```bash
# Inside Ubuntu WSL2
sudo apt-get update
sudo apt-get install -y build-essential ca-certificates curl git jq file iproute2 iputils-ping nftables
# build-essential provides gcc/make for cgo (dausos-server runner uses cgo)
```

### Go 1.27.4+ (must satisfy official go.mod)

Official repos declare `go 1.27.4`. Verify the exact available Go release before installing.

```bash
# Check latest/required Go release on official Go site manually first.
# Example pattern (adjust version to a verified >=1.27.4 release):
cd /tmp
curl -LO https://go.dev/dl/go1.27.4.linux-amd64.tar.gz
# VERIFY checksum from official go.dev page before extracting
# sha256sum go1.27.4.linux-amd64.tar.gz
sudo rm -rf /usr/local/go
sudo tar -C /usr/local -xzf go1.27.4.linux-amd64.tar.gz
export PATH=$PATH:/usr/local/go/bin
go version
```

If `go1.27.4` is not available as named, use the nearest official release that satisfies `go 1.27.4` and document the exact version used. Do not use unverified binaries.

## 4. Reproducible build instructions (official source, verified commits)

> Run inside WSL2 Ubuntu. These build binaries only; they do **not** start servers or change Windows networking.

```bash
set -euo pipefail
mkdir -p ~/dausos-build && cd ~/dausos-build

# Server (verified commit)
git clone https://github.com/surfshark/dausos-server.git
cd dausos-server
git checkout ef2dd9598dad97b0dfd3987f9be5106c576510cc
go build -o dausos-server ./runner
./dausos-server --help 2>&1 | head -n 20 || true
cd ..

# CLI (verified commit)
git clone https://github.com/surfshark/dausos-cli.git
cd dausos-cli
git checkout 0c555a78f8e952eb99c2cebaae1cfce9848e6402
CGO_ENABLED=1 go build -o dausos-cli .
./dausos-cli --help 2>&1 | head -n 20 || true
```

Record: `git rev-parse HEAD`, `go version`, `sha256sum` of binaries, and command output.

## 5. Build/test without changing Proton VPN (Windows)

- Build inside WSL2 only. WSL2 is a separate Linux environment; building does not touch Windows routes/DNS/adapters.
- Do **not** run dausos-cli connect on Windows host.
- Do **not** run any command that modifies Windows routes/DNS/firewall.
- Keep Proton VPN connected on Windows as-is.
- For local private tests, bind server to localhost/private WSL address only (e.g. `127.0.0.1:<port>` for control plane; follow official config constraints for UDP bind/interface). Do not expose ports publicly.
- Do not configure Windows port forwarding from WSL to LAN/Internet.

## 6. Local client-to-server test plan (real evidence required)

### Phase T0 — Preconditions (read-only checks)
- Confirm `/dev/net/tun`: `ls -l /dev/net/tun`
- Confirm caps/sudo available: `id; which sudo`
- Confirm no conflicting listeners on chosen ports.

### Phase T1 — Cert/config prep (sensitive; local only)
- Generate ML-DSA-87 key/cert chain per official dausos-server docs (`docs/certificates.md`). Do not log private key.
- Create server options.json + auth.json from official examples. Use test-only FileAuthorization credentials.
- Create client options.json + auth.json. Keep secrets local.

### Phase T2 — Server start (privileged inside WSL2)
- Start server with `sudo` only after reviewing config: `sudo ./dausos-server -options options.json -auth auth.json`
- Expected evidence: process running, listener on configured port, logs show startup (redact secrets).
- Health check: `curl -k https://127.0.0.1:<listen-port>/check` should return HTTP 200 (control plane reachable). This is **not** a tunnel connection.

### Phase T3 — Client connect (HIGH RISK: changes Linux routes/DNS inside WSL2)
- **Do not run until explicitly authorized.** dausos-cli requires root and changes routes/DNS/firewall in its Linux environment.
- Run in isolated WSL2 only, with test config pointing to localhost server.
- Command (per README): `sudo ./dausos-cli -options options.json -auth auth.json`
- Real evidence required for "connected":
  - CLI process remains running without auth/handshake error
  - server logs show successful connect/session
  - tunnel interface (`tun_name`/`sunN`) exists
  - assigned tunnel address present
  - `/rekey`/session state healthy (if observable)
  - stats/reconnect commands behave as documented
- Real PQ handshake verification evidence: successful TLS 1.3 + ML-DSA-87 chain validation against configured `pqs_root_file` and successful Dausos session key confirmation (client must not refuse session). Capture redacted logs.

### Phase T4 — Teardown
- Stop client (Ctrl+C/SIGTERM), confirm routes/DNS cleanup inside WSL2.
- Stop server.
- Verify no leftover tunnels/routes in WSL2.

## 7. WSL2 limitations (when to switch to full Linux VM)

Switch to a full Linux VM if any of these block testing:
- `/dev/net/tun` unavailable or unusable in WSL2.
- CAP_NET_ADMIN/socket/TUN operations fail under WSL2 kernel.
- Need realistic nftables/iptables/firewall/NAT behavior.
- Need systemd-managed service behavior.
- Need to test Windows Dausos kernel driver (WSL2 cannot).
- Need reproducible network namespace/multi-interface routing closer to real VPS.
- WSL2 networking/NAT interferes with UDP tunnel behavior.

Recommended VM: Ubuntu 24.04 LTS VM (Hyper-V/VirtualBox/VMware), bridged or NAT with explicit port-forwarding, no changes to host VPN.

## 8. What I need from you before any execution

Reply with explicit authorization for one of these (or STOP):
- `AUTHORIZE WSL INSTALL` — you will run WSL install commands yourself; I can provide only support.
- `AUTHORIZE BUILD ONLY` — after you install WSL/Ubuntu/Go manually, I can give exact build commands to run.
- `AUTHORIZE LOCAL TEST PLAN EXECUTION` — not recommended yet; would require privileged ops inside WSL2 and explicit confirmation.

No actions taken. 