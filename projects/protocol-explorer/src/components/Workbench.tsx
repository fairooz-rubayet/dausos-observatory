import { useMemo, useState } from 'react'
import {
  ALGS, ReplayWindow, buildNonce, bytesToHex, computeMtu, confirmationTag, deriveKeys,
  exampleConnectRequest, fmix32, hexToBytes, inspectConnectRequest,
  parseNonce, portIndex, sessionSecret, shake256, testBytes,
  type AlgName,
} from '../lib/dausos'

type TabId = 'keys' | 'packet' | 'flow' | 'message' | 'tests'
const TABS: { id: TabId; label: string }[] = [
  { id: 'keys', label: 'Key schedule' },
  { id: 'packet', label: 'Packet & replay' },
  { id: 'flow', label: 'Flow & MTU' },
  { id: 'message', label: 'Message inspector' },
  { id: 'tests', label: 'Test bench' },
]

function tryHex(label: string, hex: string, expected: number, errors: string[]): Uint8Array | null {
  try {
    const b = hexToBytes(hex)
    if (b.length !== expected) errors.push(`${label}: expected ${expected} bytes, got ${b.length}`)
    return b
  } catch (e) {
    errors.push(`${label}: ${(e as Error).message}`)
    return null
  }
}

function KeyLab() {
  const [seedTick, setSeedTick] = useState(0)
  const gen = (len: number, s: number) => bytesToHex(testBytes(len, s + seedTick * 13))
  const [label, setLabel] = useState('some_sort_of_shared_secret_v1')
  const [alg, setAlg] = useState<AlgName>('aegis256x2')
  const [ssX, setSsX] = useState(() => bytesToHex(testBytes(32, 1)))
  const [ssM, setSsM] = useState(() => bytesToHex(testBytes(32, 2)))
  const [pkC, setPkC] = useState(() => bytesToHex(testBytes(32, 3)))
  const [pkS, setPkS] = useState(() => bytesToHex(testBytes(32, 4)))
  const [ekM, setEkM] = useState(() => gen(1568, 5))
  const [ctM, setCtM] = useState(() => gen(1568, 6))
  const [errors, setErrors] = useState<string[]>([])
  const [result, setResult] = useState<null | {
    secret: string; c2s: string; s2c: string; confirm: string; control: string; tag: string
  }>(null)
  const [stage, setStage] = useState(0)
  const [expectedTag, setExpectedTag] = useState('')

  const stages = [
    { title: 'Transcript build', desc: 'Length-prefixed fields F(x)=BE32(len)||x in spec order (§4.3).', value: result ? `domain + label(“${label}”) + ss_X + ss_M + pk_X_client + pk_X_server + ek_M + ct_M` : '— run computation —' },
    { title: 'SHAKE256 → secret', desc: 'FIPS 202 SHAKE256, 32-byte output. Never used directly as a key (§4.3).', value: result?.secret ?? '—' },
    { title: 'HKDF-SHA256 keys', desc: 'Empty salt; info = dausos/v1/<alg>/<purpose> (§4.4).', value: result ? `c2s ${result.c2s.slice(0, 16)}… · s2c ${result.s2c.slice(0, 16)}…` : '—' },
    { title: 'Confirmation tag', desc: 'HMAC-SHA256(key_confirm, pk_X_server || ct_M) (§4.5). Client MUST verify before installing keys.', value: result?.tag ?? '—' },
  ]

  function compute() {
    const errs: string[] = []
    if (!label.trim()) errs.push('label: shared label must be non-empty (§1.2 / §4.3)')
    const bSsX = tryHex('ss_X', ssX, 32, errs), bSsM = tryHex('ss_M', ssM, 32, errs)
    const bPkC = tryHex('pk_X_client', pkC, 32, errs), bPkS = tryHex('pk_X_server', pkS, 32, errs)
    const bEk = tryHex('ek_M', ekM, 1568, errs), bCt = tryHex('ct_M', ctM, 1568, errs)
    setErrors(errs)
    if (errs.length || !bSsX || !bSsM || !bPkC || !bPkS || !bEk || !bCt) { setResult(null); return }
    const secret = sessionSecret({ label: label.trim(), ssX: bSsX, ssM: bSsM, pkXClient: bPkC, pkXServer: bPkS, ekM: bEk, ctM: bCt })
    const keys = deriveKeys(secret, alg)
    setResult({
      secret: bytesToHex(secret), c2s: bytesToHex(keys.c2s), s2c: bytesToHex(keys.s2c),
      confirm: bytesToHex(keys.confirm), control: bytesToHex(keys.control),
      tag: bytesToHex(confirmationTag(keys.confirm, bPkS, bCt)),
    })
    setStage(0)
  }

  function regenerate() {
    const t = seedTick + 1
    setSeedTick(t)
    setSsX(bytesToHex(testBytes(32, 1 + t * 13))); setSsM(bytesToHex(testBytes(32, 2 + t * 13)))
    setPkC(bytesToHex(testBytes(32, 3 + t * 13))); setPkS(bytesToHex(testBytes(32, 4 + t * 13)))
    setEkM(bytesToHex(testBytes(1568, 5 + t * 13))); setCtM(bytesToHex(testBytes(1568, 6 + t * 13)))
    setResult(null); setErrors([])
  }

  const field = (labelTxt: string, val: string, set: (v: string) => void, hint: string) => (
    <label className="wb-field">
      <span className="wb-field-label">{labelTxt} <span className="wb-hint">{hint}</span></span>
      <textarea className="wb-input wb-mono" rows={labelTxt.includes('ek_M') || labelTxt.includes('ct_M') ? 3 : 2} value={val} onChange={(e) => set(e.target.value)} spellCheck={false} />
    </label>
  )

  return (
    <div>
      <p className="wb-intro">
        Computes the §4.3–§4.5 key schedule from <em>test-vector inputs you supply</em>. This page does not run
        X25519 or ML-KEM and never connects anywhere — the shared secrets and public keys here are synthetic
        inputs, and every derived value after that point is a real SHAKE256 / HKDF-SHA256 / HMAC computation.
      </p>
      <div className="wb-grid">
        <label className="wb-field"><span className="wb-field-label">Shared label</span>
          <input className="wb-input" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <label className="wb-field"><span className="wb-field-label">AEAD algorithm (info string)</span>
          <select className="wb-input" value={alg} onChange={(e) => setAlg(e.target.value as AlgName)}>
            <option value="aegis256x2">AEGIS-256X2 (0)</option>
            <option value="chacha20poly1305">ChaCha20-Poly1305 (1)</option>
            <option value="aes256gcm">AES-256-GCM (2)</option>
          </select></label>
      </div>
      {field('ss_X', ssX, setSsX, '32 bytes hex')}
      {field('ss_M', ssM, setSsM, '32 bytes hex')}
      <div className="wb-grid">
        {field('pk_X_client', pkC, setPkC, '32 bytes')}
        {field('pk_X_server', pkS, setPkS, '32 bytes')}
      </div>
      {field('ek_M', ekM, setEkM, '1568 bytes')}
      {field('ct_M', ctM, setCtM, '1568 bytes')}
      <div className="wb-actions">
        <button type="button" className="wb-btn primary" onClick={compute}>Run key schedule</button>
        <button type="button" className="wb-btn" onClick={regenerate}>New synthetic test vector</button>
      </div>
      {errors.length > 0 && (
        <div className="wb-errors" role="alert"><strong>Not computed — input errors:</strong><ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>
      )}
      <div className="wb-stage" aria-live="polite">
        <div className="wb-stage-head">
          <span className="wb-stage-title">Execution stages</span>
          <span className="wb-stage-nav">
            <button type="button" className="wb-btn small" onClick={() => setStage((s) => Math.max(0, s - 1))} disabled={stage === 0}>← Prev</button>
            <span className="wb-mono-sm">{stage + 1} / {stages.length}</span>
            <button type="button" className="wb-btn small" onClick={() => setStage((s) => Math.min(stages.length - 1, s + 1))} disabled={stage === stages.length - 1}>Next →</button>
          </span>
        </div>
        <div className="wb-stage-tabs" role="tablist" aria-label="Key schedule stages">
          {stages.map((s, i) => (
            <button key={s.title} type="button" role="tab" aria-selected={stage === i} className={`wb-stage-tab ${stage === i ? 'active' : ''}`} onClick={() => setStage(i)}>{i + 1}. {s.title}</button>
          ))}
        </div>
        <p className="wb-stage-desc">{stages[stage].desc}</p>
        <p className="wb-out wb-break">{stages[stage].value}</p>
      </div>
      {result && (
        <>
          <table className="wb-table"><thead><tr><th>Derived value</th><th>Hex (32 bytes)</th></tr></thead>
            <tbody>
              {[['secret (§4.3)', result.secret], ['key_client-to-server', result.c2s], ['key_server-to-client', result.s2c], ['key_confirm', result.confirm], ['key_control', result.control], ['confirmation_tag (§4.5)', result.tag]].map(([k, v]) => (
                <tr key={k}><td>{k}</td><td className="wb-mono wb-break">{v}</td></tr>
              ))}
            </tbody></table>
          <label className="wb-field"><span className="wb-field-label">Verify a confirmation tag (paste expected hex)</span>
            <input className="wb-input wb-mono" value={expectedTag} onChange={(e) => setExpectedTag(e.target.value)} placeholder="64 hex chars" /></label>
          {expectedTag.trim() && (
            <p className="wb-verdict" role="status">
              {expectedTag.trim().toLowerCase() === result.tag ? 'MATCH — this tag equals the computed confirmation_tag for the current inputs.' : 'MISMATCH — a conforming client MUST reject this response and install no keys (§4.5). (UI string compare only.)'}
            </p>
          )}
        </>
      )}
    </div>
  )
}

function PacketLab() {
  const [direction, setDirection] = useState<'client' | 'server'>('client')
  const [alg, setAlg] = useState<AlgName>('aes256gcm')
  const [counter, setCounter] = useState('1')
  const [parseHex, setParseHex] = useState('')
  const [parseAlg, setParseAlg] = useState<AlgName>('aes256gcm')
  const [seq, setSeq] = useState('1, 2, 3, 2, 4, 2000, 1, 0')

  const nonceInfo = useMemo(() => {
    try {
      const c = BigInt(counter.trim() === '' ? '-1' : counter.trim())
      const n = buildNonce(direction, alg, c)
      return { hex: bytesToHex(n), parsed: parseNonce(n, alg), ok: true as const }
    } catch (e) { return { ok: false as const, error: (e as Error).message } }
  }, [direction, alg, counter])

  const parseInfo = useMemo(() => {
    if (!parseHex.trim()) return null
    try { const b = hexToBytes(parseHex); return { parsed: parseNonce(b, parseAlg), len: b.length } }
    catch (e) { return { error: (e as Error).message } }
  }, [parseHex, parseAlg])

  const replayRows = useMemo(() => {
    const nums = seq.split(/[,\s]+/).filter(Boolean)
    const w = new ReplayWindow(1024)
    return nums.map((s, i) => {
      try {
        const c = BigInt(s)
        const r = w.check(c)
        return { i: i + 1, counter: s, accepted: r.accepted, reason: r.reason }
      } catch { return { i: i + 1, counter: s, accepted: false, reason: 'not an integer counter' } }
    })
  }, [seq])

  return (
    <div>
      <p className="wb-intro">Nonce construction and parsing (§5.4) share one code path. Replay checking (§5.5) runs on authenticated counters only in the real protocol; here you feed counters directly to the window logic.</p>
      <h4 className="wb-subhead">Build a nonce</h4>
      <div className="wb-grid-3">
        <label className="wb-field"><span className="wb-field-label">Direction / marker</span>
          <select className="wb-input" value={direction} onChange={(e) => setDirection(e.target.value as 'client' | 'server')}>
            <option value="client">Client → server (0x00)</option><option value="server">Server → client (0x80)</option>
          </select></label>
        <label className="wb-field"><span className="wb-field-label">Algorithm (nonce length)</span>
          <select className="wb-input" value={alg} onChange={(e) => setAlg(e.target.value as AlgName)}>
            <option value="aegis256x2">AEGIS-256X2 — 32 B</option><option value="chacha20poly1305">ChaCha20-Poly1305 — 12 B</option><option value="aes256gcm">AES-256-GCM — 12 B</option>
          </select></label>
        <label className="wb-field"><span className="wb-field-label">Counter (LE64, starts at 1)</span>
          <input className="wb-input wb-mono" inputMode="numeric" value={counter} onChange={(e) => setCounter(e.target.value)} /></label>
      </div>
      {nonceInfo.ok ? (
        <table className="wb-table"><tbody>
          <tr><th>Nonce hex</th><td className="wb-mono wb-break">{nonceInfo.hex}</td></tr>
          <tr><th>Marker byte</th><td className="wb-mono">{nonceInfo.parsed.markerLabel}</td></tr>
          <tr><th>Counter (LE64 tail)</th><td className="wb-mono">{String(nonceInfo.parsed.counter)}</td></tr>
          <tr><th>Receiver view (§5.4)</th><td>{nonceInfo.parsed.valid ? 'Counter ≠ 0 — passes the pre-auth counter check. Prefix itself is not interpreted by receivers.' : nonceInfo.parsed.errors.join('; ')}</td></tr>
        </tbody></table>
      ) : <p className="wb-errors" role="alert">{nonceInfo.error}</p>}

      <h4 className="wb-subhead">Parse a nonce</h4>
      <div className="wb-grid">
        <label className="wb-field"><span className="wb-field-label">Nonce hex</span>
          <input className="wb-input wb-mono" value={parseHex} onChange={(e) => setParseHex(e.target.value)} placeholder="e.g. paste the hex above" /></label>
        <label className="wb-field"><span className="wb-field-label">Expected algorithm</span>
          <select className="wb-input" value={parseAlg} onChange={(e) => setParseAlg(e.target.value as AlgName)}>
            <option value="aegis256x2">AEGIS-256X2 — 32 B</option><option value="chacha20poly1305">ChaCha20-Poly1305 — 12 B</option><option value="aes256gcm">AES-256-GCM — 12 B</option>
          </select></label>
      </div>
      {parseInfo && ('error' in parseInfo ? <p className="wb-errors" role="alert">{parseInfo.error}</p> : (
        <p className="wb-verdict" role="status">Length {parseInfo.len} B · marker {parseInfo.parsed.markerLabel} · counter {String(parseInfo.parsed.counter)} — {parseInfo.parsed.valid ? 'structurally valid.' : parseInfo.parsed.errors.join('; ')}</p>
      ))}

      <h4 className="wb-subhead">Replay window simulator (W = 1024, §5.5)</h4>
      <label className="wb-field"><span className="wb-field-label">Counter sequence (comma-separated)</span>
        <input className="wb-input wb-mono" value={seq} onChange={(e) => setSeq(e.target.value)} /></label>
      <div className="wb-scroll"><table className="wb-table"><thead><tr><th>#</th><th>Counter</th><th>Verdict</th><th>Reason</th></tr></thead>
        <tbody>{replayRows.map((r) => <tr key={r.i}><td>{r.i}</td><td className="wb-mono">{r.counter}</td><td><span className={r.accepted ? 'wb-pass' : 'wb-fail'}>{r.accepted ? 'ACCEPT' : 'REJECT'}</span></td><td>{r.reason}</td></tr>)}</tbody></table></div>
      <p className="wb-note">A counter ≥ W above the current top clears the bitmap and advances the window (§5.5). Try <span className="wb-mono-sm">1, 2005, 2004, 2004</span>.</p>
    </div>
  )
}

function FlowLab() {
  const [linkMtu, setLinkMtu] = useState(1500)
  const [mtuAlg, setMtuAlg] = useState<AlgName>('aegis256x2')
  const [srcAddr, setSrcAddr] = useState('10.46.192.2')
  const [dstAddr, setDstAddr] = useState('203.0.113.10')
  const [srcPort, setSrcPort] = useState(50000)
  const [dstPort, setDstPort] = useState(17000)
  const [proto, setProto] = useState<'TCP' | 'UDP' | 'other'>('UDP')
  const [nPorts, setNPorts] = useState(4)

  const mtu = computeMtu(linkMtu, mtuAlg)
  const port = useMemo(() => {
    try { return { ok: true as const, v: portIndex({ srcAddr, dstAddr, proto, srcPort, dstPort, nPorts }) } }
    catch (e) { return { ok: false as const, error: (e as Error).message } }
  }, [srcAddr, dstAddr, proto, srcPort, dstPort, nPorts])
  const swapped = useMemo(() => {
    try { return portIndex({ srcAddr: dstAddr, dstAddr: srcAddr, proto, srcPort: dstPort, dstPort: srcPort, nPorts }) }
    catch { return null }
  }, [srcAddr, dstAddr, proto, srcPort, dstPort, nPorts])

  return (
    <div>
      <p className="wb-intro">Two pure §5–§6 formulas: tunnel MTU negotiation and the symmetric flow hash that picks a leased UDP port. Change an input and both sides of every equation update live.</p>
      <h4 className="wb-subhead">MTU calculator (§6.1)</h4>
      <div className="wb-grid">
        <label className="wb-field"><span className="wb-field-label">Client link MTU: {linkMtu}</span>
          <input className="wb-input" type="range" min={576} max={9000} step={1} value={linkMtu} onChange={(e) => setLinkMtu(Number(e.target.value))} />
          <input className="wb-input wb-mono" type="number" value={linkMtu} onChange={(e) => setLinkMtu(Number(e.target.value))} aria-label="Client link MTU number" /></label>
        <label className="wb-field"><span className="wb-field-label">AEAD (overhead)</span>
          <select className="wb-input" value={mtuAlg} onChange={(e) => setMtuAlg(e.target.value as AlgName)}>
            <option value="aegis256x2">AEGIS-256X2 — 48 B</option><option value="chacha20poly1305">ChaCha20-Poly1305 — 28 B</option><option value="aes256gcm">AES-256-GCM — 28 B</option>
          </select></label>
      </div>
      <table className="wb-table"><tbody>
        <tr><th>link_mtu = min(client_link,1500) − 20 − 8 − overhead</th><td className="wb-mono">{mtu.linkMtu}</td></tr>
        <tr><th>tunnel_mtu = min(1500−20−8−overhead, max(link_mtu,576))</th><td className="wb-mono">{mtu.tunnelMtu ?? '— (link_mtu ≤ 0)'}</td></tr>
      </tbody></table>
      <p className="wb-note">Defaults on a 1500-byte link: 1424 (AEGIS-256X2) and 1444 (others), per §6.1. Over IPv6 outer transport the spec says to reduce by a further 20 bytes — not applied here.</p>

      <h4 className="wb-subhead">Flow-hash port selection (§5.6)</h4>
      <div className="wb-grid-3">
        <label className="wb-field"><span className="wb-field-label">Source IPv4</span><input className="wb-input wb-mono" value={srcAddr} onChange={(e) => setSrcAddr(e.target.value)} /></label>
        <label className="wb-field"><span className="wb-field-label">Destination IPv4</span><input className="wb-input wb-mono" value={dstAddr} onChange={(e) => setDstAddr(e.target.value)} /></label>
        <label className="wb-field"><span className="wb-field-label">Protocol</span>
          <select className="wb-input" value={proto} onChange={(e) => setProto(e.target.value as 'TCP' | 'UDP' | 'other')}>
            <option>UDP</option><option>TCP</option><option value="other">Other</option>
          </select></label>
        <label className="wb-field"><span className="wb-field-label">Source port</span><input className="wb-input wb-mono" type="number" value={srcPort} onChange={(e) => setSrcPort(Number(e.target.value))} /></label>
        <label className="wb-field"><span className="wb-field-label">Destination port</span><input className="wb-input wb-mono" type="number" value={dstPort} onChange={(e) => setDstPort(Number(e.target.value))} /></label>
        <label className="wb-field"><span className="wb-field-label">Leased ports N (1–16)</span><input className="wb-input wb-mono" type="number" min={1} max={16} value={nPorts} onChange={(e) => setNPorts(Number(e.target.value))} /></label>
      </div>
      {port.ok ? (
        <table className="wb-table"><tbody>
          <tr><th>P = src_port ⊕ dst_port (TCP/UDP, else 0)</th><td className="wb-mono">0x{port.v.P.toString(16).padStart(4, '0')}</td></tr>
          <tr><th>src ⊕ dst ⊕ P</th><td className="wb-mono">0x{port.v.inner.toString(16).padStart(8, '0')}</td></tr>
          <tr><th>fmix32(·) = h</th><td className="wb-mono">0x{port.v.h.toString(16).padStart(8, '0')} ({port.v.h})</td></tr>
          <tr><th>Port index = h mod N</th><td className="wb-mono">{port.v.index} of {nPorts}{swapped ? ` · swapped direction → ${swapped.index} (${swapped.index === port.v.index ? 'symmetric ✓ replies use the request’s port' : 'differs'})` : ''}</td></tr>
        </tbody></table>
      ) : <p className="wb-errors" role="alert">{port.error}</p>}
      <p className="wb-note mono-note">fmix32 check: fmix32(0) = 0, fmix32(1) = 0x514e28b7. Direct: {`0x${fmix32(1).toString(16).padStart(8, '0')}`}.</p>
    </div>
  )
}

function MessageLab() {
  const [text, setText] = useState(() => JSON.stringify(exampleConnectRequest(), null, 2))
  const [result, setResult] = useState<ReturnType<typeof inspectConnectRequest> | null>(null)
  const [parseError, setParseError] = useState('')

  function inspect() {
    try {
      const obj = JSON.parse(text) as unknown
      setResult(inspectConnectRequest(obj)); setParseError('')
    } catch (e) { setResult(null); setParseError(`JSON parse error: ${(e as Error).message}`) }
  }
  return (
    <div>
      <p className="wb-intro">Parses a <span className="wb-mono-sm">ConnectRequest</span> (§3.2) and checks each field against the spec: base64-decoded lengths (curve_key 32 B, kem_key 1568 B), <span className="wb-mono-sm">encryption_algorithm ∈ {'{0,1,2}'}</span>, protocol_version, and worker counts. Edit the JSON — e.g. shorten <span className="wb-mono-sm">curve_key</span> — and re-inspect to see the constraint fail.</p>
      <label className="wb-field"><span className="wb-field-label">ConnectRequest JSON (synthetic example values)</span>
        <textarea className="wb-input wb-mono wb-code" rows={10} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} /></label>
      <div className="wb-actions">
        <button type="button" className="wb-btn primary" onClick={inspect}>Inspect message</button>
        <button type="button" className="wb-btn" onClick={() => { setText(JSON.stringify(exampleConnectRequest(), null, 2)); setResult(null); setParseError('') }}>Reload example</button>
      </div>
      {parseError && <p className="wb-errors" role="alert">{parseError}</p>}
      {result && (
        <>
          <p className="wb-verdict" role="status">{result.errors.length === 0 ? 'All checked constraints satisfied (§3.2 field formats). Full semantic validation (credentials, versions negotiated) happens server-side.' : `${result.errors.length} constraint(s) violated:`}</p>
          {result.errors.length > 0 && <ul className="wb-errlist">{result.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
          <div className="wb-scroll"><table className="wb-table"><thead><tr><th>Field</th><th>Expected</th><th>Actual</th><th>Status</th></tr></thead>
            <tbody>{result.fields.map((f) => <tr key={f.field}><td className="wb-mono">{f.field}</td><td>{f.expected}</td><td className="wb-mono wb-break">{f.actual}</td><td><span className={f.ok ? 'wb-pass' : 'wb-fail'}>{f.ok ? 'OK' : 'FAIL'}</span></td></tr>)}</tbody></table></div>
        </>
      )}
      <p className="wb-note">The example password is the literal string “EXAMPLE-ONLY” — this inspector runs entirely in your browser and the JSON is never sent anywhere.</p>
    </div>
  )
}

type BenchRow = { name: string; expected: string; actual: string; pass: boolean; why: string }
function runBench(): BenchRow[] {
  const secretRange = new Uint8Array(32).map((_, i) => i)
  const keys = deriveKeys(secretRange, 'aegis256x2')
  const mkSecret = (label: string) => sessionSecret({
    label, ssX: new Uint8Array(32).fill(1), ssM: new Uint8Array(32).fill(2),
    pkXClient: new Uint8Array(32).fill(3), pkXServer: new Uint8Array(32).fill(4),
    ekM: new Uint8Array(16).fill(5), ctM: new Uint8Array(16).fill(6),
  })
  const flowA = portIndex({ srcAddr: '10.0.0.2', dstAddr: '93.184.216.34', proto: 'UDP', srcPort: 50000, dstPort: 17000, nPorts: 4 })
  const flowB = portIndex({ srcAddr: '93.184.216.34', dstAddr: '10.0.0.2', proto: 'UDP', srcPort: 17000, dstPort: 50000, nPorts: 4 })
  const wDup = new ReplayWindow(1024); wDup.check(1n); const dup = wDup.check(1n)
  const wOld = new ReplayWindow(1024); wOld.check(2000n); const old = wOld.check(1n)
  const good = inspectConnectRequest(exampleConnectRequest())
  const bad = inspectConnectRequest({ ...exampleConnectRequest(), curve_key: 'AAAA' })
  const shakeEmpty = bytesToHex(shake256(new Uint8Array(0), 32))
  const tagA = bytesToHex(confirmationTag(deriveKeys(mkSecret('label-a'), 'aes256gcm').confirm, new Uint8Array(32).fill(4), new Uint8Array(16).fill(6)))
  const tagB = bytesToHex(confirmationTag(deriveKeys(mkSecret('label-b'), 'aes256gcm').confirm, new Uint8Array(32).fill(4), new Uint8Array(16).fill(6)))
  const rows: BenchRow[] = [
    { name: 'MTU default — AEGIS-256X2', expected: 'tunnel_mtu 1424', actual: `tunnel_mtu ${computeMtu(1500, 'aegis256x2').tunnelMtu}`, pass: computeMtu(1500, 'aegis256x2').tunnelMtu === 1424, why: '§6.1 worked examples for a 1500-byte link.' },
    { name: 'MTU default — AES-256-GCM', expected: 'tunnel_mtu 1444', actual: `tunnel_mtu ${computeMtu(1500, 'aes256gcm').tunnelMtu}`, pass: computeMtu(1500, 'aes256gcm').tunnelMtu === 1444, why: '28-byte overhead instead of 48.' },
    { name: 'SHAKE256("") known vector', expected: '46b9dd2b…5762f', actual: `${shakeEmpty.slice(0, 8)}…${shakeEmpty.slice(-4)}`, pass: shakeEmpty === '46b9dd2b0ba88d13233b3feb743eeb243fcd52ea62b81b82b50c27646ed5762f', why: 'FIPS 202; cross-checked against Python hashlib.' },
    { name: 'HKDF direction separation', expected: 'c2s ≠ s2c', actual: bytesToHex(keys.c2s) === bytesToHex(keys.s2c) ? 'equal (bad)' : 'different', pass: bytesToHex(keys.c2s) !== bytesToHex(keys.s2c), why: '§4.4 distinct info strings per direction.' },
    { name: 'Label binds confirmation tag', expected: 'tag(label-a) ≠ tag(label-b)', actual: tagA === tagB ? 'equal (bad)' : 'different', pass: tagA !== tagB, why: '§4.3/§4.5: a label mismatch must be detectable by the client.' },
    { name: 'Nonce length — AEGIS-256X2', expected: '32 bytes, marker 0x00 (client)', actual: `${buildNonce('client', 'aegis256x2', 1n).length} bytes`, pass: buildNonce('client', 'aegis256x2', 1n).length === ALGS.aegis256x2.nonceLen, why: '§5.1/§5.4 nonce sizes per algorithm.' },
    { name: 'Counter 0 rejected', expected: 'invalid', actual: parseNonce(buildNonce('client', 'aes256gcm', 0n), 'aes256gcm').valid ? 'valid (bad)' : 'invalid', pass: !parseNonce(buildNonce('client', 'aes256gcm', 0n), 'aes256gcm').valid, why: '§5.4 receivers reject counter 0 before authentication.' },
    { name: 'Replay — duplicate rejected', expected: 'second counter 1 → REJECT', actual: dup.accepted ? 'ACCEPT (bad)' : 'REJECT', pass: !dup.accepted, why: '§5.5 bitmap duplicate check.' },
    { name: 'Replay — too-old rejected', expected: 'counter 1 at top 2000 → REJECT', actual: old.accepted ? 'ACCEPT (bad)' : 'REJECT', pass: !old.accepted, why: '§5.5 window W=1024.' },
    { name: 'Flow-hash symmetry', expected: 'forward index = reverse index', actual: `${flowA.index} vs ${flowB.index}`, pass: flowA.index === flowB.index, why: '§5.6 symmetric hash: replies reuse the request’s port.' },
    { name: 'ConnectRequest — valid example', expected: '0 errors', actual: `${good.errors.length} errors`, pass: good.errors.length === 0, why: '§3.2 field formats with synthetic values of correct size.' },
    { name: 'ConnectRequest — short curve_key rejected', expected: '≥1 error', actual: `${bad.errors.length} errors`, pass: bad.errors.length > 0, why: 'curve_key must decode to 32 bytes.' },
  ]
  return rows
}

function TestBench() {
  const [rows, setRows] = useState<BenchRow[] | null>(null)
  const passed = rows?.filter((r) => r.pass).length ?? 0
  return (
    <div>
      <p className="wb-intro">Twelve scenarios executed live through the same functions as the other tabs — nothing is pre-baked. Each row shows the spec expectation, the computed result, and why it matters. A browser-side bench like this complements, and does not replace, the repository’s automated test suites.</p>
      <div className="wb-actions">
        <button type="button" className="wb-btn primary" onClick={() => setRows(runBench())}>Run test bench</button>
        {rows && <span className="wb-summary" role="status">{passed} / {rows.length} passed</span>}
      </div>
      {rows && (
        <div className="wb-scroll"><table className="wb-table"><thead><tr><th>Scenario</th><th>Expected</th><th>Actual</th><th>Result</th><th>Spec basis</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.name}><td>{r.name}</td><td>{r.expected}</td><td className="wb-mono wb-break">{r.actual}</td><td><span className={r.pass ? 'wb-pass' : 'wb-fail'}>{r.pass ? 'PASS' : 'FAIL'}</span></td><td>{r.why}</td></tr>)}</tbody></table></div>
      )}
      <p className="wb-note">Crypto vectors in this bench were cross-checked against Python’s <span className="wb-mono-sm">hashlib</span> (SHAKE256/SHA-256) during development; the Vitest suite in this repo asserts the same vectors.</p>
    </div>
  )
}

export default function Workbench() {
  const [tab, setTab] = useState<TabId>('keys')
  return (
    <div className="workbench">
      <div className="wb-bar">
        <span className="wb-bar-left">DAUSOS WORKBENCH <span className="wb-bar-dim">/ browser laboratory</span></span>
        <span className="wb-bar-right">no connection · no transmission</span>
      </div>
      <div className="wb-tabs" role="tablist" aria-label="Protocol workbench tools">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" id={`wb-tab-${t.id}`} aria-selected={tab === t.id} aria-controls={`wb-panel-${t.id}`}
            className={`wb-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>
      <div className="wb-panel" role="tabpanel" id={`wb-panel-${tab}`} aria-labelledby={`wb-tab-${tab}`}>
        {tab === 'keys' && <KeyLab />}
        {tab === 'packet' && <PacketLab />}
        {tab === 'flow' && <FlowLab />}
        {tab === 'message' && <MessageLab />}
        {tab === 'tests' && <TestBench />}
      </div>
      <p className="wb-footnote">
        Honest scope: X25519, ML-KEM-1024 and ML-DSA-87 are <em>not</em> implemented here (no browser-fabricated crypto).
        The workbench computes everything from the §4.3 transcript onward, plus §5/§6 packet formulas and §3.2
        message constraints, from inputs you control. Nothing leaves this page.
      </p>
    </div>
  )
}

