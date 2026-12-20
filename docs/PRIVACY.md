# Privacy

QuantumGuard is local-first.

## Not collected / not transmitted by default
- VPN credentials
- Private keys
- Full VPN configuration contents
- Browsing history
- DNS query history
- Telemetry

## Local data
- Security events are stored locally in `backend/data/quantumguard.db`.
- Sensitive fields are redacted before event storage.
- Config validation endpoint does not persist submitted config text.

## External requests
- Public IP check is the only feature that can make an external request, and only when explicitly triggered by the user (`explicit=true`).

## Logs
- Do not log secrets/private keys.
- Reports must not include secrets.
