import { describe, expect, it } from 'vitest';
import { MockDausosClient, describeIntegrationBoundary } from '../src/index';

describe('sdk-starter', () => {
  it('connects and disconnects with mock adapter', async () => {
    const c = new MockDausosClient();
    const s = await c.connect({
      serverHostname: 'example.com', serverAddress: '203.0.113.10', rootCertPaths: ['root.pem'], sharedLabel: 'label', username: 'u', password: 'p'
    });
    expect(s.protocolVersion).toBe(1);
    expect(await c.status(s.sessionId)).toBe('connected');
    await c.disconnect(s.sessionId);
    expect(await c.status(s.sessionId)).toBe('disconnected');
  });

  it('rejects missing label', async () => {
    const c = new MockDausosClient();
    await expect(c.connect({ serverHostname: 'h', serverAddress: '1.2.3.4', rootCertPaths: ['r'], sharedLabel: '', username: 'u', password: 'p' })).rejects.toThrow();
  });

  it('exposes integration boundary notes', () => {
    expect(describeIntegrationBoundary().length).toBeGreaterThan(0);
  });
});
