import { MockDausosClient, describeIntegrationBoundary } from '../src/index.js';

async function main() {
  console.log('DAUSOS SDK Starter (mock example)');
  console.log(describeIntegrationBoundary().join('\n'));

  const client = new MockDausosClient();
  const session = await client.connect({
    serverHostname: 'us-lax.prod.surfshark.com',
    serverAddress: '203.0.113.10',
    rootCertPaths: ['surfshark-ml-dsa-root.pem'],
    sharedLabel: 'some_sort_of_shared_secret_v1',
    username: 'demo-user',
    password: 'demo-password',
  });
  console.log('connected (mock):', session);
  console.log('status:', await client.status(session.sessionId));
  await client.disconnect(session.sessionId);
  console.log('status after disconnect:', await client.status(session.sessionId));
}

main().catch((e) => { console.error(e); throw e; });
