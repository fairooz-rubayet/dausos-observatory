import { useEffect, useState } from 'react'

type AnyObj = any

async function getJson(path: string) {
  const r = await fetch(path)
  const t = await r.text()
  let j: AnyObj = null
  try { j = JSON.parse(t) } catch { j = { raw: t } }
  if (!r.ok) throw new Error(j?.detail || j?.error || `HTTP ${r.status}`)
  return j
}
async function postJson(path: string) {
  const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
  const t = await r.text()
  let j: AnyObj = null
  try { j = JSON.parse(t) } catch { j = { raw: t } }
  if (!r.ok) throw new Error(j?.detail || j?.error || `HTTP ${r.status}`)
  return j
}

function StatusPill({ v }: { v: string }) {
  const s = (v || '').toUpperCase()
  const cls = s === 'PASS' || s === 'ONLINE' || s === 'YES' ? 'text-green' : (s === 'FAIL' || s === 'OFFLINE' || s === 'NO' ? 'text-red' : 'text-amber')
  return <span className={`font-mono text-[11px] ${cls}`}>{s || 'UNKNOWN'}</span>
}

export default function Arm64Node() {
  const [conn, setConn] = useState<AnyObj>(null)
  const [status, setStatus] = useState<AnyObj>(null)
  const [testRes, setTestRes] = useState<AnyObj>(null)
  const [e2e, setE2e] = useState<AnyObj>(null)
  const [busy, setBusy] = useState<string>('')
  const [err, setErr] = useState<string>('')

  async function loadAll() {
    setErr('')
    try {
      const c = await getJson('/api/arm64/connectivity')
      setConn(c)
      if (c?.online) {
        const s = await getJson('/api/arm64/status')
        setStatus(s)
      }
    } catch (e: any) { setErr(String(e.message || e)) }
  }

  useEffect(() => { loadAll() }, [])

  async function run(name: string, fn: () => Promise<any>, setter: (v:any)=>void) {
    setBusy(name); setErr('')
    try { const r = await fn(); setter(r) } catch (e: any) { setErr(String(e.message || e)) }
    setBusy('')
  }

  const lines = (status?.stdout || '').split('\n')
  const pick = (prefix: string) => lines.find((l: string) => l.startsWith(prefix))?.slice(prefix.length).trim() || ''
  const e2eStatus = e2e?.result?.status || e2e?.e2e_status || (e2e ? (e2e.ok ? 'PASS' : 'FAIL') : 'NOT TESTED')

  return (
    <div className="space-y-6">
      <div>
        <p className="label mb-2">09 / ARM64 Test Node</p>
        <h1 className="font-body text-4xl tracking-tight">QuantumGuard ARM64 Node</h1>
        <p className="text-muted mt-2 max-w-3xl">Remote Mi A2 Lite (postmarketOS, aarch64) used for real Dausos ARM64 build and isolated tunnel verification. Control is SSH key-authenticated with strict command allowlist. No host VPN is connected by this panel.</p>
      </div>

      {err && <div className="border border-red/40 bg-elev p-3 text-red font-mono text-[12px]">{err}</div>}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="border border-line bg-elev p-4"><div className="label mb-2">Node</div><div className="font-mono text-sm">qg-arm64-node</div><div className="text-muted text-sm">10.20.115.139</div></div>
        <div className="border border-line bg-elev p-4"><div className="label mb-2">Connectivity</div><StatusPill v={conn?.online ? 'ONLINE' : (conn ? 'OFFLINE' : 'NOT TESTED')} /><div className="text-muted text-xs mt-2">SSH key + pinned host key</div></div>
        <div className="border border-line bg-elev p-4"><div className="label mb-2">Last E2E</div><StatusPill v={e2eStatus} /><div className="text-muted text-xs mt-2">{e2e?.result?.ts || 'no run in this session'}</div></div>
        <div className="border border-line bg-elev p-4"><div className="label mb-2">Actions</div>
          <div className="flex gap-2 flex-wrap">
            <button className="border border-line px-3 py-2 font-mono text-[11px] hover:bg-elev2" disabled={!!busy} onClick={()=>run('refresh', loadAll, ()=>null)}>{busy==='refresh'?'...' : 'Refresh'}</button>
            <button className="border border-line px-3 py-2 font-mono text-[11px] hover:bg-elev2" disabled={!!busy} onClick={()=>run('test', ()=>getJson('/api/arm64/test'), setTestRes)}>{busy==='test'?'Running...' : 'Run Tests'}</button>
            <button className="border border-greenmuted px-3 py-2 font-mono text-[11px] text-green hover:bg-elev2" disabled={!!busy} onClick={()=>run('e2e', ()=>postJson('/api/arm64/e2e/run'), setE2e)}>{busy==='e2e'?'Running E2E...' : 'Run E2E Test'}</button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-line bg-elev">
          <div className="panel-top"><span>FIG. 09A / DEVICE STATUS</span><span className="text-dim">LIVE</span></div>
          <div className="p-4 font-mono text-[12px] whitespace-pre-wrap text-muted max-h-[420px] overflow-auto">{status?.stdout || 'No status loaded. Click Refresh.'}</div>
        </div>
        <div className="border border-line bg-elev">
          <div className="panel-top"><span>FIG. 09B / E2E RESULT</span><StatusPill v={e2eStatus} /></div>
          <div className="p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-[12px] font-mono">
              <div>Server started: <StatusPill v={String(e2e?.result?.server_started || 'NOT TESTED')} /></div>
              <div>Client started: <StatusPill v={String(e2e?.result?.client_started || 'NOT TESTED')} /></div>
              <div>Handshake/session: <StatusPill v={String(e2e?.result?.handshake_session || 'NOT TESTED')} /></div>
              <div>TUN established: <StatusPill v={String(e2e?.result?.tun_established || 'NOT TESTED')} /></div>
              <div>Traffic traversed: <StatusPill v={String(e2e?.result?.traffic_traversed || 'NOT TESTED')} /></div>
              <div>Disconnect clean: <StatusPill v={String(e2e?.result?.disconnect_clean || 'NOT TESTED')} /></div>
              <div>Host unchanged: <StatusPill v={String(e2e?.result?.host_network_unchanged || 'NOT TESTED')} /></div>
              <div>PQ runtime (ML-KEM-1024): <StatusPill v={'NOT VERIFIED'} /></div>
            </div>
            <div className="text-[12px] text-muted">PQ cert evidence: ML-DSA-87 cert/key verified by artifact inspection. Session/tunnel established by real pinned Dausos binaries. ML-KEM-1024 runtime label not emitted by logs (not claimed).</div>
            <pre className="font-mono text-[11px] whitespace-pre-wrap text-muted max-h-[220px] overflow-auto border-t border-line pt-3">{e2e?.stdout ? e2e.stdout.slice(-6000) : 'No E2E run yet. Use "Run E2E Test" (explicit action).'}</pre>
          </div>
        </div>
      </div>

      <div className="border border-line bg-elev">
        <div className="panel-top"><span>FIG. 09C / AUTOMATED TEST OUTPUT</span><span className="text-dim">qg-node test</span></div>
        <pre className="p-4 font-mono text-[11px] whitespace-pre-wrap text-muted max-h-[320px] overflow-auto">{testRes?.stdout || 'No test run yet. Click "Run Tests".'}</pre>
      </div>
    </div>
  )
}
