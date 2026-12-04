// build-snapshot.mjs — builds data/snapshot.json from the raw tapeout.work GET fetches.
// Run: node tools/build-snapshot.mjs
// All data comes from live GET fetches of https://tapeout.work/api/v1/* (public research API).
// Nothing here is invented: fields are copied verbatim, only trimmed for size.
// Chain scope is preserved: /chains covers X Layer + Base + BSC counts;
// /deweb, /site-index and /daily-activity are BNB Smart Chain ONLY (see the
// boundary note in the /chains response) and are labelled as such everywhere.
import { readFileSync, writeFileSync } from 'node:fs';

const now = new Date();
const taipei = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
}).format(now).replace(', ', 'T') + ' +08:00';

const chains = JSON.parse(readFileSync('data/chains-raw.json', 'utf8'));
const deweb = JSON.parse(readFileSync('data/deweb-raw.json', 'utf8'));
const siteIndex = JSON.parse(readFileSync('data/site-index-raw.json', 'utf8'));
const daily = JSON.parse(readFileSync('data/daily-activity-raw.json', 'utf8'));

const byKey = Object.fromEntries(chains.chains.map((c) => [c.key, c]));

const snapshot = {
  snapshot_fetched_at_utc: now.toISOString(),
  snapshot_fetched_at_taipei: taipei,
  fetcher: 'curl GET https://tapeout.work/api/v1/{chains,site-index,deweb,daily-activity} (no POST, no key, no account)',
  chains_api_health: chains.health ?? null,
  chains_api_method: chains.method ?? null,
  chains_api_boundary: chains.boundary ?? null,
  xlayer: {
    chain_id: byKey.xlayer.chain_id,
    name: byKey.xlayer.name,
    factory: byKey.xlayer.factory,
    factory_url: byKey.xlayer.factory_url,
    processor_count: byKey.xlayer.processor_count,
    circuit_count: byKey.xlayer.circuit_count,
    processors_with_circuits: byKey.xlayer.processors_with_circuits,
    processors_unread: byKey.xlayer.processors_unread,
    read_at: byKey.xlayer.read_at,
    source: byKey.xlayer.source,
  },
  bsc: {
    chain_id: byKey.bsc.chain_id,
    name: byKey.bsc.name,
    processor_count: byKey.bsc.processor_count,
    circuit_count: byKey.bsc.circuit_count,
    read_at: byKey.bsc.read_at,
    source: byKey.bsc.source,
  },
  base: {
    chain_id: byKey.base.chain_id,
    name: byKey.base.name,
    factory: byKey.base.factory,
    processor_count: byKey.base.processor_count,
    circuit_count: byKey.base.circuit_count,
    read_at: byKey.base.read_at,
    source: byKey.base.source,
  },
  // DeWEB sites below are BNB Smart Chain only (tapeout.work boundary note).
  deweb_bsc: {
    chain: 'BNB Smart Chain (chain 56) — NOT X Layer',
    checked_at: deweb.health?.checked_at ?? null,
    sites: (deweb.sites ?? []).map((s) => ({
      tape: s.tape, label: s.label, url: s.url,
      processor_number: s.processor_number, circuit_id: s.circuit_id,
      container: s.container, holder: s.holder,
      verdict: s.verdict, expiry: s.expiry, paid_until_iso: s.paid_until_iso,
    })),
  },
  site_index_bsc: {
    chain: 'BNB Smart Chain (chain 56) — NOT X Layer',
    built_at: siteIndex.built_at ?? null,
    counts: siteIndex.counts ?? null,
    sites: (siteIndex.sites ?? []).map((s) => ({
      name: s.name, title: s.title, category: s.category,
      processor_number: s.processor_number, circuit_id: s.circuit_id,
      processor_name: s.processor_name, holder: s.holder,
      holder_matches_listing: s.holder_matches_listing,
      token_matches_name: s.token_matches_name,
      expiry: s.expiry, paid_until_iso: s.paid_until_iso,
      url: s.url ?? null,
    })),
  },
  daily_activity_bsc: {
    chain: 'BNB Smart Chain (chain 56) — NOT X Layer',
    observed_at: daily.observed_at ?? null,
    coverage_start: daily.coverage_start ?? null,
    coverage_end: daily.coverage_end ?? null,
    buckets: (daily.buckets ?? []).map((b) => ({
      bucket_start: b.bucket_start,
      new_processors: b.new_processors,
      circuit_delta: b.circuit_delta,
      minting_processors: b.minting_processors,
      active_creators: b.active_creators,
      processor_total: b.processor_total,
      circuit_total: b.circuit_total,
    })),
  },
};

writeFileSync('data/snapshot.json', JSON.stringify(snapshot, null, 2) + '\n');
console.log('wrote data/snapshot.json');
console.log('X Layer:', snapshot.xlayer.processor_count, 'processors /', snapshot.xlayer.circuit_count, 'circuits, read_at', snapshot.xlayer.read_at);
console.log('DeWEB (BSC) sites:', snapshot.deweb_bsc.sites.length, '| site-index (BSC) sites:', snapshot.site_index_bsc.sites.length);
