import { useEffect, useState } from 'react'

export default function SecurityAnalysis() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    try { const r = await fetch('/api/assessment/security'); setData(await r.json()); setError('') }
    catch { setError('Backend not reachable.') }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])

  const pq = data?.post_quantum
  const conn = data?.vpn

  return (
    <div className="space-y-8">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">02 / Security Analysis</span></p>
        <h1 className="font-serif text-[clamp(36px,5vw,72px)] leading-[0.95] tracking-[-0.03em] text-paper mb-4">Evidence-based<br /><span className="italic text-[#B9C7A8]">post-quantum assessment.</span></h1>
        <p className="max-w-[760px] text-[17px] leading-[1.8] text-[#D6D4C9]">QuantumGuard distinguishes <span className="text-paper">configured</span>, <span className="text-paper">supported</span>, and <span className="text-paper">actually negotiated</span> cryptography. When negotiation evidence is unavailable, the status is <span className="text-amber">UNKNOWN</span> — not a claim of safety or insecurity.</p>
      </section>

      <div className="flex gap-3 items-center">
        <button onClick={load} disabled={loading} className="px-4 py-2 border border-greenmuted text-green font-mono text-[12px] tracking-[0.08em] uppercase hover:bg-elev2 disabled:opacity-50">{loading ? 'Analyzing…' : 'Run analysis'}</button>
        {data && <span className="font-mono text-[11px] text-dim">Assessment is local/read-only</span>}
      </div>
      {error && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{error}</div>}

      <section className="grid grid-cols-1 md:grid-cols-2 gap-0 border border-line">
        <Metric label="VPN connection" value={conn?.status || 'UNKNOWN'} sub={conn?.summary || 'No assessment yet.'} valueClass={statusColor(conn?.status)} />
        <Metric label="Post-quantum protection" value={pq?.status || 'UNKNOWN'} sub={`Confidence: ${pq?.confidence || 'none'}`} valueClass={statusColor(pq?.status)} />
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 01 / PQ ASSESSMENT</span><span>{pq?.status || '-'}</span></div>
        <div className="p-5 space-y-4">
          <p className="text-[16px] leading-[1.8] text-[#D6D4C9]">{pq?.summary || 'Run analysis to see results.'}</p>
          {pq?.recommended_action && <div className="border border-line bg-bg p-4 text-[14px] text-muted"><span className="label mr-2">Recommended action</span> {pq.recommended_action}</div>}
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="panel">
          <div className="panel-top"><span>FIG. 02 / EVIDENCE</span><span>{(pq?.evidence||[]).length} items</span></div>
          <div className="p-5 space-y-3">
            {(pq?.evidence || []).map((e: any, i: number) => (
              <div key={i} className="border-b border-line/60 pb-3">
                <div className="font-mono text-[11px] text-dim uppercase tracking-[0.08em]">{e.source} · confidence {e.confidence}</div>
                <div className="text-[14px] text-muted mt-1 leading-relaxed">{e.observation}</div>
                <div className="text-[12px] text-dim mt-1">Supports: {e.supports}</div>
              </div>
            ))}
            {!pq && <div className="text-muted text-[14px]">No evidence yet.</div>}
          </div>
        </div>
        <div className="panel">
          <div className="panel-top"><span>FIG. 03 / WHAT WAS / WASN'T CHECKED</span><span>Transparency</span></div>
          <div className="p-5 space-y-4 text-[14px] text-muted leading-relaxed">
            <div><div className="label mb-2">Checked</div><ul className="list-disc pl-5 space-y-1">{(pq?.checked||[]).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul></div>
            <div><div className="label mb-2">Not available</div><ul className="list-disc pl-5 space-y-1">{(pq?.not_available||[]).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul></div>
            <div><div className="label mb-2">Assumptions</div><ul className="list-disc pl-5 space-y-1">{(pq?.assumptions||[]).map((x:string,i:number)=><li key={i}>{x}</li>)}</ul></div>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 04 / LIMITATIONS</span><span>Read carefully</span></div>
        <div className="p-5 text-[14px] text-muted leading-relaxed space-y-2">
          {(pq?.limitations || ["Run analysis to see limitations."]).map((l: string, i: number) => <p key={i}>• {l}</p>)}
          <p className="text-amber mt-3">QuantumGuard does not modify third-party VPN server handshakes. A separate Dausos tunnel is a separate tunnel.</p>
        </div>
      </section>
    </div>
  )
}

function statusColor(s?: string) {
  if (s === 'VERIFIED' || s === 'CONNECTED') return 'text-green'
  if (s === 'NOT_DETECTED' || s === 'DISCONNECTED') return 'text-muted'
  if (s === 'UNKNOWN' || s === 'DETECTING' || s === 'REQUIRES ATTENTION') return 'text-amber'
  if (s === 'ERROR' || s === 'UNSUPPORTED') return 'text-red'
  return 'text-paper'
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
