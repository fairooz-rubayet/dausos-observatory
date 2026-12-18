# Cryptography Notes (Dausos v1.0, spec-sourced)

This document summarizes cryptographic mechanisms as documented by the Dausos Specification v1.0 and inspected reference code. It is explanatory, not a security proof.

## Control plane protection

- TLS 1.3 only.
- Hybrid TLS key share: `SecP384r1MLKEM1024` (per spec/reference client+server docs).
- Server identity: ML-DSA-87 X.509 chain (leaf + intermediate); client validates against configured root(s) only (no system trust store).
- Control endpoints: `/connect`, `/rekey`, `/disconnect`, `/check`.

## Session key exchange (data plane keys)

- Ephemeral X25519 + ML-KEM-1024 (hybrid).
- Client sends X25519 public key (32 bytes) + ML-KEM-1024 encapsulation key (1568 bytes).
- Server responds with X25519 public key + ML-KEM-1024 ciphertext (1568 bytes).
- Session secret (32 bytes): `SHAKE256(length-prefixed transcript fields, 32)` over domain `dausos/v1/exchange`, label, ss_X, ss_M, both X25519 pubkeys, ML-KEM ek, ML-KEM ct.
- Keys derived with HKDF-SHA256 (empty salt), 32-byte output:
  - `dausos/v1/<alg>/client-to-server`
  - `dausos/v1/<alg>/server-to-client`
  - `dausos/v1/<alg>/confirm`
  - `dausos/v1/<alg>/control`

## Confirmation and control key

- Server sends `confirmation_tag = HMAC-SHA256(key_confirm, curve_key_server || ct_M)`.
- Client MUST verify before installing keys.
- `key_control` authenticates `/rekey` and `/disconnect` (constant-time compare on server).

## Data plane

- UDP datagrams: `nonce || AEAD(ciphertext of inner IPv4 packet) || tag`.
- AAD is direction string (`client-to-server` / `server-to-client`).
- Nonce: 4-byte direction marker (`0x00` client, `0x80` server) + zeros + LE64(counter), counter starts at 1.
- AEAD options: AEGIS-256X2, ChaCha20-Poly1305, AES-256-GCM (32-byte keys).
- Replay window >= 1024 counters, checked after authentication.

## Limits / honesty

- Inner traffic is IPv4 only.
- Roaming follows last authenticated datagram per port (known tradeoff in threat model).
- Observability in this project is outer-metadata and local metrics unless legitimate keys/integration are available.
- This app does not independently verify PQ security by displaying algorithm names.
