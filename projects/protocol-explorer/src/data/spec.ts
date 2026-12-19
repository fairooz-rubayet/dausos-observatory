export type SpecItem = {
  id: string;
  title: string;
  summary: string;
  details: string[];
  source: string;
};

export const SPEC_META = {
  protocol: 'Dausos',
  specVersion: '1.0',
  protocolVersion: 1,
  source: 'https://github.com/surfshark/dausos/blob/main/SPECIFICATION.md',
  repo: 'https://github.com/surfshark/dausos',
  note: 'Independent educational explorer. Not an official Surfshark product. "Dausos" is a trademark of Surfshark B.V.'
};

export const CONTROL_PLANE: SpecItem[] = [
  {
    id: 'transport',
    title: 'Transport',
    summary: 'HTTPS over TCP, TLS 1.3 only.',
    details: [
      'The control plane uses HTTPS over TCP (reference client dials port 443 unless configured otherwise).',
      'TLS 1.3 only. Both sides offer only the `SecP384r1MLKEM1024` key share, making the TLS handshake itself hybrid post-quantum.',
      'A server or client without that group cannot connect.'
    ],
    source: 'SPECIFICATION.md §3.1'
  },
  {
    id: 'auth',
    title: 'Server authentication',
    summary: 'ML-DSA-87 X.509 chain, verified against configured root(s) only.',
    details: [
      'Server presents exactly two ML-DSA-87 certificates: leaf then intermediate.',
      'Client trusts only roots configured out of band (never the system trust store).',
      'Every certificate in the verified chain (including root) must have an ML-DSA-87 public key and ML-DSA-87 signature.',
      'The leaf signs the TLS CertificateVerify with ML-DSA-87. No classical certificate and no application-layer signature.'
    ],
    source: 'SPECIFICATION.md §3.1, §3.3'
  },
  {
    id: 'endpoints',
    title: 'Endpoints',
    summary: '/connect, /rekey, /disconnect, /check.',
    details: [
      'POST /connect — authenticate, create a session, exchange keys (ConnectRequest -> SessionResponse).',
      'POST /rekey — exchange new keys, extend the session (RekeyRequest -> SessionResponse).',
      'POST /disconnect — end the session (DisconnectRequest -> 200 empty).',
      'any /check — liveness (200 empty).',
      'Error responses have empty bodies; clients must not rely on error body content.'
    ],
    source: 'SPECIFICATION.md §3.2'
  }
];

export const DATA_PLANE: SpecItem[] = [
  {
    id: 'transport',
    title: 'UDP transport',
    summary: 'One UDP datagram per inner IPv4 packet.',
    details: [
      'Data plane is UDP. Every tunneled IPv4 packet becomes exactly one UDP datagram.',
      'No header, no padding, no inner framing and no length field; UDP length delimits the packet.',
      'Plaintext is the raw IPv4 packet as handed to the tunnel interface. Only IPv4 inner packets are specified.',
      'Outer transport may be IPv4 or IPv6.'
    ],
    source: 'SPECIFICATION.md §5.2'
  },
  {
    id: 'aead',
    title: 'AEAD algorithms',
    summary: 'AEGIS-256X2 (0), ChaCha20-Poly1305 (1), AES-256-GCM (2).',
    details: [
      '0 = AEGIS-256X2 (name: aegis256x2, 32-byte key, 32-byte nonce, 16-byte tag, 48-byte overhead).',
      '1 = ChaCha20-Poly1305 (name: chacha20poly1305, 32-byte key, 12-byte nonce, 16-byte tag, 28-byte overhead).',
      '2 = AES-256-GCM (name: aes256gcm, 32-byte key, 12-byte nonce, 16-byte tag, 28-byte overhead).',
      'Client chooses the algorithm in /connect; it is fixed for the session. A data-path-only component must implement at least AES-256-GCM.'
    ],
    source: 'SPECIFICATION.md §5.1, §7'
  },
  {
    id: 'nonce',
    title: 'Nonce & counters',
    summary: 'Direction marker + zero pad + LE64(counter starting at 1).',
    details: [
      'nonce = prefix || LE64(counter).',
      'prefix = marker || zeros (nonce_length − 8 bytes total).',
      'marker = 0x00 on datagrams the client sends, 0x80 on datagrams the server sends.',
      'counter = 64-bit, starts at 1, incremented by 1 per datagram sent (keepalives included).',
      'Counter MUST NOT be reused under one key. Receivers reject counter 0 before authentication.'
    ],
    source: 'SPECIFICATION.md §5.4'
  },
  {
    id: 'replay',
    title: 'Replay protection',
    summary: 'Per-receiving-key window (>= 1024 counters), checked after authentication.',
    details: [
      'Receiver keeps one window per receiving key, shared by all ports of the session: top counter and a bitmap of W counters ending at top.',
      'W MUST be at least 1024 (reference uses 1024).',
      'Check runs only after the packet authenticates. Reject counter 0, counters >= W below top, or already-seen counters.',
      'A counter above top advances the window; a jump of W or more clears the bitmap.'
    ],
    source: 'SPECIFICATION.md §5.5'
  }
];

export const KEY_EXCHANGE: SpecItem[] = [
  {
    id: 'hybrid',
    title: 'Hybrid key exchange',
    summary: 'Ephemeral X25519 + ML-KEM-1024.',
    details: [
      'Client generates ephemeral X25519 key pair and ephemeral ML-KEM-1024 key pair per request.',
      'Client sends X25519 public key (32 bytes) as curve_key and ML-KEM-1024 encapsulation key (1568 bytes) as kem_key.',
      'Server generates ephemeral X25519 key pair, computes ss_X = X25519(sk_server, pk_client), runs (ss_M, ct) = ML-KEM-1024.Encaps(kem_key).',
      'Server returns its X25519 public key and ML-KEM-1024 ciphertext (1568 bytes).'
    ],
    source: 'SPECIFICATION.md §4.1, §4.2'
  },
  {
    id: 'secret',
    title: 'Session secret (SHAKE256)',
    summary: 'Transcript-bound 32-byte secret over labeled, length-prefixed fields.',
    details: [
      'secret = SHAKE256(F("dausos/v1/exchange") || F(label) || F(ss_X) || F(ss_M) || F(pk_X_client) || F(pk_X_server) || F(ek_M) || F(ct_M), 32).',
      'F(x) = BE32(len(x)) || x (length-prefixed field).',
      'The secret binds the whole exchange transcript. A label mismatch yields different secrets; detected via confirmation tag.'
    ],
    source: 'SPECIFICATION.md §4.3'
  },
  {
    id: 'hkdf',
    title: 'Key derivation (HKDF-SHA256)',
    summary: 'Four 32-byte keys: c2s, s2c, confirm, control.',
    details: [
      'HKDF-SHA256 with empty salt, 32-byte output, info = "dausos/v1/" || alg || "/" || label.',
      'Labels: client-to-server, server-to-client, confirm, control.',
      'Client seals data with key_c2s and opens with key_s2c; server the reverse.',
      'key_confirm authenticates the server confirmation tag. key_control proves session ownership on /rekey and /disconnect.'
    ],
    source: 'SPECIFICATION.md §4.4, §4.6'
  },
  {
    id: 'confirm',
    title: 'Key confirmation',
    summary: 'HMAC-SHA256 over server curve key and KEM ciphertext.',
    details: [
      'confirmation_tag = HMAC-SHA256(key_confirm, curve_key_server || ct_M).',
      'Client MUST verify in constant time before installing keys.',
      'On mismatch the client MUST reject the response and MUST NOT install any key from it.',
      'Client does not send a confirmation; server learns client holds secret from first authenticated datagram and from control key on next /rekey.'
    ],
    source: 'SPECIFICATION.md §4.5'
  }
];

export const SESSION: SpecItem[] = [
  {
    id: 'model',
    title: 'Session model',
    summary: 'One tunnel, one /31, leased UDP ports, own keys per session.',
    details: [
      'Every client connection is a session with its own tunnel interface on the server, own /31 address pair, own leased UDP ports, and own keys.',
      'Server leases `ports` to the session and listens on each. Port index is shared by both ends.',
      'Session id is an opaque 64-hex-char identifier.'
    ],
    source: 'SPECIFICATION.md §1, §3.2, §6.2'
  },
  {
    id: 'rekey',
    title: 'Rekey',
    summary: 'Both directions rekeyed at once; counters reset; replay window cleared.',
    details: [
      'On /rekey both sides derive a new secret and new direction keys and install them for both directions at once.',
      'Nonce counter restarts at 1 and replay window is cleared.',
      'No reference implementation keeps the previous receive key; old-key datagrams fail authentication and are dropped.',
      'Algorithm, ports, addresses, MTU and session id stay the same across rekey.'
    ],
    source: 'SPECIFICATION.md §4.7'
  },
  {
    id: 'roaming',
    title: 'Roaming & keepalive',
    summary: 'Server follows authenticated source per port; keepalive is client->server only.',
    details: [
      'Server learns the client address per port from every authenticated datagram that passed the replay window on that port.',
      'A client that changes network address/source port keeps sending; server follows after next authenticated datagram on each port.',
      'Keepalive is a datagram whose plaintext is empty (nonce || tag), sealed with normal key/AAD/counter.',
      'Keepalives are defined client->server only. Server MUST NOT send a keepalive.'
    ],
    source: 'SPECIFICATION.md §5.6, §5.7'
  }
];

export const GLOSSARY: { term: string; def: string; source: string }[] = [
  { term: 'AAD', def: 'Associated Authenticated Data. For Dausos data plane it is the ASCII direction string: "client-to-server" or "server-to-client".', source: '§5.3' },
  { term: 'AEGIS-256X2', def: 'An AEAD algorithm option (value 0) in Dausos data plane; 32-byte nonce, 48-byte overhead.', source: '§5.1' },
  { term: 'Control plane', def: 'HTTPS/TLS 1.3 channel used for /connect, /rekey, /disconnect, /check.', source: '§1, §3' },
  { term: 'Data plane', def: 'UDP channel carrying AEAD-sealed IPv4 packets.', source: '§1, §5' },
  { term: 'HKDF-SHA256', def: 'KDF used to derive c2s, s2c, confirm, and control keys from the session secret.', source: '§4.4' },
  { term: 'HMAC-SHA256', def: 'Used for the server key-confirmation tag over curve_key_server || ct_M.', source: '§4.5' },
  { term: 'ML-DSA-87', def: 'Post-quantum digital signature algorithm (FIPS 204) used for the Dausos server X.509 certificate chain and TLS authentication.', source: '§3.3' },
  { term: 'ML-KEM-1024', def: 'Post-quantum KEM (FIPS 203) used with X25519 for hybrid session key exchange.', source: '§4' },
  { term: 'Replay window', def: 'Bitmap window (>=1024) per receiving key that rejects replayed/old counters after authentication.', source: '§5.5' },
  { term: 'SecP384r1MLKEM1024', def: 'Hybrid TLS 1.3 key share group used by Dausos control plane.', source: '§3.1' },
  { term: 'SHAKE256', def: 'Extendable-output hash (FIPS 202) used to derive the 32-byte session secret from transcript-bound fields.', source: '§4.3' },
  { term: 'X25519', def: 'Elliptic-curve Diffie-Hellman function (RFC 7748) used as the classical component of the hybrid exchange.', source: '§4' },
];
