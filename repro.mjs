import assert from 'node:assert/strict';
import {
  StreamTransport,
  createMcpServer,
  jsonResourceResponse,
  jsonResourceTemplate,
} from '@supabase/mcp-utils';

const server = createMcpServer({
  name: 'repro',
  version: '0.0.1',
  resources: [
    jsonResourceTemplate('http://example.com/users/{userId}', {
      name: 'user',
      async read(uri, { userId }) {
        return jsonResourceResponse(uri, { userId });
      },
    }),
  ],
});

const transport = new StreamTransport();
await server.connect(transport);

const writer = transport.writable.getWriter();
const reader = transport.readable.getReader();

async function sendRequest(id, method, params) {
  await writer.write({ jsonrpc: '2.0', id, method, params });
  const { value } = await reader.read();
  return value;
}

await sendRequest(1, 'initialize', {
  protocolVersion: '2024-11-05',
  capabilities: {},
  clientInfo: { name: 'repro-client', version: '0.0.1' },
});
await writer.write({ jsonrpc: '2.0', method: 'notifications/initialized' });

const baseline = await sendRequest(2, 'resources/read', {
  uri: 'http://example.com/users/123',
});
assert.equal(
  baseline.result?.contents?.[0]?.text,
  JSON.stringify({ userId: '123' }),
  'Expected exact origin match to succeed',
);

const mismatches = [
  { name: 'different host', uri: 'http://evil.example/users/123' },
  { name: 'different scheme', uri: 'https://example.com/users/123' },
  { name: 'different port', uri: 'http://example.com:8080/users/123' },
];

let failed = false;

for (let i = 0; i < mismatches.length; i++) {
  const { name, uri } = mismatches[i];
  const response = await sendRequest(i + 3, 'resources/read', { uri });
  console.log(`${name} (${uri}) =>`, JSON.stringify(response));
  try {
    assert.equal(
      response.result?.isError,
      true,
      `Expected resource-not-found error (isError: true) for ${name}, got: ${JSON.stringify(response.result)}`,
    );
  } catch (error) {
    failed = true;
    console.error(`FAIL (${name}):`, error.message);
  }
}

await server.close();

if (failed) {
  process.exit(1);
}
