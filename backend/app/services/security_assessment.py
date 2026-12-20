from __future__ import annotations

from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any, Literal

Status = Literal["VERIFIED", "NOT_DETECTED", "UNKNOWN", "UNSUPPORTED", "ERROR"]
Confidence = Literal["high", "medium", "low", "none"]


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


@dataclass
class EvidenceItem:
    source: str          # e.g. "windows_process", "config_file", "binary_metadata", "protocol_spec"
    observation: str     # what was seen
    supports: str        # what it supports (or "none")
    confidence: Confidence
    timestamp: str = field(default_factory=_now)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


@dataclass
class Assessment:
    subject: str
    status: Status
    confidence: Confidence
    summary: str
    evidence: list[EvidenceItem] = field(default_factory=list)
    checked: list[str] = field(default_factory=list)
    not_available: list[str] = field(default_factory=list)
    assumptions: list[str] = field(default_factory=list)
    limitations: list[str] = field(default_factory=list)
    recommended_action: str = ""

    def to_dict(self) -> dict[str, Any]:
        d = asdict(self)
        d["evidence"] = [e.to_dict() if isinstance(e, EvidenceItem) else e for e in self.evidence]
        d["timestamp"] = _now()
        return d


# Known PQ-capable signals (spec-sourced / vendor-documented, NOT proof of negotiation)
KNOWN_PQ_PROFILES = {
    "dausos": {
        "label": "Dausos (Surfshark protocol)",
        "pq": True,
        "details": "Spec-sourced: hybrid X25519 + ML-KEM-1024; ML-DSA-87 cert chain; TLS 1.3 SecP384r1MLKEM1024 on control plane.",
        "source": "https://github.com/surfshark/dausos (SPECIFICATION.md v1.0)",
    },
    "proton vpn": {
        "label": "Proton VPN",
        "pq": "claimed/varies",
        "details": "Proton has published PQ-related features for some clients/configs; local OS evidence cannot confirm negotiated PQ handshake.",
        "source": "Vendor public documentation (verify per platform/client).",
    },
}


def assess_post_quantum(vpn_detection: dict[str, Any], dausos_status: dict[str, Any] | None = None) -> dict[str, Any]:
    """Evidence-based PQ assessment. Never guesses negotiated algorithms."""
    checked = [
        "Local VPN/tunnel interface detection (Windows adapters/routes/DNS/processes)",
        "Running VPN process hints",
        "Dausos client binary/config presence (local)",
        "Known provider capability metadata (public/spec-sourced, NOT negotiation proof)",
    ]
    not_available = [
        "Live third-party VPN handshake capture / negotiated cipher suite (not exposed by OS)",
        "Provider server-side configuration",
        "Private keys or VPN credentials (intentionally never accessed)",
    ]
    assumptions = [
        "Interface/process name heuristics may misidentify providers.",
        "A running VPN process does not prove an active tunnel.",
    ]
    limitations = [
        "QuantumGuard cannot modify or inspect a third-party VPN provider's internal server handshake from the client OS alone.",
        "A 'VERIFIED' status is only used when direct local evidence supports it (e.g., a real Dausos session/config we control).",
        "For third-party VPNs, PQ support is reported as UNKNOWN unless explicit negotiation evidence is available.",
    ]

    primary = vpn_detection.get("primary_detection")
    status_overall: Status = "UNKNOWN"
    confidence: Confidence = "none"
    evidence: list[EvidenceItem] = []
    summary = ""
    recommended = ""

    if not primary:
        status_overall = "NOT_DETECTED"
        confidence = "high"
        summary = "No active VPN tunnel detected. Post-quantum protection cannot apply to a VPN that is not connected."
        recommended = "Connect a VPN, then re-run analysis. For a verifiable post-quantum tunnel, use a Dausos server you control."
        evidence.append(EvidenceItem("vpn_detection", "No active tunnel interface/process match with sufficient confidence.", "none", "high"))
        return Assessment(
            subject="post_quantum_protection",
            status=status_overall,
            confidence=confidence,
            summary=summary,
            evidence=evidence,
            checked=checked,
            not_available=not_available,
            assumptions=assumptions,
            limitations=limitations,
            recommended_action=recommended,
        ).to_dict()

    provider = str(primary.get("detected_provider") or "Unknown")
    proto = str(primary.get("detected_protocol") or "Unknown")
    det_conf = str(primary.get("confidence") or "low")
    evidence.append(EvidenceItem("vpn_detection", f"Detected provider hint: {provider}; protocol hint: {proto}; detection confidence: {det_conf}.", "provider_identification_only", "medium" if det_conf=="high" else "low"))

    # Dausos-specific: we can be stronger ONLY if we have local controlled evidence
    provider_l = provider.lower()
    if "dausos" in provider_l:
        ds = dausos_status or {}
        if ds.get("client_installed") and ds.get("config_valid"):
            status_overall = "VERIFIED"
            confidence = "medium"
            summary = "Dausos client/config detected locally. Dausos protocol is spec-sourced as hybrid post-quantum (X25519+ML-KEM-1024, ML-DSA-87). This confirms local configuration/capability, not a third-party provider handshake."
            evidence.append(EvidenceItem("local_dausos_config", "Dausos client binary and a parseable config were detected.", "pq_capability_configured", "medium"))
            evidence.append(EvidenceItem("dausos_spec", KNOWN_PQ_PROFILES["dausos"]["details"], "protocol_design_supports_pq", "high"))
            recommended = "Verify a live session by connecting to a Dausos server you control and confirming handshake/session status from real client output."
        else:
            status_overall = "UNKNOWN"
            confidence = "low"
            summary = "Dausos-related signal detected, but no verified local Dausos client/config/session evidence was available."
            evidence.append(EvidenceItem("local_dausos_config", "Dausos binary/config not confirmed.", "insufficient", "low"))
            recommended = "Install official Dausos client and provide a valid config to enable verifiable local checks."
    else:
        # Third-party VPN: cannot confirm negotiation
        status_overall = "UNKNOWN"
        confidence = "low"
        profile = KNOWN_PQ_PROFILES.get(provider_l)
        if profile:
            evidence.append(EvidenceItem("vendor_public_info", f"{profile['details']} Source: {profile['source']}", "vendor_claim_only_not_negotiation", "low"))
            summary = (
                f"{provider} appears connected (local heuristic). QuantumGuard cannot verify from local OS evidence whether the current session "
                f"actually negotiated post-quantum key exchange. Status is UNKNOWN (not a claim of absence)."
            )
        else:
            summary = (
                f"{provider} appears connected (local heuristic). No local evidence is available to confirm post-quantum key exchange negotiation. "
                f"Status is UNKNOWN."
            )
        recommended = (
            "Use QuantumGuard's Dausos tunnel (to a server you control) for a separately verifiable post-quantum-protected overlay. "
            "Do not treat this as proof that the underlying VPN provider's session is or is not post-quantum."
        )
        not_available.append("Provider-specific negotiated handshake metadata (requires provider client API or protocol-level evidence).")

    return Assessment(
        subject="post_quantum_protection",
        status=status_overall,
        confidence=confidence,
        summary=summary,
        evidence=evidence,
        checked=checked,
        not_available=not_available,
        assumptions=assumptions,
        limitations=limitations,
        recommended_action=recommended,
    ).to_dict()


def assess_connection(vpn_detection: dict[str, Any]) -> dict[str, Any]:
    primary = vpn_detection.get("primary_detection")
    if not primary:
        return Assessment(
            subject="vpn_connection",
            status="NOT_DETECTED",
            confidence="high",
            summary="No active VPN tunnel detected by local heuristics.",
            evidence=[EvidenceItem("vpn_detection", "No tunnel-like interface/process with active status detected.", "none", "high")],
            checked=["Network adapters", "Routes", "DNS servers", "VPN processes", "Windows VPN connections"],
            not_available=["Provider account/session state"],
            assumptions=["Heuristic detection may miss uncommon VPNs."],
            limitations=["Read-only local inspection only."],
            recommended_action="Connect your VPN and refresh.",
        ).to_dict()
    provider = primary.get("detected_provider") or "Unknown"
    conf = primary.get("confidence") or "low"
    return Assessment(
        subject="vpn_connection",
        status="VERIFIED" if conf == "high" else "UNKNOWN",
        confidence=conf if conf in ("high","medium","low") else "low",
        summary=f"VPN-like tunnel detected ({provider}) with {conf} confidence based on local interface/process evidence.",
        evidence=[EvidenceItem("vpn_detection", str(primary.get("evidence", []))[:500], "tunnel_presence", conf if conf in ("high","medium","low") else "low")],
        checked=["Network adapters", "Routes", "DNS servers", "VPN processes", "Windows VPN connections"],
        not_available=["Remote server identity", "Negotiated crypto suite"],
        assumptions=["Adapter/process names reflect actual provider."],
        limitations=["Detection is heuristic; confirm in the provider app."],
        recommended_action="Review the detected interface and evidence below.",
    ).to_dict()
