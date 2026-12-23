from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path
from app.core.config import settings
from app.core.storage import init_db
from app.api.overview import router as overview_router
from app.api.protocol import router as protocol_router
from app.api.network import router as network_router
from app.api.settings import router as settings_router
from app.api.traffic import router as traffic_router
from app.api.benchmarks import router as benchmarks_router
from app.api.security import router as security_router
from app.api.reports import router as reports_router
from app.api.vpn import router as vpn_router
from app.api.assessment import router as assessment_router
from app.api.pq_tunnel import router as pq_tunnel_router
from app.api.events import router as events_router
from app.api.diagnostics import router as diagnostics_router
from app.api.arm64 import router as arm64_router
from app.services.events import init_events_db

app = FastAPI(
    title="QuantumGuard",
    version="0.3.0",
    description="QuantumGuard: independent VPN security analysis and post-quantum tunnel management platform. Not affiliated with Surfshark.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:8000", "http://127.0.0.1:8000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def _startup():
    init_db()
    try:
        init_events_db()
    except Exception:
        pass

app.include_router(overview_router, prefix="/api")
app.include_router(protocol_router, prefix="/api")
app.include_router(network_router, prefix="/api")
app.include_router(settings_router, prefix="/api")
app.include_router(traffic_router, prefix="/api")
app.include_router(benchmarks_router, prefix="/api")
app.include_router(security_router, prefix="/api")
app.include_router(reports_router, prefix="/api")
app.include_router(vpn_router, prefix="/api")
app.include_router(assessment_router, prefix="/api")
app.include_router(pq_tunnel_router, prefix="/api")
app.include_router(events_router, prefix="/api")
app.include_router(diagnostics_router, prefix="/api")
app.include_router(arm64_router, prefix="/api")

# Serve built frontend (single-process launch)
FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
if FRONTEND_DIST.exists():
    app.mount("/assets", StaticFiles(directory=str(FRONTEND_DIST / "assets")), name="assets")

    @app.get("/")
    def root():
        return FileResponse(str(FRONTEND_DIST / "index.html"))

    @app.get("/{full_path:path}")
    def spa_fallback(full_path: str):
        if full_path.startswith("api"):
            return {"detail": "Not found"}
        target = FRONTEND_DIST / full_path
        if target.exists() and target.is_file():
            return FileResponse(str(target))
        return FileResponse(str(FRONTEND_DIST / "index.html"))
