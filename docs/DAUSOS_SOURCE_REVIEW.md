# Dausos Source Review (official Surfshark repositories)

Date: 2026-12-19
Reviewer: automated engineering pass
Method: inspected official GitHub org/repos via web (`github.com/surfshark/dausos`, `github.com/surfshark/dausos-core`, GitHub API for repo metadata). No private sources used.

## 1. Official source (verified)

| Item | Value (verified) |
|---|---|
| GitHub org | `surfshark` (https://github.com/surfshark) |
| Spec/governance repo | https://github.com/surfshark/dausos |
| Repo description | "Dausos is a VPN protocol designed by Surfshark. This repository contains the specifications and links to components of the protocol." |
| Default branch | `main` |
| License (spec repo) | CC-BY-4.0 (per repo LICENSE / API) |
| Created / updated (API) | created 2026-12-14T10:40:27Z, updated 2026-12-19T09:20:15Z, pushed 2026-12-16T10:35:29Z (snapshot at review time) |
| Stars/forks (API snapshot) | 51 stars / 5 forks |
| Spec version / protocol version | Specification v1.0, protocol version 1 (per spec/README) |
| Release line | repos tagged on same line starting at `v1.1.0` (per README; 0.x.y pre-release, 1.0.x internal — not published) |

## 2. Official component repositories (as listed by official README)

All code repos listed as Apache-2.0 by official README.

| Repository | Purpose (official) | Verified exists |
|---|---|---|
| https://github.com/surfshark/dausos | Specification, governance, trademark policy | YES (inspected) |
| https://github.com/surfshark/dausos-crypto | Packet encryption, key exchange, ML-DSA-87 certificates | listed by official README (not fully cloned here) |
| https://github.com/surfshark/dausos-core | Data path: TUN, UDP transport, kernel driver bindings | YES (inspected) |
| https://github.com/surfshark/dausos-client | Client library | listed by official README |
| https://github.com/surfshark/dausos-cli | Command-line client for Linux, macOS and Windows | listed by official README |
| https://github.com/surfshark/dausos-server | Server | listed by official README |
| https://github.com/surfshark/dausos-windows-kernel | Windows kernel driver | listed by official README |
| https://github.com/surfshark/dausos-ci | Shared GitHub Actions workflows | listed by official README |

## 3. dausos-core (inspected)

- URL: https://github.com/surfshark/dausos-core (public, Apache-2.0)
- Language/build: Go (`go.mod` present). README states "Requires Go 1.27.4 or newer" (per upstream README at time of inspection — verify against actual go.mod before building).
- Purpose: "Dausos data path for Go: tunnel interfaces, UDP sockets, the encrypt and decrypt workers between them, and the binding that hands a client session to the Windows kernel driver instead. dausos-client and dausos-server are built on it."
- Platform notes (per README): Linux/macOS/Android/iOS run userspace data path (server mode on Linux only); Windows clients use dausos-windows-kernel driver through `kernel/`.
- Key contents: `device*.go`, `tun*.go`, `conn*.go`, transporter workers, `frame_pool.go`, keepalive, packet filter, `kernel/` (IOCTL/ETW bindings), `models/` (control-plane JSON messages), `log/`.
- Implements data plane per Dausos Protocol Specification v1.0 (§5, §6.1) and control-plane messages (§3.2) (per README).

## 4. Protocol facts (spec-sourced, verified from official README/spec summary)

- Control plane: HTTPS over TCP, TLS 1.3, hybrid `SecP384r1MLKEM1024` key share; server presents ML-DSA-87 cert chain (leaf + intermediate) verified against configured root(s) only (no system trust store). Endpoints: `/connect`, `/rekey`, `/disconnect`, `/check`.
- Data plane: UDP, one datagram per inner IPv4 packet. AEADs: AEGIS-256X2 (0), ChaCha20-Poly1305 (1), AES-256-GCM (2). Nonce = 4-byte direction marker (`0x00` client, `0x80` server) + zero pad + LE64(counter starting at 1). AAD = `client-to-server` / `server-to-client`. Replay window >= 1024.
- Key exchange: Ephemeral X25519 + ML-KEM-1024. Secret = SHAKE256 over length-prefixed transcript-bound fields (`dausos/v1/exchange`, label, ss_X, ss_M, pk_X_client, pk_X_server, ek_M, ct_M), 32 bytes. HKDF-SHA256 (empty salt) derives `client-to-server`, `server-to-client`, `confirm`, `control` keys.
- Confirmation: Server sends `HMAC-SHA256(key_confirm, curve_key_server||ct_M)`; client MUST verify before installing keys.
- Session: one tunnel, one /31, leased UDP ports, own keys per session. Rekey rekeys both directions at once (nonce counter resets, replay window cleared). Server learns client endpoint per port from authenticated datagrams. Keepalive = empty encrypted datagram client->server only.
- Surfshark root cert fingerprint (published by upstream): `34:CF:5B:8B:77:10:34:26:8A:C3:A6:59:2E:4B:0B:49:6F:17:41:55:CF:D2:D5:F3:0A:BC:7C:7F:0B:8F:93:E9` (SHA-256, `surfshark-ml-dsa-root.pem`).
- Connecting to Surfshark servers (per upstream): `server_port=17000`, `alpn=["dausos-pq/1"]`, `shared_aead_label="some_sort_of_shared_secret_v1"`, requires Surfshark service credentials + root cert file. Subject to Surfshark Terms of Service.
- Security: Cure53 audited protocol architecture/cryptography March 2026; no Critical/High in protocol (per upstream SECURITY.md/README claim). Not an independent audit of this QuantumGuard repo.

## 5. Cryptographic dependencies / algorithms (from spec + core README)

- Hybrid KEM: X25519 + ML-KEM-1024 (post-quantum).
- Signatures/certs: ML-DSA-87 certificate chain (leaf+intermediate) verified against configured root(s) only.
- AEAD: AEGIS-256X2, ChaCha20-Poly1305, AES-256-GCM.
- KDF/MAC/hash: SHAKE256 (transcript secret), HKDF-SHA256 (key schedule), HMAC-SHA256 (confirmation).
- TLS: TLS 1.3 with `SecP384r1MLKEM1024` key share on control plane.

## 6. Compatibility / integration constraints

- **No Dausos binaries installed on this machine** at time of audit (QuantumGuard must detect this honestly).
- Building official clients/servers requires Go toolchain (and platform-specific requirements; Windows client uses kernel driver). Building from source not performed in this pass.
- `dausos-cli` is the command-line client (Linux/macOS/Windows) per official README — real integration point when present.
- Server deployment requires a user-controlled Linux host and official `dausos-server` build/config; QuantumGuard must not fake deployment.
- Protocol/crypto implementation MUST NOT be reimplemented with custom primitives in QuantumGuard; use official components or report "not installed / not verifiable".

## 7. Licensing / trademark / attribution

- Spec/docs: CC-BY-4.0 (surfshark/dausos). Code: Apache-2.0 (component repos).
- Patent notice applies (see upstream PATENTS.md). Export notice applies (EXPORT.md).
- "Dausos" and Dausos logo are trademarks of Surfshark Holding B.V. (TRADEMARKS.md). 
- **QuantumGuard is an independent community project. Not affiliated with or endorsed by Surfshark.** Uses the Dausos name only for truthful reference.

## 8. Implementation implications for QuantumGuard

- Treat Dausos as an **external, optional, official dependency**. Detect its presence; never pretend it is installed/connected.
- Support a "Dausos integration" layer that: locates `dausos-cli`/client binaries, reads version (`--version` where supported), validates config schema against documented fields, and surfaces real command results. If absent, show NOT DETECTED with install guidance.
- Any "connect/disconnect" must execute real documented commands and report real exit/output; no fake success.
- Server management: generate/validate configs and provide verified command sequences; require explicit confirmation before remote/privileged actions; never store credentials.
- All cryptographic/security claims must be labeled as: spec-sourced, config-sourced, or runtime-verified — and UNKNOWN when not verifiable. 