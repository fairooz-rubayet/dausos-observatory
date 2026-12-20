import { useEffect, useState } from 'react'

export default function Overview() {
  const [vpn, setVpn] = useState<any>(null)
  const [assessment, setAssessment] = useState<any>(null)
  const [sys, setSys] = useState<any>(null)
  const [events, setEvents] = useState<any[]>([])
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
    } catch { setError('Backend not reachable. Start the QuantumGuard backend (localhost:8000).') }
  }
  useEffect(() => { load(); const id = setInterval(load, 10000); return () => clearInterval(id) }, [])

  const primary = vpn?.primary_detection
  const pq = assessment?.post_quantum
  const conn = assessment?.vpn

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
        <Metric label="Dausos client" value={assessment?.dausos_local?.client_installed ? 'DETECTED' : 'NOT DETECTED'} sub={`Local binaries: ${assessment?.dausos_local?.binaries_found ?? 0}`} valueClass={assessment?.dausos_local?.client_installed ? 'text-green' : 'text-muted'} />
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

      <section className="panel">
        <div className="panel-top"><span>FIG. 03 / RECENT SECURITY EVENTS</span><span>{events.length}</span></div>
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
