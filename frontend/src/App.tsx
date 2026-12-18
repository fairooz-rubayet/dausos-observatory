import { NavLink, Route, Routes } from 'react-router-dom'
import Overview from './pages/Overview'
import ProtocolExplorer from './pages/ProtocolExplorer'
import TrafficMonitor from './pages/TrafficMonitor'
import CryptoExplorer from './pages/CryptoExplorer'
import TunnelMonitor from './pages/TunnelMonitor'
import BenchmarkLab from './pages/BenchmarkLab'
import SecurityAssessment from './pages/SecurityAssessment'
import Reports from './pages/Reports'
import Settings from './pages/Settings'

const nav = [
  { to: '/', label: 'Overview', n: '00' },
  { to: '/protocol', label: 'Protocol Explorer', n: '01' },
  { to: '/traffic', label: 'Traffic Monitor', n: '02' },
  { to: '/crypto', label: 'Cryptography', n: '03' },
  { to: '/tunnel', label: 'Tunnel Monitor', n: '04' },
  { to: '/benchmarks', label: 'Benchmark Lab', n: '05' },
  { to: '/security', label: 'Security Assessment', n: '06' },
  { to: '/reports', label: 'Reports', n: '07' },
  { to: '/settings', label: 'Settings', n: '08' },
]

export default function App() {
  return (
    <div className="min-h-screen bg-bg text-paper">
      <header className="sticky top-0 z-50 bg-[rgba(17,20,18,0.94)] backdrop-blur border-b border-line">
        <div className="max-w-[1600px] mx-auto px-6 min-h-[78px] flex items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-[38px] h-[38px] border border-greenmuted text-green grid place-items-center font-mono text-[12px] tracking-[0.08em]">DO</div>
            <div className="leading-[1.2]">
              <div className="font-body text-[15px] font-semibold tracking-[0.01em] text-paper">Dausos Observatory</div>
              <div className="font-mono text-[10px] tracking-[0.14em] uppercase text-dim mt-1">Research Log / 2026</div>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-6 font-mono text-[11px] tracking-[0.08em] uppercase">
            <span className="text-muted"><span className="text-dim mr-2">Mode</span><span className="text-amber">Demo Default</span></span>
            <span className="pl-6 border-l border-line text-muted"><span className="text-dim mr-2">Tunnel</span><span className="text-red">Disconnected</span></span>
            <span className="pl-6 border-l border-line text-greenmuted">Independent / Not Official Surfshark</span>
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
            <p>Inspect, understand, benchmark, and assess Dausos in authorized environments. No fake live data.</p>
          </div>
        </aside>

        <main className="min-w-0">
          <Routes>
            <Route path="/" element={<Overview />} />
            <Route path="/protocol" element={<ProtocolExplorer />} />
            <Route path="/traffic" element={<TrafficMonitor />} />
            <Route path="/crypto" element={<CryptoExplorer />} />
            <Route path="/tunnel" element={<TunnelMonitor />} />
            <Route path="/benchmarks" element={<BenchmarkLab />} />
            <Route path="/security" element={<SecurityAssessment />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
          </Routes>
          <footer className="mt-16 pt-6 border-t border-line flex flex-wrap justify-between gap-4 font-mono text-[11px] tracking-[0.06em] text-dim uppercase">
            <span>Dausos Observatory © 2026</span>
            <span>Independent research tool / Dausos is a trademark of Surfshark Holding B.V.</span>
          </footer>
        </main>
      </div>
    </div>
  )
}
