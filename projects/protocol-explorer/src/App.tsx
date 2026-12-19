import { useEffect, useMemo, useState } from 'react'
import Workbench from './components/Workbench'
import { CONTROL_PLANE, DATA_PLANE, GLOSSARY, KEY_EXCHANGE, SESSION, SPEC_META, type SpecItem } from './data/spec'

const NAV = [
  { n: '01', label: 'Overview', href: '#overview' },
  { n: '02', label: 'Architecture', href: '#architecture' },
  { n: '03', label: 'Specification', href: '#specification' },
  { n: '04', label: 'Workbench', href: '#workbench' },
  { n: '05', label: 'Validation', href: '#validation' },
  { n: '06', label: 'Implementation', href: '#implementation' },
  { n: '07', label: 'References', href: '#references' },
]

function matches(t: string, q: string) { return t.toLowerCase().includes(q.toLowerCase()) }
function filterItems(items: SpecItem[], q: string) {
  if (!q.trim()) return items
  return items.filter((i) => [i.title, i.summary, ...i.details, i.source].some((t) => matches(t, q)))
}

function Head({ n, label, title, em, lead }: { n: string; label: string; title: string; em?: string; lead?: string }) {
  return (
    <div className="sec-head">
      <span className="sec-dwg" aria-hidden="true">DWG DAU-{n} · REV 1.0</span>
      <p className="eyebrow"><span className="eyebrow-line" />{n} / {label}</p>
      <h2 className="sec-title">{title}{em ? <><br /><em>{em}</em></> : null}</h2>
      {lead && <p className="sec-lead">{lead}</p>}
    </div>
  )
}

function TopologyFigure() {
  return (
    <figure className="fig">
      <figcaption className="fig-bar"><span>FIG. 01 / TOPOLOGY</span><span className="fig-dim">DOCUMENTED FLOW</span></figcaption>
      <svg viewBox="0 0 640 250" role="img" aria-labelledby="fig-title fig-desc" className="fig-svg">
        <title id="fig-title">Dausos control and data plane topology (illustrative)</title>
        <desc id="fig-desc">Client and server connected by a TLS 1.3 control plane for session setup and a UDP data plane carrying sealed IPv4 packets.</desc>
        <defs>
          <marker id="ah1" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" style={{ fill: 'var(--accent)' }} /></marker>
          <marker id="ah2" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" style={{ fill: 'var(--amber)' }} /></marker>
        </defs>
        <rect x="24" y="34" width="170" height="182" style={{ fill: 'var(--surface)', stroke: 'var(--faint)' }} />
        <text x="42" y="66" fontSize="17" fontFamily="'DM Serif Display', Georgia, serif" style={{ fill: 'var(--ink)' }}>Client</text>
        <text x="42" y="84" fontSize="9" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--muted)' }}>DAUSOS-CLIENT</text>
        <rect x="42" y="102" width="134" height="34" fill="none" style={{ stroke: 'var(--line-strong)' }} />
        <text x="54" y="123" fontSize="10" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--accent)' }}>X25519+ML-KEM</text>
        <rect x="42" y="148" width="134" height="34" fill="none" style={{ stroke: 'var(--line-strong)' }} />
        <text x="54" y="169" fontSize="10" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--ink-2)' }}>TUNNEL /31</text>
        <rect x="446" y="34" width="170" height="182" style={{ fill: 'var(--surface)', stroke: 'var(--faint)' }} />
        <text x="464" y="66" fontSize="17" fontFamily="'DM Serif Display', Georgia, serif" style={{ fill: 'var(--ink)' }}>Server</text>
        <text x="464" y="84" fontSize="9" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--muted)' }}>DAUSOS-SERVER</text>
        <rect x="464" y="102" width="134" height="34" fill="none" style={{ stroke: 'var(--line-strong)' }} />
        <text x="476" y="123" fontSize="10" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--accent)' }}>ML-DSA-87 CHAIN</text>
        <rect x="464" y="148" width="134" height="34" fill="none" style={{ stroke: 'var(--line-strong)' }} />
        <text x="476" y="169" fontSize="10" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--ink-2)' }}>PORTS / SESSIONS</text>
        <line x1="194" y1="88" x2="446" y2="88" style={{ stroke: 'var(--accent)' }} strokeWidth="1.4" markerEnd="url(#ah1)" />
        <line x1="446" y1="108" x2="194" y2="108" style={{ stroke: 'var(--accent)' }} strokeWidth="1.4" markerEnd="url(#ah1)" />
        <text x="276" y="76" fontSize="11" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--accent)' }}>TLS 1.3 CONTROL</text>
        <text x="256" y="101" fontSize="9" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--muted)' }}>/connect /rekey /disconnect /check</text>
        <line x1="194" y1="168" x2="446" y2="168" style={{ stroke: 'var(--amber)' }} strokeWidth="1.6" markerEnd="url(#ah2)" />
        <line x1="446" y1="188" x2="194" y2="188" style={{ stroke: 'var(--amber)' }} strokeWidth="1.6" markerEnd="url(#ah2)" />
        <text x="288" y="158" fontSize="11" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--amber)' }}>UDP DATA PLANE</text>
        <text x="272" y="181" fontSize="9" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--muted)' }}>AEAD-SEALED IPV4 · NONCE+COUNTER</text>
        <text x="196" y="238" fontSize="9" fontFamily="'IBM Plex Mono', monospace" style={{ fill: 'var(--muted)' }}>SIMPLIFIED TOPOLOGY — NORMATIVE DETAIL IN SPECIFICATION.MD</text>
      </svg>
      <figcaption className="fig-caption"><span>CONTROL / DATA SPLIT</span><span className="fig-dim">ILLUSTRATIVE — NOT LIVE STATE</span></figcaption>
    </figure>
  )
}

function SpecGroup({ heading, source, items }: { heading: string; source: string; items: SpecItem[] }) {
  if (!items.length) return null
  return (
    <div className="spec-group">
      <div className="spec-group-head"><h3>{heading}</h3><span className="mono-dim">{source}</span></div>
      {items.map((item) => (
        <article key={item.id} className="spec-entry">
          <div className="spec-entry-top"><h4>{item.title}</h4><span className="spec-id">{item.id}</span></div>
          <p className="spec-summary">{item.summary}</p>
          <ul className="dash-list">{item.details.map((d, i) => <li key={i}>{d}</li>)}</ul>
          <p className="spec-source">Source — {item.source}</p>
        </article>
      ))}
    </div>
  )
}

type Theme = 'light' | 'dark'

function initialTheme(): Theme {
  if (typeof document !== 'undefined') {
    const t = document.documentElement.dataset.theme
    if (t === 'dark' || t === 'light') return t
  }
  try {
    const saved = localStorage.getItem('dausos-theme')
    if (saved === 'dark' || saved === 'light') return saved
  } catch { /* storage unavailable */ }
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export default function App() {
  const [menuOpen, setMenuOpen] = useState(false)
  const [theme, setTheme] = useState<Theme>(initialTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
    try { localStorage.setItem('dausos-theme', theme) } catch { /* storage unavailable */ }
  }, [theme])
  const [query, setQuery] = useState('')
  const q = query.trim()
  const fC = useMemo(() => filterItems(CONTROL_PLANE, q), [q])
  const fD = useMemo(() => filterItems(DATA_PLANE, q), [q])
  const fK = useMemo(() => filterItems(KEY_EXCHANGE, q), [q])
  const fS = useMemo(() => filterItems(SESSION, q), [q])
  const fG = useMemo(() => !q ? GLOSSARY : GLOSSARY.filter((g) => [g.term, g.def, g.source].some((t) => matches(t, q))), [q])
  const matches_ = fC.length + fD.length + fK.length + fS.length + fG.length

  return (
    <div className="site">
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="header">
        <div className="wrap header-inner">
          <a className="brand" href="#top" aria-label="DAUSOS home">
            <span className="brand-mark">D/</span>
            <span className="brand-text">
              <span className="brand-name">DAUSOS</span>
              <span className="brand-tag">Engineering Observatory</span>
            </span>
          </a>
          <button type="button" className="nav-toggle" aria-expanded={menuOpen} aria-controls="main-nav" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen((v) => !v)}>
            <span /><span />
          </button>
          <nav id="main-nav" className={`main-nav ${menuOpen ? 'open' : ''}`} aria-label="Primary" onClick={() => setMenuOpen(false)}>
            {NAV.map((n) => <a key={n.n} href={n.href}><span className="nav-num">{n.n}</span>{n.label}</a>)}
            <button
              type="button"
              className="theme-toggle"
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? '☀ Light' : '☾ Dark'}
            </button>
            <a className="nav-cta" href={SPEC_META.repo} target="_blank" rel="noreferrer">Source spec ↗</a>
          </nav>
        </div>
      </header>

      <main id="main">
        {/* HERO */}
        <section className="hero" id="top">
          <div className="wrap hero-grid">
            <div className="hero-copy">
              <p className="eyebrow"><span className="eyebrow-line" /><span>Independent protocol study / Specification v1.0</span></p>
              <h1 className="hero-title">Dausos, documented<em>to be tested.</em></h1>
              <p className="hero-lead">
                An engineering observatory for the Dausos VPN protocol: its TLS 1.3 control plane authenticated
                with ML-DSA-87, its hybrid X25519 + ML-KEM-1024 key exchange, and its AEAD-sealed UDP data plane —
                presented as a readable specification <strong>and</strong> as a working browser laboratory you can run yourself.
              </p>
              <div className="hero-actions">
                <a className="btn btn-primary" href="#workbench">Open the workbench</a>
                <a className="btn btn-secondary" href="#specification">Read the specification</a>
              </div>
              <div className="hero-meta" aria-label="Protocol facts">
                <div className="meta-item"><span className="meta-label">Protocol</span><span className="meta-value">Dausos v1 (spec 1.0)</span></div>
                <div className="meta-item"><span className="meta-label">Control plane</span><span className="meta-value">TLS 1.3 · ML-DSA-87 chain</span></div>
                <div className="meta-item"><span className="meta-label">Data plane</span><span className="meta-value">UDP · AEAD-sealed IPv4</span></div>
              </div>
            </div>
            <div className="hero-visual">
              <TopologyFigure />
              <div className="status-rows">
                <div className="status-row"><span className="status-key">Study type</span><span className="status-val">Specification & computation</span></div>
                <div className="status-row"><span className="status-key">Browser lab</span><span className="status-val"><span className="status-dot" />Real formulas, your inputs</span></div>
                <div className="status-row"><span className="status-key">Connections made</span><span className="status-val">None — this page is offline</span></div>
              </div>
            </div>
          </div>
          <div className="hero-ruler wrap" aria-hidden="true">
            <span>00</span><span>10</span><span>20</span><span>30</span><span>40</span><span>50</span><span>60</span><span>70</span><span>80</span><span>90</span><span>100</span>
          </div>
        </section>

        <div className="intro-strip">
          <div className="wrap intro-strip-inner">
            <p className="intro-strip-text"><span className="strip-label">Field note</span>Every number on this page is computed from the published specification — or clearly labelled illustrative. Nothing here claims a live tunnel.</p>
            <div className="intro-strip-marks" aria-hidden="true"><span>ML-KEM-1024</span><span>X25519</span><span>ML-DSA-87</span><span>SHAKE256</span><span>HKDF-SHA256</span></div>
          </div>
        </div>

        {/* 01 OVERVIEW */}
        <section className="section" id="overview">
          <div className="wrap">
            <Head n="01" label="Overview" title="A session is the" em="unit of design." lead="Dausos is a client–server VPN protocol for consumer devices. Each connection is a session with its own tunnel interface, its own /31 address pair, its own leased UDP ports, and its own keys (Specification §1). Four facts carry the whole design:" />
            <div className="ruled-list">
              {[
                ['Control plane', 'HTTPS over TCP, TLS 1.3 only', 'Hybrid SecP384r1MLKEM1024 key share; the server presents an ML-DSA-87 chain (leaf + intermediate) verified against configured roots only — never the system store. Endpoints: /connect, /rekey, /disconnect, /check (§3).'],
                ['Data plane', 'UDP, one datagram per inner IPv4 packet', 'AEAD-sealed with AEGIS-256X2 (0), ChaCha20-Poly1305 (1) or AES-256-GCM (2). Nonce = direction marker + zero pad + LE64 counter from 1; replay window ≥ 1024 (§5).'],
                ['Key exchange', 'Ephemeral X25519 + ML-KEM-1024', 'A SHAKE256 transcript-bound secret (§4.3) feeds HKDF-SHA256 keys for each direction, confirmation, and session control (§4.4–§4.6). The client verifies the server’s confirmation tag before installing any key.'],
                ['Session', 'One tunnel, one /31, leased ports', 'Rekey replaces both direction keys at once, resets counters, and clears the replay window. The server follows the client’s authenticated address per port (roaming, §5.6); keepalives are client→server only (§5.7).'],
              ].map(([k, v, d], i) => (
                <article className="ruled-item" key={k}>
                  <span className="ruled-num">{String(i + 1).padStart(2, '0')}</span>
                  <div><h3>{v}</h3><p className="ruled-kind">{k}</p><p className="ruled-desc">{d}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 02 ARCHITECTURE */}
        <section className="section" id="architecture">
          <div className="wrap">
            <Head n="02" label="Architecture" title="Two planes," em="one session." lead="The control plane negotiates and authenticates; the data plane only carries sealed packets. The figure in the hero shows the documented split — the steps below follow a connection from TLS handshake to first datagram." />
            <div className="arch-grid">
              <TopologyFigure />
              <ol className="steps">
                {[
                  ['Configure out of band', 'Server hostname, address, root certificate(s) and a non-empty shared label must already agree (§1.2).'],
                  ['TLS 1.3 handshake', 'Hybrid SecP384r1MLKEM1024 share; ML-DSA-87 leaf + intermediate checked against the configured roots with hostname verification (§3.1, §3.3).'],
                  ['POST /connect', 'Ephemeral X25519 public key (32 B), ML-KEM-1024 encapsulation key (1568 B), algorithm and sizing parameters (§3.2).'],
                  ['Server derives & confirms', 'ss_X, (ss_M, ct_M), transcript-bound secret, HKDF keys, and HMAC confirmation tag returned in SessionResponse (§4.2–§4.5).'],
                  ['Data plane', 'Sealed IPv4 datagrams with direction AAD; replay window after authentication; server learns the client endpoint per port (§5).'],
                  ['Rekey / disconnect', 'Both directions rekey together; control key proves session ownership on /rekey and /disconnect (§4.6–§4.7).'],
                ].map(([t, d], i) => (
                  <li key={t}><span className="step-num">{String(i + 1).padStart(2, '0')}</span><div><h3>{t}</h3><p>{d}</p></div></li>
                ))}
              </ol>
            </div>
          </div>
        </section>

        {/* 03 SPECIFICATION */}
        <section className="section" id="specification">
          <div className="wrap">
            <Head n="03" label="Protocol specification" title="The specification," em="searchable." lead="Every entry below is taken from the official Dausos Specification v1.0 and keeps its section reference. Search filters all groups at once — try “replay”, “hkdf”, or “keepalive”." />
            <div className="search-row">
              <label className="search-label" htmlFor="spec-search">SEARCH</label>
              <input id="spec-search" className="search-input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Terms, endpoints, algorithms, fields…" aria-label="Search protocol documentation" />
              <span className="search-count" role="status">{q ? `${matches_} match${matches_ === 1 ? '' : 'es'}` : 'All entries'}</span>
            </div>
            <SpecGroup heading="Control plane" source="§3" items={fC} />
            <SpecGroup heading="Data plane" source="§5" items={fD} />
            <SpecGroup heading="Hybrid key exchange" source="§4" items={fK} />
            <SpecGroup heading="Session & tunnel" source="§6 · §4.7 · §5.6" items={fS} />
            {fG.length > 0 && (
              <div className="spec-group">
                <div className="spec-group-head"><h3>Glossary</h3><span className="mono-dim">{fG.length} terms</span></div>
                <div className="glossary-list">
                  {fG.map((g) => (
                    <article key={g.term} className="glossary-item">
                      <div className="glossary-top"><h4 className="mono-term">{g.term}</h4><span className="mono-dim">{g.source}</span></div>
                      <p>{g.def}</p>
                    </article>
                  ))}
                </div>
              </div>
            )}
            {q && matches_ === 0 && <p className="empty-note">No entries match “{q}”. Clear the search to see the full specification.</p>}
          </div>
        </section>

        {/* 04 WORKBENCH */}
        <section className="section section-bench" id="workbench">
          <div className="wrap">
            <Head n="04" label="Protocol workbench" title="Don’t just read it." em="Run it." lead="A browser laboratory built from the specification’s own formulas. Every tool computes real outputs from inputs you control — and says plainly where the laboratory ends: no X25519, ML-KEM or ML-DSA is executed here, and nothing connects to any server." />
            <Workbench />
          </div>
        </section>

        {/* 05 VALIDATION */}
        <section className="section" id="validation">
          <div className="wrap">
            <Head n="05" label="Validation & results" title="Checked like" em="an engineer would." lead="The workbench’s Test bench tab (section 04) is the live evidence: twelve scenarios run through the same code you just used, each reporting its expectation, its computed result, and the spec section behind it. Behind it, the repository suite asserts the same crypto vectors automatically." />
            <div className="two-col-text">
              <div>
                <h3 className="sub-label">What is verified here</h3>
                <ul className="dash-list big">
                  <li>SHAKE256 and SHA-256 outputs cross-checked against Python <span className="mono">hashlib</span> during development; asserted in the repo’s Vitest suite.</li>
                  <li>MTU defaults (1424 / 1444 on a 1500-byte link), nonce counter-0 rejection, replay-window behaviour and flow-hash symmetry — all §5/§6 formulas executed live.</li>
                  <li>Message constraints from §3.2 (key sizes, algorithm ids, protocol version) on synthetic examples you can break.</li>
                </ul>
              </div>
              <div>
                <h3 className="sub-label">What is not claimed</h3>
                <ul className="dash-list big">
                  <li>No live Dausos session is established anywhere on this site; no packets are sent or received.</li>
                  <li>X25519, ML-KEM-1024 and ML-DSA-87 operations are explained, never executed or faked in the browser.</li>
                  <li>Passing these checks proves the documented formulas were implemented faithfully — it is not a security audit of Dausos or of this site.</li>
                </ul>
              </div>
            </div>
            <p className="field-note"><span className="strip-label">Try it deliberately</span> Run the test bench, then change the shared label in the Key schedule tab and watch the confirmation tag change. That is §4.5 doing its job.</p>
          </div>
        </section>

        {/* 06 IMPLEMENTATION */}
        <section className="section" id="implementation">
          <div className="wrap">
            <Head n="06" label="Implementation" title="Where this site" em="sits in the ecosystem." lead="This observatory is Project 1 of the DAUSOS ECOSYSTEM monorepo. The other projects are independent tools around the same protocol — each is honest about what it does and does not do." />
            <div className="impl-rows">
              {[
                ['01', 'Protocol Explorer (this site)', 'React + TypeScript observatory and browser workbench, deployed to GitHub Pages.'],
                ['02', 'CertGuard', 'Python X.509 inspection CLI: fingerprinting, pin and chain verification against a supplied bundle.'],
                ['03', 'Dausos Doctor', 'Rust read-only diagnostics CLI with JSON output and config validation.'],
                ['04–08 · 10', 'Benchmark Lab · PacketScope · SDK Starter · SupplyChain Watch · Network Sandbox · Trust Ledger', 'Local, offline-first utilities: reproducible benchmarks, PCAP metadata summaries, typed integration examples, manifest inventories, network-condition scenarios, and a hash-verified release ledger.'],
                ['09', 'Observatory', 'FastAPI + React local dashboard preserved in the repo root (backend/ + frontend/).'],
              ].map(([n, t, d]) => (
                <article className="impl-row" key={n}>
                  <span className="impl-num">{n}</span>
                  <div><h3>{t}</h3><p>{d}</p></div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* 07 REFERENCES */}
        <section className="section" id="references">
          <div className="wrap">
            <Head n="07" label="References" title="Sources &" em="provenance." />
            <div className="ref-rows">
              {[
                ['Dausos Protocol Specification v1.0', 'Normative source for every claim on this page — control plane §3, key exchange §4, data plane §5, session parameters §6.', SPEC_META.source],
                ['surfshark/dausos', 'Upstream specification & governance repository (CC-BY-4.0).', SPEC_META.repo],
                ['Upstream implementations', 'dausos-crypto · dausos-core · dausos-client · dausos-cli · dausos-server (Apache-2.0). Real connections belong to these, not to this site.', 'https://github.com/surfshark/dausos-crypto'],
                ['Patent notice', 'Netflow UAB (Surfshark) patent notice for independent implementations — read before building on the spec without official code.', 'https://github.com/surfshark/dausos/blob/main/PATENTS.md'],
                ['This repository', 'DAUSOS ECOSYSTEM monorepo: source, tests (including the workbench crypto vectors), CI, and deployment workflow.', 'https://github.com/fairooz-rubayet/dausos-observatory'],
              ].map(([t, d, href]) => (
                <a className="ref-row" key={t} href={href} target="_blank" rel="noreferrer">
                  <span className="ref-main"><span className="ref-title">{t}</span><span className="ref-desc">{d}</span></span>
                  <span className="ref-arrow" aria-hidden="true">↗</span>
                </a>
              ))}
            </div>
            <p className="ref-note">{SPEC_META.note} This observatory does not claim Surfshark endorsement or an independent security audit.</p>
          </div>
        </section>
      </main>

      <footer className="footer">
        <div className="wrap footer-inner">
          <p><span className="footer-name">DAUSOS / Engineering Observatory</span><span>Independent protocol study — computed in your browser</span></p>
          <p className="footer-right"><span>Spec v1.0 · Protocol v1</span><a href={SPEC_META.repo} target="_blank" rel="noreferrer">Upstream ↗</a></p>
        </div>
      </footer>
    </div>
  )
}
