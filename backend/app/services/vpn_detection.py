from __future__ import annotations

import json
import platform
import re
import shutil
import socket
import subprocess
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from typing import Any

# Read-only Windows diagnostics. No network configuration changes.

def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _run_powershell(script: str, timeout: int = 10) -> tuple[int, str, str]:
    """Run a fixed PowerShell script (no user input interpolation)."""
    exe = shutil.which("powershell") or shutil.which("pwsh")
    if not exe:
        return 127, "", "PowerShell not found"
    try:
        proc = subprocess.run(
            [exe, "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script],
            capture_output=True, text=True, timeout=timeout, encoding="utf-8", errors="replace",
        )
        return proc.returncode, proc.stdout.strip(), proc.stderr.strip()
    except Exception as e:
        return 1, "", f"{e.__class__.__name__}: {e}"


def _ps_json(script: str, timeout: int = 10) -> Any:
    code, out, err = _run_powershell(script, timeout=timeout)
    if code != 0 or not out:
        return {"_error": err or f"exit {code}", "_rc": code}
    try:
        return json.loads(out)
    except Exception:
        # Sometimes PS returns multiple objects not as array
        try:
            return json.loads("[" + out.replace("}\r\n{", "},{").replace("}\n{", "},{") + "]")
        except Exception:
            return {"_error": "json_parse_failed", "_raw": out[:2000]}


@dataclass
class Evidence:
    source: str
    detail: str
    confidence: str  # high|medium|low
    timestamp: str = field(default_factory=_now)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def get_network_interfaces() -> list[dict[str, Any]]:
    if platform.system() != "Windows":
        return []
    # Fixed command, no user input
    data = _ps_json(
        "Get-NetAdapter | Select-Object Name,InterfaceDescription,Status,MacAddress,LinkSpeed,ifIndex,InterfaceGuid | ConvertTo-Json -Depth 4"
    )
    if isinstance(data, dict) and "_error" in data:
        return [{"error": data["_error"]}]
    items = data if isinstance(data, list) else [data]
    # normalize
    out = []
    for it in items:
        if not isinstance(it, dict):
            continue
        out.append({
            "name": it.get("Name"),
            "description": it.get("InterfaceDescription"),
            "status": it.get("Status"),
            "mac": it.get("MacAddress"),
            "link_speed": it.get("LinkSpeed"),
            "if_index": it.get("ifIndex"),
            "guid": it.get("InterfaceGuid"),
        })
    return out


def get_ip_addresses() -> list[dict[str, Any]]:
    if platform.system() != "Windows":
        return []
    data = _ps_json(
        "Get-NetIPAddress | Where-Object {$_.IPAddress -notlike 'fe80*'} | Select-Object InterfaceAlias,InterfaceIndex,IPAddress,AddressFamily,PrefixLength | ConvertTo-Json -Depth 4"
    )
    if isinstance(data, dict) and "_error" in data:
        return []
    items = data if isinstance(data, list) else [data]
    return [x for x in items if isinstance(x, dict)]


def get_routes() -> list[dict[str, Any]]:
    if platform.system() != "Windows":
        return []
    data = _ps_json(
        "Get-NetRoute -AddressFamily IPv4 | Select-Object -First 80 DestinationPrefix,NextHop,InterfaceAlias,InterfaceIndex,RouteMetric,PolicyStore | ConvertTo-Json -Depth 4"
    )
    if isinstance(data, dict) and "_error" in data:
        return []
    items = data if isinstance(data, list) else [data]
    return [x for x in items if isinstance(x, dict)]


def get_dns_servers() -> list[dict[str, Any]]:
    if platform.system() != "Windows":
        return []
    data = _ps_json(
        "Get-DnsClientServerAddress | Select-Object InterfaceAlias,InterfaceIndex,AddressFamily,ServerAddresses | ConvertTo-Json -Depth 4"
    )
    if isinstance(data, dict) and "_error" in data:
        return []
    items = data if isinstance(data, list) else [data]
    return [x for x in items if isinstance(x, dict)]


def get_vpn_connections() -> list[dict[str, Any]]:
    """Windows built-in VPN connections (Get-VpnConnection). May be empty."""
    if platform.system() != "Windows":
        return []
    data = _ps_json(
        "Get-VpnConnection -ErrorAction SilentlyContinue | Select-Object Name,ServerAddress,TunnelType,ConnectionStatus,SplitTunneling,AuthenticationMethod | ConvertTo-Json -Depth 4"
    )
    if isinstance(data, dict) and "_error" in data:
        return []
    items = data if isinstance(data, list) else [data]
    return [x for x in items if isinstance(x, dict)]


KNOWN_VPN_PROCESSES = {
    # name substring (lower) -> (provider, protocol_hint)
    "protonvpn": ("Proton VPN", "WireGuard/OpenVPN/IKEv2 (app-managed)"),
    "wireguard": ("WireGuard", "WireGuard"),
    "openvpn": ("OpenVPN", "OpenVPN"),
    "nordvpn": ("NordVPN", "NordLynx/OpenVPN/IKEv2 (app-managed)"),
    "surfshark": ("Surfshark", "WireGuard/OpenVPN/IKEv2 (app-managed)"),
    "expressvpn": ("ExpressVPN", "Lightway/OpenVPN/IKEv2 (app-managed)"),
    "mullvad": ("Mullvad VPN", "WireGuard/OpenVPN (app-managed)"),
    "windscribe": ("Windscribe", "WireGuard/OpenVPN/IKEv2 (app-managed)"),
    "ivpn": ("IVPN", "WireGuard/OpenVPN (app-managed)"),
    "cloudflare": ("Cloudflare WARP", "MASQUE/WireGuard (app-managed)"),
    "warp-svc": ("Cloudflare WARP", "MASQUE/WireGuard (app-managed)"),
    "tailscale": ("Tailscale", "WireGuard (Tailnet)"),
    "zerotier": ("ZeroTier", "ZeroTier overlay"),
    "openconnect": ("OpenConnect", "OpenConnect/AnyConnect"),
    "forticlient": ("FortiClient", "IPsec/SSL VPN"),
    "cisco": ("Cisco AnyConnect/Secure Client", "AnyConnect/IPsec"),
    "globalprotect": ("GlobalProtect", "IPsec/SSL VPN"),
    "dausos": ("Dausos", "Dausos (post-quantum VPN)"),
}


def get_running_vpn_processes() -> list[dict[str, Any]]:
    if platform.system() != "Windows":
        return []
    data = _ps_json(
        "Get-Process | Select-Object -Property Name,Id,Path -ErrorAction SilentlyContinue | ConvertTo-Json -Depth 3"
    )
    if isinstance(data, dict) and "_error" in data:
        return []
    items = data if isinstance(data, list) else [data]
    found = []
    seen = set()
    for it in items:
        if not isinstance(it, dict):
            continue
        name = str(it.get("Name") or "")
        lname = name.lower()
        for key, (provider, proto) in KNOWN_VPN_PROCESSES.items():
            if key in lname:
                marker = f"{provider}:{name}"
                if marker in seen:
                    continue
                seen.add(marker)
                found.append({
                    "process_name": name,
                    "pid": it.get("Id"),
                    "provider_hint": provider,
                    "protocol_hint": proto,
                    "path": it.get("Path"),
                    "evidence": f"Running process name contains '{key}'",
                })
                break
    return found


TUNNEL_INTERFACE_HINTS = [
    ("wireguard", "WireGuard", "WireGuard"),
    ("wintun", "WireGuard/Wintun", "WireGuard (Wintun)"),
    ("proton", "Proton VPN", "WireGuard/OpenVPN/IKEv2 (app-managed)"),
    ("tap-windows", "OpenVPN", "OpenVPN (TAP)"),
    ("tap-windows6", "OpenVPN", "OpenVPN (TAP)"),
    ("openvpn", "OpenVPN", "OpenVPN"),
    ("nordlynx", "NordVPN", "NordLynx (WireGuard)"),
    ("surfshark", "Surfshark", "WireGuard/OpenVPN"),
    ("tailscale", "Tailscale", "WireGuard (Tailnet)"),
    ("cloudflare", "Cloudflare WARP", "MASQUE/WireGuard"),
    ("warp", "Cloudflare WARP", "MASQUE/WireGuard"),
    ("zerotier", "ZeroTier", "ZeroTier overlay"),
    ("forti", "FortiClient", "IPsec/SSL VPN"),
    ("anyconnect", "Cisco AnyConnect", "AnyConnect/IPsec"),
    ("dausos", "Dausos", "Dausos"),
    ("tun", "Generic TUN", "TUN (unknown)"),
]


def classify_interfaces(interfaces: list[dict[str, Any]], processes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    proc_providers = {p.get("provider_hint") for p in processes}
    results = []
    for itf in interfaces:
        name = str(itf.get("name") or "")
        desc = str(itf.get("description") or "")
        hay = f"{name} {desc}".lower()
        matches = []
        for needle, provider, proto in TUNNEL_INTERFACE_HINTS:
            if needle in hay:
                matches.append({"provider_hint": provider, "protocol_hint": proto, "matched": needle})
        # boost confidence if process also seen
        provider = None
        protocol = None
        confidence = "low"
        evidence = []
        if matches:
            # prefer most specific (non-generic) match
            specific = [m for m in matches if m["provider_hint"] not in ("Generic TUN",)]
            pick = specific[0] if specific else matches[0]
            provider = pick["provider_hint"]
            protocol = pick["protocol_hint"]
            evidence.append(Evidence("interface", f"Interface '{name}' ({desc}) matched '{pick['matched']}'", "medium").to_dict())
            confidence = "medium"
            if provider in proc_providers:
                confidence = "high"
                evidence.append(Evidence("process+interface", f"Matching VPN process also running for {provider}", "high").to_dict())
        else:
            # if a known VPN process exists but no interface match, still note
            if itf.get("status") == "Up" and any(k in hay for k in ["vpn", "virtual", "tunnel"]):
                provider = "Unknown VPN/tunnel"
                protocol = "Unknown"
                confidence = "low"
                evidence.append(Evidence("interface", f"Interface '{name}' ({desc}) looks virtual/tunnel but provider unknown", "low").to_dict())

        if matches or (provider and provider != "Unknown VPN/tunnel") or any(k in hay for k in ["vpn", "virtual", "tunnel"]):
            results.append({
                "interface": itf,
                "detected_provider": provider,
                "detected_protocol": protocol,
                "confidence": confidence,
                "evidence": evidence,
                "limitations": [
                    "Provider/protocol identification is heuristic based on local adapter/process names.",
                    "It does NOT prove which cryptographic handshake is negotiated by the remote VPN server.",
                ],
            })
    return results


def detect_vpn() -> dict[str, Any]:
    ts = _now()
    interfaces = get_network_interfaces()
    processes = get_running_vpn_processes()
    vpn_connections = get_vpn_connections()
    routes = get_routes()
    dns = get_dns_servers()
    ip_addrs = get_ip_addresses()

    classified = classify_interfaces(interfaces, processes)

    # determine overall status
    active_vpn = [c for c in classified if c.get("confidence") in ("high", "medium") and c.get("interface", {}).get("status") == "Up"]
    unknown_vpn = [c for c in classified if c.get("detected_provider") in ("Unknown VPN/tunnel", "Generic TUN")]
    any_vpn_process = len(processes) > 0
    any_win_vpn = any(str(v.get("ConnectionStatus","")).lower() == "connected" for v in vpn_connections)

    if active_vpn or any_win_vpn:
        status = "CONNECTED"
    elif any_vpn_process or unknown_vpn:
        status = "DETECTING"  # evidence of VPN software but no confirmed active tunnel interface
    else:
        status = "DISCONNECTED"

    primary = active_vpn[0] if active_vpn else (classified[0] if classified else None)

    return {
        "status": status,
        "timestamp": ts,
        "platform": platform.platform(),
        "primary_detection": primary,
        "detected_tunnels": classified,
        "vpn_processes": processes,
        "windows_vpn_connections": vpn_connections,
        "interfaces": interfaces,
        "ip_addresses": ip_addrs,
        "routes": routes,
        "dns_servers": dns,
        "limitations": [
            "Read-only local inspection. No traffic interception, no credential access, no provider API calls.",
            "Cryptographic algorithms actually negotiated by a third-party VPN are usually NOT observable from local OS state alone.",
            "When negotiation evidence is unavailable, QuantumGuard reports UNKNOWN rather than guessing.",
        ],
    }
