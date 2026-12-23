import { NavLink, Route, Routes } from 'react-router-dom'
import Overview from './pages/Overview'
import VpnConnections from './pages/VpnConnections'
import SecurityAnalysis from './pages/SecurityAnalysis'
import PQTunnel from './pages/PQTunnel'
import NetworkDiagnostics from './pages/NetworkDiagnostics'
import SecurityEvents from './pages/SecurityEvents'
import Reports from './pages/Reports'
import Settings from './pages/Settings'
import About from './pages/About'
import Arm64Node from './pages/Arm64Node'

const nav = [
  { to: '/', label: 'Dashboard', n: '00' },
  { to: '/vpn', label: 'VPN Connections', n: '01' },
  { to: '/analysis', label: 'Security Analysis', n: '02' },
  { to: '/pq-tunnel', label: 'PQ Tunnel', n: '03' },
  { to: '/network', label: 'Network Diagnostics', n: '04' },
  { to: '/events', label: 'Security Events', n: '05' },
  { to: '/reports', label: 'Reports', n: '06' },
  { to: '/arm64', label: 'ARM64 Node', n: '07' },
  { to: '/settings', label: 'Settings', n: '08' },
  { to: '/about', label: 'About / Docs', n: '09' },
]

export default function App() {
  return (
    <div className="min-h-screen bg-bg text-paper">
      <header className="sticky top-0 z-50 bg-[rgba(17,20,18,0.94)] backdrop-blur border-b border-line">
        <div className="max-w-[1600px] mx-auto px-6 min-h-[78px] flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-[38px] h-[38px] border border-greenmuted text-green grid place-items-center font-mono text-[12px] tracking-[0.08em]">QG</div>
            <div className="leading-[1.2]">
              <div className="font-body text-[15px] font-semibold tracking-[0.01em] text-paper">QuantumGuard</div>
              <div className="font-mono text-[10px] tracking-[0.14em] uppercase text-dim mt-1">VPN Security & Post-Quantum Analysis</div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-6 font-mono text-[11px] tracking-[0.08em] uppercase">
            <span className="text-muted"><span className="text-dim mr-2">Mode</span><span className="text-amber">Local / Read-only</span></span>
            <span className="pl-6 border-l border-line text-greenmuted">Independent / Not affiliated with Surfshark</span>
          </div>
        </div>
      </header>

      <div className="max-w-[1600px] mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-[280px_minmax(0,1fr)] gap-8 items-start">
        <aside className="lg:sticky lg:top-[102px] border border-line bg-elev">
          <div className="panel-top">
            <span>FIG. 00 / NAVIGATION</span>
            <span className="text-green">ACTIVE</span>
          </div>
          <nav className="p-3">
            {nav.map(n => (
              <NavLink key={n.to} to={n.to} end={n.to==='/'}
                className={({isActive}) => `flex items-center gap-3 px-3 py-3 border-b border-line/50 last:border-b-0 text-decoration-none transition-colors ${isActive ? 'text-paper bg-elev2' : 'text-muted hover:text-paper'}`}>
                <span className="font-mono text-[10px] tracking-[0.12em] text-dim w-6">{n.n}</span>
                <span className="font-mono text-[12px] tracking-[0.04em] uppercase">{n.label}</span>
              </NavLink>
            ))}
          </nav>
          <div className="px-4 py-4 border-t border-line text-[13px] text-muted leading-relaxed">
            <p className="label mb-2">Field note</p>
            <p>Evidence-based VPN security analysis. Never claims verification without evidence. No credentials collected.</p>
          </div>
        </aside>

        <main className="min-w-0">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/vpn" element={<VpnConnections />} />
            <Route path="/analysis" element={<SecurityAnalysis />} />
            <Route path="/pq-tunnel" element={<PQTunnel />} />
            <Route path="/network" element={<NetworkDiagnostics />} />
            <Route path="/events" element={<SecurityEvents />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/arm64" element={<Arm64Node />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/about" element={<About />} />
          </Routes>
          <footer className="mt-16 pt-6 border-t border-line flex flex-wrap justify-between gap-4 font-mono text-[11px] tracking-[0.06em] text-dim uppercase">
            <span>QuantumGuard / 2026 / Independent community project</span>
            <span>Dausos is a trademark of Surfshark Holding B.V. / No affiliation or endorsement</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
