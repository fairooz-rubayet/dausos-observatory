import { useEffect, useState } from 'react'

export default function TunnelMonitor() {
  const [ifaces, setIfaces] = useState<any[]>([])
  const [err, setErr] = useState('')
  useEffect(()=>{ fetch('/api/interfaces').then(r=>r.json()).then(d=>setIfaces(d.interfaces||[])).catch(()=>setErr('Backend not reachable.')) },[])
  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">05 / Tunnel Monitor</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,78px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">Tunnel state,<br /><span className="italic text-[#B9C7A8]">read only.</span></h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">Read-only OS interface view. Dausos session integration is not active; no routing/firewall changes are performed.</p>
      </section>
      {err && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{err}</div>}
      <div className="grid grid-cols-1 md:grid-cols-3 border border-line">
        {[['Dausos tunnel','DISCONNECTED / NOT INTEGRATED','text-red'],['Control plane','No active session observed','text-paper'],['Actions','Read-only (no system changes)','text-muted']].map(([l,v,c]) => (
          <div key={l as string} className="p-6 border-r border-line last:border-r-0 bg-elev"><div className="label mb-3">{l}</div><div className={`font-mono text-[14px] ${c}`}>{v}</div></div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-top"><span>FIG. 01 / SYSTEM INTERFACES (REAL)</span><span>{ifaces.length} detected</span></div>
        <div className="overflow-auto"><table><thead><tr className="border-b border-line"><th className="px-5 py-3">Name</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">MTU</th><th className="px-5 py-3">Addresses</th></tr></thead>
          <tbody>{ifaces.map((it:any)=>(<tr key={it.name} className="border-b border-line/60 align-top"><td className="px-5 py-3 font-mono text-[13px] text-paper">{it.name}</td><td className="px-5 py-3 font-mono text-[12px]">{it.is_up?<span className="text-green">up</span>:<span className="text-dim">down</span>}</td><td className="px-5 py-3 font-mono text-[13px] text-muted">{it.mtu ?? '-'}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{(it.addresses||[]).map((a:any)=>a.address).join(', ')}</td></tr>))}</tbody></table></div>
      </div>
    </div>
  )
}
