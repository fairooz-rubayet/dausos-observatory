import { useMemo, useState, type ReactNode } from 'react'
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

const SECTIONS: { id: SectionId; index: string; label: string; kicker: string; title: string; desc: string; count?: number }[] = [
  { id: 'overview', index: '00', label: 'Overview', kicker: 'System overview', title: 'Protocol at a glance', desc: 'A high-level view of the Dausos session model, transport split, and key exchange flow as documented in the specification.' },
  { id: 'control', index: '01', label: 'Control Plane', kicker: 'Control plane', title: 'Authentication and session control', desc: 'Authentication, session management, and key exchange happen over HTTPS/TLS 1.3.', count: CONTROL_PLANE.length },
  { id: 'data', index: '02', label: 'Data Plane', kicker: 'Data plane', title: 'Sealed packet transport', desc: 'UDP transport for AEAD-sealed inner IPv4 packets, with explicit nonce construction and replay protection.', count: DATA_PLANE.length },
  { id: 'crypto', index: '03', label: 'Hybrid Crypto', kicker: 'Cryptography', title: 'Hybrid post-quantum cryptography', desc: 'Dausos combines classical X25519 with ML-KEM-1024 for key exchange, and uses ML-DSA-87 for server certificate authentication.', count: KEY_EXCHANGE.length },
  { id: 'session', index: '04', label: 'Session & Tunnel', kicker: 'Session model', title: 'Session, tunnel, and multistream', desc: 'Each session owns its tunnel, /31, ports, and keys. Port selection is flow-hash based; roaming follows authenticated datagrams.', count: SESSION.length },
  { id: 'glossary', index: '05', label: 'Glossary', kicker: 'Reference', title: 'Terms and definitions', desc: 'Protocol terms used in the specification and in this observatory.', count: GLOSSARY.length },
]

const SIM_STEPS = [
  '01  Client resolves server config (hostname, address, roots, shared label).',
  '02  TLS 1.3 handshake begins (hybrid SecP384r1MLKEM1024 key share).',
  '03  Server presents ML-DSA-87 leaf + intermediate; client verifies against configured root(s) only.',
  '04  Client POST /connect with ephemeral X25519 pk + ML-KEM-1024 ek + protocol_version/params.',
  '05  Server computes X25519 shared secret, encapsulates ML-KEM-1024 (ss_M, ct_M), derives session secret via SHAKE256 transcript.',
  '06  Server derives HKDF-SHA256 keys (c2s, s2c, confirm, control) and returns SessionResponse + confirmation_tag.',
  '07  Client verifies HMAC-SHA256 confirmation tag in constant time before installing keys. (MUST reject on mismatch.)',
  '08  Data plane starts: UDP datagrams carry AEAD-sealed IPv4 packets (nonce = marker+pad+LE64(counter)).',
  '09  Rekey: both directions rekeyed at once; nonce counter resets; replay window cleared; control key rotates.',
  '10  Disconnect: POST /disconnect with session_id + username + control_key; server tears down session.',
]

function matches(text: string, q: string) {
  return text.toLowerCase().includes(q.toLowerCase())
}
function filterItems(items: SpecItem[], q: string) {
  if (!q.trim()) return items
  return items.filter((item) => [item.title, item.summary, ...item.details, item.source].some((t) => matches(t, q)))
}

function ArchitectureDiagram() {
  return (
    <div className="diagram-wrap" aria-label="Dausos protocol architecture diagram">
      <div className="diagram-head">
        <span>Figure 01 — Control/data plane topology</span>
        <span>Illustrative / not live state</span>
      </div>
      <div className="diagram-scroll">
        <svg viewBox="0 0 980 340" role="img" aria-labelledby="arch-title arch-desc">
          <title id="arch-title">Dausos architecture (illustrative)</title>
          <desc id="arch-desc">Client control plane over TLS 1.3 to server, hybrid key exchange, and UDP data plane carrying AEAD sealed IPv4 packets.</desc>
          <defs>
            <marker id="arrowA" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="#62c7df" />
            </marker>
            <marker id="arrowB" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
              <path d="M0,0 L8,4 L0,8 Z" fill="#7cc69b" />
            </marker>
          </defs>

          {/* Client */}
          <rect x="20" y="28" width="260" height="284" rx="6" fill="#11161d" stroke="#314152" />
          <text x="42" y="60" fill="#e8edf2" fontSize="18" fontFamily="Inter, sans-serif" fontWeight="600">Client</text>
          <text x="42" y="80" fill="#8995a5" fontSize="11" fontFamily="IBM Plex Mono, monospace">dausos-client / driver</text>
          <rect x="42" y="104" width="216" height="54" rx="4" fill="#0b0e12" stroke="#232c37" />
          <text x="58" y="128" fill="#62c7df" fontSize="12" fontFamily="IBM Plex Mono, monospace">X25519 + ML-KEM-1024</text>
          <text x="58" y="146" fill="#8995a5" fontSize="11" fontFamily="Inter, sans-serif">Ephemeral session key exchange</text>
          <rect x="42" y="176" width="216" height="46" rx="4" fill="#0b0e12" stroke="#232c37" />
          <text x="58" y="203" fill="#c8d4df" fontSize="12" fontFamily="Inter, sans-serif">Tunnel interface (/31)</text>
          <rect x="42" y="238" width="216" height="46" rx="4" fill="#0b0e12" stroke="#232c37" />
          <text x="58" y="265" fill="#c8d4df" fontSize="12" fontFamily="Inter, sans-serif">AEAD seal/open + replay window</text>

          {/* Server */}
          <rect x="700" y="28" width="260" height="284" rx="6" fill="#11161d" stroke="#314152" />
          <text x="722" y="60" fill="#e8edf2" fontSize="18" fontFamily="Inter, sans-serif" fontWeight="600">Server</text>
          <text x="722" y="80" fill="#8995a5" fontSize="11" fontFamily="IBM Plex Mono, monospace">dausos-server</text>
          <rect x="722" y="104" width="216" height="54" rx="4" fill="#0b0e12" stroke="#232c37" />
          <text x="738" y="128" fill="#62c7df" fontSize="12" fontFamily="IBM Plex Mono, monospace">ML-DSA-87 cert chain</text>
          <text x="738" y="146" fill="#8995a5" fontSize="11" fontFamily="Inter, sans-serif">Leaf + intermediate, root-pinned</text>
          <rect x="722" y="176" width="216" height="46" rx="4" fill="#0b0e12" stroke="#232c37" />
          <text x="738" y="203" fill="#c8d4df" fontSize="12" fontFamily="Inter, sans-serif">Session / ports / /31 allocation</text>
          <rect x="722" y="238" width="216" height="46" rx="4" fill="#0b0e12" stroke="#232c37" />
          <text x="738" y="265" fill="#c8d4df" fontSize="12" fontFamily="Inter, sans-serif">AEAD seal/open + replay window</text>

          {/* Control plane */}
          <line x1="280" y1="118" x2="700" y2="118" stroke="#62c7df" strokeWidth="1.2" markerEnd="url(#arrowA)" />
          <line x1="700" y1="142" x2="280" y2="142" stroke="#62c7df" strokeWidth="1.2" markerEnd="url(#arrowA)" />
          <rect x="395" y="92" width="190" height="72" rx="4" fill="#0f151b" stroke="#355a68" />
          <text x="434" y="118" fill="#e8edf2" fontSize="13" fontFamily="Inter, sans-serif" fontWeight="500">Control plane</text>
          <text x="418" y="138" fill="#8995a5" fontSize="10" fontFamily="IBM Plex Mono, monospace">HTTPS / TLS 1.3</text>
          <text x="404" y="154" fill="#8995a5" fontSize="10" fontFamily="IBM Plex Mono, monospace">/connect /rekey /disconnect</text>

          {/* Data plane */}
          <line x1="280" y1="246" x2="700" y2="246" stroke="#7cc69b" strokeWidth="1.4" markerEnd="url(#arrowB)" />
          <line x1="700" y1="272" x2="280" y2="272" stroke="#7cc69b" strokeWidth="1.4" markerEnd="url(#arrowB)" />
          <rect x="395" y="222" width="190" height="72" rx="4" fill="#0f1614" stroke="#3d6356" />
          <text x="442" y="248" fill="#e8edf2" fontSize="13" fontFamily="Inter, sans-serif" fontWeight="500">Data plane</text>
          <text x="420" y="268" fill="#8995a5" fontSize="10" fontFamily="IBM Plex Mono, monospace">UDP / AEAD-sealed IPv4</text>
          <text x="410" y="284" fill="#8995a5" fontSize="10" fontFamily="IBM Plex Mono, monospace">nonce + counter + replay</text>

          <text x="332" y="328" fill="#657383" fontSize="10" fontFamily="Inter, sans-serif">Simplified topology for explanation. See Dausos SPECIFICATION.md for normative behavior.</text>
        </svg>
      </div>
      <div className="diagram-foot">
        <strong>Illustrative only.</strong> This diagram shows the documented control/data plane split and key exchange roles. It does not represent live traffic, real session state, or a security proof.
      </div>
    </div>
  )
}

function SpecCards({ items }: { items: SpecItem[] }) {
  return (
    <div className="spec-grid">
      {items.map((item) => (
        <article key={item.id} className="spec-card" aria-labelledby={`spec-${item.id}`}>
          <div className="spec-card-head">
            <h3 id={`spec-${item.id}`}>{item.title}</h3>
            <span className="spec-id">{item.id}</span>
          </div>
          <p className="spec-summary">{item.summary}</p>
          <ul className="spec-list">
            {item.details.map((d, i) => <li key={i}>{d}</li>)}
          </ul>
          <div className="spec-source">Source: {item.source}</div>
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
    () => !q ? GLOSSARY : GLOSSARY.filter((g) => [g.term, g.def, g.source].some((t) => matches(t, q))),
    [q]
  )
  const totalMatches = filteredControl.length + filteredData.length + filteredCrypto.length + filteredSession.length + filteredGlossary.length
  const active = SECTIONS.find((s) => s.id === section) ?? SECTIONS[0]

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-mark" aria-hidden="true">D</div>
            <span className="brand-name">DAUSOS</span>
            <span className="brand-sep" aria-hidden="true">/</span>
            <span className="brand-sub">Protocol Observatory</span>
          </div>
          <div className="topbar-right">
            <div className="status-pill" title="Reference content is sourced from the published Dausos specification">
              <span className="status-dot" aria-hidden="true"></span>
              <span>SPEC-SOURCED</span>
            </div>
            <a className="gh-link" href={SPEC_META.repo} target="_blank" rel="noreferrer">
              <span>Source spec ↗</span>
            </a>
          </div>
        </div>
      </header>

      <div className="page">
        <section className="hero" aria-labelledby="hero-title">
          <div>
            <div className="eyebrow">Independent protocol observatory</div>
            <h1 id="hero-title">Dausos Protocol<br />Explorer</h1>
            <p className="hero-lead">
              A spec-sourced, interactive reference for the Dausos VPN protocol. Inspect the control plane,
              data plane, hybrid post-quantum key exchange, and session behavior — with documented facts
              separated from illustrative simulations.
            </p>
          </div>
          <div className="hero-meta" aria-label="Protocol metadata">
            <div className="meta-cell">
              <span className="meta-label">Protocol</span>
              <span className="meta-value">{SPEC_META.protocol}</span>
            </div>
            <div className="meta-cell">
              <span className="meta-label">Spec / Protocol version</span>
              <span className="meta-value mono">v{SPEC_META.specVersion} / v{SPEC_META.protocolVersion}</span>
            </div>
            <div className="meta-cell">
              <span className="meta-label">Control plane</span>
              <span className="meta-value mono">TLS 1.3 + HTTPS</span>
            </div>
            <div className="meta-cell">
              <span className="meta-label">Data plane</span>
              <span className="meta-value mono">UDP + AEAD</span>
            </div>
          </div>
        </section>

        <div className="workspace">
          <aside className="sidebar">
            <div className="side-block">
              <div className="side-block-header">Sections</div>
              <nav className="nav-list" aria-label="Sections">
                {SECTIONS.map((s) => (
                  <button
                    key={s.id}
                    className={`nav-item ${section === s.id ? 'active' : ''}`}
                    onClick={() => setSection(s.id)}
                    aria-current={section === s.id ? 'page' : undefined}
                  >
                    <span className="nav-index">{s.index}</span>
                    <span style={{ flex: 1 }}>{s.label}</span>
                    {typeof s.count === 'number' && <span className="nav-count">{s.count}</span>}
                  </button>
                ))}
              </nav>
            </div>

            <div className="side-block side-note">
              <div className="side-block-header">Integrity note</div>
              <div style={{ padding: 16 }}>
                <p><strong>What this is.</strong> A documentation-driven explorer for learning and inspection.</p>
                <p><strong>What this is not.</strong> Not a VPN client, not live interoperability proof, and not an independent security audit.</p>
                <p><strong>Source.</strong> <a href={SPEC_META.source} target="_blank" rel="noreferrer">Official Dausos specification</a>.</p>
              </div>
            </div>
          </aside>

          <main className="main">
            <div className="toolbar">
              <div className="search-wrap">
                <label className="search-label" htmlFor="spec-search">SEARCH</label>
                <input
                  id="spec-search"
                  className="search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Terms, endpoints, algorithms, fields..."
                  aria-label="Search protocol documentation"
                />
              </div>
              <div className="toolbar-meta">
                {q ? <span className="match-count">{totalMatches} matches</span> : <span className="match-count">All sections</span>}
                <a className="source-link" href={SPEC_META.source} target="_blank" rel="noreferrer">SPECIFICATION.md ↗</a>
              </div>
            </div>

            {section === 'overview' && (
              <>
                <section className="panel" aria-labelledby="overview-title">
                  <div className="panel-header">
                    <div>
                      <span className="panel-kicker">{active.kicker}</span>
                      <h2 id="overview-title">{active.title}</h2>
                      <p>{active.desc}</p>
                    </div>
                    <span className="tag accent">Spec-sourced</span>
                  </div>
                  <div className="panel-body">
                    <div className="stat-grid" aria-label="Key protocol facts">
                      <div className="stat">
                        <div className="stat-label">Control plane</div>
                        <div className="stat-value">TLS 1.3 / HTTPS</div>
                        <div className="stat-note">Hybrid key share + ML-DSA-87 server cert chain. Endpoints: /connect, /rekey, /disconnect, /check.</div>
                      </div>
                      <div className="stat">
                        <div className="stat-label">Data plane</div>
                        <div className="stat-value">UDP + AEAD</div>
                        <div className="stat-note">AEGIS-256X2 / ChaCha20-Poly1305 / AES-256-GCM. One datagram per inner IPv4 packet.</div>
                      </div>
                      <div className="stat">
                        <div className="stat-label">Key exchange</div>
                        <div className="stat-value">X25519 + ML-KEM-1024</div>
                        <div className="stat-note">SHAKE256 transcript-bound secret; HKDF-SHA256 derives c2s/s2c/confirm/control keys.</div>
                      </div>
                      <div className="stat">
                        <div className="stat-label">Session model</div>
                        <div className="stat-value">1 tunnel / 1 /31</div>
                        <div className="stat-note">Own keys and ports per session. Rekey resets counters and replay window.</div>
                      </div>
                    </div>
                  </div>
                </section>

                <section className="panel" aria-labelledby="arch-title-h">
                  <div className="panel-header">
                    <div>
                      <span className="panel-kicker">Architecture</span>
                      <h2 id="arch-title-h">Control and data plane separation</h2>
                      <p>High-level view of the documented Dausos architecture and the roles of each plane.</p>
                    </div>
                    <span className="tag amber">Illustrative diagram</span>
                  </div>
                  <div className="panel-body">
                    <ArchitectureDiagram />
                  </div>
                </section>

                <section className="panel" aria-labelledby="flow-title">
                  <div className="panel-header">
                    <div>
                      <span className="panel-kicker">Handshake</span>
                      <h2 id="flow-title">Connection and key exchange flow</h2>
                      <p>The normative steps are described in the spec. The simulation is an explanatory walkthrough, not a real connection.</p>
                    </div>
                  </div>
                  <div className="panel-body">
                    <div className="two-col">
                      <div className="flow-panel">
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
                              <div className="step-num">{i + 1}</div>
                              <div>
                                <span className="step-title">{s[0]}</span>
                                <span className="step-desc">{s[1]}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="sim-panel">
                        <span className="sim-label">Illustrative simulation</span>
                        <h3>Handshake walkthrough</h3>
                        <p className="sim-desc"><strong>Not a real connection.</strong> This steps through the documented exchange to help you learn the sequence.</p>
                        <div className="sim-screen" aria-live="polite">
                          {simIndex < 0 ? (
                            <span className="sim-line dim">Press “Step” to walk through the documented handshake.</span>
                          ) : (
                            SIM_STEPS.slice(0, simIndex + 1).map((line) => <span className="sim-line" key={line}>{line}</span>)
                          )}
                        </div>
                        <div className="sim-actions">
                          <button className="btn primary" onClick={() => setSimIndex((i) => Math.min(i + 1, SIM_STEPS.length - 1))}>Step</button>
                          <button className="btn" onClick={() => setSimIndex(SIM_STEPS.length - 1)}>Show all</button>
                          <button className="btn ghost" onClick={() => setSimIndex(-1)}>Reset</button>
                        </div>
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}

            {section === 'control' && (
              <SectionPanel active={active} tag="Spec-sourced" tagKind="accent" empty={`No control-plane items match “${q}”.`} items={filteredControl} />
            )}
            {section === 'data' && (
              <SectionPanel active={active} tag="Spec-sourced" tagKind="accent" empty={`No data-plane items match “${q}”.`} items={filteredData} />
            )}
            {section === 'crypto' && (
              <SectionPanel active={active} tag="Spec-sourced" tagKind="accent" empty={`No crypto items match “${q}”.`} items={filteredCrypto}
                notice={<div className="notice" style={{ marginBottom: 20 }}><strong>Important:</strong> This is an explanation of the documented protocol design. It is not a proof of security and not a claim that this repository implements these cryptographic operations.</div>}
              />
            )}
            {section === 'session' && (
              <SectionPanel active={active} tag="Spec-sourced" tagKind="accent" empty={`No session items match “${q}”.`} items={filteredSession} />
            )}

            {section === 'glossary' && (
              <section className="panel" aria-labelledby="glossary-title">
                <div className="panel-header">
                  <div>
                    <span className="panel-kicker">{active.kicker}</span>
                    <h2 id="glossary-title">{active.title}</h2>
                    <p>{active.desc}</p>
                  </div>
                  <span className="tag">{filteredGlossary.length} terms</span>
                </div>
                <div className="panel-body">
                  {filteredGlossary.length ? (
                    <div className="glossary-grid">
                      {filteredGlossary.map((g) => (
                        <article className="glossary-item" key={g.term}>
                          <div className="glossary-top">
                            <h3 className="glossary-term">{g.term}</h3>
                            <span className="glossary-ref">{g.source}</span>
                          </div>
                          <p className="glossary-def">{g.def}</p>
                        </article>
                      ))}
                    </div>
                  ) : <div className="empty">No glossary terms match “{q}”.</div>}
                </div>
              </section>
            )}

            <footer className="footer">
              <div className="footer-left">
                {SPEC_META.note} Protocol reference: <a href={SPEC_META.source} target="_blank" rel="noreferrer">Dausos SPECIFICATION.md</a>.
                Data shown here is documentation-derived and labeled where illustrative.
              </div>
              <div className="footer-right">DAUSOS ECOSYSTEM / protocol-observatory</div>
            </footer>
          </main>
        </div>
      </div>
    </div>
  )
}

function SectionPanel({ active, items, empty, tag, tagKind, notice }: {
  active: typeof SECTIONS[number]
  items: SpecItem[]
  empty: string
  tag: string
  tagKind: 'accent' | 'amber'
  notice?: ReactNode
}) {
  return (
    <section className="panel" aria-labelledby={`${active.id}-title`}>
      <div className="panel-header">
        <div>
          <span className="panel-kicker">{active.kicker}</span>
          <h2 id={`${active.id}-title`}>{active.title}</h2>
          <p>{active.desc}</p>
        </div>
        <span className={`tag ${tagKind}`}>{tag}</span>
      </div>
      <div className="panel-body">
        {notice}
        {items.length ? <SpecCards items={items} /> : <div className="empty">{empty}</div>}
      </div>
    </section>
  )
}
