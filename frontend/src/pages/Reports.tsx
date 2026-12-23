import { useState } from 'react'

export default function Reports() {
  const [title, setTitle] = useState('QuantumGuard Observatory Research Report')
  const [notes, setNotes] = useState('')
  const [result, setResult] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  async function exportReport() {
    setLoading(true)
    try {
      let overview = {}
      try { overview = await (await fetch('/api/overview')).json() } catch {}
      const r = await fetch('/api/reports/export', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({title, mode:'demo/live-mixed', overview, notes, protocol:{source:'Dausos spec v1.0'}, traffic:{note:'attach PCAP analysis manually if needed'}, benchmark:{note:'attach benchmark result manually if needed'}, security:{note:'attach security check result manually if needed'}})})
      setResult(await r.json())
    } finally { setLoading(false) }
  }

  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">08 / Research Reports</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,78px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">Export the<br /><span className="italic text-[#B9C7A8]">evidence.</span></h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">Export JSON/CSV/PDF report artifacts with environment metadata and honesty disclaimers.</p>
      </section>
      <div className="panel max-w-4xl">
        <div className="panel-top"><span>FIG. 01 / EXPORT</span><span className="text-green">Local file output</span></div>
        <div className="p-6 space-y-5">
          <label className="block"><span className="label block mb-2">Title</span><input value={title} onChange={e=>setTitle(e.target.value)} className="w-full px-3 py-3" /></label>
          <label className="block"><span className="label block mb-2">Notes</span><textarea value={notes} onChange={e=>setNotes(e.target.value)} className="w-full px-3 py-3 min-h-32" /></label>
          <button onClick={exportReport} disabled={loading} className="btn-primary disabled:opacity-50">{loading?'Exporting...':'Export report (JSON/CSV/PDF)'}</button>
        </div>
      </div>
      {result && (
        <div className="panel max-w-4xl"><div className="panel-top"><span>FIG. 02 / OUTPUT FILES</span><span className="text-green">Exported</span></div>
          <div className="p-6 font-mono text-[13px] space-y-3 text-[#D6D4C9]">
            <div><span className="text-dim">JSON: </span>{result.json}</div>
            <div><span className="text-dim">CSV: </span>{result.csv}</div>
            <div><span className="text-dim">PDF: </span>{result.pdf}</div>
          </div>
        </div>
      )}
    </div>
  )
}
