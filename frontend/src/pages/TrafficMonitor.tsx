import { useState } from 'react'

export default function TrafficMonitor() {
  const [file, setFile] = useState<File | null>(null)
  const [result, setResult] = useState<any>(null)
  const [err, setErr] = useState('')
  const [loading, setLoading] = useState(false)

  async function upload() {
    if (!file) return
    setLoading(true); setErr('')
    try {
      const fd = new FormData(); fd.append('file', file)
      const r = await fetch('/api/pcap/import', { method: 'POST', body: fd })
      const j = await r.json()
      if (!r.ok) throw new Error(j.detail || 'Import failed')
      setResult(j)
    } catch (e:any) { setErr(e.message) } finally { setLoading(false) }
  }

  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">03 / Traffic Monitor</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,78px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">Capture. Inspect.<br /><span className="italic text-[#B9C7A8]">Stay honest.</span></h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">Offline PCAP/PCAPNG analysis (metadata/protocol stats only). No payload decryption. Live capture is intentionally not auto-started.</p>
      </section>
      <div className="panel max-w-4xl">
        <div className="panel-top"><span>FIG. 01 / PCAP IMPORT</span><span className="text-amber">Authorized environments only</span></div>
        <div className="p-6 space-y-5">
          <p className="font-mono text-[12px] text-amber tracking-[0.04em]">NO DECRYPTION / METADATA & PROTOCOL STATS ONLY</p>
          <input type="file" accept=".pcap,.pcapng,.cap" onChange={e=>setFile(e.target.files?.[0]||null)} className="block text-sm p-3 w-full max-w-xl" />
          <button onClick={upload} disabled={!file||loading} className="btn-primary disabled:opacity-50">{loading?'Analyzing...':'Import & Analyze PCAP'}</button>
          {err && <div className="text-red font-mono text-[12px]">{err}</div>}
        </div>
      </div>
      {result && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <div className="panel"><div className="panel-top"><span>FIG. 02 / CAPTURE SUMMARY</span></div>
            <div className="p-5">{Object.entries(result).filter(([k])=>k!=='protocols').map(([k,v])=> (<div key={k} className="flex justify-between gap-4 border-b border-line/60 py-3 font-mono text-[13px]"><span className="text-dim">{k}</span><span className="text-paper text-right break-all">{String(v)}</span></div>))}</div>
          </div>
          <div className="panel"><div className="panel-top"><span>FIG. 03 / PROTOCOL COUNTS</span></div>
            <div className="p-5">{Object.entries(result.protocols || {}).map(([k,v])=> (<div key={k} className="flex justify-between gap-4 border-b border-line/60 py-3 font-mono text-[13px]"><span className="text-dim">{k}</span><span className="text-paper">{String(v)}</span></div>))}{(!result.protocols || Object.keys(result.protocols).length===0) && <div className="text-muted text-[14px]">No protocol breakdown available.</div>}</div>
          </div>
        </div>
      )}
    </div>
  )
}
