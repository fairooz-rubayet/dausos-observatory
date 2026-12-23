from fastapi import APIRouter
from pydantic import BaseModel
from typing import Any, Dict
from pathlib import Path
import json
import datetime
import csv
from app.core.config import settings

router = APIRouter()

class ReportRequest(BaseModel):
    title: str = "QuantumGuard Observatory Report"
    mode: str = "demo"
    overview: Dict[str, Any] = {}
    protocol: Dict[str, Any] = {}
    traffic: Dict[str, Any] = {}
    benchmark: Dict[str, Any] = {}
    security: Dict[str, Any] = {}
    notes: str = ""

@router.post("/reports/export")
def export_report(req: ReportRequest):
    out = settings.data_dir / "reports"
    out.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.utcnow().strftime("%Y%m%d%H%M%S")
    payload = req.model_dump()
    payload["generated_at_utc"] = ts
    payload["disclaimer"] = "Independent research report. Not an official Surfshark product. Simulated/demo data is labeled."
    json_path = out / f"report_{ts}.json"
    json_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    # CSV summary
    csv_path = out / f"report_{ts}.csv"
    with csv_path.open("w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(["section","key","value"])
        w.writerow(["meta","title",req.title])
        w.writerow(["meta","mode",req.mode])
        w.writerow(["meta","generated_at_utc",ts])
        for section in ["overview","traffic","benchmark","security"]:
            obj = getattr(req, section) or {}
            for k,v in (obj.items() if isinstance(obj, dict) else []):
                w.writerow([section,k,json.dumps(v) if isinstance(v,(dict,list)) else v])
    # Minimal PDF (plain text) without heavy deps
    pdf_path = out / f"report_{ts}.pdf"
    _write_simple_pdf(pdf_path, payload)
    return {"status":"ok","json":str(json_path),"csv":str(csv_path),"pdf":str(pdf_path)}

def _write_simple_pdf(path: Path, payload: dict):
    # Very small single-page PDF with escaped text.
    lines = [
        "QuantumGuard Observatory - Research Report",
        f"Title: {payload.get('title')}",
        f"Mode: {payload.get('mode')}  Generated(UTC): {payload.get('generated_at_utc')}",
        "Independent research report. Not an official Surfshark product.",
        "",
        f"Overview: {json.dumps(payload.get('overview',{}))[:180]}",
        f"Traffic: {json.dumps(payload.get('traffic',{}))[:180]}",
        f"Benchmark: {json.dumps(payload.get('benchmark',{}))[:180]}",
        f"Security: {json.dumps(payload.get('security',{}))[:180]}",
        f"Notes: {payload.get('notes','')[:180]}",
    ]
    def esc(s):
        return s.replace('\\','\\\\').replace('(','\\(').replace(')','\\)')
    y = 760
    content = ["BT /F1 10 Tf"]
    for line in lines:
        content.append(f"1 0 0 1 40 {y} Tm ({esc(line)}) Tj")
        y -= 18
    content.append("ET")
    stream = "\n".join(content).encode("latin-1", errors="replace")
    objects = []
    objects.append(b"1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n")
    objects.append(b"2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n")
    objects.append(b"3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >> endobj\n")
    objects.append(b"4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n")
    objects.append(b"5 0 obj << /Length %d >> stream\n" % len(stream) + stream + b"\nendstream endobj\n")
    out = b"%PDF-1.4\n"
    xref = [b"0000000000 65535 f \n"]
    for obj in objects:
        xref.append(f"{len(out):010d} 00000 n \n".encode())
        out += obj
    xref_pos = len(out)
    out += b"xref\n0 %d\n" % len(xref)
    out += b"".join(xref)
    out += b"trailer << /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(xref), xref_pos)
    path.write_bytes(out)
