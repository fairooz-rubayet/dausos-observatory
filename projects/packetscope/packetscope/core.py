from __future__ import annotations

import ipaddress
import json
import struct
from collections import Counter
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any


class PacketScopeError(ValueError):
    pass


@dataclass
class PcapSummary:
    file: str
    format: str
    packets_total: int
    bytes_total: int
    avg_packet_size: float
    linktype: int | None
    protocols: dict[str, int]
    top_src_ips: list[dict[str, Any]]
    top_dst_ips: list[dict[str, Any]]
    top_dst_ports: list[dict[str, Any]]
    notes: list[str]


def _redact_ip(ip: str) -> str:
    try:
        addr = ipaddress.ip_address(ip)
        if isinstance(addr, ipaddress.IPv4Address):
            parts = ip.split('.')
            return f"{parts[0]}.{parts[1]}.x.x"
        return str(addr).split(':')[0] + ":*:*:*:*:*:*:*"
    except ValueError:
        return "redacted"


def parse_pcap(path: str | Path, redact: bool = True, max_packets: int = 200000) -> PcapSummary:
    p = Path(path)
    if not p.exists() or not p.is_file():
        raise PacketScopeError(f"File not found: {p}")
    data = p.read_bytes()
    if len(data) < 24:
        raise PacketScopeError("File too small to be a pcap capture.")

    magic = data[:4]
    # classic pcap
    if magic == b"\xd4\xc3\xb2\xa1":
        endian = "<"
    elif magic == b"\xa1\xb2\xc3\xd4":
        endian = ">"
    elif magic == b"\x0a\x0d\x0d\x0a":
        # pcapng - basic support: count blocks roughly? We'll report limited support.
        return PcapSummary(
            file=str(p), format="pcapng", packets_total=0, bytes_total=len(data), avg_packet_size=0.0,
            linktype=None, protocols={}, top_src_ips=[], top_dst_ips=[], top_dst_ports=[],
            notes=["pcapng detected. Deep packet counting is not implemented in the stdlib-only parser; convert to pcap for full summary or use Observatory's scapy importer."]
        )
    else:
        raise PacketScopeError("Unsupported capture format (expected pcap or pcapng).")

    ver_major, ver_minor, thiszone, sigfigs, snaplen, linktype = struct.unpack(endian + "HHIIII", data[4:24])
    offset = 24
    total = 0
    bytes_total = 0
    proto_counter: Counter[str] = Counter()
    src_counter: Counter[str] = Counter()
    dst_counter: Counter[str] = Counter()
    dport_counter: Counter[str] = Counter()
    notes: list[str] = ["Metadata-only summary. No payload inspection or decryption."]

    while offset + 16 <= len(data) and total < max_packets:
        ts_sec, ts_usec, incl_len, orig_len = struct.unpack(endian + "IIII", data[offset:offset+16])
        offset += 16
        if incl_len > len(data) - offset:
            notes.append("Truncated packet record encountered; parsing stopped safely.")
            break
        pkt = data[offset:offset+incl_len]
        offset += incl_len
        total += 1
        bytes_total += incl_len

        # Ethernet (linktype 1) basic parsing
        if linktype == 1 and len(pkt) >= 14:
            eth_type = struct.unpack("!H", pkt[12:14])[0]
            if eth_type == 0x0800 and len(pkt) >= 34:  # IPv4
                ip = pkt[14:]
                ihl = (ip[0] & 0x0F) * 4
                if ihl >= 20 and len(ip) >= ihl:
                    proto = ip[9]
                    src = ".".join(str(b) for b in ip[12:16])
                    dst = ".".join(str(b) for b in ip[16:20])
                    if redact:
                        src = _redact_ip(src)
                        dst = _redact_ip(dst)
                    src_counter[src] += 1
                    dst_counter[dst] += 1
                    if proto == 6 and len(ip) >= ihl + 4:
                        sport, dport = struct.unpack("!HH", ip[ihl:ihl+4])
                        proto_counter["TCP"] += 1
                        dport_counter[str(dport)] += 1
                    elif proto == 17 and len(ip) >= ihl + 4:
                        sport, dport = struct.unpack("!HH", ip[ihl:ihl+4])
                        proto_counter["UDP"] += 1
                        dport_counter[str(dport)] += 1
                    elif proto == 1:
                        proto_counter["ICMP"] += 1
                    else:
                        proto_counter[f"IP({proto})"] += 1
                else:
                    proto_counter["IPv4-malformed"] += 1
            elif eth_type == 0x86DD:
                proto_counter["IPv6"] += 1
            elif eth_type == 0x0806:
                proto_counter["ARP"] += 1
            else:
                proto_counter[f"ETH(0x{eth_type:04x})"] += 1
        else:
            proto_counter["unknown-linktype"] += 1

    def top(counter: Counter[str], n: int = 5) -> list[dict[str, Any]]:
        return [{"value": k, "count": v} for k, v in counter.most_common(n)]

    if total >= max_packets:
        notes.append(f"Packet limit reached ({max_packets}); summary is partial.")

    return PcapSummary(
        file=str(p),
        format="pcap",
        packets_total=total,
        bytes_total=bytes_total,
        avg_packet_size=round(bytes_total / total, 2) if total else 0.0,
        linktype=linktype,
        protocols=dict(proto_counter),
        top_src_ips=top(src_counter),
        top_dst_ips=top(dst_counter),
        top_dst_ports=top(dport_counter),
        notes=notes,
    )


def to_json(summary: PcapSummary) -> str:
    return json.dumps(asdict(summary), indent=2)
