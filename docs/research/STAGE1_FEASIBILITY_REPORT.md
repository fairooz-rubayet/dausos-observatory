# DAUSOS OBSERVATORY — Stage 1 Feasibility Report

**Date:** 2026-12-17  
**Status:** Stage 1 (Research) complete — no application code implemented  
**Scope:** Independent research/education platform concept (not an official Surfshark product)

## 1. Sources inspected (actual source/spec, not README-only)

Official repositories (cloned shallow, `main`, inspected locally):
- `surfshark/dausos` (spec/docs repo) — `SPECIFICATION.md` v1.0 (protocol version 1), `THREAT-MODEL.md`, `SECURITY.md`, `TRADEMARKS.md`, `PATENTS.md`, `GOVERNANCE.md`, `LICENSE` (CC-BY-4.0), `surfshark-ml-dsa-root.pem`.
- `surfshark/dausos-crypto` (Go, Apache-2.0) — `exchange/` (X25519+ML-KEM-1024, SHAKE256 transcript-bound secret), `encryption/` (HKDF direction/control keys, HMAC-SHA256 confirmation tag, AEAD seal/open, nonce, replay window), `certificate/` (ML-DSA-87 cert/key parsing). Tests present (`*_test.go`).
- `surfshark/dausos-core` (Go, Apache-2.0) — data path: `device*.go`, `conn*.go`, `transporter_encrypt/decrypt.go`, `tun_*.go` (linux/darwin/windows), `keepalive.go`, `packet_filter.go`, `frame_pool.go`, `kernel/` (Windows driver IOCTL/ETW binding), `models/`.
- `surfshark/dausos-client` (Go, Apache-2.0) — `client.go/session*.go` session lifecycle, `control/` HTTPS/TLS transport (ML-DSA-87 chain verification, PQS root registry), `event/hook.go` event codes (`rekey_*`, `session_expired_need_reconnect`), `mtuprobe/`.
- `surfshark/dausos-cli` (Go, Apache-2.0) — reference CLI embedding: options/auth JSON, routing/DNS/firewall per OS (`net/`, `firewall/`), Windows driver install/remove/versions commands, reconnect/wake handling, `stats` command (cumulative wire bytes).
- `surfshark/dausos-server` (Go, Apache-2.0, Linux-only) — control plane (`/connect,/rekey,/disconnect,/check`), session/port/address managers, rate limiting, file auth example, runner, deployment docs (certs/forwarding/nftables/iptables).
- `surfshark/dausos-windows-kernel` (C, Apache-2.0) — NDIS 6.30 driver, AES-256-GCM via CNG, control device IOCTLs (configure/status/activate), ETW logging; README inspected (source not cloned in this pass).

Upstream metadata (GitHub API/raw): spec repo public, created 2026-12-14, default `main`, 24 stars at inspection time; all code repos Apache-2.0, spec repo CC-BY-4.0.

## 2. What Dausos is (documented, spec-backed)

- VPN protocol for consumer devices (client-server). Protocol version 1, spec v1.0. Spec is normative; reference code is expected to conform.
- **Control plane:** HTTPS over TCP (TLS 1.3 only). TLS key share: `SecP384r1MLKEM1024` only (hybrid PQ). Server authenticates with an ML-DSA-87 X.509 chain (leaf + intermediate sent; root configured out-of-band by client; system trust store never used). ALPN includes `http/1.1`. JSON endpoints: `POST /connect`, `POST /rekey`, `POST /disconnect`, any `/check`. Request bodies capped (16 KiB). No redirects followed by reference client.
- **Data plane:** UDP. One UDP datagram per inner IPv4 packet. Plaintext is raw IPv4 packet (no padding/framing). AEAD algorithms: AEGIS-256X2 (0, default in userspace), ChaCha20-Poly1305 (1), AES-256-GCM (2). Nonce = 4-byte direction marker (`0x00` client, `0x80` server) + zero pad + LE64(counter, starts at 1). AAD = direction string (`client-to-server` / `server-to-client`). Replay window >= 1024 counters (bitmap), checked after authentication. One session = one tunnel, one /31 address pair, leased UDP ports, own keys.
- **Key exchange (per /connect and /rekey):** ephemeral X25519 + ML-KEM-1024. Server returns X25519 pubkey + ML-KEM ciphertext. Session secret = `SHAKE256(F("dausos/v1/exchange") || F(label) || F(ss_X) || F(ss_M) || F(pk_X_client) || F(pk_X_server) || F(ek_M) || F(ct_M), 32)` (length-prefixed fields). Direction keys / confirm / control derived via HKDF-SHA256 with `info = "dausos/v1/"||alg||"/"||label`. Server sends HMAC-SHA256 confirmation tag; client MUST verify before installing keys. Control key authenticates `/rekey` and `/disconnect` (constant-time compare); changes every rekey.
- **Sessions/ports/MTU:** server leases `N` UDP ports (<=16); port chosen by symmetric flow hash (`fmix32(src^dst^ports)` for TCP/UDP). Server learns client endpoint per port from authenticated datagrams (roaming). Keepalive = empty encrypted datagram (client->server only). MTU negotiated (default 1500 link -> 1424 AEGIS / 1444 others). Rekey interval 60..3600s + grace 60..1800s; expired sessions swept.
- **Threat model (documented):** protects traffic/confidentiality/integrity against network attacker (incl. future quantum for recorded traffic via hybrid); server is trusted; no traffic-analysis resistance, no censorship evasion claim, no protection from compromised server/client host. Roaming follows last authenticated datagram per port (known tradeoff). Lost /rekey response can strand session until expiry (control key rotated).
- **Security:** Cure53 audit (NOR-29, Feb-Mar 2026) reported no Critical/High; management summary public; design evolved post-audit (ML-DSA-87 chain, ML-KEM-1024/P-384 as documented now). Vulnerability reports via security@surfshark.com.

## 3. Actual code observations relevant to feasibility

- **Language/toolchain:** Go modules, `go 1.27.4` declared in all Go repos; dependencies include `golang.org/x/crypto`, `github.com/aegis-aead/go-libaegis` (cgo), `golang.org/x/sys/net/time`. Building requires a compatible Go toolchain; AEGIS256x2 requires CGO + libaegis (CLI notes CGO for AEGIS; crypto notes cgo build fails AEGIS at runtime when CGO disabled). AES-256-GCM and ChaCha20-Poly1305 are pure-Go paths.
- **Component boundaries are clean:** crypto (primitives) -> core (data path/tun/udp/workers) -> client (session/control) -> cli (OS integration). Server reuses core+crypto. This is good for an observatory that wants to read/benchmark without modifying protocol.
- **Client telemetry hooks exist (code):** `event.SetHook` receives codes like `rekey_process_started/finished`, `rekey_started/success/failure`, `session_expired_need_reconnect`. `Client.Stats()` / state exist (per README/API shape). CLI prints cumulative wire bytes on `stats`. CLI logs to stdout; log hook exists (`core/log` per server README).
- **Windows kernel path:** Windows client data path is kernel driver (AES-256-GCM only). Driver exposes IOCTL status/counters and ETW logs (per driver README) — potential telemetry source, but requires admin + signed driver + WDK knowledge.
- **Server is Linux-only** and needs CAP_NET_ADMIN, /dev/net/tun, UDP port range, nftables/iptables setup for safe deployment. Not turnkey on Windows host.
- **No built-in packet capture/pcap/export/benchmark UI** in upstream repos (CLI is a minimal control program). This confirms the observatory is a new layer, not a re-skin.

## 4. Build / run feasibility (determined from source + docs)

| Component | Can we compile/run here? | Evidence / constraints |
|---|---|---|
| dausos-crypto | Likely compilable with Go toolchain; AEGIS needs cgo | go.mod, cgo note, pure-Go algos available |
| dausos-core | Likely compilable (Linux/macOS userspace; Windows variant exists) | go.mod, platform-tagged files present |
| dausos-client | Likely compilable as library | go.mod, no main |
| dausos-cli | Likely compilable (Go build). Runnable on Windows/macOS/Linux with privileges; Windows requires installed signed kernel driver package | README build `go build -o dausos-cli .`; Windows driver install command; admin/root required |
| dausos-server | Compilable on Linux (cgo noted for AEGIS). Not runnable as-is on Windows | README "runs on Linux only", needs CAP_NET_ADMIN/TUN |
| dausos-windows-kernel | Not buildable without VS+WDK+Spectre libs; loading needs test signing or signed release | driver README build.ps1 / WDK |

**Practical local implication (this machine: Windows):** we can study code and build Go components if a suitable Go is installed, but a full end-to-end Dausos tunnel test requires either (a) a Windows setup with the signed Dausos driver + admin + a reachable Dausos server (Surfshark server needs valid Surfshark account credentials, per docs) or (b) a Linux host/VM for server+client. We must not assume Surfshark account credentials or a live server are available.

## 5. Controlled test connection feasibility

- **Against Surfshark servers:** technically documented (hostname, port 17000, `dausos-pq/1` ALPN, `pqs_root_file` pinned cert fingerprint, `shared_aead_label` = `some_sort_of_shared_secret_v1`, service credentials). But requires a real Surfshark account and is not an "owned test environment" under our control; also ToS applies. Acceptable only as an explicitly user-authorized, user-supplied-credentials option; not for automated/security testing.
- **Self-hosted controlled test:** feasible in principle on Linux (run dausos-server + dausos-cli) with generated ML-DSA-87 cert chain (docs/certificates.md referenced). This is the right path for reproducible benchmarks. Requires Linux environment/VM, Go+cgo, root/capabilities, network namespace or isolated host.
- **Windows local controlled test:** blocked unless kernel driver is installed/signed and a server is reachable.

## 6. Telemetry: what can be collected without modifying protocol internals

**Collectable now (no protocol changes):**
- Process/system metrics: CPU, memory, interface counters, UDP socket stats, RTT (ping) via OS/psutil.
- Packet capture on selected interface (Scapy/tshark) in authorized env: outer UDP/TLS packet sizes, timestamps, flow tuples, throughput, packet rates, handshake timing (TLS/HTTP), keepalive cadence, rekey timing (observable as control connection + traffic pattern, not decrypted). PCAP/PCAPNG import/export.
- Dausos client state/events via integrating `dausos-client` library or wrapping CLI stdout/logs: connect/rekey/disconnect/expired events, session stats/counters exposed by API (`Stats()`, state). CLI `stats` prints cumulative wire bytes.
- Tunnel interface status (TUN name/MTU/addresses/routes/DNS) via OS APIs.
- Config inspection of local option/auth files (redacting secrets) and certificate fingerprint verification.
- Benchmark metrics (throughput/latency/jitter/loss/CPU/mem/reconnect) by running tools against a controlled endpoint while tunnel is up.

**Requires instrumentation / deeper integration (but not protocol changes):**
- Per-direction key/nonce/replay-window internals: only via in-process library hooks or debug logs; not visible on wire.
- Exact data-plane decrypt/inner packet classification: impossible without keys (by design). With keys (own test session) decryption would require custom tooling using dausos-crypto and captured secrets — high effort, sensitive; only for owned test session.
- Windows kernel driver counters/ETW: accessible but needs Windows ETW consumer + admin.
- Server-side session/port allocation internals: need server logs/API (server has no observatory API).

**Cannot currently be inspected/measured honestly (without special access):**
- Plaintext contents of encrypted tunnel traffic (and we must not attempt).
- Surfshark internal server behavior/telemetry.
- Post-quantum "security strength" as a runtime measurement (we can only show configured algorithms and spec claims).
- Independent verification that Surfshark production servers match reference code beyond observable protocol behavior.

## 7. Security / legal / ethical constraints (must carry into design)

- Independent project; no Surfshark branding/endorsement. Name/logo "Dausos" are Surfshark trademarks (TRADEMARKS.md): use truthful nominative reference ("compatible with / based on Dausos by Surfshark" only where accurate); never imply endorsement or call modified product "Dausos".
- Code repos Apache-2.0; spec CC-BY-4.0 (attribute). PATENTS.md notes patent applications and licence scope — observatory must not claim to grant patent rights; link to upstream notices.
- No attacks against public VPN infrastructure; only owned/explicitly authorized test environments. No credential collection. No private browsing content capture. No decryption without legitimate keys.
- Root cert `surfshark-ml-dsa-root.pem` fingerprint must be verified if used (spec gives SHA-256).
- Least privilege for capture/monitoring; explicit confirmation before routing/firewall/system changes.

## 8. Proposed feasibility decision

**Feasible (with scoped claims):** build DAUSOS OBSERVATORY as a local research platform that:
- documents/explains protocol from spec + source (static/interactive explorer, clearly labeled "spec-documented" vs "observed");
- captures/analyzes outer traffic (PCAP/live) and system/tunnel metrics;
- runs controlled benchmarks against an owned test endpoint and/or compares tunnel modes the user has set up;
- exports reports;
- optionally integrates with dausos-client/cli as an external process/library for real session telemetry when a user-configured environment exists.

**Not feasible / not honest to promise:**
- Decrypting VPN payloads or "verifying PQ security" at runtime.
- Turnkey public-server testing without user credentials/authorization.
- Full cross-platform automated E2E tunnel tests on this Windows machine alone (needs Linux/VM/driver/server).
- Modifying Dausos protocol/server internals.

## 9. Recommended MVP scope (next stages)

1. **Stage 2:** architecture + UI shell (React/TS/Tailwind/Recharts frontend, FastAPI backend, SQLite, modular collectors) + demo-data mode labeled simulated.
2. **Stage 3:** Protocol Explorer (spec-sourced diagrams/content) + Overview dashboard with real local metrics (psutil) and clear disconnected/demo states.
3. **Stage 4:** Traffic monitor (interface listing, Scapy/tshark capture, PCAP/PCAPNG import, stats/graphs) — outer packets only.
4. **Stage 5:** Crypto explorer (spec-sourced mechanism views + optional local benchmark of primitives via Python libs; no security-proof claims).
5. **Stage 6:** Benchmark lab (user-supplied controlled targets; WireGuard/OpenVPN comparison only when installed/configured; store runs in SQLite).
6. **Stage 7:** Security assessment (config/cert checks, DNS/IPv6 leak tests in authorized env, report export PDF/CSV).
7. **Stage 8:** tests/docs/packaging.

## 10. Open questions / inputs needed from you

- Where should the project live? (I created `C:\Users\Sam\dausos-observatory\` for this report.)
- Do you want the MVP to target Windows-only local use first, or cross-platform?
- Do you have (a) Go installed, (b) Docker, (c) Node/Python toolchains, (d) a Linux VM/WSL for running dausos-server/client for controlled tests?
- Do you have Surfshark Dausos credentials for optional live-connect observation, or should we plan only self-hosted controlled tests?
- Preferred stack confirmation: FastAPI + React/TS/Tailwind/Recharts + SQLite is feasible; OK to proceed?

## 11. Stage 1 exit criteria met

- Official spec/threat model/architecture/crypto/client/core/cli/server/security/licensing/trademark docs read.
- Key implementation files inspected in cloned source.
- Build/run/test constraints identified per component.
- Telemetry boundaries identified (collectable vs requires instrumentation vs not possible).
- No protocol capabilities or performance numbers invented; no system changes made.
