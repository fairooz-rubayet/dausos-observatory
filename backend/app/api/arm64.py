from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Any

from app.services.arm64_node import arm64_node_service, Arm64NodeBusyError, Arm64NodeError

router = APIRouter(prefix="/arm64", tags=["arm64"])


class RunResponse(BaseModel):
    ok: bool
    command: str | None = None
    exit_code: int | None = None
    timeout: bool | None = None
    duration_s: float | None = None
    stdout: str | None = None
    stderr: str | None = None
    result: dict[str, Any] | None = None
    e2e_status: str | None = None


@router.get("/connectivity")
def connectivity():
    return arm64_node_service.connectivity()


@router.get("/status")
def status():
    try:
        res = arm64_node_service.status()
        return res
    except Arm64NodeBusyError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except Arm64NodeError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.get("/diagnostics")
def diagnostics():
    try:
        return arm64_node_service.diagnostics()
    except Arm64NodeBusyError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except Arm64NodeError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.get("/test")
def test_results():
    try:
        return arm64_node_service.test()
    except Arm64NodeBusyError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except Arm64NodeError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.get("/report")
def report():
    try:
        return arm64_node_service.report()
    except Arm64NodeBusyError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except Arm64NodeError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.post("/e2e/run")
def run_e2e():
    try:
        return arm64_node_service.e2e()
    except Arm64NodeBusyError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except Arm64NodeError as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.get("/builds")
def builds():
    """Return build/checksum info from node status output (parsed best-effort)."""
    try:
        res = arm64_node_service.status()
    except Arm64NodeBusyError as e:
        raise HTTPException(status_code=409, detail=str(e))
    except Arm64NodeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    out = res.get("stdout", "")
    builds = []
    for line in out.splitlines():
        line = line.strip()
        if line.startswith("dausos-cli:") or line.startswith("dausos-server:"):
            builds.append(line)
        if line.startswith("src/dausos-") or line.startswith("dausos-observatory:"):
            builds.append(line)
    return {"ok": res.get("ok"), "builds": builds, "raw": res}
