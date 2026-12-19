from fastapi import APIRouter, UploadFile, File, HTTPException
from app.core.config import settings
from pathlib import Path
import shutil
import json
import datetime

router = APIRouter()

def _analyze_pcap(path: Path):
    # Try scapy first; fall back to basic metadata only.
    result = {
        "file": str(path),
        "size_bytes": path.stat().st_size,
        "packets_total": None,
        "protocols": {},
        "udp_packets": None,
        "tcp_packets": None,
        "avg_packet_size": None,
        "note": "Payload contents are not inspected or decrypted."
    }
    try:
        from scapy.all import PcapReader, UDP, TCP, IP, IPv6  # type: ignore
        total = udp = tcp = other = 0
        size_sum = 0
        proto = {}
        with PcapReader(str(path)) as pr:
            for pkt in pr:
                total += 1
                size_sum += len(pkt)
                if pkt.haslayer(UDP):
                    udp += 1
                    proto['UDP'] = proto.get('UDP',0)+1
                elif pkt.haslayer(TCP):
                    tcp += 1
                    proto['TCP'] = proto.get('TCP',0)+1
                elif pkt.haslayer(IP):
                    proto['IP-other'] = proto.get('IP-other',0)+1
                elif pkt.haslayer(IPv6):
                    proto['IPv6'] = proto.get('IPv6',0)+1
                else:
                    other += 1
                    proto['other'] = proto.get('other',0)+1
        result.update({
            "packets_total": total,
            "udp_packets": udp,
            "tcp_packets": tcp,
            "avg_packet_size": round(size_sum/total,2) if total else 0,
            "protocols": proto,
            "analysis_engine": "scapy"
        })
    except Exception as e:
        result["analysis_engine"] = "metadata-only"
        result["analysis_warning"] = f"Deep packet parsing unavailable ({type(e).__name__}). Install scapy for protocol stats."
    return result

@router.post("/pcap/import")
async def import_pcap(file: UploadFile = File(...)):
    name = (file.filename or "capture.pcap").replace("/", "_").replace("\\", "_")
    if not any(name.lower().endswith(ext) for ext in [".pcap", ".pcapng", ".cap"]):
        raise HTTPException(400, "Only .pcap/.pcapng/.cap files are supported.")
    out_dir = settings.data_dir / "captures"
    out_dir.mkdir(parents=True, exist_ok=True)
    ts = datetime.datetime.utcnow().strftime("%Y%m%d%H%M%S")
    dest = out_dir / f"{ts}_{name}"
    with dest.open("wb") as f:
        shutil.copyfileobj(file.file, f)
    analysis = _analyze_pcap(dest)
    meta = dest.with_suffix(dest.suffix + ".json")
    meta.write_text(json.dumps(analysis, indent=2), encoding="utf-8")
    return analysis
