import { useEffect, useState } from 'react'

export default function VpnConnections() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    try {
      const r = await fetch('/api/vpn/status')
      const j = await r.json()
      setData(j); setError('')
    } catch (e: any) {
      setError('Backend not reachable. Start the QuantumGuard backend on localhost:8000.')
    } finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const primary = data?.primary_detection
  const tunnels = data?.detected_tunnels || []
  const procs = data?.vpn_processes || []
  const winVpns = data?.windows_vpn_connections || []

  return (
    <div className="space-y-8">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">01 / VPN Connections</span></p>
        <h1 className="font-serif text-[clamp(36px,5vw,72px)] leading-[0.95] tracking-[-0.03em] text-paper mb-4">Detected tunnels<br /><span className="italic text-[#B9C7A8]">& evidence.</span></h1>
        <p className="max-w-[760px] text-[17px] leading-[1.8] text-[#D6D4C9]">Read-only local inspection of network adapters, routes, DNS, and known VPN processes. Provider identification is heuristic and reported with confidence. No credentials are accessed.</p>
      </section>

      <div className="flex gap-3 items-center">
        <button onClick={load} disabled={loading} className="px-4 py-2 border border-greenmuted text-green font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2 disabled:opacity-50">{loading ? 'Scanning…' : 'Refresh scan'}</button>
        {data && <span className="font-mono text-[11px] text-dim">Last scan: {data.timestamp}</span>}
      </div>
      {error && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{error}</div>}

      <section className="grid grid-cols-1 md:grid-cols-3 gap-0 border border-line">
        <Metric label="Overall status" value={data?.status || 'UNKNOWN'} sub={primary ? `Primary: ${primary.detected_provider || 'Unknown'}` : 'No primary tunnel detected'} valueClass={data?.status === 'CONNECTED' ? 'text-green' : data?.status === 'DETECTING' ? 'text-amber' : 'text-muted'} />
        <Metric label="Detected provider" value={primary?.detected_provider || 'Not detected'} sub={`Confidence: ${primary?.confidence || 'none'}`} />
        <Metric label="Protocol (hint)" value={primary?.detected_protocol || 'Unknown'} sub="Heuristic / not a negotiated-handshake proof" />
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 01 / DETECTED TUNNEL CANDIDATES</span><span>{tunnels.length} found</span></div>
        <div className="overflow-auto">
          <table>
            <thead><tr className="border-b border-line"><th className="px-5 py-3">Interface</th><th className="px-5 py-3">Provider (hint)</th><th className="px-5 py-3">Protocol (hint)</th><th className="px-5 py-3">Confidence</th><th className="px-5 py-3">Evidence</th></tr></thead>
            <tbody>
              {tunnels.map((t: any, i: number) => (
                <tr key={i} className="border-b border-line/60 align-top">
                  <td className="px-5 py-3 font-mono text-[13px] text-paper">{t.interface?.name || '-'}<div className="text-dim text-[11px]">{t.interface?.description}</div></td>
                  <td className="px-5 py-3 text-[13px] text-muted">{t.detected_provider || 'Unknown'}</td>
                  <td className="px-5 py-3 text-[13px] text-muted">{t.detected_protocol || 'Unknown'}</td>
                  <td className="px-5 py-3 font-mono text-[12px]"><span className={t.confidence==='high'?'text-green':t.confidence==='medium'?'text-amber':'text-dim'}>{t.confidence}</span></td>
                  <td className="px-5 py-3 text-[12px] text-muted">{(t.evidence||[]).map((e:any)=>e.detail).join(' | ') || '-'}</td>
                </tr>
              ))}
              {tunnels.length === 0 && <tr><td className="px-5 py-6 text-muted" colSpan={5}>No tunnel-like interfaces detected. If a VPN is connected, it may use an unrecognized adapter name.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="panel">
          <div className="panel-top"><span>FIG. 02 / VPN PROCESSES (HEURISTIC)</span><span>{procs.length}</span></div>
          <div className="p-5 space-y-2">
            {procs.map((p: any, i: number) => <div key={i} className="border-b border-line/60 py-2 font-mono text-[12px] text-muted"><span className="text-paper">{p.process_name}</span> <span className="text-dim">(pid {p.pid})</span> — {p.provider_hint} <span className="text-dim">[{p.protocol_hint}]</span></div>)}
            {procs.length === 0 && <div className="text-muted text-[14px]">No known VPN processes detected.</div>}
          </div>
        </div>
        <div className="panel">
          <div className="panel-top"><span>FIG. 03 / WINDOWS VPN CONNECTIONS</span><span>{winVpns.length}</span></div>
          <div className="p-5 space-y-2">
            {winVpns.map((v: any, i: number) => <div key={i} className="border-b border-line/60 py-2 font-mono text-[12px] text-muted"><span className="text-paper">{v.Name}</span> — {v.ConnectionStatus || 'unknown'} <span className="text-dim">({v.TunnelType || 'n/a'})</span></div>)}
            {winVpns.length === 0 && <div className="text-muted text-[14px]">No Windows built-in VPN connections reported.</div>}
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 04 / LIMITATIONS</span><span>Honesty notice</span></div>
        <div className="p-5 text-[14px] text-muted leading-relaxed space-y-2">
          {(data?.limitations || []).map((l: string, i: number) => <p key={i}>• {l}</p>)}
          {!data && <p>Scan to see limitations.</p>}
        </div>
      </section>
    </div>
  )
}

function Metric({label, value, sub, valueClass='text-paper'}:{label:string,value:string,sub:string,valueClass?:string}) {
  return (
    <div className="p-6 border-r border-b md:border-b-0 border-line last:border-r-0 bg-elev">
      <div className="label mb-4">{label}</div>
      <div className={`font-serif text-[34px] leading-none tracking-[-0.02em] ${valueClass}`}>{value}</div>
      <div className="mt-4 text-[14px] leading-relaxed text-muted">{sub}</div>
    </div>
  )
}
