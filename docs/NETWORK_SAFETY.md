# Network Safety

QuantumGuard defaults to **read-only diagnostics**.

## What is read-only by default
- Network adapter enumeration
- Route/DNS inspection
- VPN process name heuristics
- Dausos binary/config presence checks
- Local event log reads

## What requires explicit user action
- Public IP check (`/api/diagnostics/public-ip?explicit=true`) makes an external HTTPS request only when explicitly requested.
- Dausos config validation is local-only and does not store content.

## Not implemented (intentionally, for safety)
- Automatic route/DNS/firewall changes
- Automatic VPN disconnect
- Silent tunnel connect
- Privileged server deployment

## Required before any privileged network change (future work)
1. Record current configuration.
2. Validate intended change.
3. Explain impact.
4. Require explicit confirmation.
5. Apply smallest necessary change.
6. Verify resulting state.
7. Provide rollback and verify rollback.

No silent network reconfiguration.
