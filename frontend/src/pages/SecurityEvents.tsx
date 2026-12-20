import { useEffect, useState } from 'react'

export default function SecurityEvents() {
  const [events, setEvents] = useState<any[]>([])
  const [error, setError] = useState('')
  async function load() {
    try { const r = await fetch('/api/events?limit=200'); const j = await r.json(); setEvents(j.events || []); setError('') }
    catch { setError('Backend not reachable.') }
  }
  useEffect(() => { load() }, [])
  return (
    <div className="space-y-8">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">05 / Security Events</span></p>
        <h1 className="font-serif text-[clamp(36px,5vw,72px)] leading-[0.95] tracking-[-0.03em] text-paper mb-4">Local event log<br /><span className="italic text-[#B9C7A8]">(no secrets).</span></h1>
        <p className="max-w-[760px] text-[17px] leading-[1.8] text-[#D6D4C9]">Append-only local event history for detection, assessment, and integration actions. Sensitive fields are redacted.</p>
      </section>
      <div className="flex gap-3"><button onClick={load} className="px-4 py-2 border border-greenmuted text-green font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2">Refresh</button></div>
      {error && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{error}</div>}
      <section className="panel">
        <div className="panel-top"><span>FIG. 01 / EVENTS</span><span>{events.length} shown</span></div>
        <div className="overflow-auto">
          <table><thead><tr className="border-b border-line"><th className="px-5 py-3">Time</th><th className="px-5 py-3">Severity</th><th className="px-5 py-3">Type</th><th className="px-5 py-3">Summary</th></tr></thead>
          <tbody>
            {events.map((e:any)=>(<tr key={e.id} className="border-b border-line/60 align-top"><td className="px-5 py-3 font-mono text-[12px] text-dim">{e.timestamp}</td><td className={`px-5 py-3 font-mono text-[12px] ${e.severity==='warning'?'text-amber':e.severity==='error'?'text-red':'text-muted'}`}>{e.severity}</td><td className="px-5 py-3 font-mono text-[12px] text-muted">{e.event_type}</td><td className="px-5 py-3 text-[13px] text-muted">{e.summary}</td></tr>))}
            {events.length===0 && <tr><td className="px-5 py-6 text-muted" colSpan={4}>No events yet. Run a scan or assessment.</td></tr>}
          </tbody></table>
        </div>
      </section>
    </div>
  )
}
