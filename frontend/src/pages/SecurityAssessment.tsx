import { useState } from 'react'

export default function SecurityAssessment() {
  const [mode, setMode] = useState('demo')
  const [authorized, setAuthorized] = useState(false)
  const [certPath, setCertPath] = useState('')
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  async function run() {
    setLoading(true)
    try { const r = await fetch('/api/security/checks/run', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({mode, authorized, cert_path: certPath || null})}); setResult(await r.json()) } finally { setLoading(false) }
  }

  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">07 / Security Assessment</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,78px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">Defensive checks,<br /><span className="italic text-[#B9C7A8]">controlled scope.</span></h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">Defensive, local checks for authorized test environments. No public infrastructure attacks.</p>
      </section>
      <div className="panel max-w-5xl">
        <div className="panel-top"><span>FIG. 01 / CHECK CONFIGURATION</span><span className="text-amber">Authorized only</span></div>
        <div className="p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <label className="text-[13px]"><span className="label block mb-2">Mode</span><select value={mode} onChange={e=>setMode(e.target.value)} className="w-full px-3 py-3"><option value="demo">demo</option><option value="live">live</option></select></label>
            <label className="text-[13px] md:col-span-2"><span className="label block mb-2">Local cert path (optional, SHA-256 fingerprint)</span><input value={certPath} onChange={e=>setCertPath(e.target.value)} className="w-full px-3 py-3" placeholder="C:\path\to\surfshark-ml-dsa-root.pem" /></label>
          </div>
          <label className="text-[14px] flex items-center gap-3 text-[#D6D4C9]"><input type="checkbox" checked={authorized} onChange={e=>setAuthorized(e.target.checked)} /> I confirm I am using an owned/authorized test environment.</label>
          <button onClick={run} disabled={loading} className="btn-primary disabled:opacity-50">{loading?'Running...':'Run defensive checks'}</button>
        </div>
      </div>
      {result && (
        <div className="panel">
          <div className="panel-top"><span>FIG. 02 / FINDINGS</span><span className={result.simulated ? 'text-amber' : 'text-green'}>{result.simulated ? 'Simulated' : 'Observed'}</span></div>
          <div className="p-6 space-y-4">
            {(result.findings||[]).map((f:any,i:number)=>(
              <div key={i} className="border border-line p-4 bg-bg/30">
                <div className="flex flex-wrap items-center gap-3 mb-2">
                  <span className="font-mono text-[10px] tracking-[0.1em] uppercase text-dim">{f.category}</span>
                  <span className="text-paper">{f.title}</span>
                  <span className="font-mono text-[10px] text-muted">[{f.severity}/{f.status}]</span>
                </div>
                <pre className="font-mono text-[12px] text-[#D6D4C9] whitespace-pre-wrap leading-[1.7]">{typeof f.evidence==='string'?f.evidence:JSON.stringify(f.evidence,null,2)}</pre>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
