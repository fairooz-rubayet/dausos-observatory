# Research Methodology

## Scope

Independent, defensive, educational research on the Dausos protocol and its observable network/system behavior in authorized environments.

## Data sources

1. **Spec/documentation (primary):** official Dausos spec, threat model, security/governance/trademark/patent docs.
2. **Source code (primary):** official reference repos (crypto/core/client/cli/server/kernel).
3. **Local measurements (observed):** host metrics (psutil), interface state, PCAP metadata/protocol stats, controlled ping benchmarks.
4. **Demo data (simulated):** clearly labeled; used only when live data is unavailable.

## Rules

- Label every claim as `spec-documented`, `source-observed`, `measured`, or `simulated`.
- Never decrypt VPN payloads without legitimate keys.
- Never collect browsing contents or credentials.
- Never test/attack systems without explicit authorization.
- Preserve attribution: "Dausos Protocol Specification by Surfshark (Netflow UAB), CC-BY-4.0".
- Do not present the project as official Surfshark software.

## Report contents

- Test environment (OS, versions, topology, config hashes/redacted).
- Method (commands/tools, sample counts, duration).
- Raw measurements and summary stats (mean/median/stddev).
- Limits and uncertainty.
