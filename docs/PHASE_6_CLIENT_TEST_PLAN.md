# PHASE 6 — Client Connection Safety Audit & Test Plan (NO EXECUTION)

Date: 2026-12-19
Status: **AUDIT/PLAN ONLY. Dausos client NOT started. No TUN/routes/DNS/firewall changes made.**

## 0. Scope / safety

This phase is preparation only. No client process was executed. No TUN interface was created. No routes/DNS/firewall/forwarding were changed. Windows networking and Proton VPN were not touched.

## 1. Exact client command and required arguments (verified from official source)

Source: `surfshark/dausos-cli` commit `0c555a78f8e952eb99c2cebaae1cfce9848e6402` (`main.go`, `README.md`).

**Connect command (only supported connect mode):**
```bash
sudo ./dausos-cli -options options.json -auth auth.json
```

- Both flags required: `-options <path>` and `-auth <path>`.
- No subcommand for connect; running without required flags prints usage and exits code 2.
- Other subcommands (Windows only): `install <inf> | remove | versions`.
- Stop: Ctrl+C / SIGTERM / SIGHUP (client disconnects, removes routes/DNS it added; also disables firewall hook on exit path).
- Interactive stdin commands while connected: `reconnect`, `stats`.

**Required options fields (validated by code):** `server_hostname`, `pqs_root_file`, `shared_aead_label`, `gateway_interface`, `dns` (non-empty). `server_port` 0 means 443 default. `server_address` optional (if empty resolves hostname once at startup).

**Auth fields:** `username`, `password` (both required).

## 2. Operations the official Linux client performs (verified)

### A. Startup (before connect)
- `firewall.Disable()` is called early (runs `nft delete table inet dausos`) — **changes firewall state** (removes that table if present; requires nft; may fail silently in code path).
- Loads/validates options+auth JSON (`DisallowUnknownFields`).
- Sets PQS root: `control.PQSRoot.SetFile(opts.PQSRootFile)` (reads cert file; no network change).
- Configures HTTPS transport (port/ALPN).

### B. TUN creation/configuration (privileged)
- Opens `/dev/net/tun` (`O_RDWR`).
- `ioctl(TUNSETIFF)` to create/attach TUN device (name from `tun_name`, default `utun15`).
- `SIOCSIFMTU` (if MTU > 0), `SIOCSIFTXQLEN` (10000), sets flags `IFF_UP|IFF_RUNNING` via ioctl.
- Assigns tunnel address later via `ip a add <internalAddress> dev <tun>`.

### C. Routing changes (privileged, affects host networking in WSL2)
- Resolves route to server at startup (`ip route get <server_address>`) and requires an interface.
- `ClearRoutes()` first (deletes `0.0.0.0/1`, `128.0.0.0/1` dev tun; deletes unreachable `::/1`, `8000::/1`).
- `UpdateTunnel()`:
  - `ip a del <oldLocal> dev <tun>` (if previous)
  - `ip a add <localAddress> dev <tun>`
  - Adds routes: `ip route add 0.0.0.0/1 dev <tun>` and `ip route add 128.0.0.0/1 dev <tun>` (**overrides default IPv4 route without replacing original default**)
  - Adds IPv6 unreachable: `ip -6 route add unreachable ::/1` and `8000::/1` (**blocks IPv6 beyond local network**)

### D. DNS changes (privileged/system service dependent)
- `resolvectl dns <tun> <dns...>`
- `resolvectl domain <tun> ~.` (routes all DNS domains to tunnel DNS)
- On cleanup: `resolvectl revert <tun>`
- Requires systemd-resolved/resolvectl working.

### E. Firewall changes (only when `firewall=true`)
- Installs nftables table `inet dausos` with drop policies:
  - INPUT: allow lo, tun, established-related not required except fib check, allow server IP, DHCP/ND; drop others.
  - OUTPUT: allow lo, tun, server IP, DHCP/ND; drop others.
  - FORWARD: drop by default; allow established/related from tun and outbound to tun.
- `Disable()` deletes `inet dausos` table.
- **High impact:** can block non-tunnel traffic. If process killed, rules may remain until removed.

### F. Reconnect/watch behavior
- Watches network changes on `gateway_interface` (`net.WatchUplink`).
- Watches wake events.
- On reconnect it may reset host route/gateway via `routeManager.SetGateway()` (Linux implementation is no-op) and call client reconnect; on new tun data updates routes/DNS.

### G. Cleanup on exit
- Defers: close TUN fd; clear routes; clear DNS; disable firewall; disconnect client.
- If killed hard, README warns: host route / IPv6 unreachable / macOS DNS may remain; Linux firewall table may remain; tunnel-attached routes disappear with interface.

## 3. TUN/routes/DNS/MTU/address specifics

- TUN name default: `utun15` on Linux/macOS (`dausos.OptionsDefaultTUNName`), `Dausos` on Windows.
- MTU: set from `tunData.TunMTU` via ioctl (`SIOCSIFMTU`).
- Address: `tunData.InternalAddress` assigned with `ip a add` in `UpdateTunnel()`.
- Peer/server address: `tunData.ServerAddress` passed to UpdateTunnel but not directly used by Linux route code shown.
- Default route effect: **yes, effectively overridden for IPv4** via `0.0.0.0/1` + `128.0.0.0/1` through TUN.
- IPv6: blocked by unreachable routes (`::/1`, `8000::/1`) on Linux.
- DNS: forced to configured DNS servers on the TUN via `resolvectl` domain `~.`

## 4. WSL2 connectivity impact (important)

Running the real client in WSL2 **can disrupt WSL2 networking**:
- Adds default-covering IPv4 routes via TUN. If tunnel/session not passing traffic, outbound connectivity inside WSL2 can break.
- Adds IPv6 unreachable routes.
- Sets DNS via resolvectl; if systemd-resolved is not active in this WSL2 distro, SetupDNS may fail (and connect may error after tunnel setup). Also DNS changes may affect name resolution.
- If `firewall=true`, nftables drop policy can block almost all non-tunnel traffic; if killed, rules may persist (`inet dausos`).
- Linux `SetGateway` is no-op, but route/DNS/TUN operations still mutate state.
- Windows host networking/Proton VPN are **not directly modified** by running the Linux client inside WSL2, but WSL2's own network can be impaired.

## 5. Isolation / safe mode support

- **No network-namespace option** in CLI.
- **No dry-run mode**.
- **No "no-routes/no-dns/no-firewall" safe test mode** exposed by options (routes and DNS are always applied after connect; firewall is configurable but routes/DNS are not).
- `gateway_interface` is required; cannot be omitted.
- Best isolation available (manual, requires authorization): run inside a dedicated Linux network namespace and/or a disposable VM. WSL2 default session is not isolated.

## 6. How to verify SecP384r1MLKEM1024 (real evidence)

What code proves:
- CLI sets ML-DSA-87 root (`control.PQSRoot.SetFile`) and uses official dausos-client HTTPS transport.
- README states control plane uses TLS 1.3 with `SecP384r1MLKEM1024` key exchange and verifies ML-DSA-87 chain against `pqs_root_file` only.
- Server enforces that group; we observed handshake rejection from non-matching client (`no key exchanges supported by both client and server`) in Phase 5.

What counts as real verification in a local test:
1. Official dausos-cli connects successfully to local official dausos-server using configured ML-DSA-87 root/certs.
2. Server logs show successful connect/session (no handshake refusal for that client).
3. Client logs show `VPN client connected; tun data: ...` / no TLS or auth error.
4. Session remains active (not immediate disconnect/error).

Limitations:
- The CLI does not print the negotiated TLS group name. Therefore the exact named group can be evidenced by: (a) server's enforced config (SecP384r1MLKEM1024-only per official README) + (b) successful real handshake/session through that server. This is **strong evidence**, but not a direct packet-capture-level transcript unless separately captured.
- A health endpoint, open port, binary presence, or config file alone is NOT proof.

## 7. Rollback / recovery procedure (if test is ever authorized)

Precondition: capture state before test.

```bash
# pre-state capture
ip -br link > /tmp/qg-pre-link.txt
ip addr > /tmp/qg-pre-addr.txt
ip route > /tmp/qg-pre-route.txt
ip -6 route > /tmp/qg-pre-route6.txt
resolvectl status > /tmp/qg-pre-dns.txt 2>&1 || true
nft list ruleset > /tmp/qg-pre-nft.txt 2>&1 || true
ps -ef > /tmp/qg-pre-ps.txt
```

If client misbehaves (authorized test only):
```bash
# stop owned client process
sudo kill -TERM <client_pid>
sleep 2
# if still running
sudo kill -KILL <client_pid>

# cleanup routes/DNS/firewall (best effort; names may vary)
sudo ip route del 0.0.0.0/1 dev utun15 2>/dev/null || true
sudo ip route del 128.0.0.0/1 dev utun15 2>/dev/null || true
sudo ip -6 route del unreachable ::/1 2>/dev/null || true
sudo ip -6 route del unreachable 8000::/1 2>/dev/null || true
sudo resolvectl revert utun15 2>/dev/null || true
sudo nft delete table inet dausos 2>/dev/null || true
sudo ip link del utun15 2>/dev/null || true
```

Post-check: compare routes/DNS/nft/processes to pre-state; confirm WSL2 can resolve and reach local addresses.

## 8. Pre-test / post-test checks (required if ever authorized)

### Pre-test
- Confirm Windows/Proton VPN untouched (no Windows commands that change network).
- Confirm local server running on 127.0.0.1:10000 only.
- Confirm client config points to localhost server and valid root cert.
- Capture WSL2 baseline: `ip addr`, `ip route`, `ip -6 route`, `resolvectl status`, `nft list ruleset`, `ss -ltnp`.
- Confirm `tun_name` not in use.
- Confirm test uses `firewall=false` for first attempt (lower blast radius) unless explicitly authorized otherwise.

### Post-test
- Client/server processes stopped.
- No `utun15` (or chosen tun) remains: `ip link show`.
- No default-covering test routes remain.
- No unreachable ::/1 8000::/1 left behind.
- DNS reverted (`resolvectl status`).
- No `inet dausos` nft table remains (if firewall was enabled).
- WSL2 local connectivity works (`curl -k https://127.0.0.1:10000/check` when server running; basic `ip route get 127.0.0.1`).

## 9. Windows/Proton safety confirmation

- All planned client execution is Linux binary inside WSL2 only.
- No Windows netsh/route/Set-DnsClientServerAddress/adapter/driver commands.
- No Proton VPN disconnect/modify.
- WSL2 route/DNS changes are confined to WSL2 Linux network stack; still risky for WSL2 session but not a Windows host VPN config change.

## 10. Exact operations requiring elevated privileges / separate authorization

The following require explicit owner authorization before execution:

1. **Start server as root in WSL2** (if not already running) — binds/listens; Dausos server expects privileged/capable environment.
2. **Run dausos-cli as root in WSL2** — mandatory (`CAP_NET_ADMIN`/root equivalent).
3. **TUN creation** (`/dev/net/tun` open + ioctl TUNSETIFF) — privileged/network device change.
4. **Interface/address/MTU/up changes** (`ip a add`, ioctls) — privileged.
5. **Route changes** (`ip route add/del` for 0.0.0.0/1,128.0.0.0/1 and IPv6 unreachable) — **network state change; can break WSL2 connectivity**.
6. **DNS changes** (`resolvectl dns/domain/revert`) — system name-resolution state change.
7. **Firewall changes** (`nft` table `inet dausos`) — only if `firewall=true`; high impact.
8. **Process kill/cleanup** of test processes (SIGTERM/SIGKILL) — process control.

## Recommendation

Do **not** run client in the default WSL2 namespace first. Safest next step is a disposable Linux VM or an isolated network namespace test. If proceeding in WSL2, require explicit authorization for privileged network-state-changing client run, use localhost-only server, `firewall=false`, capture pre/post state, and have rollback commands ready.

**No client executed. Awaiting separate authorization.**