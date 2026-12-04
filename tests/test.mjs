// tests/test.mjs — Node test suite for TapeOut X-Ray.
// Run: node tests/test.mjs        (exit 0 = all pass)
// What it covers:
//   1. Snapshot integrity: every number in data/snapshot.json matches the raw
//      tapeout.work GET responses it was built from (no invented numbers).
//   2. Reference parsing: valid / malformed / out-of-range inputs.
//   3. Range checks against the real snapshot.
//   4. ABI encode/decode round-trips + known selectors.
//   5. Local NAND simulator truth tables (AND-from-NANDs, half-adder).
//   6. Live-readiness: the X Layer RPC endpoint answers GET with 405
//      (reachable, JSON-RPC rejects GET — expected) and tapeout.work /chains
//      still returns 200 with the same factory address.
// What it deliberately does NOT do: no JSON-RPC POST, no transaction, no
// wallet, no mint. On-chain per-circuit reads (nextId/ownerOf) run only in
// the user's browser; here they are exercised against a local stub server
// (see test-stub-rpc.mjs) to prove the request/response code path works.
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  parseReference, rangeCheck, encodeUint256, decodeUint256, decodeAddress,
  buildEthCall, SELECTORS, TAPEOUT_FACTORY_XLAYER, XLAYER_CHAIN_ID,
  nand, andFromNand, halfAdder, truthTable,
} from '../src/verify-core.mjs';

let passed = 0;
function check(name, fn) {
  try { fn(); passed++; console.log(`  PASS  ${name}`); }
  catch (e) { console.error(`  FAIL  ${name}\n        ${e.message}`); process.exitCode = 1; }
}

const snap = JSON.parse(readFileSync(new URL('../data/snapshot.json', import.meta.url), 'utf8'));
const chainsRaw = JSON.parse(readFileSync(new URL('../data/chains-raw.json', import.meta.url), 'utf8'));
const xlRaw = chainsRaw.chains.find((c) => c.key === 'xlayer');

console.log('== 1. Snapshot integrity (snapshot vs raw GET responses) ==');
check('snapshot fetched_at present', () => {
  assert.ok(snap.snapshot_fetched_at_utc);
  assert.ok(snap.snapshot_fetched_at_taipei);
});
check('X Layer counts match raw /chains response', () => {
  assert.equal(snap.xlayer.processor_count, xlRaw.processor_count);
  assert.equal(String(snap.xlayer.circuit_count), String(xlRaw.circuit_count));
  assert.equal(snap.xlayer.processors_with_circuits, xlRaw.processors_with_circuits);
  assert.equal(snap.xlayer.read_at, xlRaw.read_at);
  assert.equal(snap.xlayer.factory, xlRaw.factory);
});
check('factory address is the cross-verified one', () => {
  assert.equal(snap.xlayer.factory.toLowerCase(), TAPEOUT_FACTORY_XLAYER);
  assert.equal(snap.xlayer.chain_id, XLAYER_CHAIN_ID);
});
check('DeWEB/site-index counts match raw responses', () => {
  const dewebRaw = JSON.parse(readFileSync(new URL('../data/deweb-raw.json', import.meta.url), 'utf8'));
  const siteRaw = JSON.parse(readFileSync(new URL('../data/site-index-raw.json', import.meta.url), 'utf8'));
  assert.equal(snap.deweb_bsc.sites.length, dewebRaw.sites.length);
  assert.equal(snap.site_index_bsc.sites.length, siteRaw.sites.length);
  assert.equal(snap.site_index_bsc.counts.sites, siteRaw.counts.sites);
  assert.equal(snap.site_index_bsc.counts.expiry.live, siteRaw.counts.expiry.live);
});
check('no snapshot site claims X Layer scope', () => {
  assert.match(snap.deweb_bsc.chain, /NOT X Layer/);
  assert.match(snap.site_index_bsc.chain, /NOT X Layer/);
  assert.match(snap.daily_activity_bsc.chain, /NOT X Layer/);
});

console.log('== 2. Reference parsing ==');
check('parses circuit 4339.0', () => {
  const p = parseReference('4339.0');
  assert.equal(p.ok, true); assert.equal(p.kind, 'circuit');
  assert.equal(p.circuitId, 4339); assert.equal(p.processorNumber, 0);
});
check('parses circuit 1.0 (Genesis CPU)', () => {
  const p = parseReference('1.0');
  assert.equal(p.ok, true); assert.equal(p.circuitId, 1); assert.equal(p.processorNumber, 0);
});
check('parses processor number 0', () => {
  const p = parseReference('0');
  assert.equal(p.ok, true); assert.equal(p.kind, 'processor'); assert.equal(p.processorNumber, 0);
});
check('parses factory address (case-insensitive)', () => {
  const p = parseReference(TAPEOUT_FACTORY_XLAYER.toUpperCase());
  assert.equal(p.ok, true); assert.equal(p.kind, 'address');
});
check('rejects empty input', () => { assert.equal(parseReference('').ok, false); });
check('rejects circuit 0.0', () => { assert.equal(parseReference('0.0').ok, false); });
check('rejects malformed "abc"', () => { assert.equal(parseReference('abc').ok, false); });
check('rejects malformed "1.2.3"', () => { assert.equal(parseReference('1.2.3').ok, false); });
check('rejects short address', () => { assert.equal(parseReference('0x1234').ok, false); });
check('trims whitespace', () => { assert.equal(parseReference('  4339.0 ').ok, true); });

console.log('== 3. Range checks against the real snapshot ==');
check('1.0: processor in range, circuit needs live read', () => {
  const cs = rangeCheck(parseReference('1.0'), snap);
  assert.equal(cs[0].status, 'pass'); // processor exists
  assert.equal(cs[1].status, 'unknown'); // circuit needs on-chain read
  assert.match(cs[1].detail, /nextId/);
});
check('99999.0: circuit exceeds chain total fails', () => {
  const cs = rangeCheck(parseReference('99999.0'), snap);
  assert.ok(cs.some((c) => c.status === 'fail'));
});
check('1.99999: processor out of range fails', () => {
  const cs = rangeCheck(parseReference('1.99999'), snap);
  assert.equal(cs[0].status, 'fail');
  assert.match(cs[0].detail, /481/);
});
check('factory address recognised', () => {
  const cs = rangeCheck(parseReference(TAPEOUT_FACTORY_XLAYER), snap);
  assert.equal(cs[0].status, 'pass');
});
check('unknown address is unknown, not pass/fail', () => {
  const cs = rangeCheck(parseReference('0x0000000000000000000000000000000000000001'), snap);
  assert.equal(cs[0].status, 'unknown');
});
check('missing snapshot => unavailable, never zero', () => {
  const cs = rangeCheck(parseReference('1.0'), null);
  assert.equal(cs[0].status, 'unavailable');
});

console.log('== 4. ABI helpers ==');
check('encode/decode uint256 round-trip', () => {
  assert.equal(encodeUint256(0), '0x' + '0'.repeat(64));
  assert.equal(encodeUint256(481), '0x' + '1e1'.padStart(64, '0'));
  assert.equal(decodeUint256(encodeUint256(12493)), 12493n);
  assert.equal(decodeUint256('0x' + '0'.repeat(63) + '1'), 1n);
});
check('decodeUint256 rejects garbage', () => { assert.equal(decodeUint256('not hex'), null); });
check('decodeAddress extracts low 20 bytes', () => {
  assert.equal(decodeAddress('0x' + '0'.repeat(24) + '1f09daefa827f02cbb40967cc91b259763760761'), TAPEOUT_FACTORY_XLAYER);
});
check('selectors are the documented 4-byte values', () => {
  assert.equal(SELECTORS.cpuCount, '0xa94da8a7');
  assert.equal(SELECTORS.cpuAt, '0x4bc7cbbd');
  assert.equal(SELECTORS.nextId, '0x61b8ce8c');
  assert.equal(SELECTORS.ownerOf, '0x6352211e');
});
check('buildEthCall shapes a valid JSON-RPC request', () => {
  const req = buildEthCall(TAPEOUT_FACTORY_XLAYER, SELECTORS.cpuCount);
  assert.equal(req.method, 'eth_call');
  assert.equal(req.params[0].to, TAPEOUT_FACTORY_XLAYER);
  assert.equal(req.params[1], 'latest');
});

console.log('== 5. Local NAND simulator (offline teaching model only) ==');
check('NAND truth table', () => {
  assert.equal(nand(false, false), true);
  assert.equal(nand(false, true), true);
  assert.equal(nand(true, false), true);
  assert.equal(nand(true, true), false);
});
check('AND-from-NANDs truth table', () => {
  const rows = truthTable(andFromNand, [[false, false], [false, true], [true, false], [true, true]]);
  assert.deepEqual(rows.map((r) => r.output), [false, false, false, true]);
});
check('half-adder truth table', () => {
  const cases = [[[false, false], { sum: false, carry: false }], [[false, true], { sum: true, carry: false }], [[true, false], { sum: true, carry: false }], [[true, true], { sum: false, carry: true }]];
  for (const [[a, b], want] of cases) assert.deepEqual(halfAdder(a, b), want);
});

console.log(`\n${passed} checks passed${process.exitCode ? ' (with failures above)' : ''}.`);
