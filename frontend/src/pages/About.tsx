export default function About() {
  return (
    <div className="space-y-8">
      <section>
        <p className="eyebrow mb-5"><span className="eyebrow-text">08 / About & Documentation</span></p>
        <h1 className="font-serif text-[clamp(36px,5vw,72px)] leading-[0.95] tracking-[-0.03em] text-paper mb-4">QuantumGuard<br /><span className="italic text-[#B9C7A8]">honest by design.</span></h1>
        <p className="max-w-[760px] text-[17px] leading-[1.8] text-[#D6D4C9]">An independent, open-source VPN security analysis and post-quantum tunnel management platform. It helps you understand what is <span className="text-paper">known</span>, <span className="text-paper">unknown</span>, and <span className="text-paper">verifiable</span> about your VPN connection.</p>
      </section>
      <section className="panel">
        <div className="panel-top"><span>WHAT IT DOES</span><span>Scope</span></div>
        <div className="p-5 text-[14px] text-muted leading-relaxed space-y-2">
          <p>? Detects active VPN/tunnel interfaces, routes, DNS, and known VPN processes (read-only, local).</p>
          <p>? Provides an evidence-based post-quantum assessment with statuses: VERIFIED / NOT DETECTED / UNKNOWN.</p>
          <p>? Detects official Dausos client presence and validates config structure locally (no upload, no secrets stored).</p>
          <p>? Shows network diagnostics and a local security event log.</p>
        </div>
      </section>
      <section className="panel">
        <div className="panel-top"><span>WHAT IT DOES NOT DO</span><span>Limits</span></div>
        <div className="p-5 text-[14px] text-muted leading-relaxed space-y-2">
          <p>? Does not modify a third-party VPN provider's server-side cryptography or handshake.</p>
          <p>? Does not claim a VPN is "quantum-proof" or "unhackable".</p>
          <p>? Does not collect VPN credentials, private keys, browsing/DNS history, or telemetry by default.</p>
          <p>? Does not fake Dausos connectivity or tunnel status.</p>
          <p>? Does not silently change routes/DNS/firewall settings.</p>
        </div>
      </section>
      <section className="panel">
        <div className="panel-top"><span>DAUSOS & ATTRIBUTION</span><span>Independent</span></div>
        <div className="p-5 text-[14px] text-muted leading-relaxed space-y-2">
          <p>Dausos is a VPN protocol designed by Surfshark. "Dausos" is a trademark of Surfshark Holding B.V. QuantumGuard is an independent community project and is <span className="text-paper">not affiliated with or endorsed by Surfshark</span>.</p>
          <p>Official Dausos sources: github.com/surfshark/dausos (spec, CC-BY-4.0) and component repos (Apache-2.0). See docs/DAUSOS_SOURCE_REVIEW.md.</p>
        </div>
      </section>
      <section className="panel">
        <div className="panel-top"><span>SAFETY</span><span>Local-first</span></div>
        <div className="p-5 text-[14px] text-muted leading-relaxed space-y-2">
          <p>? Read-only diagnostics by default. Privileged/network-changing actions require explicit confirmation.</p>
          <p>? Public IP check is user-initiated and clearly labeled as an external request.</p>
          <p>? No secrets in logs. Config contents are not persisted.</p>
        </div>
      </section>
    </div>
  )
}
