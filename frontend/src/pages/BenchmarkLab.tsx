import { useState } from 'react'

export default function BenchmarkLab() {
  const [host, setHost] = useState('1.1.1.1')
  const [mode, setMode] = useState('demo')
  const [count, setCount] = useState(4)
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)
  const [err, setErr] = useState('')

  async function run() {
    setLoading(true); setErr('')
    try {
      const r = await fetch('/api/benchmarks/run', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({name:'latency-probe', target_host:host, ping_count:count, mode, notes:'Controlled/authorized target only.'})})
      const j = await r.json(); if(!r.ok) throw new Error(j.detail||'error'); setResult(j)
    } catch(e:any){ setErr(e.message) } finally { setLoading(false) }
  }

  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">06 / Benchmark Laboratory</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,78px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">Measure,<br /><span className="italic text-[#B9C7A8]">don't guess.</span></h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">Controlled measurements only. Demo mode is labeled simulated. Live mode runs real ping only (no fabricated VPN comparisons).</p>
      </section>
      <div className="panel max-w-5xl">
        <div className="panel-top"><span>FIG. 01 / BENCHMARK CONFIGURATION</span><span className="text-amber">Authorized targets only</span></div>
        <div className="p-6 grid grid-cols-1 md:grid-cols-4 gap-5">
          <label className="text-[13px]"><span className="label block mb-2">Mode</span>
            <select value={mode} onChange={e=>setMode(e.target.value)} className="w-full px-3 py-3"><option value="demo">demo (simulated)</option><option value="live">live (real ping)</option></select>
          </label>
          <label className="text-[13px] md:col-span-2"><span className="label block mb-2">Target host (authorized)</span>
            <input value={host} onChange={e=>setHost(e.target.value)} className="w-full px-3 py-3" />
          </label>
          <label className="text-[13px]"><span className="label block mb-2">Ping count</span>
            <input type="number" min={1} max={20} value={count} onChange={e=>setCount(Number(e.target.value))} className="w-full px-3 py-3" />
          </label>
          <div className="md:col-span-4 flex flex-wrap items-center gap-4 pt-2">
            <button onClick={run} disabled={loading} className="btn-primary disabled:opacity-50">{loading?'Running...':'Run benchmark'}</button>
            <span className="font-mono text-[11px] text-dim uppercase tracking-[0.06em]">No public infrastructure attacks. No fabricated results.</span>
          </div>
          {err && <div className="md:col-span-4 text-red font-mono text-[12px]">{err}</div>}
        </div>
      </div>
      {result && (
        <div className="panel">
          <div className="panel-top"><span>FIG. 02 / RESULT</span><span className={result.simulated ? 'text-amber' : 'text-green'}>{result.simulated ? 'Simulated' : 'Real measurement'}</span></div>
          <div className="p-6"><pre className="font-mono text-[12px] text-[#D6D4C9] whitespace-pre-wrap overflow-auto leading-[1.8]">{JSON.stringify(result, null, 2)}</pre></div>
        </div>
      )}
    </div>
  )
}
