# PacketScope (QUANTUMGUARD ECOSYSTEM)

Safe PCAP metadata/flow summary tool.

## Features
- Parses classic `.pcap` files (stdlib-only) and reports packet counts, sizes, protocol mix, top source/destination IPs and destination ports.
- Redacts IPs by default.
- JSON output.
- Detects pcapng and reports limitation clearly.

## Usage
```bash
pip install -e ".[dev]"
packetscope summary capture.pcap
packetscope summary capture.pcap --json --out summary.json
packetscope summary capture.pcap --no-redact   # only for trusted/local data
```

## Safety
- No payload inspection, no decryption, no traffic capture.
- Metadata only.
- IP redaction on by default.

## Tests
```bash
pytest -q
```
