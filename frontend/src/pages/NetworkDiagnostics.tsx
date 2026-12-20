import { useEffect, useState } from 'react'

export default function NetworkDiagnostics() {
  const [data, setData] = useState<any>(null)
  const [ip, setIp] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [ipLoading, setIpLoading] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    try { const r = await fetch('/api/diagnostics/network'); setData(await r.json()); setError('') }
    catch { setError('Backend not reachable.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  async function checkIp() {
    setIpLoading(true)
    try { const r = await fetch('/api/diagnostics/public-ip?explicit=true'); setIp(await r.json()) }
    catch { setIp({ ok:false, message:'Request failed' }) }
    finally { setIpLoading(false) }
  }

  const ifaces = data?.interfaces || []
  const routes = data?.default_routes || []
  const dns = data?.dns_servers || []

  return (
    <div className="space-y-8">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">04 / Network Diagnostics</span></p>
        <h1 className="font-serif text-[clamp(36px,5vw,72px)] leading-[0.95] tracking-[-0.03em] text-paper mb-4">Routes, DNS,<br /><span className="italic text-[#B9C7A8]">and visible signals.</span></h1>
        <p className="max-w-[760px] text-[17px] leading-[1.8] text-[#D6D4C9]">Read-only local network snapshot. Public IP lookup is explicit and makes an external request only when you click the button.</p>
      </section>
      <div className="flex gap-3 items-center">
        <button onClick={load} disabled={loading} className="px-4 py-2 border border-greenmuted text-green font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2 disabled:opacity-50">{loading?'Refreshing?':'Refresh'}</button>
        <button onClick={checkIp} disabled={ipLoading} className="px-4 py-2 border border-amber/60 text-amber font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2 disabled:opacity-50">{ipLoading?'Checking?':'Check public IP (explicit)'}</button>
      </div>
      {error && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{error}</div>}

      {ip && (
        <section className="panel">
          <div className="panel-top"><span>PUBLIC IP RESULT (EXTERNAL REQUEST)</span><span>{ip.ok ? 'ok' : 'error'}</span></div>
          <div className="p-5 font-mono text-[13px] text-muted space-y-1">
            {ip.ok ? (<>
              <div><span className="text-dim">public_ip:</span> <span className="text-paper">{ip.public_ip || 'unknown'}</span></div>
              <div><span className="text-dim">source:</span> {ip.source}</div>
              <div className="text-dim mt-2">{ip.note}</div>
            </>) : <div className="text-[#E7C2BA]">{ip.message || ip.error}</div>}
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="panel">
          <div className="panel-top"><span>FIG. 01 / DEFAULT ROUTES</span><span>{routes.length}</span></div>
          <div className="overflow-auto">
            <table><thead><tr className="border-b border-line"><th className="px-5 py-3">Destination</th><th className="px-5 py-3">Next hop</th><th className="px-5 py-3">Interface</th><th className="px-5 py-3">Metric</th></tr></thead>
            <tbody>
              {routes.map((r:any,i:number)=>(<tr key={i} className="border-b border-line/60"><td className="px-5 py-3 font-mono text-[12px] text-paper">{r.DestinationPrefix}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{r.NextHop}</td><td className="px-5 py-3 text-[13px] text-muted">{r.InterfaceAlias}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{r.RouteMetric}</td></tr>))}
              {routes.length===0 && <tr><td className="px-5 py-6 text-muted" colSpan={4}>No default routes found.</td></tr>}
            </tbody></table>
          </div>
        </div>
        <div className="panel">
          <div className="panel-top"><span>FIG. 02 / DNS SERVERS</span><span>{dns.length}</span></div>
          <div className="overflow-auto">
            <table><thead><tr className="border-b border-line"><th className="px-5 py-3">Interface</th><th className="px-5 py-3">Family</th><th className="px-5 py-3">Servers</th></tr></thead>
            <tbody>
              {dns.map((d:any,i:number)=>(<tr key={i} className="border-b border-line/60"><td className="px-5 py-3 text-[13px] text-paper">{d.InterfaceAlias}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{d.AddressFamily}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{(d.ServerAddresses||[]).join(', ') || '-'}</td></tr>))}
              {dns.length===0 && <tr><td className="px-5 py-6 text-muted" colSpan={3}>No DNS server info.</td></tr>}
            </tbody></table>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 03 / INTERFACES</span><span>{ifaces.length}</span></div>
        <div className="overflow-auto">
          <table><thead><tr className="border-b border-line"><th className="px-5 py-3">Name</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Description</th><th className="px-5 py-3">Link</th></tr></thead>
          <tbody>
            {ifaces.map((it:any,i:number)=>(<tr key={i} className="border-b border-line/60"><td className="px-5 py-3 font-mono text-[12px] text-paper">{it.name}</td><td className="px-5 py-3 font-mono text-[12px]">{it.status==='Up'?<span className="text-green">Up</span>:<span className="text-dim">{it.status||'-'}</span>}</td><td className="px-5 py-3 text-[13px] text-muted">{it.description||'-'}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{it.link_speed||'-'}</td></tr>))}
          </tbody></table>
        </div>
      </section>
    </div>
  )
}
