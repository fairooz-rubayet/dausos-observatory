from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

import pytest
from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID

from certguard.cli import main
from certguard.core import CertGuardError, fingerprint_sha256, inspect_certificate, verify_chain, verify_pin


def make_key():
    return rsa.generate_private_key(public_exponent=65537, key_size=2048)


def make_cert(
    *,
    subject_cn: str,
    issuer_cn: str,
    key,
    issuer_key=None,
    days_valid: int = 30,
    not_before_offset_days: int = -1,
    ca: bool = False,
):
    issuer_key = issuer_key or key
    subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, subject_cn)])
    issuer = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, issuer_cn)])
    now = dt.datetime.now(dt.timezone.utc)
    cert = (
        x509.CertificateBuilder()
        .subject_name(subject)
        .issuer_name(issuer)
        .public_key(key.public_key())
        .serial_number(x509.random_serial_number())
        .not_valid_before(now + dt.timedelta(days=not_before_offset_days))
        .not_valid_after(now + dt.timedelta(days=days_valid))
        .add_extension(x509.BasicConstraints(ca=ca, path_length=None), critical=True)
        .add_extension(
            x509.SubjectAlternativeName([x509.DNSName("localhost")]),
            critical=False,
        )
        .sign(issuer_key, hashes.SHA256())
    )
    return cert


def write_pem(cert, path: Path) -> Path:
    path.write_bytes(cert.public_bytes(serialization.Encoding.PEM))
    return path


def write_der(cert, path: Path) -> Path:
    path.write_bytes(cert.public_bytes(serialization.Encoding.DER))
    return path


def test_inspect_pem(tmp_path: Path):
    key = make_key()
    cert = make_cert(subject_cn="leaf", issuer_cn="leaf", key=key)
    p = write_pem(cert, tmp_path / "leaf.pem")
    summary = inspect_certificate(p)
    assert summary.format == "pem"
    assert "CN=leaf" in summary.subject
    assert summary.is_expired is False
    assert len(summary.sha256_fingerprint) == 95  # 32 bytes colon-hex
    assert "basicConstraints" in summary.extensions


def test_inspect_der(tmp_path: Path):
    key = make_key()
    cert = make_cert(subject_cn="derleaf", issuer_cn="derleaf", key=key)
    p = write_der(cert, tmp_path / "leaf.der")
    summary = inspect_certificate(p)
    assert summary.format == "der"
    assert "CN=derleaf" in summary.subject


def test_fingerprint_stable(tmp_path: Path):
    key = make_key()
    cert = make_cert(subject_cn="fp", issuer_cn="fp", key=key)
    p = write_pem(cert, tmp_path / "fp.pem")
    s1 = inspect_certificate(p)
    s2 = inspect_certificate(p)
    assert s1.sha256_fingerprint == s2.sha256_fingerprint
    assert s1.sha256_fingerprint == fingerprint_sha256(cert)


def test_verify_pin_match_and_mismatch(tmp_path: Path):
    key = make_key()
    cert = make_cert(subject_cn="pin", issuer_cn="pin", key=key)
    p = write_pem(cert, tmp_path / "pin.pem")
    fp = fingerprint_sha256(cert)
    ok = verify_pin(p, fp)
    assert ok["match"] is True
    # also accept no-colon form
    ok2 = verify_pin(p, fp.replace(":", "").lower())
    assert ok2["match"] is True
    bad = verify_pin(p, "00:" * 31 + "00")
    assert bad["match"] is False


def test_verify_chain_valid(tmp_path: Path):
    ca_key = make_key()
    ca = make_cert(subject_cn="Test CA", issuer_cn="Test CA", key=ca_key, ca=True, days_valid=365)
    leaf_key = make_key()
    leaf = make_cert(subject_cn="leaf", issuer_cn="Test CA", key=leaf_key, issuer_key=ca_key, days_valid=30)
    leaf_p = write_pem(leaf, tmp_path / "leaf.pem")
    ca_p = write_pem(ca, tmp_path / "ca.pem")
    result = verify_chain(leaf_p, ca_p)
    assert result["verified"] is True
    assert result["signature_valid"] is True
    assert result["issuer_match"] is True


def test_verify_chain_wrong_ca(tmp_path: Path):
    ca_key = make_key()
    ca = make_cert(subject_cn="Real CA", issuer_cn="Real CA", key=ca_key, ca=True, days_valid=365)
    other_ca_key = make_key()
    other = make_cert(subject_cn="Other CA", issuer_cn="Other CA", key=other_ca_key, ca=True, days_valid=365)
    leaf_key = make_key()
    leaf = make_cert(subject_cn="leaf", issuer_cn="Real CA", key=leaf_key, issuer_key=ca_key, days_valid=30)
    leaf_p = write_pem(leaf, tmp_path / "leaf.pem")
    other_p = write_pem(other, tmp_path / "other.pem")
    result = verify_chain(leaf_p, other_p)
    assert result["verified"] is False
    assert result["issuer_match"] is False


def test_expired_cert_detected(tmp_path: Path):
    key = make_key()
    cert = make_cert(subject_cn="expired", issuer_cn="expired", key=key, days_valid=-1, not_before_offset_days=-10)
    p = write_pem(cert, tmp_path / "expired.pem")
    summary = inspect_certificate(p)
    assert summary.is_expired is True


def test_malformed_input_raises(tmp_path: Path):
    p = tmp_path / "bad.pem"
    p.write_text("this is not a cert", encoding="utf-8")
    with pytest.raises(CertGuardError):
        inspect_certificate(p)


def test_cli_inspect_json(tmp_path: Path, capsys):
    key = make_key()
    cert = make_cert(subject_cn="cli", issuer_cn="cli", key=key)
    p = write_pem(cert, tmp_path / "cli.pem")
    rc = main(["inspect", str(p), "--json"])
    assert rc == 0
    out = capsys.readouterr().out
    data = json.loads(out)
    assert data["subject"].endswith("CN=cli")
    assert "sha256_fingerprint" in data


def test_cli_verify_pin_exit_code(tmp_path: Path, capsys):
    key = make_key()
    cert = make_cert(subject_cn="pincli", issuer_cn="pincli", key=key)
    p = write_pem(cert, tmp_path / "pin.pem")
    fp = fingerprint_sha256(cert)
    rc_ok = main(["verify-pin", str(p), "--sha256", fp, "--json"])
    assert rc_ok == 0
    rc_bad = main(["verify-pin", str(p), "--sha256", "00:" * 31 + "00", "--json"])
    assert rc_bad == 2
