# Benchmarking Methodology

## Principles

- No fabricated results. Every reported number must come from an actual run.
- Distinguish **simulated demo data**, **local host measurements**, and **controlled lab measurements**.
- Record environment metadata (OS, CPU, RAM, interface, tool versions, target, date/time).
- Repeat runs; report mean, median, min/max, standard deviation, and sample count.

## Supported benchmark types (current)

- **Latency probe (live):** ICMP ping to an authorized/appropriate target. Reports sample times and summary stats.
- **Latency probe (demo):** labeled simulated data only for UI/demo.

## Planned (controlled lab)

- Dausos vs WireGuard vs OpenVPN comparisons only when all are installed/configured in an owned test environment.
- Metrics: connection establishment time, throughput (iperf3), RTT/latency, jitter, packet loss, CPU%, memory, reconnection behavior.
- Capture outer traffic during tests (PCAP) for packet size/UDP stats.
- Store raw samples in SQLite and export CSV/PDF.

## Safety

Only benchmark systems you own or are authorized to test. Do not run disruptive tests against public VPN infrastructure.
