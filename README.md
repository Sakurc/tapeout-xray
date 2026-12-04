# TapeOut X-Ray

**Read-only circuit / processor verification & analytics for the TapeOut ecosystem on X Layer.**

Entry for the [OKX X Layer TapeOut Accelerate](https://web3.okx.com/xlayer/build-x-series) hackathon
(100,000 USDT prize pool; submission deadline 2026-12-07 23:59 UTC — provisional, re-check the official page).

**Live demo:** https://sakurc.github.io/tapeout-xray/
**Repo:** https://github.com/Sakurc/tapeout-xray

## What it is

A static web dashboard for TapeOut developers and circuit buyers that answers one question honestly:
*“Does this circuit / processor actually exist on X Layer, and who holds it?”*

1. **Ecosystem stats (X Layer)** — live processor / circuit totals from the
   [tapeout.work public research API](https://tapeout.work/api/v1/chains), which reads the TapeOut
   factory on-chain (`cpuCount()`, `cpuAt(i)`, each processor's `nextId()`).
   As of the build snapshot: **481 processors, 12,493 circuits, 361 processors with circuits**.
2. **Circuit / processor verifier** — enter `circuit.processor` (e.g. `4339.0`), a processor number
   (e.g. `0`), or a contract address. Step 1 range-checks against live totals; step 2 (optional,
   runs in *your* browser) reads the chain directly via public X Layer RPC — `cpuCount()`,
   `cpuAt(n)`, `nextId()`, `ownerOf(id)`, `eth_getCode` — all read-only `eth_call`s. Unknown IDs,
   out-of-range processors and reverted `ownerOf()` calls are flagged, never papered over.
3. **Gate lab** — an interactive NAND-only AND gate and half-adder with truth tables, evaluated
   locally in the browser. A teaching demo of TapeOut's NAND/LATCH gate model — clearly labelled
   as a local simulation, not an on-chain evaluation.
4. **DeWEB site index + 7-day activity** — from tapeout.work, explicitly labelled **BNB Smart Chain
   reference data** (that API does not yet cover X Layer for these tables; the dashboard says so
   instead of pretending otherwise).

## Read-only, by design

- No wallet connection, no transaction, no signature, no gas, no sign-up, no account.
- The only network calls the page makes: `data/snapshot.json` (same origin), an optional live
  refresh (`GET https://tapeout.work/api/v1/chains`), and — only when you press
  “Run live on-chain check” — read-only JSON-RPC `eth_call`s from your browser to a public
  X Layer RPC (`https://rpc.xlayer.tech`, with DRPC/Ankr fallbacks).
- Every number shown has a source and a timestamp. Anything unavailable is shown as
  **unavailable**, never as zero and never invented.

## Run it locally

```bash
# any static server works — ES modules + fetch need http://, not file://
python3 -m http.server 8000
# open http://127.0.0.1:8000/
```

Or just open the live demo above.

## Verify it yourself

```bash
node tests/test.mjs            # 29 checks: snapshot integrity, parsing, range checks, ABI, NAND simulator
node tests/test-stub-rpc.mjs   # 5 checks: liveVerify() against a local stub JSON-RPC server
```

See [BUILD.md](BUILD.md) for the exact commands run, full test output, and how to reproduce the
build-time data snapshot.

## Refresh the data snapshot

```bash
curl -sS https://tapeout.work/api/v1/chains         -o data/chains-raw.json
curl -sS https://tapeout.work/api/v1/site-index     -o data/site-index-raw.json
curl -sS https://tapeout.work/api/v1/deweb          -o data/deweb-raw.json
curl -sS https://tapeout.work/api/v1/daily-activity -o data/daily-activity-raw.json
node tools/build-snapshot.mjs   # rebuilds data/snapshot.json from the raw GET responses
node tests/test.mjs && node tests/test-stub-rpc.mjs
```

## Data sources

| Data | Source | Chain scope |
|---|---|---|
| Processor / circuit totals | `https://tapeout.work/api/v1/chains` | X Layer (on-chain read), Base, BSC |
| DeWEB sites | `https://tapeout.work/api/v1/deweb`, `/api/v1/site-index` | BNB Smart Chain only |
| Daily activity | `https://tapeout.work/api/v1/daily-activity` | BNB Smart Chain only |
| Live per-circuit reads | X Layer public RPC `eth_call` (browser-side) | X Layer (chain 196) |

Key addresses (cross-verified, see `RECON.md` in the parent workspace):
- X Layer TapeOut factory: `0x1f09daefa827f02cbb40967cc91b259763760761` (chain 196)
- X Layer TapeOut market: `0xd89f358c48a7B632c9845af2a02A32eB90DD75DB`

## TapeOut features used

X Layer factory + processor/circuit ERC-721 contracts (chain 196), the tapeout.work public research
API, the DeWEB container model (site index), and the NAND/LATCH gate model (gate lab). The UI runs
entirely off-chain, which the hackathon FAQ explicitly allows — only the data it verifies is on-chain.

## Files

| Path | What it is |
|---|---|
| `index.html` | The dashboard (single page, no framework, no tracking) |
| `app.js` | Dashboard glue (browser only) |
| `src/verify-core.mjs` | Pure verification logic: parsing, range checks, ABI helpers, NAND simulator |
| `src/rpc-client.mjs` | Read-only X Layer JSON-RPC client (browser `fetch` only) |
| `data/snapshot.json` | Dated build-time snapshot of the tapeout.work GET responses |
| `data/*-raw.json` | The raw API responses the snapshot was built from |
| `tools/build-snapshot.mjs` | Rebuilds the snapshot from the raw responses |
| `tests/test.mjs`, `tests/test-stub-rpc.mjs` | Node test suites |
| `DEMO-SCRIPT.md` | Shot-by-shot script for the ≤3-minute demo video |
| `SUBMIT.md` | Exact text to paste into the hackathon submission form |
| `BUILD.md` | Build log: commands, test results, reproduction steps |
