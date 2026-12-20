# PHASE 8A Follow-up Audit (Read-only)

Date: 2026-12-19
Scope: dependency manifests/lockfiles audit (no upgrades/changes), local API auth gap design note, frontend unit-test framework proposal. No installs, no dep changes, no networking config changes, no Dausos processes, no deploy/push.

## 1. Manifests / lockfiles inspected

- `backend/requirements.txt` (Python manifest; no lockfile found)
  - fastapi==0.115.6
  - uvicorn==0.32.1
  - pydantic==2.10.3
  - pydantic-settings==2.6.1
  - psutil==6.1.0
  - pandas==2.2.3
  - python-multipart==0.0.12
- `frontend/package.json` + `frontend/package-lock.json` (present)
  - Runtime deps: react ^18.3.1, react-dom ^18.3.1, react-router-dom ^6.28.0, recharts ^2.13.3
  - Dev deps: vite ^5.4.11, @vitejs/plugin-react ^4.3.4, typescript ^5.6.3, tailwindcss ^3.4.16, postcss ^8.4.49, autoprefixer ^10.4.20, @types/*

Note: backend venv contains additional packages (pytest, mypy, ruff, scapy, cryptography, etc.) not pinned in requirements.txt; audit below is based on manifests/available tooling.

## 2. Vulnerability audits (read-only)

### Frontend (npm)
Command run:
```powershell
cd C:\Users\Sam\dausos-observatory\frontend
npm audit --json
```
Actual result (npm audit metadata):
- Total: 4 vulnerabilities (2 moderate, 1 high, 1 critical)
- Dependencies: prod 48, dev 173, optional 50, total 220
- Affected packages reported: `vite` (range <=6.4.5, fix shown as vite 8.4.4 semver-major), and transitive `esbuild`-related advisories (moderate dev-server request exposure issues; critical advisory title reported for vite range >=4.0.0 <6.4.6).

Interpretation (conservative):
- These are **dev/build toolchain** vulnerabilities (vite/esbuild), not runtime React app dependencies.
- Risk is mainly during local development server use / exposed dev server scenarios, not the built static frontend served by FastAPI.
- No dependency upgrades/changes applied (per instruction).

### Python (backend)
Commands run:
```powershell
cd C:\Users\Sam\dausos-observatory\backend
.\.venv\Scripts\python.exe -m pip_audit --version
.\.venv\Scripts\python.exe -m pip list --format=columns
```
Actual result:
- `pip_audit` module not installed in venv (`No module named pip_audit`).
- `pip list` succeeded (manifest/runtime environment visible).

Interpretation:
- **No automated Python vulnerability audit completed** because `pip-audit` is unavailable locally.
- Recommendation: install/run `pip-audit` in CI or a dev environment with explicit approval; alternatively use `uv pip audit`/GitHub Dependabot. Do not auto-upgrade in-place without review.

## 3. Local API auth gap — safe design (documentation only)

### Current state
- FastAPI serves local UI/API; CORS allows localhost origins only (`localhost/127.0.0.1:5173,8000`).
- No authentication/authorization on API endpoints.
- Sensitive lifecycle endpoints (real connect/disconnect/start/stop) are **not implemented** (good: no exposed privileged control yet).

### Risk
If future lifecycle endpoints are added without auth, any local process/browser context reaching localhost API could trigger privileged or network-changing actions.

### Safe design for future sensitive lifecycle endpoints (do NOT implement now without decision)

1. **Default deny / no privileged endpoints by default**. Keep read-only status/validation endpoints unauthenticated only if they expose no secrets.
2. **Local admin token** (minimum): random per-session token generated at backend startup, stored in memory (or OS-protected file with 0600 perms), required via `Authorization: Bearer <token>` for sensitive POST endpoints. Never log token.
3. **Bind/CSRF controls**: keep server bound to `127.0.0.1` by default; strict CORS allowlist; require JSON content-type; reject cross-site requests where possible.
4. **Explicit action gating**: sensitive endpoints require `{"confirm": true, "intent": "start_server"}` and server-side preflight checks; return a plan/diff of intended changes before execution.
5. **Scoped endpoints**: separate `POST /api/dausos/server/start`, `/stop`, `/client/connect`, `/disconnect` with idempotency keys; no generic shell/command endpoint.
6. **Process ownership**: only manage PIDs started by QuantumGuard; store PID+command+start time; never kill arbitrary PIDs.
7. **Audit log**: record who/when/intent/result (redacted) to local events log.
8. **Privilege boundary**: backend should not silently gain admin; privileged operations should use a clearly separated helper with explicit OS elevation/user approval.
9. **No secrets in API responses**: continue redaction; never return private keys/passwords/tokens.

Recommended first implementation: read-only + "plan" endpoint only (returns intended command/preflight) before any real execution endpoint.

## 4. Frontend unit-testing framework (proposal, no install)

### Recommended framework
- **Vitest** + **@testing-library/react** + **@testing-library/user-event** + **jsdom**.
- Fits existing stack (Vite + React + TS). Minimal config (`vitest.config.ts`, `setupTests.ts`).

### Proposed test plan for `frontend/src/pages/DausosTunnel.tsx`

1. **Render/loading state**
   - shows "Checking..." while fetch pending; renders heading and safety copy.
2. **Success state (not installed)**
   - mock `/api/dausos/status` response with `client_installed:false`, `readiness:NOT_INSTALLED`; assert DETECTED/NOT DETECTED badges, lifecycle text, no fake connected state.
3. **Linux ELF on Windows artifact state**
   - mock status with binary+probe `runnable_on_this_os:false`, `readiness:UNSUPPORTED`; assert "NOT RUNNABLE" reason shown.
4. **Installed/runnable but not configured**
   - mock readiness `NOT_CONFIGURED` / lifecycle `CONFIGURATION_REQUIRED`; assert warning color/labels.
5. **Config validation success/failure**
   - mock POST `/api/dausos/validate-config`; assert errors/warnings/notes rendered; ensure request body contains pasted content/filename; ensure no secrets displayed beyond user input.
6. **Backend unreachable**
   - mock fetch rejection; assert error banner.
7. **No dangerous actions**
   - assert there is no Connect/Disconnect/Start/Stop button; only Refresh/Validate/Clear.

Test style: unit/component tests with mocked `fetch`; label as mocked UI tests (not integration/E2E).

## 5. Commands run

```powershell
# manifests
Get-Content backend\requirements.txt
Get-Content frontend\package.json

# python audit attempt
cd backend; .\.venv\Scripts\python.exe -m pip_audit --version
cd backend; .\.venv\Scripts\python.exe -m pip list --format=columns

# frontend audit
cd frontend; npm audit --json
```

## 6. Recommendations

- Keep no-upgrade policy for now; track vite/esbuild advisories and plan a tested dev-dependency upgrade in a separate change.
- Add `pip-audit` to dev tooling/CI (with approval) and create a Python lock/constraints file for reproducibility.
- Do not add privileged lifecycle endpoints until local-auth + confirmation + process-ownership design is approved.
- Add Vitest/RTL after explicit approval for devDependency install; start with DausosTunnel page tests.