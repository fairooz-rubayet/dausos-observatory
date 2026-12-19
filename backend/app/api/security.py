from fastapi import APIRouter
from pydantic import BaseModel
from typing import Optional
import socket
import platform
import hashlib

router = APIRouter()

class SecurityCheckRequest(BaseModel):
    mode: str = "demo"  # demo|live
    target_host: Optional[str] = None
    cert_path: Optional[str] = None  # local path to PEM cert to fingerprint
    authorized: bool = False

@router.post("/security/checks/run")
def run_checks(req: SecurityCheckRequest):
    # Defensive, local-only checks. No attacks.
    findings = []
    # Config/platform context
    findings.append({"severity":"info","category":"environment","title":"Platform","evidence":platform.platform(),"status":"observed"})
    # DNS resolution sanity (local resolver behavior) - not a leak proof
    try:
        ip = socket.gethostbyname("example.com") if req.mode=="live" else "93.184.216.34"
        findings.append({"severity":"info","category":"dns","title":"DNS resolution test (basic)","evidence":{"hostname":"example.com","resolved":ip,"simulated": req.mode!="live"},"status":"observed" if req.mode=="live" else "simulated"})
    except Exception as e:
        findings.append({"severity":"warn","category":"dns","title":"DNS resolution failed","evidence":str(e),"status":"observed"})

    # Cert fingerprint check (local file) - useful for Surfshark root pin verification
    if req.cert_path:
        try:
            data = open(req.cert_path,'rb').read()
            # Fingerprint raw PEM bytes hash is not same as cert DER fingerprint; compute DER if possible.
            try:
                from cryptography import x509
                from cryptography.hazmat.primitives import serialization
                cert = x509.load_pem_x509_certificate(data)
                der = cert.public_bytes(serialization.Encoding.DER)
                fp = hashlib.sha256(der).hexdigest().upper()
                fp = ":".join(fp[i:i+2] for i in range(0,len(fp),2))
                findings.append({"severity":"info","category":"crypto-config","title":"Certificate SHA-256 fingerprint (DER)","evidence":{"path":req.cert_path,"sha256":fp},"status":"observed"})
            except Exception:
                sha = hashlib.sha256(data).hexdigest()
                findings.append({"severity":"warn","category":"crypto-config","title":"PEM file SHA-256 (not DER cert fingerprint)","evidence":{"path":req.cert_path,"sha256_pem":sha,"note":"Install cryptography package for DER fingerprint."},"status":"observed"})
        except Exception as e:
            findings.append({"severity":"warn","category":"crypto-config","title":"Cert file read failed","evidence":str(e),"status":"error"})
    else:
        findings.append({"severity":"info","category":"crypto-config","title":"Certificate fingerprint check skipped","evidence":"No cert_path provided. For Surfshark Dausos root, verify SHA-256 against the value published in the official dausos repo.","status":"skipped"})

    # IPv6 presence
    has_v6 = False
    try:
        infos = socket.getaddrinfo(socket.gethostname(), None)
        has_v6 = any(i[0].name == 'AF_INET6' for i in infos)
    except Exception:
        pass
    findings.append({"severity":"info","category":"routing","title":"IPv6 address presence (local heuristic)","evidence":{"ipv6_detected":has_v6,"note":"Not a leak test; real leak testing requires controlled network checks."},"status":"observed"})

    findings.append({"severity":"info","category":"policy","title":"Scope reminder","evidence":"No public infrastructure attacks performed. Only local/authorized checks.","status":"enforced"})

    return {"status":"ok","mode": req.mode, "simulated": req.mode!="live", "authorized_confirmed": req.authorized, "findings": findings}
