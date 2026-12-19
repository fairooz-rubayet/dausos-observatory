// Genuine spec computations for the DAUSOS Protocol Workbench.
// Sources: Dausos Protocol Specification v1.0 (§4 key exchange, §5 data plane, §6.1 MTU, §5.6 port hash).
// These are standard algorithms (FIPS 202 SHAKE256, FIPS 180-4 SHA-256/HMAC/HKDF) implemented
// in plain TypeScript for education/testing in the browser. They are NOT a production crypto
// implementation and do NOT establish Dausos connections (no ML-KEM / ML-DSA / X25519 here).

export type AlgName = 'aegis256x2' | 'chacha20poly1305' | 'aes256gcm';
export const ALGS: Record<AlgName, { id: number; nonceLen: number; overhead: number }> = {
  aegis256x2: { id: 0, nonceLen: 32, overhead: 48 },
  chacha20poly1305: { id: 1, nonceLen: 12, overhead: 28 },
  aes256gcm: { id: 2, nonceLen: 12, overhead: 28 },
};

/* ---------------- hex / bytes helpers ---------------- */
export function hexToBytes(hex: string): Uint8Array {
  const h = hex.replace(/[\s:]/g, '').toLowerCase();
  if (h.startsWith('0x')) throw new Error('strip 0x prefix first');
  if (!/^[0-9a-f]*$/.test(h)) throw new Error('invalid hex characters');
  if (h.length % 2 !== 0) throw new Error('hex length must be even');
  const out = new Uint8Array(h.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = parseInt(h.slice(i * 2, i * 2 + 2), 16);
  return out;
}
export function bytesToHex(b: Uint8Array): string {
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
export function utf8(s: string): Uint8Array { return new TextEncoder().encode(s); }
export function concat(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((a, p) => a + p.length, 0);
  const out = new Uint8Array(len); let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}
/** Deterministic synthetic test bytes (labelled test vectors, not keys). */
export function testBytes(len: number, seed: number): Uint8Array {
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) out[i] = (seed + i * 7) & 0xff;
  return out;
}

/* ---------------- SHA-256 (FIPS 180-4) ---------------- */
const K256 = new Uint32Array([
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2,
]);
const rotr = (x: number, n: number) => ((x >>> n) | (x << (32 - n))) >>> 0;

export function sha256(msg: Uint8Array): Uint8Array {
  const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
  const bitLenHi = Math.floor(msg.length / 0x20000000);
  const bitLenLo = (msg.length << 3) >>> 0;
  const withPad = msg.length + 1 + ((56 - ((msg.length + 1) % 64) + 64) % 64) + 8;
  const m = new Uint8Array(withPad);
  m.set(msg); m[msg.length] = 0x80;
  const dv = new DataView(m.buffer);
  dv.setUint32(withPad - 8, bitLenHi); dv.setUint32(withPad - 4, bitLenLo);
  const w = new Uint32Array(64);
  for (let off = 0; off < withPad; off += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(off + t * 4);
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(w[t-15],7) ^ rotr(w[t-15],18) ^ (w[t-15] >>> 3);
      const s1 = rotr(w[t-2],17) ^ rotr(w[t-2],19) ^ (w[t-2] >>> 10);
      w[t] = (w[t-16] + s0 + w[t-7] + s1) >>> 0;
    }
    let [a,b,c,d,e,f,g,h] = H;
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e,6) ^ rotr(e,11) ^ rotr(e,25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K256[t] + w[t]) >>> 0;
      const S0 = rotr(a,2) ^ rotr(a,13) ^ rotr(a,22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;
      h=g; g=f; f=e; e=(d+temp1)>>>0; d=c; c=b; b=a; a=(temp1+temp2)>>>0;
    }
    H[0]=(H[0]+a)>>>0; H[1]=(H[1]+b)>>>0; H[2]=(H[2]+c)>>>0; H[3]=(H[3]+d)>>>0;
    H[4]=(H[4]+e)>>>0; H[5]=(H[5]+f)>>>0; H[6]=(H[6]+g)>>>0; H[7]=(H[7]+h)>>>0;
  }
  const out = new Uint8Array(32);
  const odv = new DataView(out.buffer);
  for (let i = 0; i < 8; i++) odv.setUint32(i * 4, H[i]);
  return out;
}

export function hmacSha256(key: Uint8Array, msg: Uint8Array): Uint8Array {
  let k = key;
  if (k.length > 64) k = sha256(k);
  const block = new Uint8Array(64); block.set(k);
  const ipad = new Uint8Array(64), opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) { ipad[i] = block[i] ^ 0x36; opad[i] = block[i] ^ 0x5c; }
  return sha256(concat(opad, sha256(concat(ipad, msg))));
}

/** HKDF-SHA256 (RFC 5869), empty salt, L=32 — spec §4.4. */
export function hkdfSha256(ikm: Uint8Array, info: Uint8Array): Uint8Array {
  const salt = new Uint8Array(32);
  const prk = hmacSha256(salt, ikm);
  return hmacSha256(prk, concat(info, new Uint8Array([1])));
}

/* ---------------- SHAKE256 (FIPS 202, Keccak-f[1600]) ---------------- */
const KECCAK_RC = [
  0x0000000000000001n,0x0000000000008082n,0x800000000000808an,0x8000000080008000n,0x000000000000808bn,0x0000000080000001n,
  0x8000000080008081n,0x8000000000008009n,0x000000000000008an,0x0000000000000088n,0x0000000080008009n,0x000000008000000an,
  0x000000008000808bn,0x800000000000008bn,0x8000000000008089n,0x8000000000008003n,0x8000000000008002n,0x8000000000000080n,
  0x000000000000800an,0x800000008000000an,0x8000000080008081n,0x8000000000008080n,0x0000000080000001n,0x8000000080008008n,
];
const KECCAK_ROT = [0,1,62,28,27,36,44,6,55,20,3,10,43,25,39,41,45,15,21,8,18,2,61,56,14];
const MASK64 = (1n << 64n) - 1n;
const rotl64 = (x: bigint, n: number) => n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & MASK64;

function keccakF(state: bigint[]): void {
  for (let round = 0; round < 24; round++) {
    const C: bigint[] = new Array(5), D: bigint[] = new Array(5);
    for (let x = 0; x < 5; x++) C[x] = state[x] ^ state[x+5] ^ state[x+10] ^ state[x+15] ^ state[x+20];
    for (let x = 0; x < 5; x++) D[x] = C[(x+4)%5] ^ rotl64(C[(x+1)%5], 1);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) state[x+5*y] ^= D[x];
    const B: bigint[] = new Array(25).fill(0n);
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
      const i = x + 5*y;
      B[y + 5*((2*x + 3*y) % 5)] = rotl64(state[i], KECCAK_ROT[i]);
    }
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) {
      state[x+5*y] = B[x+5*y] ^ ((~B[((x+1)%5)+5*y] & MASK64) & B[((x+2)%5)+5*y]);
    }
    state[0] ^= KECCAK_RC[round];
  }
}

export function shake256(input: Uint8Array, outLen: number): Uint8Array {
  const rate = 136;
  const state: bigint[] = new Array(25).fill(0n);
  // absorb with padding pad10*1 and SHAKE suffix 0x1F (bits 1111 LSB-first => byte 0x1f, final bit 0x80)
  const paddedLen = (Math.floor(input.length / rate) + 1) * rate;
  const padded = new Uint8Array(paddedLen);
  padded.set(input); padded[input.length] = 0x1f; padded[paddedLen - 1] |= 0x80;
  const dv = new DataView(padded.buffer);
  for (let off = 0; off < paddedLen; off += rate) {
    for (let lane = 0; lane < rate / 8; lane++) {
      state[lane] ^= dv.getBigUint64(off + lane * 8, true);
    }
    keccakF(state);
  }
  const out = new Uint8Array(outLen);
  let off = 0;
  while (off < outLen) {
    for (let lane = 0; lane < rate / 8 && off < outLen; lane++) {
      let v = state[lane];
      for (let i = 0; i < 8 && off < outLen; i++) { out[off++] = Number(v & 0xffn); v >>= 8n; }
    }
    if (off < outLen) keccakF(state);
  }
  return out;
}

/* ---------------- Dausos spec computations ---------------- */
function F(x: Uint8Array): Uint8Array {
  const out = new Uint8Array(4 + x.length);
  new DataView(out.buffer).setUint32(0, x.length, false);
  out.set(x, 4); return out;
}

/** §4.3 session secret: SHAKE256 over length-prefixed transcript → 32 bytes. */
export function sessionSecret(p: {
  label: string; ssX: Uint8Array; ssM: Uint8Array;
  pkXClient: Uint8Array; pkXServer: Uint8Array; ekM: Uint8Array; ctM: Uint8Array;
}): Uint8Array {
  const transcript = concat(
    F(utf8('dausos/v1/exchange')), F(utf8(p.label)), F(p.ssX), F(p.ssM),
    F(p.pkXClient), F(p.pkXServer), F(p.ekM), F(p.ctM),
  );
  return shake256(transcript, 32);
}

/** §4.4 derived keys (32 bytes each) for algorithm `alg`. */
export function deriveKeys(secret: Uint8Array, alg: AlgName) {
  if (secret.length !== 32) throw new Error('secret must be exactly 32 bytes');
  const info = (suffix: string) => utf8(`dausos/v1/${alg}/${suffix}`);
  return {
    c2s: hkdfSha256(secret, info('client-to-server')),
    s2c: hkdfSha256(secret, info('server-to-client')),
    confirm: hkdfSha256(secret, info('confirm')),
    control: hkdfSha256(secret, info('control')),
  };
}

/** §4.5 confirmation_tag = HMAC-SHA256(key_confirm, curve_key_server || ct_M). */
export function confirmationTag(keyConfirm: Uint8Array, pkXServer: Uint8Array, ctM: Uint8Array): Uint8Array {
  return hmacSha256(keyConfirm, concat(pkXServer, ctM));
}

/** §5.4 nonce: prefix(marker||zeros) || LE64(counter). */
export function buildNonce(direction: 'client' | 'server', alg: AlgName, counter: bigint): Uint8Array {
  if (counter < 0n) throw new Error('counter must be >= 0');
  const nonceLen = ALGS[alg].nonceLen;
  const nonce = new Uint8Array(nonceLen);
  nonce[0] = direction === 'client' ? 0x00 : 0x80;
  new DataView(nonce.buffer).setBigUint64(nonceLen - 8, counter, true);
  return nonce;
}
export function parseNonce(nonce: Uint8Array, alg: AlgName) {
  const expected = ALGS[alg].nonceLen;
  const errors: string[] = [];
  if (nonce.length !== expected) errors.push(`nonce length ${nonce.length} != ${expected} for ${alg}`);
  let counter: bigint | null = null;
  if (nonce.length >= 8) {
    counter = new DataView(nonce.buffer, nonce.byteOffset, nonce.byteLength).getBigUint64(nonce.length - 8, true);
    if (counter === 0n) errors.push('counter 0 is rejected by receivers before authentication (§5.4)');
  }
  const marker = nonce.length ? nonce[0] : null;
  const markerLabel = marker === 0x00 ? 'client (0x00)' : marker === 0x80 ? 'server (0x80)' : `0x${(marker ?? 0).toString(16).padStart(2,'0')} (unrecognised — receivers ignore prefix)`;
  return { counter, marker, markerLabel, valid: errors.length === 0, errors };
}

/** §5.5 replay window (reference W=1024). Check AFTER authentication (assumed here). */
export class ReplayWindow {
  top = 0n; seen = new Set<bigint>();
  constructor(public W = 1024) {}
  check(counter: bigint): { accepted: boolean; reason: string } {
    const W = BigInt(this.W);
    if (counter === 0n) return { accepted: false, reason: 'counter 0 rejected' };
    if (counter > this.top) {
      if (counter - this.top >= W) this.seen.clear();
      this.top = counter; this.seen.add(counter);
      this.prune(); return { accepted: true, reason: 'new highest counter; window advanced' };
    }
    if (this.top - counter >= W) return { accepted: false, reason: 'too old: >= W below top' };
    if (this.seen.has(counter)) return { accepted: false, reason: 'duplicate: already in window bitmap' };
    this.seen.add(counter); return { accepted: true, reason: 'within window, not seen before' };
  }
  private prune() {
    const floor = this.top - BigInt(this.W) + 1n;
    for (const v of this.seen) if (v < floor) this.seen.delete(v);
  }
  reset() { this.top = 0n; this.seen.clear(); }
}

/** §6.1 MTU. link_mtu>0 required for tunnel formula. */
export function computeMtu(clientLinkMtu: number, alg: AlgName) {
  const overhead = ALGS[alg].overhead;
  const linkMtu = Math.min(clientLinkMtu, 1500) - 20 - 8 - overhead;
  const tunnelMtu = linkMtu > 0 ? Math.min(1500 - 20 - 8 - overhead, Math.max(linkMtu, 576)) : null;
  return { overhead, linkMtu, tunnelMtu, valid: tunnelMtu !== null };
}

/** §5.6 fmix32 port selection. */
export function fmix32(hIn: number): number {
  let h = hIn >>> 0;
  h = (h ^ (h >>> 16)) >>> 0; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return h >>> 0;
}
export function ipv4ToInt(ip: string): number {
  const parts = ip.trim().split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) throw new Error(`invalid IPv4 address: ${ip}`);
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}
export function portIndex(p: { srcAddr: string; dstAddr: string; proto: 'TCP' | 'UDP' | 'other'; srcPort: number; dstPort: number; nPorts: number }) {
  if (p.nPorts < 1 || p.nPorts > 16) throw new Error('nPorts must be 1..16 (reference limit)');
  const P = (p.proto === 'TCP' || p.proto === 'UDP') ? (((p.srcPort & 0xffff) ^ (p.dstPort & 0xffff)) >>> 0) : 0;
  const inner = (ipv4ToInt(p.srcAddr) ^ ipv4ToInt(p.dstAddr) ^ P) >>> 0;
  const h = fmix32(inner);
  return { P, inner, h, index: h % p.nPorts };
}

/* ---------------- ConnectRequest message inspector (§3.2) ---------------- */
export type FieldCheck = { field: string; expected: string; actual: string; ok: boolean; note?: string };

export function b64DecodedLength(s: string): number | null {
  try {
    const bin = atob(s.trim());
    return bin.length;
  } catch { return null; }
}
export function bytesToBase64(b: Uint8Array): string {
  let bin = '';
  const CH = 8192;
  for (let i = 0; i < b.length; i += CH) bin += String.fromCharCode(...b.subarray(i, i + CH));
  return btoa(bin);
}

export function inspectConnectRequest(obj: unknown): { fields: FieldCheck[]; errors: string[] } {
  const fields: FieldCheck[] = []; const errors: string[] = [];
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) {
    return { fields, errors: ['Top-level value must be a JSON object (ConnectRequest).'] };
  }
  const o = obj as Record<string, unknown>;
  const check = (field: string, expected: string, ok: boolean, actual: string, note?: string) => {
    fields.push({ field, expected, actual, ok, note });
    if (!ok) errors.push(`${field}: ${note ?? `expected ${expected}, got ${actual}`}`);
  };
  const strField = (k: string, required = true) => {
    const v = o[k];
    if (v === undefined) { if (required) check(k, 'string (required)', false, 'missing'); return; }
    check(k, 'string', typeof v === 'string', typeof v === 'string' ? `"${String(v).slice(0, 48)}${String(v).length > 48 ? '…' : ''}"` : typeof v);
  };
  const intField = (k: string, opts: { required?: boolean; min?: number; max?: number; allowed?: number[] } = {}) => {
    const v = o[k];
    if (v === undefined) { if (opts.required) check(k, 'integer (required)', false, 'missing'); return; }
    const okType = Number.isInteger(v);
    let ok = okType;
    if (okType && opts.min !== undefined) ok = ok && (v as number) >= opts.min!;
    if (okType && opts.max !== undefined) ok = ok && (v as number) <= opts.max!;
    if (okType && opts.allowed) ok = opts.allowed.includes(v as number);
    check(k, opts.allowed ? `one of ${opts.allowed.join(', ')}` : `integer${opts.min !== undefined ? ` >= ${opts.min}` : ''}${opts.max !== undefined ? ` <= ${opts.max}` : ''}`, ok, String(v));
  };
  const b64Field = (k: string, bytes: number) => {
    const v = o[k];
    if (v === undefined) { check(k, `base64 (${bytes} bytes)`, false, 'missing'); return; }
    if (typeof v !== 'string') { check(k, `base64 (${bytes} bytes)`, false, typeof v); return; }
    const len = b64DecodedLength(v);
    check(k, `base64 → ${bytes} bytes`, len === bytes, len === null ? 'invalid base64' : `${len} bytes`, len === bytes ? undefined : `decoded length ${len} != ${bytes}`);
  };
  strField('username'); strField('password');
  b64Field('curve_key', 32); b64Field('kem_key', 1568);
  intField('link_mtu', { min: 0 });
  intField('encryption_algorithm', { allowed: [0, 1, 2] });
  intField('encrypt_transport_count', { min: 0 }); intField('decrypt_transport_count', { min: 0 });
  intField('tun_reader_count', { min: 0 }); intField('udp_reader_count', { min: 0 });
  intField('expected_multistream', { min: 0, max: 16 });
  intField('protocol_version', { required: true, allowed: [0, 1] });
  return { fields, errors };
}

export function exampleConnectRequest(): Record<string, unknown> {
  return {
    username: 'alice',
    password: 'EXAMPLE-ONLY',
    curve_key: bytesToBase64(testBytes(32, 11)),
    kem_key: bytesToBase64(testBytes(1568, 29)),
    link_mtu: 1424,
    encryption_algorithm: 0,
    encrypt_transport_count: 1,
    decrypt_transport_count: 1,
    tun_reader_count: 1,
    udp_reader_count: 1,
    expected_multistream: 1,
    protocol_version: 1,
  };
}
