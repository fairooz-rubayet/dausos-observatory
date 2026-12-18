export default function CryptoExplorer() {
  const algs = [
    {name:'ML-KEM-1024', role:'Post-quantum KEM (key encapsulation) used with X25519 for hybrid exchange.', spec:'FIPS 203 / Dausos spec §4'},
    {name:'X25519', role:'Classical ECDH component in hybrid exchange.', spec:'RFC 7748 / §4'},
    {name:'ML-DSA-87', role:'Post-quantum signatures for server TLS certificate chain.', spec:'FIPS 204 / §3.3'},
    {name:'TLS 1.3 + SecP384r1MLKEM1024', role:'Control-plane transport protection (hybrid key share).', spec:'RFC 8446 / draft-ietf-tls-ecdhe-mlkem / §3.1'},
    {name:'SHAKE256', role:'Transcript-bound session secret derivation.', spec:'FIPS 202 / §4.3'},
    {name:'HKDF-SHA256', role:'Derives direction, confirm, and control keys.', spec:'RFC 5869 / §4.4'},
    {name:'AEGIS-256X2 / ChaCha20-Poly1305 / AES-256-GCM', role:'Data-plane AEAD options (session-selected).', spec:'§5.1'},
  ]
  return (
    <div className="space-y-10">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">04 / Cryptography</span></p>
        <h1 className="font-serif text-[clamp(42px,6vw,78px)] leading-[0.95] tracking-[-0.03em] text-paper mb-5">The crypto,<br /><span className="italic text-[#B9C7A8]">as documented.</span></h1>
        <p className="max-w-[760px] text-[19px] leading-[1.8] text-[#D6D4C9]">Spec-sourced explanation of Dausos cryptographic mechanisms. This is documentation/visualization, not a security proof.</p>
      </section>
      <div className="border border-[#6A5A35] bg-[#1A1813] p-6 text-[15px] text-[#D6D4C9] leading-relaxed"><span className="font-mono text-[11px] text-amber tracking-[0.08em] uppercase mr-3">Important</span>Displaying algorithm names or diagrams does not verify post-quantum security or implementation correctness. Claims here are limited to what the Dausos spec/source documents.</div>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {algs.map((a,i) => (
          <div key={a.name} className="panel">
            <div className="panel-top"><span>FIG. {String(i+1).padStart(2,'0')} / {a.name}</span><span className="text-green">Spec-documented</span></div>
            <div className="p-6">
              <h2 className="font-mono text-[15px] text-paper mb-3">{a.name}</h2>
              <p className="text-[16px] leading-[1.8] text-[#D6D4C9]">{a.role}</p>
              <p className="mt-4 font-mono text-[11px] text-dim tracking-[0.03em]">{a.spec}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="panel">
        <div className="panel-top"><span>FIG. 08 / HYBRID KEY EXCHANGE (SIMPLIFIED)</span><span className="text-green">Spec-documented</span></div>
        <div className="p-6 md:p-8 space-y-4 font-mono text-[13px] text-[#D6D4C9] leading-[1.9]">
          <p><span className="text-amber mr-2">1.</span>Client generates ephemeral X25519 keypair + ML-KEM-1024 keypair.</p>
          <p><span className="text-amber mr-2">2.</span>Server computes X25519 shared secret and ML-KEM encapsulation (ciphertext + shared secret).</p>
          <p><span className="text-amber mr-2">3.</span>Both sides derive <span className="text-paper">secret = SHAKE256(length-prefixed transcript fields, 32 bytes)</span>.</p>
          <p><span className="text-amber mr-2">4.</span>HKDF-SHA256 derives per-direction data keys + confirmation key + control key (bound to algorithm name).</p>
          <p><span className="text-amber mr-2">5.</span>Client verifies server confirmation tag before installing keys; control key authenticates rekey/disconnect.</p>
        </div>
      </div>
    </div>
  )
}
