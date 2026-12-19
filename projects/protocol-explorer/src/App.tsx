import { useMemo, useState } from 'react'
import {
  CONTROL_PLANE,
  DATA_PLANE,
  GLOSSARY,
  KEY_EXCHANGE,
  SESSION,
  SPEC_META,
  type SpecItem,
} from './data/spec'

type SectionId = 'overview' | 'control' | 'data' | 'crypto' | 'session' | 'glossary'

const SECTIONS: { id: SectionId; label: string; count?: number }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'control', label: 'Control Plane', count: CONTROL_PLANE.length },
  { id: 'data', label: 'Data Plane', count: DATA_PLANE.length },
  { id: 'crypto', label: 'Hybrid Crypto', count: KEY_EXCHANGE.length },
  { id: 'session', label: 'Session & Tunnel', count: SESSION.length },
  { id: 'glossary', label: 'Glossary', count: GLOSSARY.length },
]

const SIM_STEPS = [
  '1. Client resolves server config (hostname, address, roots, shared label).',
  '2. TLS 1.3 handshake begins (hybrid SecP384r1MLKEM1024 key share).',
  '3. Server presents ML-DSA-87 leaf + intermediate; client verifies against configured root(s) only.',
  '4. Client POST /connect with ephemeral X25519 pk + ML-KEM-1024 ek + protocol_version/params.',
  '5. Server computes X25519 shared secret, encapsulates ML-KEM-1024 (ss_M, ct_M), derives session secret via SHAKE256 transcript.',
  '6. Server derives HKDF-SHA256 keys (c2s, s2c, confirm, control) and returns SessionResponse + confirmation_tag.',
  '7. Client verifies HMAC-SHA256 confirmation tag in constant time before installing keys. (MUST reject on mismatch.)',
  '8. Data plane starts: UDP datagrams carry AEAD-sealed IPv4 packets (nonce = marker+pad+LE64(counter)).',
  '9. Rekey: both directions rekeyed at once; nonce counter resets; replay window cleared; control key rotates.',
  '10. Disconnect: POST /disconnect with session_id + username + control_key; server tears down session.'
]

function matchesQuery(text: string, q: string): boolean {
  return text.toLowerCase().includes(q.toLowerCase())
}

function filterItems(items: SpecItem[], q: string): SpecItem[] {
  if (!q.trim()) return items
  return items.filter((item) =>
    [item.title, item.summary, ...item.details, item.source].some((t) => matchesQuery(t, q))
  )
}

function Diagram() {
  return (
    <div className="diagram" aria-label="Dausos protocol architecture diagram">
      <svg viewBox="0 0 980 360" role="img" aria-labelledby="arch-title arch-desc">
        <title id="arch-title">Dausos architecture (illustrative)</title>
        <desc id="arch-desc">Diagram showing client control plane over TLS 1.3 to server, hybrid key exchange, and UDP data plane carrying AEAD sealed IPv4 packets.</desc>
        <defs>
          <linearGradient id="g1" x1="0" x2="1">
            <stop offset="0%" stopColor="#7ee0c4" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#8ab4ff" stopOpacity="0.15" />
          </linearGradient>
          <marker id="arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#8ab4ff" />
          </marker>
          <marker id="arrowG" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="#7ee0c4" />
          </marker>
        </defs>
        <rect x="30" y="40" width="250" height="280" rx="16" fill="#121a24" stroke="#35506a" />
        <text x="55" y="75" fill="#e6edf3" fontSize="20" fontFamily="IBM Plex Sans, sans-serif" fontWeight="600">Client</text>
        <text x="55" y="98" fill="#9fb0c0" fontSize="12" fontFamily="IBM Plex Mono, monospace">dausos-client / driver</text>
        <rect x="55" y="125" width="200" height="58" rx="10" fill="#0f1620" stroke="#2d4258" />
        <text x="72" y="150" fill="#7ee0c4" fontSize="13" fontFamily="IBM Plex Mono, monospace">X25519 + ML-KEM-1024</text>
        <text x="72" y="170" fill="#9fb0c0" fontSize="12" fontFamily="IBM Plex Sans, sans-serif">ephemeral session keys</text>
        <rect x="55" y="200" width="200" height="44" rx="10" fill="#0f1620" stroke="#2d4258" />
        <text x="72" y="227" fill="#cfe0f5" fontSize="12" fontFamily="IBM Plex Sans, sans-serif">Tunnel interface (/31)</text>
        <rect x="55" y="255" width="200" height="44" rx="10" fill="#0f1620" stroke="#2d4258" />
        <text x="72" y="282" fill="#cfe0f5" fontSize="12" fontFamily="IBM Plex Sans, sans-serif">AEAD seal/open + replay</text>

        <rect x="700" y="40" width="250" height="280" rx="16" fill="#121a24" stroke="#35506a" />
        <text x="725" y="75" fill="#e6edf3" fontSize="20" fontFamily="IBM Plex Sans, sans-serif" fontWeight="600">Server</text>
        <text x="725" y="98" fill="#9fb0c0" fontSize="12" fontFamily="IBM Plex Mono, monospace">dausos-server</text>
        <rect x="725" y="125" width="200" height="58" rx="10" fill="#0f1620" stroke="#2d4258" />
        <text x="742" y="150" fill="#7ee0c4" fontSize="13" fontFamily="IBM Plex Mono, monospace">ML-DSA-87 cert chain</text>
        <text x="742" y="170" fill="#9fb0c0" fontSize="12" fontFamily="IBM Plex Sans, sans-serif">leaf + intermediate</text>
        <rect x="725" y="200" width="200" height="44" rx="10" fill="#0f1620" stroke="#2d4258" />
        <text x="742" y="227" fill="#cfe0f5" fontSize="12" fontFamily="IBM Plex Sans, sans-serif">Session / ports / /31</text>
        <rect x="725" y="255" width="200" height="44" rx="10" fill="#0f1620" stroke="#2d4258" />
        <text x="742" y="282" fill="#cfe0f5" fontSize="12" fontFamily="IBM Plex Sans, sans-serif">AEAD seal/open + replay</text>

        <path d="M280 120 L700 120" stroke="#8ab4ff" strokeWidth="2" fill="none" markerEnd="url(#arrow)" />
        <path d="M700 145 L280 145" stroke="#8ab4ff" strokeWidth="2" fill="none" markerEnd="url(#arrow)" />
        <rect x="395" y="95" width="190" height="68" rx="10" fill="url(#g1)" stroke="#4a7396" />
        <text x="430" y="122" fill="#e6edf3" fontSize="13" fontFamily="IBM Plex Sans, sans-serif" fontWeight="600">Control plane</text>
        <text x="415" y="142" fill="#9fb0c0" fontSize="11" fontFamily="IBM Plex Mono, monospace">HTTPS / TLS 1.3</text>
        <text x="402" y="157" fill="#9fb0c0" fontSize="10" fontFamily="IBM Plex Mono, monospace">/connect /rekey /disconnect</text>

        <path d="M280 255 L700 255" stroke="#7ee0c4" strokeWidth="2.5" fill="none" markerEnd="url(#arrowG)" />
        <path d="M700 280 L280 280" stroke="#7ee0c4" strokeWidth="2.5" fill="none" markerEnd="url(#arrowG)" />
        <rect x="395" y="232" width="190" height="68" rx="10" fill="rgba(126,224,196,0.08)" stroke="#3f7a6a" />
        <text x="435" y="259" fill="#e6edf3" fontSize="13" fontFamily="IBM Plex Sans, sans-serif" fontWeight="600">Data plane</text>
        <text x="420" y="279" fill="#9fb0c0" fontSize="11" fontFamily="IBM Plex Mono, monospace">UDP / AEAD-sealed IPv4</text>
        <text x="408" y="294" fill="#9fb0c0" fontSize="10" fontFamily="IBM Plex Mono, monospace">nonce + counter + replay</text>

        <text x="365" y="340" fill="#7f93a6" fontSize="11" fontFamily="IBM Plex Sans, sans-serif">Illustrative diagram (simplified). See Dausos SPECIFICATION.md for normative behavior.</text>
      </svg>
      <div className="diagram-caption">
        <strong>Illustrative only.</strong> The diagram shows the documented control/data plane split and key exchange roles.
        It does not represent live traffic, real session state, or a security proof.
      </div>
    </div>
  )
}

function Cards({ items }: { items: SpecItem[] }) {
  return (
    <div className="cards">
      {items.map((item) => (
        <article key={item.id} className="card" aria-labelledby={`h-${item.id}`}>
          <h3 id={`h-${item.id}`}>{item.title}</h3>
          <p>{item.summary}</p>
          <ul>
            {item.details.map((d, i) => (
              <li key={i}>{d}</li>
            ))}
          </ul>
          <div className="source">Source: {item.source}</div>
        </article>
      ))}
    </div>
  )
}

export default function App() {
  const [section, setSection] = useState<SectionId>('overview')
  const [query, setQuery] = useState('')
  const [simIndex, setSimIndex] = useState(-1)

  const q = query.trim()

  const filteredControl = useMemo(() => filterItems(CONTROL_PLANE, q), [q])
  const filteredData = useMemo(() => filterItems(DATA_PLANE, q), [q])
  const filteredCrypto = useMemo(() => filterItems(KEY_EXCHANGE, q), [q])
  const filteredSession = useMemo(() => filterItems(SESSION, q), [q])
  const filteredGlossary = useMemo(
    () =>
      !q
        ? GLOSSARY
        : GLOSSARY.filter((g) => [g.term, g.def, g.source].some((t) => matchesQuery(t, q))),
    [q]
  )

  const totalMatches =
    filteredControl.length + filteredData.length + filteredCrypto.length + filteredSession.length + filteredGlossary.length

  const showSection = (id: SectionId) => {
    setSection(id)
    if (q) {
      // keep query; user can clear manually
    }
  }

  return (
    <div className="shell">
      <header className="topbar">
        <div className="brand">
          <div className="mark" aria-hidden="true">D/</div>
          <div>
            <div className="eyebrow">DAUSOS ECOSYSTEM</div>
            <h1>Protocol Explorer</h1>
            <p className="lead">
              A spec-sourced, interactive reference for the Dausos VPN protocol: control plane, data plane,
              hybrid post-quantum key exchange, and session behavior. Built for learning and inspection — not a VPN client.
            </p>
          </div>
        </div>
        <div className="meta">
          <div><span className="pill"><span className="dot" aria-hidden="true"></span>Spec-sourced reference</span></div>
          <div style={{ marginTop: 10 }}><strong>Spec:</strong> v{SPEC_META.specVersion} (protocol v{SPEC_META.protocolVersion})</div>
          <div><strong>Source:</strong> <a href={SPEC_META.source} target="_blank" rel="noreferrer">surfshark/dausos</a></div>
        </div>
      </header>

      <div className="layout">
        <aside className="sidebar">
          <nav className="panel nav" aria-label="Sections">
            <div className="nav-label">Sections</div>
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                className={section === s.id ? 'active' : ''}
                onClick={() => showSection(s.id)}
                aria-current={section === s.id ? 'page' : undefined}
              >
                <span>{s.label}</span>
                {typeof s.count === 'number' && <span className="count">{s.count}</span>}
              </button>
            ))}
          </nav>
          <div className="panel side-note">
            <strong>Integrity note</strong>
            <p style={{ margin: '8px 0 0' }}>
              This page explains documented Dausos behavior. It does <em>not</em> claim live interoperability, runtime security,
              or an independent audit. Simulations are labeled.
            </p>
          </div>
        </aside>

        <main className="main">
          <div className="panel toolbar">
            <label className="search" aria-label="Search documentation">
              <span style={{ color: '#7f93a6', fontFamily: 'var(--mono)', fontSize: 12 }}>search</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search terms, fields, algorithms, endpoints..."
                aria-label="Search protocol documentation"
              />
              {q && <span className="kbd">{totalMatches} matches</span>}
            </label>
            <div className="pill">Independent / not Surfshark-endorsed</div>
          </div>

          {section === 'overview' && (
            <>
              <section className="panel content" aria-labelledby="overview-h">
                <div className="section-head">
                  <div>
                    <h2 id="overview-h">Dausos at a glance</h2>
                    <p>
                      Dausos is a client-server VPN protocol for consumer devices. Each connection is a session with its own tunnel,
                      /31 address pair, leased UDP ports, and keys.
                    </p>
                  </div>
                  <span className="badge">Spec-sourced</span>
                </div>
                <div className="hero-grid">
                  <div className="stat">
                    <div className="stat-label">Control plane</div>
                    <div className="stat-value">TLS 1.3 / HTTPS</div>
                    <div className="stat-note">Hybrid key share + ML-DSA-87 server cert chain. Endpoints: /connect, /rekey, /disconnect, /check.</div>
                  </div>
                  <div className="stat">
                    <div className="stat-label">Data plane</div>
                    <div className="stat-value">UDP + AEAD</div>
                    <div className="stat-note">One datagram per inner IPv4 packet. AEGIS-256X2 / ChaCha20-Poly1305 / AES-256-GCM.</div>
                  </div>
                  <div className="stat">
                    <div className="stat-label">Key exchange</div>
                    <div className="stat-value">X25519 + ML-KEM-1024</div>
                    <div className="stat-note">SHAKE256 transcript-bound secret; HKDF-SHA256 derives c2s/s2c/confirm/control keys.</div>
                  </div>
                  <div className="stat">
                    <div className="stat-label">Session</div>
                    <div className="stat-value">1 tunnel / 1 /31</div>
                    <div className="stat-note">Own keys and ports per session. Rekey resets counters and replay window.</div>
                  </div>
                </div>
              </section>

              <section className="panel content" aria-labelledby="arch-h">
                <div className="section-head">
                  <div>
                    <h2 id="arch-h">Architecture</h2>
                    <p>High-level view of the control plane and data plane separation documented by the spec.</p>
                  </div>
                  <span className="badge warn">Illustrative diagram</span>
                </div>
                <Diagram />
              </section>

              <section className="panel content" aria-labelledby="flow-h">
                <div className="section-head">
                  <div>
                    <h2 id="flow-h">Connection & key exchange flow</h2>
                    <p>The normative steps are described in the spec. The simulation panel is an explanatory walkthrough, not a real connection.</p>
                  </div>
                </div>
                <div className="split">
                  <div className="flow">
                    <h3>Documented flow (simplified)</h3>
                    <div className="steps">
                      {[
                        ['TLS handshake', 'TLS 1.3 with SecP384r1MLKEM1024; ML-DSA-87 chain verified against configured roots.'],
                        ['POST /connect', 'Client sends ephemeral X25519 public key + ML-KEM-1024 encapsulation key and session params.'],
                        ['Server response', 'Server returns X25519 pk + ML-KEM ciphertext + confirmation tag + session params.'],
                        ['Confirm & install', 'Client verifies HMAC-SHA256 confirmation tag before installing derived keys.'],
                        ['Data plane', 'UDP datagrams carry AEAD-sealed inner IPv4 packets with direction AAD and replay protection.'],
                      ].map((s, i) => (
                        <div className="step" key={s[0]}>
                          <div className="step-n">{i + 1}</div>
                          <div><strong>{s[0]}</strong><span>{s[1]}</span></div>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="sim">
                    <h3>Illustrative simulation</h3>
                    <p><strong>Not a real connection.</strong> This steps through the documented exchange to help you learn the sequence.</p>
                    <div className="sim-box" aria-live="polite">
                      {simIndex < 0 ? 'Press "Step" to walk through the documented handshake.' : SIM_STEPS.slice(0, simIndex + 1).join('\n')}
                    </div>
                    <div className="sim-controls">
                      <button className="btn primary" onClick={() => setSimIndex((i) => Math.min(i + 1, SIM_STEPS.length - 1))}>Step</button>
                      <button className="btn" onClick={() => setSimIndex(SIM_STEPS.length - 1)}>Show all</button>
                      <button className="btn" onClick={() => setSimIndex(-1)}>Reset</button>
                    </div>
                  </div>
                </div>
              </section>
            </>
          )}

          {section === 'control' && (
            <section className="panel content" aria-labelledby="control-h">
              <div className="section-head">
                <div>
                  <h2 id="control-h">Control plane</h2>
                  <p>Authentication, session management, and key exchange happen over HTTPS/TLS 1.3.</p>
                </div>
                <span className="badge">Spec-sourced</span>
              </div>
              {filteredControl.length ? <Cards items={filteredControl} /> : <div className="empty">No control-plane items match "{q}".</div>}
            </section>
          )}

          {section === 'data' && (
            <section className="panel content" aria-labelledby="data-h">
              <div className="section-head">
                <div>
                  <h2 id="data-h">Data plane</h2>
                  <p>UDP transport for AEAD-sealed inner IPv4 packets, with explicit nonce construction and replay protection.</p>
                </div>
                <span className="badge">Spec-sourced</span>
              </div>
              {filteredData.length ? <Cards items={filteredData} /> : <div className="empty">No data-plane items match "{q}".</div>}
            </section>
          )}

          {section === 'crypto' && (
            <section className="panel content" aria-labelledby="crypto-h">
              <div className="section-head">
                <div>
                  <h2 id="crypto-h">Hybrid post-quantum cryptography</h2>
                  <p>Dausos combines classical X25519 with ML-KEM-1024 for key exchange, and uses ML-DSA-87 for server certificate authentication.</p>
                </div>
                <span className="badge">Spec-sourced</span>
              </div>
              <div className="notice" style={{ marginBottom: 16 }}>
                <strong>Important:</strong> This is an explanation of the documented protocol design. It is not a proof of security and not a claim that this repository implements these cryptographic operations.
              </div>
              {filteredCrypto.length ? <Cards items={filteredCrypto} /> : <div className="empty">No crypto items match "{q}".</div>}
            </section>
          )}

          {section === 'session' && (
            <section className="panel content" aria-labelledby="session-h">
              <div className="section-head">
                <div>
                  <h2 id="session-h">Session, tunnel, and multistream</h2>
                  <p>Each session owns its tunnel, /31, ports, and keys. Port selection is flow-hash based; roaming follows authenticated datagrams.</p>
                </div>
                <span className="badge">Spec-sourced</span>
              </div>
              {filteredSession.length ? <Cards items={filteredSession} /> : <div className="empty">No session items match "{q}".</div>}
            </section>
          )}

          {section === 'glossary' && (
            <section className="panel content" aria-labelledby="glossary-h">
              <div className="section-head">
                <div>
                  <h2 id="glossary-h">Glossary</h2>
                  <p>Protocol terms used in the spec and in this explorer.</p>
                </div>
                <span className="badge">{filteredGlossary.length} terms</span>
              </div>
              {filteredGlossary.length ? (
                <div className="glossary">
                  {filteredGlossary.map((g) => (
                    <article className="term" key={g.term}>
                      <h3>{g.term} <span>{g.source}</span></h3>
                      <p>{g.def}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="empty">No glossary terms match "{q}".</div>
              )}
            </section>
          )}

          <footer className="footer">
            <div>
              {SPEC_META.note} Protocol spec: <a href={SPEC_META.source} target="_blank" rel="noreferrer">Dausos SPECIFICATION.md</a>.
            </div>
            <div className="mono">DAUSOS ECOSYSTEM / protocol-explorer</div>
          </footer>
        </main>
      </div>
    </div>
  )
}
