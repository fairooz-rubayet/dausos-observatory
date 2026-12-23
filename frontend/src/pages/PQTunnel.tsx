import { useEffect, useState } from 'react'

type AnyObj = Record<string, any>

export default function PQTunnel() {
  const [data, setData] = useState<AnyObj | null>(null)
  const [tunnel, setTunnel] = useState<AnyObj | null>(null)
  const [loading, setLoading] = useState(false)
  const [configText, setConfigText] = useState('')
  const [validation, setValidation] = useState<AnyObj | null>(null)
  const [serverConfigText, setServerConfigText] = useState('')
  const [serverValidation, setServerValidation] = useState<AnyObj | null>(null)
  const [error, setError] = useState('')
  const [actionMsg, setActionMsg] = useState('')
  const [serverOptionsPath, setServerOptionsPath] = useState('')
  const [serverAuthPath, setServerAuthPath] = useState('')
  const [clientOptionsPath, setClientOptionsPath] = useState('')
  const [clientAuthPath, setClientAuthPath] = useState('')
  const [confirmServer, setConfirmServer] = useState(false)
  const [confirmClient, setConfirmClient] = useState(false)
  const [riskAck, setRiskAck] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const [r, t] = await Promise.all([fetch('/api/pq-tunnel/status'), fetch('/api/pq-tunnel/tunnel/status')])
      setData(await r.json()); setTunnel(await t.json()); setError('')
    } catch { setError('Backend not reachable.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function validateConfig() {
    setValidation(null)
    try {
      const r = await fetch('/api/pq-tunnel/validate-config', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ content: configText, filename: 'config.json' }) })
      setValidation(await r.json())
    } catch { setValidation({ ok:false, errors:['Backend not reachable'] }) }
  }
  async function validateServerConfig() {
    setServerValidation(null)
    try {
      const r = await fetch('/api/pq-tunnel/validate-server-config', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ content: serverConfigText, filename: 'server-options.json' }) })
      setServerValidation(await r.json())
    } catch { setServerValidation({ ok:false, errors:['Backend not reachable'] }) }
  }
  async function startServer() {
    setActionMsg('Starting server...')
    try { const r = await fetch('/api/pq-tunnel/server/start', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ options_path: serverOptionsPath, auth_path: serverAuthPath, confirm: confirmServer, confirm_token: 'AUTHORIZE_VM_SERVER_START' }) }); const j = await r.json(); setActionMsg(j.message || JSON.stringify(j)); await load() } catch { setActionMsg('Backend not reachable.') }
  }
  async function stopServer() {
    setActionMsg('Stopping server...')
    try { const r = await fetch('/api/pq-tunnel/server/stop', { method:'POST' }); const j = await r.json(); setActionMsg(j.message || JSON.stringify(j)); await load() } catch { setActionMsg('Backend not reachable.') }
  }
  async function connectClient() {
    setActionMsg('Connecting client...')
    try { const r = await fetch('/api/pq-tunnel/client/connect', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ options_path: clientOptionsPath, auth_path: clientAuthPath, confirm: confirmClient, confirm_token: 'AUTHORIZE_VM_CLIENT_CONNECT_TEST', risk_ack: riskAck ? 'I_UNDERSTAND_ROUTE_DNS_FIREWALL_CHANGE' : '' }) }); const j = await r.json(); setActionMsg(j.message || JSON.stringify(j)); await load() } catch { setActionMsg('Backend not reachable.') }
  }
  async function disconnectClient() {
    setActionMsg('Disconnecting...')
    try { const r = await fetch('/api/pq-tunnel/client/disconnect', { method:'POST' }); const j = await r.json(); setActionMsg(j.message || JSON.stringify(j)); await load() } catch { setActionMsg('Backend not reachable.') }
  }

  const installed = !!data?.binary_installed
  const runnable = !!data?.binary_runnable_on_host
  const readiness = data?.readiness || 'UNKNOWN'
  const tunState = (() => {
    if (!installed && !runnable) return 'NOT CONFIGURED'
    if (tunnel?.client?.pid_alive) return 'CONNECTED (process alive - not traffic-verified)'
    const s = String(tunnel?.client?.status || '').toUpperCase()
    if (s === 'RUNNING') return 'CONNECTING'
    if (s === 'FAILED' || s === 'ERROR') return 'FAILED'
    if (s === 'STOPPED') return 'DISCONNECTED'
    if (installed || runnable) return 'READY'
    return 'DISCONNECTED'
  })()
  const pq = data?.pq_negotiation || { status: 'UNKNOWN', algorithm: 'UNKNOWN', evidence: 'No evidence.' }
  const evidence = data?.evidence || {}

  return (
    <div className="space-y-8">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">03 / PQ Tunnel</span></p>
        <h1 className="font-serif text-[clamp(36px,5vw,72px)] leading-[0.95] tracking-[-0.03em] text-paper mb-4">Post-quantum tunnel<br /><span className="italic text-[#B9C7A8]">(official Dausos).</span></h1>
        <p className="max-w-[760px] text-[17px] leading-[1.8] text-[#D6D4C9]">QuantumGuard can add a separate Dausos encrypted tunnel over an existing VPN transport. This page is for controlled/local integration. It never fakes connection or cryptographic proof.</p>
        <div className="mt-4 border border-amber/40 bg-[#1b1914] px-4 py-3 text-[13px] text-[#E7D8B2] max-w-[900px]">
          <span className="font-mono text-[11px] text-amber mr-2">IMPORTANT</span>
          The ARM64 isolated E2E test (ARM64 Node page) proves Dausos works in an isolated namespace. It is <b>not</b> the same as a production VPN overlay. This page will show <b>Connected</b> only for a real Dausos session with verified traffic evidence. Host-level connect is not auto-run and may change routes/DNS/firewall inside the target VM only when explicitly authorized.
        </div>
      </section>
      <div className="flex gap-3 items-center flex-wrap">
        <button onClick={load} disabled={loading} className="px-4 py-2 border border-greenmuted text-green font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2 disabled:opacity-50">{loading ? 'Checking...' : 'Refresh status'}</button>
        <span className="font-mono text-[11px] text-dim">{data?.timestamp || ''}</span>
      </div>
      {error && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{error}</div>}
      {actionMsg && <div className="border border-line bg-[#141a14] text-[#CFE0B8] px-4 py-3 font-mono text-[12px] whitespace-pre-wrap">{actionMsg}</div>}

      <section className="grid grid-cols-1 md:grid-cols-4 gap-0 border border-line">
        <Metric label="Readiness" value={readiness} sub={runnable ? 'Runnable binary detected' : (installed ? 'Artifact detected (not runnable on this OS)' : 'No official Dausos binary detected')} valueClass={tone(readiness)} />
        <Metric label="Server (managed)" value={tunnel?.server?.pid_alive ? 'RUNNING' : (tunnel?.server?.status || 'STOPPED')} sub={`PID: ${tunnel?.server?.pid || 'n/a'}`} valueClass={tunnel?.server?.pid_alive ? 'text-green' : 'text-amber'} />
        <Metric label="Client / tunnel" value={tunState} sub={`TUN: ${tunnel?.evidence?.tun?.exists ? 'present' : 'not detected'} | PID: ${tunnel?.client?.pid || 'n/a'}`} valueClass={tunnel?.client?.pid_alive ? 'text-green' : 'text-amber'} />
        <Metric label="PQ negotiation" value={pq.status || 'UNKNOWN'} sub={pq.algorithm && pq.algorithm !== 'UNKNOWN' ? `Algorithm: ${pq.algorithm}` : 'No handshake evidence captured'} valueClass={tone(pq.status || 'UNKNOWN')} />
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 01 / LIVE CONTROLS (GATED)</span><span>explicit confirmation required</span></div>
        <div className="p-5 space-y-4 text-[14px] text-muted leading-relaxed">
          <p><span className="text-amber">Safety:</span> Server start / client connect require explicit confirmation and are intended for the isolated Linux VM. Client connect may change routes/DNS/firewall inside the VM. No Windows host networking changes.</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="border border-line p-3 bg-bg space-y-2">
              <div className="label">Server (VM)</div>
              <input value={serverOptionsPath} onChange={e=>setServerOptionsPath(e.target.value)} placeholder="server options.json path (VM)" className="w-full bg-bg border border-line p-2 font-mono text-[12px] text-paper" />
              <input value={serverAuthPath} onChange={e=>setServerAuthPath(e.target.value)} placeholder="server auth.json path (VM)" className="w-full bg-bg border border-line p-2 font-mono text-[12px] text-paper" />
              <label className="flex gap-2 items-center font-mono text-[12px]"><input type="checkbox" checked={confirmServer} onChange={e=>setConfirmServer(e.target.checked)} /> Confirm server start (VM-local)</label>
              <div className="flex gap-2"><button onClick={startServer} className="px-3 py-2 border border-greenmuted text-green font-mono text-[11px] uppercase">Start server</button><button onClick={stopServer} className="px-3 py-2 border border-line text-muted font-mono text-[11px] uppercase">Stop server</button></div>
            </div>
            <div className="border border-line p-3 bg-bg space-y-2">
              <div className="label">Client (VM, HIGH RISK)</div>
              <input value={clientOptionsPath} onChange={e=>setClientOptionsPath(e.target.value)} placeholder="client options.json path (VM)" className="w-full bg-bg border border-line p-2 font-mono text-[12px] text-paper" />
              <input value={clientAuthPath} onChange={e=>setClientAuthPath(e.target.value)} placeholder="client auth.json path (VM)" className="w-full bg-bg border border-line p-2 font-mono text-[12px] text-paper" />
              <label className="flex gap-2 items-center font-mono text-[12px]"><input type="checkbox" checked={confirmClient} onChange={e=>setConfirmClient(e.target.checked)} /> Confirm client connect test</label>
              <label className="flex gap-2 items-center font-mono text-[12px]"><input type="checkbox" checked={riskAck} onChange={e=>setRiskAck(e.target.checked)} /> I understand routes/DNS/firewall may change (VM)</label>
              <div className="flex gap-2"><button onClick={connectClient} className="px-3 py-2 border border-greenmuted text-green font-mono text-[11px] uppercase">Connect</button><button onClick={disconnectClient} className="px-3 py-2 border border-line text-muted font-mono text-[11px] uppercase">Disconnect</button></div>
            </div>
          </div>
          <div className="font-mono text-[12px] text-dim">Runtime: {tunnel?.platform || 'unknown'} | supported={String(!!tunnel?.supported_runtime)} | server pid alive={String(!!tunnel?.server?.pid_alive)} | client pid alive={String(!!tunnel?.client?.pid_alive)}</div>
          <pre className="border border-line bg-bg p-3 font-mono text-[11px] text-dim whitespace-pre-wrap max-h-[180px] overflow-auto">{((tunnel?.server?.log_tail || '') + "\n" + (tunnel?.client?.log_tail || '')).trim() || 'No logs yet.'}</pre>
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 02 / READINESS & EVIDENCE</span><span>local, read-only</span></div>
        <div className="p-5 space-y-3">
          <EvidenceRow label="Binary detection" item={evidence.binary_detection} />
          <EvidenceRow label="Binary runnable on this OS" item={evidence.binary_runnable} />
          <EvidenceRow label="Client config (local candidate)" item={evidence.config} />
          <EvidenceRow label="Server process" item={evidence.server_process} />
          <EvidenceRow label="Client process" item={evidence.client_process} />
          <EvidenceRow label="Tunnel established" item={evidence.tunnel} />
          <EvidenceRow label="PQ handshake evidence" item={evidence.pq_handshake} />
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 03 / DETECTED BINARIES & PROBES</span><span>{(data?.binaries||[]).length} candidate(s)</span></div>
        <div className="p-5 space-y-3">
          {(data?.binaries || []).map((b: any, i: number) => (<div key={i} className="border-b border-line/60 py-2 font-mono text-[12px] text-muted"><span className="text-paper">{b.name}</span> - {b.path} <span className="text-dim">({b.source})</span></div>))}
          {(data?.probes || []).map((p: any, i: number) => (<div key={`p-${i}`} className="border border-line/60 p-3 bg-bg"><div className="font-mono text-[11px] text-dim mb-1">PROBE: {p.path}</div><div className="font-mono text-[12px] text-muted">Runnable on this OS: <span className={p.runnable_on_this_os ? 'text-green' : 'text-amber'}>{String(!!p.runnable_on_this_os)}</span></div><div className="font-mono text-[12px] text-dim mt-1">Version: {p.version?.ok ? (p.version.stdout || '(ok, no stdout)') : (p.version?.stderr || 'not available')}</div></div>))}
          {!installed && <div className="text-[14px] text-muted leading-relaxed">No Dausos binary detected. Install official dausos-cli/dausos-server from Surfshark's repos. See docs/DAUSOS_SOURCE_REVIEW.md.</div>}
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 04 / CRYPTOGRAPHIC EVIDENCE</span><span>no inference</span></div>
        <div className="p-5 space-y-3 text-[14px] text-muted leading-relaxed">
          <div className="font-mono text-[12px]">Negotiation status: <span className={tone(pq.status || 'UNKNOWN')}>{pq.status || 'UNKNOWN'}</span></div>
          <div className="font-mono text-[12px]">Algorithm: <span className="text-paper">{pq.algorithm || 'UNKNOWN'}</span></div>
          <div className="border border-line bg-bg p-3 font-mono text-[12px] text-dim">{pq.evidence || 'No evidence.'}</div>
          <div className="text-[13px] text-dim">Configured PQ policy is not proof of a successful handshake. Only protocol-level handshake evidence can mark this VERIFIED.</div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 05 / CLIENT CONFIG VALIDATION (LOCAL ONLY)</span><span>structural check</span></div>
        <div className="p-5 space-y-4">
          <p className="text-[14px] text-muted leading-relaxed">Paste a Dausos client config JSON to validate its basic structure. <span className="text-paper">Nothing is stored or transmitted.</span></p>
          <textarea value={configText} onChange={e=>setConfigText(e.target.value)} placeholder='{"server_hostname":"127.0.0.1","server_port":10000,...}' className="w-full min-h-[120px] bg-bg border border-line p-3 font-mono text-[12px] text-paper" />
          <div className="flex gap-3"><button onClick={validateConfig} className="px-4 py-2 border border-greenmuted text-green font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2">Validate client config</button><button onClick={()=>{setConfigText(''); setValidation(null)}} className="px-4 py-2 border border-line text-muted font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2">Clear</button></div>
          <ValidationResult validation={validation} />
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 06 / SERVER CONFIG VALIDATION (LOCAL ONLY)</span><span>structural check</span></div>
        <div className="p-5 space-y-4">
          <p className="text-[14px] text-muted leading-relaxed">Paste a Dausos server options JSON for structural validation. <span className="text-paper">Nothing is stored or transmitted.</span></p>
          <textarea value={serverConfigText} onChange={e=>setServerConfigText(e.target.value)} placeholder='{"listen":":10000",...}' className="w-full min-h-[120px] bg-bg border border-line p-3 font-mono text-[12px] text-paper" />
          <div className="flex gap-3"><button onClick={validateServerConfig} className="px-4 py-2 border border-greenmuted text-green font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2">Validate server config</button><button onClick={()=>{setServerConfigText(''); setServerValidation(null)}} className="px-4 py-2 border border-line text-muted font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2">Clear</button></div>
          <ValidationResult validation={serverValidation} />
        </div>
      </section>
    </div>
  )
}

function Metric({label, value, sub, valueClass='text-paper'}:{label:string,value:string,sub:string,valueClass?:string}) {
  return (
    <div className="p-6 border-r border-b md:border-b-0 border-line last:border-r-0 bg-elev">
      <div className="label mb-4">{label}</div>
      <div className={`font-serif text-[28px] leading-none tracking-[-0.02em] ${valueClass}`}>{value}</div>
      <div className="mt-4 text-[14px] leading-relaxed text-muted">{sub}</div>
    </div>
  )
}
function EvidenceRow({label, item}:{label:string, item:any}){
  const status = item?.status || 'UNKNOWN'
  return (<div className="border-b border-line/50 pb-2"><div className="flex items-center justify-between gap-3 font-mono text-[12px]"><span className="text-muted">{label}</span><span className={tone(status)}>{status}</span></div><div className="text-[12px] text-dim mt-1">{item?.detail || 'No evidence.'}</div></div>)
}
function ValidationResult({validation}:{validation:any}){
  if (!validation) return null
  return (<div className={`border px-4 py-3 text-[13px] ${validation.ok ? 'border-greenmuted text-[#CFE0B8] bg-[#141a14]' : 'border-red/40 text-[#E7C2BA] bg-[#1d1716]'}`}><div className="font-mono text-[12px] mb-2">{validation.ok ? 'STRUCTURALLY OK (basic check)' : 'VALIDATION FAILED'}</div>{(validation.errors||[]).map((e:string,i:number)=><div key={i}>Error: {e}</div>)}{(validation.warnings||[]).map((w:string,i:number)=><div key={i}>Warning: {w}</div>)}{(validation.notes||[]).map((n:string,i:number)=><div key={i} className="text-muted mt-1">{n}</div>)}</div>)
}
function tone(status: string){
  const s = (status || '').toUpperCase()
  if (['VERIFIED','READY','CONNECTED','RUNNING','COMPLETE'].includes(s)) return 'text-green'
  if (['NOT_DETECTED','UNKNOWN','NOT_CONFIGURED','INSTALLED','CONFIGURATION_REQUIRED','DISCONNECTED','STOPPING','EXITED'].includes(s)) return 'text-amber'
  if (['ERROR','FAILED','UNSUPPORTED'].includes(s)) return 'text-red'
  return 'text-muted'
}
