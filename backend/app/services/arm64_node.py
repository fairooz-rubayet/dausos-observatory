from __future__ import annotations
import json
import subprocess
import threading
import time
from pathlib import Path
from typing import Any

from app.core.config import settings

# Strict allowlist: command name -> remote argv (no shell)
ALLOWED_COMMANDS: dict[str, list[str]] = {
    "status": ["/home/user/quantumguard-arm64/bin/qg-node", "status"],
    "diagnostics": ["/home/user/quantumguard-arm64/bin/qg-node", "diagnostics"],
    "test": ["/home/user/quantumguard-arm64/bin/qg-node", "test"],
    "e2e": ["sudo", "-n", "/bin/bash", "/home/user/quantumguard-arm64/bin/qg-e2e.sh"],
    "report": ["/home/user/quantumguard-arm64/bin/qg-node", "report"],
}

SENSITIVE_MARKERS = ("PRIVATE KEY", "BEGIN OPENSSH PRIVATE KEY", "password", "token", "secret")


class Arm64NodeError(RuntimeError):
    pass


class Arm64NodeBusyError(Arm64NodeError):
    pass


class Arm64NodeService:
    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._active: str | None = None

    def _ssh_base(self) -> list[str]:
        key = Path(settings.arm64_node_ssh_key)
        kh = Path(settings.arm64_node_known_hosts)
        if not key.exists():
            raise Arm64NodeError(f"SSH key not found: {key}")
        if not kh.exists():
            raise Arm64NodeError(f"Pinned known_hosts not found: {kh}")
        return [
            "ssh",
            "-i", str(key),
            "-o", "BatchMode=yes",
            "-o", "StrictHostKeyChecking=yes",
            "-o", f"UserKnownHostsFile={kh}",
            "-o", f"ConnectTimeout={settings.arm64_node_connect_timeout}",
            "-o", "IdentitiesOnly=yes",
            "-o", "PasswordAuthentication=no",
            "-o", "KbdInteractiveAuthentication=no",
            "-p", str(settings.arm64_node_port),
            f"{settings.arm64_node_user}@{settings.arm64_node_host}",
        ]

    def _run(self, argv: list[str], timeout: int) -> dict[str, Any]:
        if not argv or argv[0] not in ALLOWED_COMMANDS:
            # argv[0] here is the logical name
            pass
        cmd_name = argv[0]
        if cmd_name not in ALLOWED_COMMANDS:
            raise Arm64NodeError(f"Command not allowed: {cmd_name}")
        remote = ALLOWED_COMMANDS[cmd_name]
        full = self._ssh_base() + ["--"] + remote
        started = time.time()
        try:
            proc = subprocess.run(
                full,
                capture_output=True,
                text=True,
                timeout=timeout,
                encoding="utf-8",
                errors="replace",
            )
        except subprocess.TimeoutExpired as e:
            out = (e.stdout or "") if isinstance(e.stdout, str) else ""
            err = (e.stderr or "") if isinstance(e.stderr, str) else ""
            return {
                "ok": False,
                "command": cmd_name,
                "exit_code": None,
                "timeout": True,
                "duration_s": round(time.time() - started, 2),
                "stdout": out[-20000:],
                "stderr": err[-8000:],
            }
        stdout = (proc.stdout or "")[-40000:]
        stderr = (proc.stderr or "")[-8000:]
        # redact obvious secret markers from stderr/stdout just in case
        for m in SENSITIVE_MARKERS:
            if m.lower() in ("password", "token", "secret"):
                continue
            if m in stdout:
                stdout = stdout.replace(m, "[REDACTED]")
            if m in stderr:
                stderr = stderr.replace(m, "[REDACTED]")
        return {
            "ok": proc.returncode == 0,
            "command": cmd_name,
            "exit_code": proc.returncode,
            "timeout": False,
            "duration_s": round(time.time() - started, 2),
            "stdout": stdout,
            "stderr": stderr,
        }

    def run_command(self, name: str, timeout: int | None = None) -> dict[str, Any]:
        if name not in ALLOWED_COMMANDS:
            raise Arm64NodeError(f"Command not allowed: {name}")
        timeout = timeout or settings.arm64_node_cmd_timeout
        if name == "e2e":
            timeout = timeout or settings.arm64_node_e2e_timeout
        # prevent concurrent e2e (and be conservative for others)
        with self._lock:
            if self._active is not None:
                raise Arm64NodeBusyError(f"Another node command is running: {self._active}")
            self._active = name
        try:
            return self._run([name], timeout=timeout)
        finally:
            with self._lock:
                self._active = None

    def status(self) -> dict[str, Any]:
        return self.run_command("status")

    def diagnostics(self) -> dict[str, Any]:
        return self.run_command("diagnostics")

    def test(self) -> dict[str, Any]:
        return self.run_command("test", timeout=max(settings.arm64_node_cmd_timeout, 120))

    def report(self) -> dict[str, Any]:
        return self.run_command("report", timeout=max(settings.arm64_node_cmd_timeout, 120))

    def e2e(self) -> dict[str, Any]:
        res = self.run_command("e2e", timeout=settings.arm64_node_e2e_timeout)
        # try to extract JSON from stdout
        parsed = None
        for line in reversed((res.get("stdout") or "").splitlines()):
            line = line.strip()
            if line.startswith("{") and line.endswith("}"):
                try:
                    parsed = json.loads(line)
                    break
                except Exception:
                    pass
        res["result"] = parsed
        # normalize status
        if parsed and isinstance(parsed, dict):
            res["e2e_status"] = parsed.get("status", "NOT_VERIFIED")
        else:
            res["e2e_status"] = "NOT_VERIFIED" if not res.get("ok") else "PASS"
        return res

    def connectivity(self) -> dict[str, Any]:
        try:
            res = self.run_command("status")
            online = bool(res.get("ok"))
            return {"online": online, "host": settings.arm64_node_host, "hostname": "qg-arm64-node" if online else None, "probe": res}
        except Arm64NodeBusyError:
            return {"online": True, "host": settings.arm64_node_host, "hostname": "qg-arm64-node", "busy": True}
        except Exception as e:
            return {"online": False, "host": settings.arm64_node_host, "hostname": None, "error": str(e)}

    def latest_e2e_report(self) -> dict[str, Any]:
        # fetch latest JSON report via a fixed safe command (cat latest e2e json) - but we need allowlist.
        # use report command output + a dedicated safe fetch by listing known dir through status? simpler: run a fixed allowlisted command.
        return {"note": "Use e2e endpoint for live run; reports are stored on node under ~/quantumguard-arm64/reports/e2e/"}


arm64_node_service = Arm64NodeService()
