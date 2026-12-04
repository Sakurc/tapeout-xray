// app.js — TapeOut X-Ray dashboard glue (browser only).
// Data flow (all read-only):
//   1. data/snapshot.json (same-origin, dated build-time fetch of tapeout.work)
//   2. Optional "Refresh live counts": GET https://tapeout.work/api/v1/chains
//   3. Optional "Run live on-chain check": read-only eth_call POSTs from THIS
//      BROWSER to a public X Layer RPC (see src/rpc-client.mjs). The build VM
//      never sends these; the egress proxy blocks outbound POST anyway.
// No wallet, no transaction, no signing, no account, no tracking.
import {
  parseReference, rangeCheck, andFromNand, halfAdder,
  TAPEOUT_FACTORY_XLAYER, TAPEOUT_WORK_CHAINS_API,
} from './src/verify-core.mjs';
import { liveVerify } from './src/rpc-client.mjs';

const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-US');
const shortAddr = (a) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : '—');
const pillClass = (s) => ({ pass: 'pass', fail: 'fail', unknown: 'unknown', unavailable: 'unavailable' }[s] || 'unavailable');

let snapshot = null;

function renderStats() {
  const xl = snapshot.xlayer;
  $('statProcessors').textContent = fmt(xl.processor_count);
  $('statCircuits').textContent = fmt(xl.circuit_count);
  $('statWithCircuits').textContent = fmt(xl.processors_with_circuits);
  $('statWithCircuitsSub').textContent = `${Math.round((xl.processors_with_circuits / xl.processor_count) * 100)}% of processors have ≥1 circuit`;
  $('statFactory').textContent = xl.factory;
  $('statFactoryLink').href = xl.factory_url;
  $('factoryBadge').textContent = shortAddr(xl.factory);
  $('statBscProc').textContent = fmt(snapshot.bsc.processor_count);
  $('statBscCirc').textContent = fmt(snapshot.bsc.circuit_count);
  $('statBaseProc').textContent = fmt(snapshot.base.processor_count);
  $('statBaseCirc').textContent = fmt(snapshot.base.circuit_count);
  $('freshLine').innerHTML = `X Layer counts read on-chain at <b>${xl.read_at}</b> (tapeout.work). Snapshot fetched <b>${snapshot.snapshot_fetched_at_utc}</b> UTC / <b>${snapshot.snapshot_fetched_at_taipei}</b>.`;
  $('snapTime').textContent = snapshot.snapshot_fetched_at_utc.slice(0, 19).replace('T', ' ') + ' UTC';
  $('footMeta').textContent = `Snapshot fetched ${snapshot.snapshot_fetched_at_utc} (UTC) / ${snapshot.snapshot_fetched_at_taipei}; X Layer on-chain read at ${xl.read_at}. Chain scope: X Layer counts are live on-chain reads; DeWEB / activity tables are BNB Smart Chain reference data (see section notes).`;
}

function renderDeweb(filter = '') {
  const q = filter.trim().toLowerCase();
  const sites = snapshot.site_index_bsc.sites.filter((s) =>
    !q || [s.name, s.title, String(s.processor_number), String(s.circuit_id), s.holder, s.category].join(' ').toLowerCase().includes(q));
  const c = snapshot.site_index_bsc.counts;
  $('dewebCounts').innerHTML = `<b>${c.sites}</b> sites indexed · <b>${c.builders}</b> builders · domain live: <b>${c.expiry.live}</b>, lapsed: <b>${c.expiry.lapsed}</b>, never paid: <b>${c.expiry.never_paid}</b> · holder verified on-chain for all <b>${c.holder_read}</b> sites · showing <b>${sites.length}</b>`;
  document.querySelector('#dewebTable tbody').innerHTML = sites.map((s) => `<tr>
    <td><b>${s.name}</b>${s.title ? `<br><span style="color:var(--muted)">${s.title}</span>` : ''}<br>
      <span style="color:var(--muted)">${s.category ?? ''}${s.holder_matches_listing === false ? ' · ⚠ holder mismatch' : ''}${s.token_matches_name === false ? ' · ⚠ name/token mismatch' : ''}</span></td>
    <td class="mono">${s.processor_number} · ${s.circuit_id}</td>
    <td class="mono">${shortAddr(s.holder)}</td>
    <td>${s.paid_until_iso ? s.paid_until_iso.slice(0, 10) : '—'}</td>
    <td>${s.expiry === 'live' ? '🟢 live' : s.expiry === 'lapsed' ? '🟠 lapsed' : '⚪ never paid'}</td>
  </tr>`).join('') || '<tr><td colspan="5">No sites match this filter.</td></tr>';
}

function renderActivity() {
  document.querySelector('#activityTable tbody').innerHTML = snapshot.daily_activity_bsc.buckets.map((b) => `<tr>
    <td>${b.bucket_start}</td><td>${b.new_processors}</td><td>${fmt(b.circuit_delta)}</td>
    <td>${b.minting_processors}</td><td>${b.active_creators}</td></tr>`).join('');
}

function renderChecks(checks) {
  $('checkList').innerHTML = checks.map((c) => `<li><span class="pill ${pillClass(c.status)}">${c.status.toUpperCase()}</span><b>${c.name}</b><br><span style="color:var(--muted)">${c.detail}</span></li>`).join('');
}

function setVerdict(status, text) {
  const v = $('verdict');
  v.hidden = false;
  v.className = `verdict ${pillClass(status)}`;
  v.textContent = text;
}

function verdictFrom(checks) {
  if (checks.some((c) => c.status === 'fail')) return ['fail', '✕ NOT VERIFIED — at least one check failed (see above). Do not treat this circuit/processor as genuine.'];
  if (checks.some((c) => c.status === 'unavailable')) return ['unavailable', '？ INCONCLUSIVE — some live data was unavailable. Nothing was confirmed or denied; retry the live check or re-check the snapshot.'];
  if (checks.some((c) => c.status === 'unknown')) return ['unknown', '？ PLAUSIBLY EXISTS — format and range check out, but on-chain existence is not yet confirmed. Run the live on-chain check to confirm.'];
  return ['pass', '✓ VERIFIED — all checks passed against live on-chain data.'];
}

async function runVerify(live) {
  const parsed = parseReference($('refInput').value);
  if (!parsed.ok) {
    renderChecks([{ name: 'Format', status: 'fail', detail: parsed.error }]);
    setVerdict('fail', '✕ Invalid reference — fix the format and try again.');
    return;
  }
  const checks = rangeCheck(parsed, snapshot);
  renderChecks(checks);
  let [status, text] = verdictFrom(checks);
  setVerdict(status, text);
  if (!live) return;
  const liveBtn = $('liveBtn');
  liveBtn.disabled = true;
  liveBtn.textContent = 'Reading chain…';
  try {
    const result = await liveVerify(parsed, snapshot);
    const all = [...checks, ...result.checks];
    renderChecks(all);
    [status, text] = verdictFrom(all);
    setVerdict(status, text + (result.endpoint ? ` (via ${result.endpoint}, block ${result.blockNumber})` : ''));
  } finally {
    liveBtn.disabled = false;
    liveBtn.textContent = 'Run live on-chain check';
  }
}

function renderTruthTables() {
  const rows = [[0, 0], [0, 1], [1, 0], [1, 1]];
  $('andTable').innerHTML = `<thead><tr><th>a</th><th>b</th><th>AND(a,b) via NANDs</th></tr></thead><tbody>${
    rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td><td><b>${andFromNand(!!a, !!b) ? 1 : 0}</b></td></tr>`).join('')}</tbody>`;
  $('haTable').innerHTML = `<thead><tr><th>a</th><th>b</th><th>sum</th><th>carry</th></tr></thead><tbody>${
    rows.map(([a, b]) => { const r = halfAdder(!!a, !!b); return `<tr><td>${a}</td><td>${b}</td><td><b>${r.sum ? 1 : 0}</b></td><td><b>${r.carry ? 1 : 0}</b></td></tr>`; }).join('')}</tbody>`;
}

function bindToggle(id, fn) {
  const el = $(id);
  el.addEventListener('click', () => {
    const v = el.dataset.v === '1' ? '0' : '1';
    el.dataset.v = v; el.textContent = v; el.classList.toggle('on', v === '1');
    fn();
  });
}
function updateAnd() {
  const a = $('andA').dataset.v === '1', b = $('andB').dataset.v === '1';
  $('andOut').textContent = andFromNand(a, b) ? '1' : '0';
}
function updateHa() {
  const a = $('haA').dataset.v === '1', b = $('haB').dataset.v === '1';
  const r = halfAdder(a, b);
  $('haSum').textContent = r.sum ? '1' : '0';
  $('haCarry').textContent = r.carry ? '1' : '0';
}

async function refreshLive() {
  const btn = $('refreshBtn');
  btn.disabled = true;
  $('refreshStatus').textContent = 'Fetching tapeout.work…';
  try {
    const res = await fetch(TAPEOUT_WORK_CHAINS_API);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const xl = data.chains.find((c) => c.key === 'xlayer');
    if (!xl) throw new Error('X Layer entry missing from API response');
    snapshot.xlayer = {
      ...snapshot.xlayer,
      processor_count: xl.processor_count, circuit_count: xl.circuit_count,
      processors_with_circuits: xl.processors_with_circuits, read_at: xl.read_at,
    };
    renderStats();
    $('refreshStatus').textContent = `✓ Live: ${fmt(xl.processor_count)} processors / ${fmt(xl.circuit_count)} circuits (read ${xl.read_at}).`;
  } catch (e) {
    $('refreshStatus').textContent = `Live refresh unavailable (${e.message}) — showing the dated snapshot instead.`;
  } finally {
    btn.disabled = false;
  }
}

async function init() {
  try {
    const res = await fetch('data/snapshot.json');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    snapshot = await res.json();
  } catch (e) {
    $('freshLine').textContent = `Snapshot could not be loaded (${e.message}). Serve this folder over HTTP (e.g. python3 -m http.server) — ES modules and fetch do not work from file://.`;
    $('dewebCounts').textContent = 'Snapshot unavailable.';
    return;
  }
  renderStats(); renderDeweb(); renderActivity(); renderTruthTables();
  updateAnd(); updateHa();
  $('verifyBtn').addEventListener('click', () => runVerify(false));
  $('liveBtn').addEventListener('click', () => runVerify(true));
  $('refInput').addEventListener('keydown', (e) => { if (e.key === 'Enter') runVerify(false); });
  document.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => {
    $('refInput').value = chip.dataset.ref;
    runVerify(false);
  }));
  $('dewebFilter').addEventListener('input', (e) => renderDeweb(e.target.value));
  $('refreshBtn').addEventListener('click', refreshLive);
  bindToggle('andA', updateAnd); bindToggle('andB', updateAnd);
  bindToggle('haA', updateHa); bindToggle('haB', updateHa);
  // Pre-fill a real example so the first screen is never empty.
  $('refInput').value = '1.0';
  runVerify(false);
}

init();
