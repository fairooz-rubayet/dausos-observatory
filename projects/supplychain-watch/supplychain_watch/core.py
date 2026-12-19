from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any


MANIFEST_NAMES = {
    "package.json": "npm",
    "package-lock.json": "npm-lock",
    "pyproject.toml": "python-pyproject",
    "requirements.txt": "python-requirements",
    "Cargo.toml": "rust-cargo",
    "Cargo.lock": "rust-cargo-lock",
    "go.mod": "go",
}


@dataclass
class ManifestReport:
    path: str
    type: str
    sha256: str
    dependencies: list[dict[str, str]]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda: f.read(65536), b''):
            h.update(chunk)
    return h.hexdigest()


def _parse_requirements(text: str) -> list[dict[str, str]]:
    deps = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith('#') or line.startswith('-'):
            continue
        name = line
        version = ""
        for sep in ["==", ">=", "<=", "~=", "!=", ">", "<"]:
            if sep in line:
                name, version = line.split(sep, 1)
                version = sep + version.strip()
                break
        deps.append({"name": name.strip(), "version": version.strip(), "license": "unknown (not resolved)"})
    return deps


def _parse_package_json(text: str) -> list[dict[str, str]]:
    data = json.loads(text)
    deps = []
    for section in ["dependencies", "devDependencies"]:
        obj = data.get(section, {}) or {}
        if isinstance(obj, dict):
            for k, v in obj.items():
                deps.append({"name": str(k), "version": str(v), "license": "unknown (not resolved)", "section": section})
    return deps


def _parse_pyproject(text: str) -> list[dict[str, str]]:
    # Minimal parser: extract dependency strings from dependencies = [ ... ] lines.
    deps: list[dict[str, str]] = []
    in_deps = False
    for line in text.splitlines():
        s = line.strip()
        if s.startswith("dependencies") and "[" in s:
            in_deps = True
            # inline list
            if "]" in s:
                in_deps = False
            # extract quoted items on this line too
        if in_deps or (s.startswith("dependencies") and "[" in s):
            # find quoted strings
            cur = ""
            in_q = False
            quote = ''
            for ch in s:
                if ch in ('"', "'"):
                    if not in_q:
                        in_q = True
                        quote = ch
                        cur = ""
                    elif quote == ch:
                        in_q = False
                        if cur and not cur.endswith(":"):
                            name = cur
                            version = ""
                            for sep in ["==", ">=", "<=", "~=", "!=", ">", "<"]:
                                if sep in cur:
                                    name, version = cur.split(sep, 1)
                                    version = sep + version
                                    break
                            deps.append({"name": name.strip(), "version": version.strip(), "license": "unknown (not resolved)"})
                        cur = ""
                    else:
                        cur += ch
                elif in_q:
                    cur += ch
            if "]" in s:
                in_deps = False
    return deps


def _parse_cargo_toml(text: str) -> list[dict[str, str]]:
    deps = []
    in_deps = False
    for line in text.splitlines():
        s = line.strip()
        if s.startswith('['):
            in_deps = s == '[dependencies]' or s == '[dev-dependencies]' or s == '[build-dependencies]'
            continue
        if in_deps and '=' in s and not s.startswith('#'):
            name, val = s.split('=', 1)
            deps.append({"name": name.strip().strip('"'), "version": val.strip().strip('"'), "license": "unknown (not resolved)"})
    return deps


def scan_path(root: str | Path) -> dict[str, Any]:
    rootp = Path(root)
    if not rootp.exists():
        raise FileNotFoundError(f"Path not found: {rootp}")
    manifests: list[ManifestReport] = []
    for p in sorted(rootp.rglob("*")):
        if not p.is_file():
            continue
        if p.name in MANIFEST_NAMES:
            # skip vendored dirs
            if any(part in {".git", "node_modules", ".venv", "target", "dist"} for part in p.parts):
                continue
            text = p.read_text(encoding="utf-8", errors="replace")
            kind = MANIFEST_NAMES[p.name]
            if p.name == "requirements.txt":
                deps = _parse_requirements(text)
            elif p.name == "package.json":
                deps = _parse_package_json(text)
            elif p.name == "pyproject.toml":
                deps = _parse_pyproject(text)
            elif p.name == "Cargo.toml":
                deps = _parse_cargo_toml(text)
            else:
                deps = []
            manifests.append(ManifestReport(
                path=str(p), type=kind, sha256=sha256_file(p), dependencies=deps
            ))
    return {
        "tool": "supplychain-watch",
        "root": str(rootp),
        "manifest_count": len(manifests),
        "manifests": [asdict(m) for m in manifests],
        "note": "Local inventory only. Licenses are not resolved from registries; verify dependency licenses before redistribution. No network access performed.",
    }
