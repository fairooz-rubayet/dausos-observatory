/**
 * DAUSOS SDK Starter (independent, unofficial)
 *
 * Typed interfaces that model the *integration boundary* for a Dausos client.
 * This package DOES NOT implement the Dausos protocol and DOES NOT connect to any server.
 * Real connections must use the official Dausos client implementation.
 */

export type DausosAlgorithm = 'aegis256x2' | 'chacha20poly1305' | 'aes256gcm';

export interface DausosConnectParams {
  serverHostname: string;
  serverAddress: string;
  rootCertPaths: string[]; // trusted ML-DSA-87 roots (out-of-band)
  sharedLabel: string;     // non-empty
  username: string;
  password: string;
  encryptionAlgorithm?: 0 | 1 | 2;
  expectedMultistream?: number;
}

export interface DausosSession {
  sessionId: string;
  internalAddress: string;
  peerAddress: string;
  ports: number[];
  tunnelMtu: number;
  rekeyIntervalSeconds: number;
  rekeyGracePeriod: number;
  protocolVersion: number;
}

export interface DausosClientAdapter {
  connect(params: DausosConnectParams): Promise<DausosSession>;
  rekey(sessionId: string): Promise<DausosSession>;
  disconnect(sessionId: string): Promise<void>;
  status(sessionId: string): Promise<'connected' | 'disconnected' | 'unknown'>;
}

export class MockDausosClient implements DausosClientAdapter {
  private sessions = new Map<string, DausosSession>();

  async connect(params: DausosConnectParams): Promise<DausosSession> {
    if (!params.serverHostname || !params.serverAddress) throw new Error('serverHostname and serverAddress are required');
    if (!params.sharedLabel) throw new Error('sharedLabel must be non-empty (spec requirement)');
    if (!params.rootCertPaths.length) throw new Error('at least one trusted root cert path is required');
    const session: DausosSession = {
      sessionId: 'mock-session-0001',
      internalAddress: '10.46.192.2/31',
      peerAddress: '10.46.192.3/31',
      ports: [10001],
      tunnelMtu: 1424,
      rekeyIntervalSeconds: 3600,
      rekeyGracePeriod: 60,
      protocolVersion: 1,
    };
    this.sessions.set(session.sessionId, session);
    return session;
  }

  async rekey(sessionId: string): Promise<DausosSession> {
    const s = this.sessions.get(sessionId);
    if (!s) throw new Error('unknown session');
    return { ...s, rekeyIntervalSeconds: 3600 };
  }

  async disconnect(sessionId: string): Promise<void> {
    this.sessions.delete(sessionId);
  }

  async status(sessionId: string): Promise<'connected' | 'disconnected' | 'unknown'> {
    return this.sessions.has(sessionId) ? 'connected' : 'disconnected';
  }
}

export function describeIntegrationBoundary(): string[] {
  return [
    'Use official dausos-client/dausos-cli for real protocol behavior.',
    'Verify server ML-DSA-87 chain against configured root(s) only (no system trust store).',
    'Never implement custom crypto primitives.',
    'Treat this starter as an interface/example layer only.',
  ];
}
