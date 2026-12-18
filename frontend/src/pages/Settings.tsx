import { useEffect, useState } from 'react'

export default function Settings() {
  const [s, setS] = useState<any>(null)
  useEffect(()=>{ fetch('/api/settings').then(r=>r.json()).then(setS).catch(()=>{}) },[])
  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">09 / Settings</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,78px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">Safe defaults,<br /><span className="italic text-[#B9C7A8]">by design.</span></h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">Demo mode on, live capture off. No system-changing actions without explicit confirmation.</p>
      </section>
      <div className="panel max-w-4xl">
        <div className="panel-top"><span>FIG. 01 / CURRENT CONFIGURATION</span><span className="text-green">Read only</span></div>
        <div className="p-6"><pre className="font-mono text-[12px] text-[#D6D4C9] whitespace-pre-wrap leading-[1.8]">{JSON.stringify(s, null, 2)}</pre></div>
      </div>
      <div className="panel max-w-4xl">
        <div className="panel-top"><span>FIG. 02 / PROJECT IDENTITY</span></div>
        <div className="p-6 space-y-4 text-[16px] text-[#D6D4C9] leading-[1.8]">
          <p><span className="label inline-block w-32">Project</span> DAUSOS OBSERVATORY (independent, not official Surfshark).</p>
          <p><span className="label inline-block w-32">Data dir</span> <span className="font-mono text-[13px]">{s?.data_dir}</span></p>
          <p><span className="label inline-block w-32">Attribution</span> Dausos Protocol Specification by Surfshark (Netflow UAB), CC-BY-4.0.</p>
          <p><span className="label inline-block w-32">Trademarks</span> “Dausos” and Dausos logo are trademarks of Surfshark Holding B.V.</p>
        </div>
      </div>
    </div>
  )
}
