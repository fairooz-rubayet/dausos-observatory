import { useEffect, useState } from 'react'

export default function ProtocolExplorer() {
  const [spec, setSpec] = useState<any>(null)
  const [error, setError] = useState('')
  useEffect(() => { fetch('/api/protocol/spec').then(r => r.json()).then(setSpec).catch(() => setError('Backend not reachable. Start FastAPI on localhost:8000.')) }, [])

  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">02 / Protocol Explorer</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,78px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">
          How Dausos<br /><span className="italic text-[#B9C7A8]">actually works.</span>
        </h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">
          A spec-sourced view of Dausos v1.0. Each section is labeled to separate documented protocol behavior from implementation observations.
        </p>
      </section>

      {error && <div className="border border-red/40 bg-[#1d1716] text-[#E7C2BA] px-4 py-3 font-mono text-[12px]">{error}</div>}

      <section className="panel">
        <div className="panel-top"><span>FIG. 01 / PROTOCOL SUMMARY</span><span className="text-green">Spec-documented</span></div>
        <div className="p-6 md:p-8">
          <p className="text-[20px] leading-[1.85] text-[#D6D4C9] max-w-[980px]">{spec?.summary || 'Loading...'}</p>
          <p className="mt-5 font-mono text-[11px] tracking-[0.04em] text-dim">Source: {spec?.source}</p>
        </div>
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <Section n="FIG. 02" title="Control Plane" items={[['Transport', spec?.control_plane?.transport], ['Endpoints', (spec?.control_plane?.endpoints||[]).join(', ')], ['Server auth', spec?.control_plane?.auth], ['ALPN note', spec?.control_plane?.alpn_note]]} />
        <Section n="FIG. 03" title="Data Plane" items={[['Transport', spec?.data_plane?.transport], ['AEAD algorithms', (spec?.data_plane?.aead_algorithms||[]).join(' | ')], ['Nonce', spec?.data_plane?.nonce], ['AAD', (spec?.data_plane?.aad||[]).join(' / ')], ['Replay window', spec?.data_plane?.replay_window]]} />
        <Section n="FIG. 04" title="Key Exchange & Derivation" items={[['KEX', spec?.key_exchange?.kex], ['Session secret', spec?.key_exchange?.secret], ['KDF', spec?.key_exchange?.kdf], ['Confirmation', spec?.key_exchange?.confirmation]]} />
        <Section n="FIG. 05" title="Session Behavior" items={[['Model', spec?.session?.model], ['Rekey', spec?.session?.rekey], ['Roaming', spec?.session?.roaming], ['Keepalive', spec?.session?.keepalive]]} />
      </section>

      <section className="panel">
        <div className="panel-top"><span>FIG. 06 / CONNECTION & REKEY FLOW</span><span className="text-green">Simplified</span></div>
        <div className="p-6 md:p-8 space-y-5">
          {[
            ['1','Client generates ephemeral X25519 + ML-KEM-1024 keypairs; sends /connect (version, keys, credentials, algorithm, counts).'],
            ['2','Server validates, performs X25519 + ML-KEM encapsulation, derives session secret and direction/confirm/control keys.'],
            ['3','Server returns session params + server X25519 pubkey + ML-KEM ciphertext + confirmation_tag.'],
            ['4','Client derives the same secret, verifies confirmation_tag (MUST before install), then installs data-plane keys.'],
            ['5','Data plane: UDP datagrams = nonce || AEAD(ciphertext, AAD=direction) || tag; per-port flow hash; replay window.'],
            ['6','/rekey: new exchange using control_key auth; both sides install new keys at once; counters/window reset.'],
          ].map(([n,t]) => (
            <div key={n} className="flex gap-4 items-start border-b border-line/50 pb-5 last:border-b-0 last:pb-0">
              <div className="w-8 h-8 border border-amber/60 text-amber grid place-items-center font-mono text-[12px] shrink-0">{n}</div>
              <p className="text-[16px] leading-[1.8] text-[#D6D4C9]">{t}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border border-[#6A5A35] bg-[#1A1813] p-6">
        <p className="label text-amber mb-3">Research notes / limits</p>
        <ul className="space-y-2 text-[15px] text-[#D6D4C9] leading-relaxed list-disc pl-5">
          {(spec?.notes || []).map((n: string, i: number) => <li key={i}>{n}</li>)}
          <li>Displaying algorithm names does not verify post-quantum security or implementation correctness.</li>
        </ul>
      </section>
    </div>
  )
}

function Section({n,title,items}:{n:string,title:string,items:[string,any][]}) {
  return (
    <div className="panel">
      <div className="panel-top"><span>{n} / {title}</span><span className="text-green">Spec-documented</span></div>
      <div className="p-6 space-y-5">
        {items.map(([k,v]) => (
          <div key={k}>
            <div className="label mb-2">{k}</div>
            <div className="text-[16px] leading-[1.8] text-[#D6D4C9]">{v || <span className="text-dim">Loading...</span>}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
