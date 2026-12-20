# PHASE 3A — Official Dausos Source & Build Audit

Date: 2026-12-19
Repo: `C:\Users\Sam\dausos-observatory` (local, no push/publish)

## 1. Official repositories verified (Surfshark GitHub org)

Verified via GitHub API / raw README/go.mod inspection on 2026-12-19.

| Repo | Commit (main, short) | Full SHA | License | Notes |
|---|---|---|---|---|
| surfshark/dausos | 9f68fe15922c | 9f68fe15922c (see API) | CC-BY-4.0 | Spec/governance, protocol v1 / spec v1.0 |
| surfshark/dausos-crypto | f752e54ec8a9 | f752e54ec8a9... | Apache-2.0 | Key exchange, AEAD, ML-DSA-87 cert handling |
| surfshark/dausos-core | 02b669af7f92 | 02b669af7f92... | Apache-2.0 | Data path (TUN/UDP), Go 1.27.4 |
| surfshark/dausos-client | e1707455da75 | e1707455da75... | Apache-2.0 | Client library |
| surfshark/dausos-cli | 0c555a78f8e9 | 0c555a78f8e952eb99c2cebaae1cfce9848e6402 | Apache-2.0 | CLI client (Go 1.27.4, v1.1.0 module deps) |
| surfshark/dausos-server | ef2dd9598dad | ef2dd9598dad97b0dfd3987f9be5106c576510cc | Apache-2.0 | Linux server (Go 1.27.4, v1.1.0 module deps) |
| surfshark/dausos-windows-kernel | 711b46e693fc | 711b46e693fc... | Apache-2.0 | Windows kernel driver |

All repos show aligned release line starting at `v1.1.0` per official dausos README. No tag checkout performed locally (no source cloned/built).

## 2. Build requirements (verified from official READMEs/go.mod)

### dausos-cli
- Go **1.27.4+** (go.mod `go 1.27.4`).
- Linux/macOS: `go build -o dausos-cli .` (runs as root; creates TUN/routes/DNS changes).
- Windows: CGO required (`$env:CGO_ENABLED='1'`), compatible `gcc` on PATH, `go build -o dausos-cli.exe .`; requires signed Dausos kernel driver installed before first connect; run elevated (Admin).
- Deps: dausos-client/core/crypto v1.1.0.

### dausos-server
- Go **1.27.4+**. Linux only. Needs `/dev/net/tun` + `CAP_NET_ADMIN` (or equivalent). cgo used by runner (AEGIS-256X2 C lib).
- Build: `go build -o dausos-server ./runner`
- Run: `./dausos-server -options options.json -auth auth.json` (both required). Listens until failure.
- Deps: dausos-core/crypto v1.1.0.

## 3. Can it work without a Surfshark account?

**Yes, for self-hosted operation.** The official dausos-server is a self-hostable Linux server with its own authorization backend (`auth.FileAuthorization` plain username/password map, meant for testing per README) and its own ML-DSA-87 certificate chain. The dausos-cli connects to a server you specify (`server_hostname`/`server_address`/`server_port`) and verifies against a `pqs_root_file` you provide. No Surfshark account is required for this self-hosted path.

**Surfshark commercial service is separate.** The dausos spec repo documents how to connect to Surfshark's servers (Surfshark account/service credentials, Surfshark root cert, specific host/port/ALPN/label) — that is optional and not required for self-hosting.

## 4. Required for user-operated self-hosted server (from official docs)

- Linux host with `/dev/net/tun`, `CAP_NET_ADMIN`, UDP/TCP networking.
- Server options.json: listen, port_from/port_to, bind_address, interface_name, internal_subnet, shared_aead_label, timeouts/limits, cert/key files (`private_key_file`, `leaf_cert_file`, `intermediate_cert_file`) etc.
- ML-DSA-87 private key + leaf + intermediate cert chain (OpenSSL guidance in dausos-server docs/certificates.md). Root cert distributed to clients as `pqs_root_file`.
- Auth file (`users` map). FileAuthorization is testing-only per official README.
- Firewall/NAT/forwarding configured outside the server (docs provided by official repo).
- Client options.json + auth.json matching server (hostname/SAN match, same shared_aead_label, root cert, credentials).
- Windows client additionally needs signed Dausos kernel driver package installed (Admin) and CGO-built binary.

## 5. Credentials/secrets required

- Server ML-DSA-87 private key (secret) — must never be logged/stored by QuantumGuard.
- Server auth credentials (username/password) — testing-only file auth; secrets.
- Client auth credentials (username/password) — secrets.
- `shared_aead_label` must match client/server (sensitive config value; treat carefully).
- No Surfshark credentials needed for self-hosted mode.

## 6. Trademark/attribution

- "Dausos" and Dausos logo are trademarks of Surfshark Holding B.V.
- Apache-2.0 code repos include NOTICE/TRADEMARKS references; keep attribution "based on Dausos by Surfshark" where appropriate.
- Spec is CC-BY-4.0. QuantumGuard is independent, not affiliated with/endorsed by Surfshark.

## 7. Local build feasibility (this machine)

Environment (observed):
- Windows 11 Home 10.0.26300, 64-bit, 67 GB free
- Go: **MISSING**
- Docker: **MISSING**
- WSL: `wsl.exe` present but **no installed distributions**
- GCC: present (MinGW 6.3.0) — not a verified Go CGO toolchain for this build
- Make: avr-gcc make only (not suitable)
- Rust/cargo: present (not needed for Dausos Go build)
- Python 3.12: present
- No VirtualBox/VMware/QEMU/Multipass detected

**Build result:** NOT BUILT. No Go toolchain; no suitable Linux build/runtime environment; no Docker/WSL distro/VM.
**Run result:** NOT RUN. No binaries, no Linux server environment/TUN/CAP_NET_ADMIN, no signed Windows driver, no authorized test server.

## 8. What is safe to do now

- Source verification and documentation (done).
- QuantumGuard readiness/config validation design (safe).
- No build, no install, no tunnel, no privileged network changes. 