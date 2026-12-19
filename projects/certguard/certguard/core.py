from __future__ import annotations

import base64
import binascii
import datetime as dt
import hashlib
import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import dsa, ec, ed25519, ed448, rsa
from cryptography.x509.oid import ExtensionOID, NameOID


class CertGuardError(ValueError):
    """Safe, user-facing error."""


@dataclass
class CertificateSummary:
    source: str
    format: str
    subject: str
    issuer: str
    serial_number_hex: str
    version: str
    not_valid_before_utc: str
    not_valid_after_utc: str
    is_expired: bool
    is_not_yet_valid: bool
    signature_hash_algorithm: str | None
    public_key_type: str
    public_key_size_bits: int | None
    san_dns_names: list[str]
    san_ip_addresses: list[str]
    is_ca: bool | None
    sha256_fingerprint: str
    extensions: list[str]

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _read_bytes(path: str | Path) -> bytes:
    p = Path(path)
    if not p.exists() or not p.is_file():
        raise CertGuardError(f"File not found: {p}")
    try:
        data = p.read_bytes()
    except OSError as e:
        raise CertGuardError(f"Cannot read file: {p}: {e.__class__.__name__}") from e
    if not data:
        raise CertGuardError(f"File is empty: {p}")
    if len(data) > 2 * 1024 * 1024:
        raise CertGuardError("File is too large for CertGuard (max 2 MiB).")
    return data


def load_certificate(path: str | Path) -> tuple[x509.Certificate, str]:
    """Load a certificate from PEM or DER. Never returns private key material."""
    data = _read_bytes(path)
    # Try PEM first
    try:
        cert = x509.load_pem_x509_certificate(data)
        return cert, "pem"
    except Exception:
        pass
    # Try DER
    try:
        cert = x509.load_der_x509_certificate(data)
        return cert, "der"
    except Exception as e:
        # Do not echo file contents; give a safe parse error.
        raise CertGuardError(
            f"Unable to parse X.509 certificate (expected PEM or DER): {Path(path).name}: {e.__class__.__name__}"
        ) from e


def load_certificates(path: str | Path) -> list[tuple[x509.Certificate, str]]:
    """Load one or more PEM certificates (or a single DER cert)."""
    data = _read_bytes(path)
    certs: list[tuple[x509.Certificate, str]] = []
    # PEM may contain multiple certs
    try:
        pem_certs = x509.load_pem_x509_certificates(data)
        if pem_certs:
            return [(c, "pem") for c in pem_certs]
    except Exception:
        pass
    # Single PEM
    try:
        return [(x509.load_pem_x509_certificate(data), "pem")]
    except Exception:
        pass
    # DER
    try:
        return [(x509.load_der_x509_certificate(data), "der")]
    except Exception as e:
        raise CertGuardError(
            f"Unable to parse X.509 certificate(s) (expected PEM or DER): {Path(path).name}: {e.__class__.__name__}"
        ) from e


def _name_to_str(name: x509.Name) -> str:
    parts: list[str] = []
    for attr in name:
        oid = attr.oid
        label = {
            NameOID.COMMON_NAME: "CN",
            NameOID.ORGANIZATION_NAME: "O",
            NameOID.ORGANIZATIONAL_UNIT_NAME: "OU",
            NameOID.COUNTRY_NAME: "C",
            NameOID.STATE_OR_PROVINCE_NAME: "ST",
            NameOID.LOCALITY_NAME: "L",
        }.get(oid, oid.dotted_string)
        parts.append(f"{label}={attr.value}")
    return ", ".join(parts) if parts else "(empty)"


def _public_key_info(cert: x509.Certificate) -> tuple[str, int | None]:
    pk = cert.public_key()
    if isinstance(pk, rsa.RSAPublicKey):
        return "RSA", pk.key_size
    if isinstance(pk, ec.EllipticCurvePublicKey):
        return f"EC ({pk.curve.name})", pk.curve.key_size
    if isinstance(pk, ed25519.Ed25519PublicKey):
        return "Ed25519", 256
    if isinstance(pk, ed448.Ed448PublicKey):
        return "Ed448", 448
    if isinstance(pk, dsa.DSAPublicKey):
        return "DSA", pk.key_size
    # Unknown/public but not private (e.g. ML-DSA may appear as unsupported in older cryptography)
    return pk.__class__.__name__, None


def fingerprint_sha256(cert: x509.Certificate) -> str:
    der = cert.public_bytes(serialization.Encoding.DER)
    digest = hashlib.sha256(der).hexdigest().upper()
    return ":".join(digest[i : i + 2] for i in range(0, len(digest), 2))


def _normalize_fingerprint(value: str) -> str:
    # Accept colon/space/no-separator hex, or base64.
    v = value.strip()
    if not v:
        raise CertGuardError("Fingerprint value is empty.")
    # hex with separators
    hexish = v.replace(":", "").replace(" ", "").lower()
    if len(hexish) == 64 and all(c in "0123456789abcdef" for c in hexish):
        return ":".join(hexish[i : i + 2].upper() for i in range(0, 64, 2))
    # try base64
    try:
        raw = base64.b64decode(v, validate=True)
        if len(raw) == 32:
            return ":".join(f"{b:02X}" for b in raw)
    except (binascii.Error, ValueError):
        pass
    raise CertGuardError(
        "Invalid SHA-256 fingerprint format. Expected 64 hex chars (with or without colons) or base64 of 32 bytes."
    )


def _san(cert: x509.Certificate) -> tuple[list[str], list[str]]:
    try:
        ext = cert.extensions.get_extension_for_oid(ExtensionOID.SUBJECT_ALTERNATIVE_NAME)
        san = ext.value  # type: ignore[assignment]
        dns = list(san.get_values_for_type(x509.DNSName))
        ips = [str(ip) for ip in san.get_values_for_type(x509.IPAddress)]
        return dns, ips
    except x509.ExtensionNotFound:
        return [], []


def _is_ca(cert: x509.Certificate) -> bool | None:
    try:
        ext = cert.extensions.get_extension_for_oid(ExtensionOID.BASIC_CONSTRAINTS)
        return bool(ext.value.ca)  # type: ignore[attr-defined]
    except x509.ExtensionNotFound:
        return None


def _extension_names(cert: x509.Certificate) -> list[str]:
    names: list[str] = []
    for ext in cert.extensions:
        oid = ext.oid
        known = {
            ExtensionOID.SUBJECT_ALTERNATIVE_NAME: "subjectAltName",
            ExtensionOID.BASIC_CONSTRAINTS: "basicConstraints",
            ExtensionOID.KEY_USAGE: "keyUsage",
            ExtensionOID.EXTENDED_KEY_USAGE: "extendedKeyUsage",
            ExtensionOID.SUBJECT_KEY_IDENTIFIER: "subjectKeyIdentifier",
            ExtensionOID.AUTHORITY_KEY_IDENTIFIER: "authorityKeyIdentifier",
            ExtensionOID.CERTIFICATE_POLICIES: "certificatePolicies",
            ExtensionOID.CRL_DISTRIBUTION_POINTS: "crlDistributionPoints",
            ExtensionOID.AUTHORITY_INFORMATION_ACCESS: "authorityInfoAccess",
        }
        names.append(known.get(oid, oid.dotted_string))
    return names


def inspect_certificate(path: str | Path) -> CertificateSummary:
    cert, fmt = load_certificate(path)
    now = dt.datetime.now(dt.timezone.utc)
    # Use UTC-aware properties when available
    not_before = getattr(cert, "not_valid_before_utc", None) or cert.not_valid_before.replace(tzinfo=dt.timezone.utc)
    not_after = getattr(cert, "not_valid_after_utc", None) or cert.not_valid_after.replace(tzinfo=dt.timezone.utc)
    sig_hash = cert.signature_hash_algorithm.name if cert.signature_hash_algorithm else None
    pk_type, pk_bits = _public_key_info(cert)
    dns, ips = _san(cert)
    return CertificateSummary(
        source=str(Path(path)),
        format=fmt,
        subject=_name_to_str(cert.subject),
        issuer=_name_to_str(cert.issuer),
        serial_number_hex=format(cert.serial_number, "x"),
        version=cert.version.name,
        not_valid_before_utc=not_before.isoformat(),
        not_valid_after_utc=not_after.isoformat(),
        is_expired=now > not_after,
        is_not_yet_valid=now < not_before,
        signature_hash_algorithm=sig_hash,
        public_key_type=pk_type,
        public_key_size_bits=pk_bits,
        san_dns_names=dns,
        san_ip_addresses=ips,
        is_ca=_is_ca(cert),
        sha256_fingerprint=fingerprint_sha256(cert),
        extensions=_extension_names(cert),
    )


def verify_pin(path: str | Path, expected_sha256: str) -> dict[str, Any]:
    cert, fmt = load_certificate(path)
    actual = fingerprint_sha256(cert)
    expected = _normalize_fingerprint(expected_sha256)
    return {
        "source": str(Path(path)),
        "format": fmt,
        "algorithm": "sha256-der",
        "expected": expected,
        "actual": actual,
        "match": actual == expected,
    }


def verify_chain(cert_path: str | Path, ca_bundle_path: str | Path) -> dict[str, Any]:
    """Verify a certificate against a CA bundle of trusted cert(s).

    This performs a basic chain verification against the provided trust anchors only.
    It does NOT use the system trust store and does NOT claim Dausos ML-DSA runtime
    validation unless the underlying library supports the certificate algorithm.
    """
    leaf, fmt = load_certificate(cert_path)
    ca_certs = [c for c, _ in load_certificates(ca_bundle_path)]
    if not ca_certs:
        raise CertGuardError("CA bundle contains no certificates.")
    return _basic_chain_verify(leaf, fmt, ca_certs, ca_bundle_path)


def _basic_chain_verify(leaf: x509.Certificate, fmt: str, ca_certs: list[x509.Certificate], ca_bundle_path: str | Path) -> dict[str, Any]:
    from cryptography.hazmat.primitives.asymmetric import padding

    now = dt.datetime.now(dt.timezone.utc)
    not_before = getattr(leaf, "not_valid_before_utc", None) or leaf.not_valid_before.replace(tzinfo=dt.timezone.utc)
    not_after = getattr(leaf, "not_valid_after_utc", None) or leaf.not_valid_after.replace(tzinfo=dt.timezone.utc)
    time_valid = not_before <= now <= not_after

    trusted_subjects = {c.subject.rfc4514_string(): c for c in ca_certs}
    issuer_name = leaf.issuer.rfc4514_string()
    issuer = trusted_subjects.get(issuer_name)
    signature_valid = False
    issuer_match = issuer is not None
    error: str | None = None

    if issuer is None:
        # Allow explicit trust-anchor match by fingerprint (self-signed/trusted leaf case).
        leaf_fp = fingerprint_sha256(leaf)
        ca_fps = {fingerprint_sha256(c) for c in ca_certs}
        if leaf_fp in ca_fps:
            issuer_match = True
            signature_valid = True
            issuer_name = leaf.subject.rfc4514_string() + " (trusted anchor)"
        else:
            error = "No trusted issuer found in CA bundle for leaf certificate issuer."
    else:
        try:
            pub = issuer.public_key()
            sig_hash = leaf.signature_hash_algorithm
            if isinstance(pub, rsa.RSAPublicKey):
                if sig_hash is None:
                    raise CertGuardError("RSA certificate missing signature hash algorithm.")
                pub.verify(leaf.signature, leaf.tbs_certificate_bytes, padding.PKCS1v15(), sig_hash)
                signature_valid = True
            elif isinstance(pub, ec.EllipticCurvePublicKey):
                if sig_hash is None:
                    raise CertGuardError("EC certificate missing signature hash algorithm.")
                pub.verify(leaf.signature, leaf.tbs_certificate_bytes, ec.ECDSA(sig_hash))
                signature_valid = True
            elif isinstance(pub, ed25519.Ed25519PublicKey):
                pub.verify(leaf.signature, leaf.tbs_certificate_bytes)
                signature_valid = True
            elif isinstance(pub, ed448.Ed448PublicKey):
                pub.verify(leaf.signature, leaf.tbs_certificate_bytes)
                signature_valid = True
            else:
                error = f"Issuer public key type not supported for signature verification: {pub.__class__.__name__}"
        except CertGuardError as e:
            error = str(e)
        except Exception as e:
            error = f"Signature verification failed: {e.__class__.__name__}"
            signature_valid = False

    verified = bool(issuer_match and signature_valid and time_valid and error is None)
    return {
        "leaf_subject": str(leaf.subject.rfc4514_string()),
        "leaf_issuer": issuer_name,
        "ca_bundle": str(Path(ca_bundle_path)),
        "ca_count": len(ca_certs),
        "issuer_match": issuer_match,
        "signature_valid": signature_valid,
        "time_valid": time_valid,
        "verified": verified,
        "format": fmt,
        "error": error,
        "note": "Basic chain verification against provided trusted CA bundle only. Does not use system trust store. Does not claim Dausos ML-DSA runtime validation unless the underlying library supports the certificate algorithm.",
    }


def to_human(summary: dict[str, Any]) -> str:
    lines: list[str] = []
    for k, v in summary.items():
        if isinstance(v, list):
            lines.append(f"{k}:")
            for item in v:
                lines.append(f"  - {item}")
        else:
            lines.append(f"{k}: {v}")
    return "\n".join(lines)


def to_json(data: dict[str, Any]) -> str:
    return json.dumps(data, indent=2, ensure_ascii=False)
