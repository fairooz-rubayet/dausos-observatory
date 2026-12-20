# PHASE 2A — Official Dausos CLI Build & Readiness

Date: 2026-12-19
Repository: `C:\Users\Sam\dausos-observatory` (master, local uncommitted QuantumGuard work preserved; no push/reset/clean)

## 1. Existing state (inspected)

- Git status: dirty working tree with QuantumGuard changes (preserved; not modified by this phase except this report/docs as needed).
- Backup: `C:\Users\Sam\AppData\Local\Temp\opencode\quantumguard-backup-2026-12-19\`.
- Phase 1: `docs/PHASE_1_VALIDATION_REPORT.md` — PASS WITH LIMITATIONS.
- Phase 2: `docs/PHASE_2_REPORT.md` — PARTIAL / BLOCKED FOR LIVE CONNECTIVITY.

## 2. Official Dausos CLI source (verified)

- Official repo: https://github.com/surfshark/dausos-cli (Surfshark org, public)
- License: Apache-2.0 (GitHub API)
- Default branch: `main`
- Verified HEAD commit (at inspection): `0c555a78f8e952eb99c2cebaae1cfce9848e6402` (pushed_at 2026-12-18T11:52:57Z per GitHub API)
- Module: `github.com/surfshark/dausos-cli` (`go 1.27.4`)
- Dependencies (go.mod): `github.com/surfshark/dausos-client v1.1.0`, `github.com/surfshark/dausos-core v1.1.0`, `github.com/surfshark/dausos-crypto v1.1.0`, `golang.org/x/sys v0.50.0`
- README describes it as "Command-line client for the Dausos VPN" (example CLI implementation).

## 3. Actual documented CLI interface (from official README)

### Run (Linux/macOS example from README)
```bash
go build -o dausos-cli .
cp examples/options.json.dist options.json
cp examples/auth.json.dist auth.json
sudo ./dausos-cli -options options.json -auth auth.json
```

### Run (Windows example from README)
```powershell
$env:CGO_ENABLED = '1'
go build -o dausos-cli.exe .
Copy-Item .\examples\options.json.dist .\options.json
Copy-Item .\examples\auth.json.dist .\auth.json
# install signed Windows driver first (admin PowerShell)
.\dausos-cli.exe install "C:\path\to\dausos.inf"
# then run (admin PowerShell)
.\dausos-cli.exe -options options.json -auth auth.json
```

### Verified flags/subcommands (documented)
- Required flags for connection: `-options <file>` and `-auth <file>` (both required)
- Windows driver management subcommands (no options/auth file): `install "C:\path\to\dausos.inf"`, `versions`, `remove`
- Interactive stdin commands while connected: `reconnect`, `stats`
- Exit codes: `2` for options/auth file errors; `1` for later failures

### Verified config fields (options.json, documented)
`server_hostname` (required), `server_address`, `server_port` (default 443), `alpn`, `pqs_root_file` (required), `shared_aead_label` (required), `gateway_interface` (required), `tun_name`, `dns` (required), `firewall` (default false), `link_mtu`, `encryption` (`aegis256x2`/`chacha20poly1305`/`aes256gcm`; Windows kernel driver accepts `aes256gcm` only per README), `server_timeout`, `workers`, `streams`, `tun_readers`, `keepalive_seconds`, `log_level`.

Auth file fields (documented): `username`, `password` (both required; plain text file — sensitive).

## 4. Local environment / build feasibility

Checked on this machine (Windows):
- `go`: **MISSING** (`where.exe go` not found)
- `git`: present (`C:\Program Files\Git\cmd\git.exe`)
- GCC/MinGW (`gcc`): **not verified/presumed missing for CGO Windows build** (not found in quick PATH check; required by README for Windows cgo build)
- Dausos CLI binary: **MISSING**
- Signed Windows Dausos driver package: **not present/unknown**

### Feasibility determination
**Reproducible local build is NOT possible in the current environment.**

Blockers:
1. Go toolchain not installed (README requires Go 1.27.4 or newer).
2. Windows build requires CGO + compatible C compiler (`gcc`) targeting Windows arch.
3. Even after build, running on Windows requires Administrator elevation, a signed Dausos kernel driver installed, valid options/auth files, and a reachable/authorized Dausos server. The client changes routing/DNS/firewall (privileged network operations) — cannot be executed without explicit authorization.

## 5. Build commands (official, not executed here)

Source (verified): `https://github.com/surfshark/dausos-cli`, commit `0c555a78f8e952eb99c2cebaae1cfce9848e6402` (main).

Windows (per official README; requires Go 1.27.4+, CGO, gcc/CC):
```powershell
git clone https://github.com/surfshark/dausos-cli.git
cd dausos-cli
git checkout 0c555a78f8e952eb99c2cebaae1cfce9848e6402
$env:CGO_ENABLED = '1'
go build -o dausos-cli.exe .
.\dausos-cli.exe versions   # only meaningful on Windows after driver context; help/version behavior should be verified
```

Linux/macOS (per official README):
```bash
git clone https://github.com/surfshark/dausos-cli.git
cd dausos-cli
git checkout 0c555a78f8e952eb99c2cebaae1cfce9848e6402
go build -o dausos-cli .
```

**Not executed** in this environment (Go/CGO missing). No unverified binaries installed.

## 6. Safe QuantumGuard integration design (no tunnel executed)

### Allowed safe operations now
- Detect `dausos-cli` binary presence (PATH/common locations).
- Probe version/help with safe subprocess (`--version`/`version`/`--help`/`help`), timeout, redacted output.
- Validate options/auth file structure locally (no persistence, no secret logging).
- Show capability/readiness status: binary, version, config, driver (Windows), server prerequisites.

### Guarded lifecycle (design only; requires explicit authorization + prerequisites)
1. **Preflight (read-only):** confirm binary exists, verified source/build provenance known, options/auth files present + structurally valid, Windows driver installed (`versions` subcommand) where applicable, user explicitly confirms privileged network change.
2. **Start:** execute official CLI with exact documented flags only: `dausos-cli -options <path> -auth <path>` (or `.exe` on Windows). Run as supervised child process; capture stdout/stderr with redaction; never pass secrets on command line.
3. **Monitor:** track process state + parsed safe status lines; do not report CONNECTED until real evidence observed (process alive + tunnel/session evidence from output/OS interface). Apply startup timeout.
4. **Status/stats:** only if official interface supports it (stdin `stats`); send via controlled stdin with timeout.
5. **Stop:** request graceful stop (Ctrl+C/SIGTERM equivalent); wait bounded timeout; if still running, terminate forcefully as last resort; record cleanup status. Never claim disconnected until process exit/state confirmed.
6. **Cleanup:** verify routes/DNS/firewall restored where possible; report manual cleanup commands from official docs if process was killed.

### Prerequisites before any real tunnel attempt
- Official binary built from verified source revision.
- Admin/root elevation (explicit user action).
- Windows signed driver installed (Windows only).
- User-owned valid options/auth files; secrets handled locally.
- Authorized reachable Dausos server.
- Explicit user confirmation acknowledging routing/DNS/firewall changes.

## 7. Code/tests status

- Existing QuantumGuard Dausos detection/validation already handles missing binary safely and passes tests.
- Backend tests: **15 passed** (`pytest -v`) after Phase 2 updates.
- No real tunnel execution added.

## 8. Remaining blockers

- Go 1.27.4+ toolchain missing.
- CGO/gcc for Windows build not confirmed.
- No official signed Windows driver package present.
- No authorized Dausos server / credentials.
- Privileged network operation authorization not granted.

## Result

**PASS WITH LIMITATIONS**

Readiness assessment completed with verified official source details and exact build commands. Local build/integration test **blocked** by missing toolchain/driver/server/authorization. No unverified binaries installed. No privileged network changes made. 