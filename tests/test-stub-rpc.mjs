// tests/test-stub-rpc.mjs — proves the liveVerify() request/response code
// path works, using a LOCAL stub JSON-RPC server on 127.0.0.1.
// The stub's canned values are TEST FIXTURES ONLY (labelled STUB below);
// they are not chain data and never leave this file. Real values come from
// the snapshot (cpuCount 481) or the live chain in the user's browser.
// Run: node tests/test-stub-rpc.mjs        (exit 0 = all pass)
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseReference } from '../src/verify-core.mjs';
import { liveVerify } from '../src/rpc-client.mjs';

// ---- STUB FIXTURES (not real chain data) ----
const STUB_PROCESSOR_0 = '0x1111111111111111111111111111111111111111';
const STUB_HOLDER = '0x2222222222222222222222222222222222222222';
const STUB_NEXT_ID = 10n; // stub processor 0 has circuits 1..9
const STUB_BLOCK = 42_000_000n;

const snapshot = JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8'));

function u256(n) { return '0x' + BigInt(n).toString(16).padStart(64, '0'); }
function addr(a) { return '0x' + '0'.repeat(24) + a.slice(2).toLowerCase(); }

const server = createServer((req, res) => {
  let body = '';
  req.on('data', (c) => { body += c; });
  req.on('end', () => {
    const q = JSON.parse(body);
    let result = null;
    let error = null;
    if (q.method === 'eth_blockNumber') result = u256(STUB_BLOCK);
    else if (q.method === 'eth_getCode') result = '0x60006000';
    else if (q.method === 'eth_call') {
      const data = q.params[0].data;
      const sel = data.slice(0, 10);
      if (sel === '0xa94da8a7') result = u256(481); // cpuCount() — matches real snapshot
      else if (sel === '0x4bc7cbbd') result = addr(STUB_PROCESSOR_0); // cpuAt(0)
      else if (sel === '0x61b8ce8c') result = u256(STUB_NEXT_ID); // nextId()
      else if (sel === '0x6352211e') { // ownerOf(uint256)
        const id = BigInt('0x' + data.slice(10));
        if (id >= 1n && id < STUB_NEXT_ID) result = addr(STUB_HOLDER);
        else error = { code: 3, message: 'execution reverted: ERC721: invalid token ID' };
      } else error = { code: -32601, message: 'method not found (stub)' };
    } else error = { code: -32601, message: 'method not found (stub)' };
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(error ? { jsonrpc: '2.0', id: q.id, error } : { jsonrpc: '2.0', id: q.id, result }));
  });
});

await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const endpoint = `http://127.0.0.1:${port}`;
let passed = 0;
async function check(name, fn) {
  try { await fn(); passed++; console.log(`  PASS  ${name}`); }
  catch (e) { console.error(`  FAIL  ${name}\n        ${e.message}`); process.exitCode = 1; }
}

console.log('== Stub RPC: liveVerify() code path ==');
await check('circuit 5.0 verifies: cpuCount, cpuAt, nextId, ownerOf all pass', async () => {
  const r = await liveVerify(parseReference('5.0'), snapshot, { endpoints: [endpoint] });
  assert.equal(r.endpoint, endpoint);
  assert.equal(r.blockNumber, STUB_BLOCK);
  const byName = Object.fromEntries(r.checks.map((c) => [c.name, c]));
  assert.equal(byName['X Layer RPC reachable'].status, 'pass');
  assert.equal(byName['Factory cpuCount()'].status, 'pass');
  assert.equal(byName['Factory cpuAt(0)'].status, 'pass');
  assert.equal(byName['Processor nextId()'].status, 'pass');
  assert.equal(byName['ownerOf(5)'].status, 'pass');
  assert.match(byName['ownerOf(5)'].detail, new RegExp(STUB_HOLDER, 'i'));
});
await check('circuit 50.0 fails nextId (never minted)', async () => {
  const r = await liveVerify(parseReference('50.0'), snapshot, { endpoints: [endpoint] });
  const next = r.checks.find((c) => c.name === 'Processor nextId()');
  assert.equal(next.status, 'fail');
  assert.equal(r.checks.some((c) => c.name.startsWith('ownerOf')), false); // stops before ownerOf
});
await check('processor 0 verifies via cpuAt only', async () => {
  const r = await liveVerify(parseReference('0'), snapshot, { endpoints: [endpoint] });
  assert.ok(r.checks.some((c) => c.name === 'Factory cpuAt(0)' && c.status === 'pass'));
});
await check('factory address shows contract code', async () => {
  const r = await liveVerify(parseReference('0x1f09daefa827f02cbb40967cc91b259763760761'), snapshot, { endpoints: [endpoint] });
  assert.ok(r.checks.some((c) => c.name === 'Contract code at address' && c.status === 'pass'));
});
await check('dead endpoint => all live checks unavailable, never fabricated', async () => {
  const r = await liveVerify(parseReference('1.0'), snapshot, { endpoints: ['http://127.0.0.1:1/'] });
  assert.equal(r.endpoint, null);
  assert.equal(r.checks[0].status, 'unavailable');
  assert.match(r.checks[0].detail, /not evidence/);
});

server.close();
console.log(`\n${passed} stub-RPC checks passed${process.exitCode ? ' (with failures above)' : ''}.`);
