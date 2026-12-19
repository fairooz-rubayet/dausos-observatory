from __future__ import annotations

import struct
from pathlib import Path

from packetscope.core import parse_pcap


def build_minimal_pcap() -> bytes:
    # pcap little-endian
    gh = struct.pack('<IHHIIII', 0xa1b2c3d4, 2, 4, 0, 0, 65535, 1)
    # Ethernet header (14 bytes)
    eth = b'\x00\x11\x22\x33\x44\x55' + b'\x66\x77\x88\x99\xaa\xbb' + struct.pack('!H', 0x0800)
    # IPv4 header (20 bytes) + UDP (8 bytes)
    ver_ihl = (4 << 4) | 5
    tos = 0
    total_len = 20 + 8
    ip_hdr = struct.pack('!BBHHHBBH4s4s',
        ver_ihl, tos, total_len, 1, 0, 64, 17, 0,
        bytes([192,168,1,10]), bytes([8,8,8,8])
    )
    udp = struct.pack('!HHHH', 12345, 53, 8, 0)
    pkt = eth + ip_hdr + udp
    rec_hdr = struct.pack('<IIII', 1700000000, 0, len(pkt), len(pkt))
    return gh + rec_hdr + pkt


def test_parse_pcap_basic(tmp_path: Path):
    p = tmp_path / "sample.pcap"
    p.write_bytes(build_minimal_pcap())
    summary = parse_pcap(p, redact=True)
    assert summary.format == 'pcap'
    assert summary.packets_total == 1
    assert summary.protocols.get('UDP') == 1
    assert summary.top_dst_ports[0]['value'] == '53'
    # redacted
    assert summary.top_src_ips[0]['value'] == '192.168.x.x'


def test_parse_pcap_no_redact(tmp_path: Path):
    p = tmp_path / "sample.pcap"
    p.write_bytes(build_minimal_pcap())
    summary = parse_pcap(p, redact=False)
    assert summary.top_src_ips[0]['value'] == '192.168.1.10'
