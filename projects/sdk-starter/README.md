# SDK Starter (QUANTUMGUARD ECOSYSTEM)

Typed TypeScript starter showing an integration boundary for Dausos-style session lifecycle.

## Important
- **Not** a Dausos protocol implementation.
- **No real network connections.**
- Use the official upstream `dausos-client` / `dausos-cli` for real behavior.

## What it provides
- Typed interfaces (`DausosConnectParams`, `DausosSession`, `DausosClientAdapter`).
- `MockDausosClient` for local development/testing of app integration logic.
- Example script.

## Usage
```bash
npm install
npm run typecheck
npm run test
npm run build
```

## Security/accuracy
- Do not claim this provides Dausos connectivity.
- No custom crypto.
- No hidden network calls.
