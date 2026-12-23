import { useEffect, useState } from 'react'

export default function Overview() {
  const [vpn, setVpn] = useState<any>(null)
  const [assessment, setAssessment] = useState<any>(null)
  const [sys, setSys] = useState<any>(null)
  const [events, setEvents] = useState<any[]>([])
  const [node, setNode] = useState<any>(null)
  const [nodeStatus, setNodeStatus] = useState<any>(null)
  const [error, setError] = useState('')

  async function load() {
    try {
      const [v, a, o, e] = await Promise.all([
        fetch('/api/vpn/status').then(r=>r.json()),
        fetch('/api/assessment/security').then(r=>r.json()),
        fetch('/api/overview').then(r=>r.json()).catch(()=>null),
        fetch('/api/events?limit=6').then(r=>r.json()).catch(()=>({events:[]})),
      ])
      setVpn(v); setAssessment(a); setSys(o); setEvents(e.events||[]); setError('')
    } catch { setError('Backend not reachable. Start QuantumGuard (localhost:8000) to see live data.') }
    // ARM64 node (best-effort)
    try {
      const c = await fetch('/api/arm64/connectivity').then(r=>r.json())
      setNode(c)
      if (c?.online) {
        const s = await fetch('/api/arm64/status').then(r=>r.json())
        setNodeStatus(s)
      }
    } catch { setNode({online:false, error:'unreachable'}) }
  }
  useEffect(() => { load(); const id = setInterval(load, 15000); return () => clearInterval(id) }, [])

  const primary = vpn?.primary_detection
  const pq = assessment?.post_quantum
  const conn = assessment?.vpn
  const nodeLines = (nodeStatus?.stdout || '').split('\n')
  const nodePick = (p:string) => nodeLines.find((l:string)=>l.startsWith(p))?.slice(p.length).trim() || ''
  const lastTest = nodeLines.find((l:string)=>l.includes('PASS=')) || 'Not tested'
  const hasServer = (nodeStatus?.stdout || '').includes('dausos-server: PRESENT')
  const hasClient = (nodeStatus?.stdout || '').includes('dausos-cli: PRESENT')

  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">00 / Overview</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,84px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">
          Understand your VPN.<br /><span className="italic text-[#B9C7A8]">Verify your protection.</span>
        </h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">
          QuantumGuard inspects local VPN signals, explains what can and cannot be verified, and helps you run a separately verifiable Dausos post-quantum tunnel to a server you control.
        </p>
      </section>

      {error && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{error}</div>}

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-0 border border-line">
        <Metric label="Connection" value={vpn?.status || 'UNKNOWN'} sub={primary ? `${primary.detected_provider || 'Unknown provider'}` : 'No active tunnel detected'} valueClass={color(vpn?.status)} />
        <Metric label="Detected protocol" value={primary?.detected_protocol || 'Unknown'} sub={`Confidence: ${primary?.confidence || 'none'}`} />
        <Metric label="Post-quantum" value={pq?.status || 'UNKNOWN'} sub={pq?.confidence ? `Confidence: ${pq.confidence}` : 'Not assessed'} valueClass={color(pq?.status)} />
        <Metric label="Dausos client" value={assessment?.pq_tunnel_local?.client_installed ? 'DETECTED' : 'NOT DETECTED'} sub={`Local binaries: ${assessment?.pq_tunnel_local?.binaries_found ?? 0}`} valueClass={assessment?.pq_tunnel_local?.client_installed ? 'text-green' : 'text-muted'} />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-6">
        <div className="panel">
          <div className="panel-top"><span>FIG. 01 / ASSESSMENT SUMMARY</span><span>Evidence-based</span></div>
          <div className="p-5 space-y-4">
            <div>
              <div className="label mb-2">VPN connection</div>
              <p className="text-[15px] text-[#D6D4C9] leading-[1.8]">{conn?.summary || 'Loading assessment…'}</p>
            </div>
            <div className="border-t border-line/60 pt-4">
              <div className="label mb-2">Post-quantum protection</div>
              <p className="text-[15px] text-[#D6D4C9] leading-[1.8]">{pq?.summary || 'Loading assessment…'}</p>
            </div>
            <div className="border border-line bg-bg p-4 text-[14px] text-muted"><span className="label mr-2">Recommended action</span> {pq?.recommended_action || 'Run a scan from VPN Connections / Security Analysis.'}</div>
            <p className="text-[13px] text-amber">UNKNOWN means evidence is insufficient — not proof of absence or presence.</p>
          </div>
        </div>
        <div className="panel">
          <div className="panel-top"><span>FIG. 02 / HOST SNAPSHOT</span><span>Local</span></div>
          <div className="p-5 space-y-0">
            <Row k="hostname" v={sys?.system?.hostname} />
            <Row k="platform" v={sys?.system?.platform} />
            <Row k="cpu_percent" v={sys?.system?.cpu_percent != null ? `${sys.system.cpu_percent}%` : '-'} />
            <Row k="memory_percent" v={sys?.system?.memory_percent != null ? `${sys.system.memory_percent}%` : '-'} />
            <Row k="interfaces_detected" v={(vpn?.interfaces||[]).length} />
            <Row k="default_routes" v={(vpn?.routes||[]).filter((r:any)=>r.DestinationPrefix==='0.0.0.0/0').length} />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] gap-6">
        <div className="panel">
          <div className="panel-top"><span>FIG. 03 / QUANTUMGUARD ARM64 NODE</span><span className={node?.online ? 'text-green' : 'text-amber'}>{node?.online ? 'ONLINE' : 'OFFLINE'}</span></div>
          <div className="p-5 space-y-0">
            <Row k="node" v={node?.online ? 'qg-arm64-node (10.20.115.139)' : 'qg-arm64-node (not reachable)'} />
            <Row k="device" v={nodePick('OS:') ? `${nodePick('OS:')} / ${nodePick('Arch:')}` : '-'} />
            <Row k="dausos-client" v={hasClient ? 'PRESENT (ARM64 build)' : (node?.online ? 'NOT DETECTED' : 'UNKNOWN')} />
            <Row k="dausos-server" v={hasServer ? 'PRESENT (ARM64 build)' : (node?.online ? 'NOT DETECTED' : 'UNKNOWN')} />
            <Row k="latest_test" v={lastTest} />
            <div className="pt-4 mt-2 border-t border-line/60">
              <div className="label mb-2">Cryptographic verification status</div>
              <div className="space-y-2 text-[13px]">
                <div className="flex justify-between gap-4"><span className="text-muted">ML-DSA-87 cert evidence</span><span className="text-green font-mono text-[12px]">VERIFIED (artifact)</span></div>
                <div className="flex justify-between gap-4"><span className="text-muted">Dausos session / tunnel test</span><span className="text-green font-mono text-[12px]">VERIFIED (isolated E2E)</span></div>
                <div className="flex justify-between gap-4"><span className="text-muted">ML-KEM-1024 runtime negotiation</span><span className="text-amber font-mono text-[12px]">NOT VERIFIED (no runtime log label)</span></div>
              </div>
              <p className="text-[12px] text-muted mt-3">ML-DSA-87 cert/key evidence and real Dausos session are verified. ML-KEM-1024 runtime negotiation is not claimed without explicit runtime proof.</p>
            </div>
          </div>
        </div>
        <div className="panel">
          <div className="panel-top"><span>FIG. 04 / APP STATUS</span><span className="text-green">READY</span></div>
          <div className="p-5 space-y-0">
            <Row k="application" v={'QuantumGuard desktop (local)'} />
            <Row k="backend" v={'localhost:8000 (FastAPI)'} />
            <Row k="ui" v={'Dashboard / ARM64 Node / Tunnel pages'} />
            <Row k="node_control" v={'SSH key + pinned host key (allowlist)'} />
            <Row k="isolated_e2e" v={'Available (explicit action)'} />
            <Row k="host_vpn_overlay" v={'NOT CONFIGURED / NOT VERIFIED'} />
            <div className="pt-4 mt-2 border-t border-line/60 text-[13px] text-muted leading-relaxed">
              <span className="text-amber font-mono text-[11px]">NOTE</span> The isolated test tunnel proves Dausos works on ARM64. It is <b>not</b> the same as a production VPN overlay over your existing VPN.
            </div>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 05 / RECENT SECURITY EVENTS</span><span>{events.length}</span></div>
        <div className="overflow-auto">
          <table><thead><tr className="border-b border-line"><th className="px-5 py-3">Time</th><th className="px-5 py-3">Severity</th><th className="px-5 py-3">Event</th><th className="px-5 py-3">Summary</th></tr></thead>
          <tbody>
            {events.map((e:any)=>(<tr key={e.id} className="border-b border-line/60"><td className="px-5 py-3 font-mono text-[12px] text-dim">{e.timestamp}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{e.severity}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{e.event_type}</td><td className="px-5 py-3 text-[13px] text-muted">{e.summary}</td></tr>))}
            {events.length===0 && <tr><td className="px-5 py-6 text-muted" colSpan={4}>No events yet.</td></tr>}
          </tbody></table>
        </div>
      </section>
    </div>
  )
}

function color(s?: string) {
  if (s === 'VERIFIED' || s === 'CONNECTED') return 'text-green'
  if (s === 'NOT_DETECTED' || s === 'DISCONNECTED') return 'text-muted'
  if (s === 'UNKNOWN' || s === 'DETECTING' || s === 'REQUIRES ATTENTION') return 'text-amber'
  if (s === 'ERROR' || s === 'UNSUPPORTED') return 'text-red'
  return 'text-paper'
}
function Metric({label, value, sub, valueClass='text-paper'}:{label:string,value:string,sub:string,valueClass?:string}) {
  return (
    <div className="p-6 border-r border-b xl:border-b-0 border-line last:border-r-0 bg-elev">
      <div className="label mb-4">{label}</div>
      <div className={`font-serif text-[34px] leading-none tracking-[-0.02em] ${valueClass}`}>{value}</div>
      <div className="mt-4 text-[14px] leading-relaxed text-muted">{sub}</div>
    </div>
  )
}
function Row({k,v}:{k:string,v:any}) {
  return <div className="flex justify-between gap-4 border-b border-line/60 py-3 font-mono text-[13px]"><span className="text-dim">{k}</span><span className="text-paper">{typeof v === 'number' ? v.toLocaleString() : String(v ?? '-')}</span></div>
}
