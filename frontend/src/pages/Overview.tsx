import { useEffect, useState } from 'react'
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

type OverviewData = any

export default function Overview() {
  const [data, setData] = useState<OverviewData | null>(null)
  const [ifaces, setIfaces] = useState<any[]>([])
  const [history, setHistory] = useState<any[]>([])
  const [error, setError] = useState<string>('')

  async function load() {
    try {
      const [o, i] = await Promise.all([
        fetch('/api/overview').then(r => r.json()),
        fetch('/api/interfaces').then(r => r.json()).catch(() => ({interfaces: []}))
      ])
      setData(o)
      setIfaces(i.interfaces || [])
      setHistory(h => [...h.slice(-30), { t: new Date().toLocaleTimeString(), cpu: o.system?.cpu_percent ?? 0, mem: o.system?.memory_percent ?? 0 }])
      setError('')
    } catch (e: any) {
      setError('Backend not reachable. Start FastAPI on localhost:8000.')
    }
  }
  useEffect(() => { load(); const id = setInterval(load, 3000); return () => clearInterval(id) }, [])

  const s = data?.system || {}
  const n = data?.network || {}
  const t = data?.tunnel || {}

  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">01 / Overview</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,84px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">
          Network security<br /><span className="italic text-[#B9C7A8]">research dashboard.</span>
        </h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">
          Real local host metrics and interface visibility. Tunnel and session telemetry appear only when a Dausos integration is connected in an authorized test environment.
        </p>
      </section>

      {error && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{error}</div>}

      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-0 border border-line">
        <Metric label="Tunnel status" value={t.status || 'unknown'} sub={t.detail || 'No integration active'} valueClass={t.status === 'connected' ? 'text-green' : 'text-red'} />
        <Metric label="CPU usage" value={`${s.cpu_percent ?? '-'}%`} sub={s.platform || 'Local host'} />
        <Metric label="Memory usage" value={`${s.memory_percent ?? '-'}%`} sub={`${s.memory_used_mb ?? '-'} / ${s.memory_total_mb ?? '-'} MB`} />
        <Metric label="Packets captured" value={String(data?.capture?.packets_captured ?? 0)} sub="Capture inactive / demo default" valueClass="text-amber" />
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,0.8fr)] gap-6">
        <div className="panel">
          <div className="panel-top"><span>FIG. 01 / HOST METRICS (REAL)</span><span>Poll 3s</span></div>
          <div className="p-5 h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={history}>
                <XAxis dataKey="t" hide />
                <YAxis domain={[0, 100]} stroke="#777D78" fontSize={11} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{background:'#171B18', border:'1px solid rgba(232,228,216,0.14)', color:'#E8E4D8', fontFamily:'IBM Plex Mono'}} />
                <Area type="monotone" dataKey="cpu" stroke="#D6A45C" fill="#D6A45C22" name="CPU %" />
                <Area type="monotone" dataKey="mem" stroke="#A8C686" fill="#A8C68622" name="Mem %" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="panel">
          <div className="panel-top"><span>FIG. 02 / NETWORK COUNTERS</span><span>Host OS</span></div>
          <div className="p-5 space-y-0">
            <Row k="bytes_sent" v={n.bytes_sent} />
            <Row k="bytes_recv" v={n.bytes_recv} />
            <Row k="packets_sent" v={n.packets_sent} />
            <Row k="packets_recv" v={n.packets_recv} />
            <p className="text-[13px] text-muted mt-5 leading-relaxed">Host-wide OS counters from psutil. Not Dausos-decrypted traffic.</p>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 03 / INTERFACES (REAL)</span><span>{ifaces.length} detected</span></div>
        <div className="overflow-auto">
          <table>
            <thead><tr className="border-b border-line"><th className="px-5 py-3">Name</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">MTU</th><th className="px-5 py-3">Addresses</th></tr></thead>
            <tbody>
              {ifaces.map((it: any) => (
                <tr key={it.name} className="border-b border-line/60 align-top">
                  <td className="px-5 py-3 font-mono text-[13px] text-paper">{it.name}</td>
                  <td className="px-5 py-3 font-mono text-[12px]">{it.is_up ? <span className="text-green">up</span> : <span className="text-dim">down</span>}</td>
                  <td className="px-5 py-3 font-mono text-[13px] text-muted">{it.mtu ?? '-'}</td>
                  <td className="px-5 py-3 font-mono text-[12px] text-muted">{(it.addresses||[]).map((a:any)=>a.address).filter(Boolean).slice(0,4).join(', ')}</td>
                </tr>
              ))}
              {ifaces.length === 0 && <tr><td className="px-5 py-6 text-muted" colSpan={4}>No interface data (backend unavailable).</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

function Metric({label, value, sub, valueClass='text-paper'}:{label:string,value:string,sub:string,valueClass?:string}) {
  return (
    <div className="p-6 border-r border-b xl:border-b-0 border-line last:border-r-0 bg-elev">
      <div className="label mb-4">{label}</div>
      <div className={`font-serif text-[40px] leading-none tracking-[-0.02em] ${valueClass}`}>{value}</div>
      <div className="mt-4 text-[14px] leading-relaxed text-muted">{sub}</div>
    </div>
  )
}
function Row({k,v}:{k:string,v:any}) {
  return <div className="flex justify-between gap-4 border-b border-line/60 py-3 font-mono text-[13px]"><span className="text-dim">{k}</span><span className="text-paper">{typeof v === 'number' ? v.toLocaleString() : String(v ?? '-')}</span></div>
}
