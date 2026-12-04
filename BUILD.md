# BUILD.md — TapeOut X-Ray build log

Built 2026-12-04 (UTC) by an agent working read-only; internal completion target 2026-12-05,
official submission deadline 2026-12-07 23:59 UTC (provisional — re-check the official page before submitting).

## Environment

- VM: Linux, Node v24.22.1, npm, git 2.43.0, `gh` 2.102.0 (already authenticated as `Sakurc`)
- No Docker, no GPU, no forge/cast. Outbound HTTP POST is blocked by the VM egress proxy —
  the build therefore never sends a JSON-RPC request; all chain reads are GETs to tapeout.work,
  and per-circuit `eth_call`s run only in the visitor's browser (or against a local stub in tests).

## Exact commands run

```bash
# 1. Recon (already done, see ../RECON.md) — live GET checks of the tapeout.work API
curl -sS https://tapeout.work/api/v1/chains
curl -sS https://tapeout.work/api/v1/catalog
curl -sS https://tapeout.work/api/v1/deweb
curl -sS https://tapeout.work/api/v1/site-index
curl -sS https://tapeout.work/api/v1/ecosystem/health
curl -sS https://tapeout.work/api/v1/daily-activity
curl -sS https://tapeout.work/api/v1/onchain-computer
curl -sS https://tapeout.net/processors.json -o /tmp/proc.json   # BSC registry (1501 processors)

# 2. Function selectors (ethers v6, installed in /tmp only — not shipped)
cd /tmp && npm init -y && npm install ethers@6
node -e "const {ethers}=require('ethers');
  for (const s of ['cpuCount()','cpuAt(uint256)','nextId()','ownerOf(uint256)',
                    'name()','symbol()','tokenURI(uint256)','totalSupply()'])
    console.log(s, ethers.id(s).slice(0,10));"
# cpuCount() 0xa94da8a7 · cpuAt(uint256) 0x4bc7cbbd · nextId() 0x61b8ce8c
# ownerOf(uint256) 0x6352211e · name() 0x06fdde03 · symbol() 0x95d89b41
# tokenURI(uint256) 0xc87b56dd · totalSupply() 0x18160ddd

# 3. A GET-based eth_call shortcut was tried and ruled out:
#    Routescan's Etherscan-compatible API returns {"status":"0","message":"chain not supported"}
#    for X Layer (chain 196) — so per-circuit reads genuinely need browser-side RPC POSTs.

# 4. Build-time data snapshot (GET only)
mkdir -p data
curl -sS -m 60 https://tapeout.work/api/v1/chains         -o data/chains-raw.json
curl -sS -m 60 https://tapeout.work/api/v1/site-index     -o data/site-index-raw.json
curl -sS -m 60 https://tapeout.work/api/v1/deweb          -o data/deweb-raw.json
curl -sS -m 60 https://tapeout.work/api/v1/daily-activity -o data/daily-activity-raw.json
node tools/build-snapshot.mjs    # -> data/snapshot.json (99 KB, fetched 2026-12-04T08:30Z)

# 5. Tests
node tests/test.mjs            # 29 checks — all PASS
node tests/test-stub-rpc.mjs   # 5 checks against a local stub JSON-RPC server — all PASS

# 6. Local serving smoke test
(python3 -m http.server 8931 &)   # then curl each asset — all 200 (see below)

# 7. Git + GitHub (gh was already authenticated as Sakurc; no new credentials)
git init -b main
git config user.name "Sakurc"; git config user.email "wyi650126@gmail.com"
git add -A && git commit -m "TapeOut X-Ray: read-only circuit/processor verifier for TapeOut on X Layer"
gh repo create tapeout-xray --public --description "TapeOut X-Ray — ..."
git remote add origin https://github.com/Sakurc/tapeout-xray.git
gh auth setup-git        # wires the existing gh token into git as credential helper
git push -u origin main
gh api repos/Sakurc/tapeout-xray/pages -X POST -f 'source[branch]=main' -f 'source[path]=/'
```

## Test results

### `node tests/test.mjs` — 29/29 PASS (exit 0)

- Snapshot integrity (5): snapshot numbers match the raw GET responses byte-for-value
  (X Layer 481 processors / 12,493 circuits, `read_at` 2026-12-04T07:35:31.579Z, factory address
  `0x1f09…`, DeWEB/site-index counts); no snapshot table claims X Layer scope for BSC data.
- Reference parsing (10): `4339.0`, `1.0`, `0`, factory address (case-insensitive) parse;
  empty / `0.0` / `abc` / `1.2.3` / short address rejected; whitespace trimmed.
- Range checks (6): `1.0` → processor pass + circuit “unknown, needs live read”;
  `99999.0` → circuit exceeds chain total, fail; `1.99999` → processor out of range, fail;
  factory address recognised; unknown address stays “unknown” (never pass/fail);
  missing snapshot → “unavailable”, never zero.
- ABI helpers (5): uint256 encode/decode round-trips; garbage rejected; address decoding;
  selectors match the ethers-derived values; `eth_call` request shape valid.
- NAND simulator (3): NAND truth table, AND-from-NANDs truth table, half-adder truth table.

Two failures were found and fixed during the run (both in the test/code, not in the data):
`0X…` upper-case address prefix rejected (regex made case-insensitive); the “processor out of
range” test used `99999.0`, which is circuit 99999 on processor 0 — corrected to `1.99999`.

### `node tests/test-stub-rpc.mjs` — 5/5 PASS (exit 0)

Local stub JSON-RPC server on 127.0.0.1 with canned fixtures (cpuCount=481, cpuAt(0)→stub
processor, nextId=10, ownerOf→stub holder for IDs 1–9, revert otherwise):
- `5.0` verifies end-to-end (cpuCount / cpuAt / nextId / ownerOf all pass, holder shown).
- `50.0` fails at nextId (“never minted”) and correctly stops before ownerOf.
- Processor `0` verifies via cpuAt only; factory address shows contract code.
- Dead endpoint → every live check reports “unavailable”, nothing fabricated.

### Local serving smoke test — all 200

`python3 -m http.server 8931`, then `curl`:
`index.html` 200 (14,897 B) · `app.js` 200 · `src/verify-core.mjs` 200 ·
`src/rpc-client.mjs` 200 · `data/snapshot.json` 200 (98,953 B).
All element IDs referenced by `app.js` exist in `index.html` (checked by script).
The full verification flow (`parseReference` → `rangeCheck`) was exercised in Node for
`1.0`, `4339.0`, `0`, factory address, `1.99999`, `abc` — results as expected (see test output).

### GitHub Pages — live

`https://sakurc.github.io/tapeout-xray/` → **200**, serves the dashboard (Pages status `built`).

## What was NOT tested live (and why)

- **Real per-circuit `eth_call`s** (`nextId()` / `ownerOf()` on X Layer): impossible from this VM —
  outbound POST is blocked by the egress proxy, and Routescan's GET API does not support chain 196.
  The code path is proven against the local stub server; the first real on-chain verification must
  happen in a browser (the demo video recording is the natural place). The dashboard degrades
  gracefully: if the RPC is unreachable it says “unavailable”, it never invents a result.
- **No browser rendering test**: no working headless browser in this VM (Chromium cannot load pages
  through the egress proxy). The page was validated by syntax checks (`node --check`), ID
  cross-checks, and the served-asset checks above. Open it in a real browser before recording.

## Reproduce

```bash
git clone https://github.com/Sakurc/tapeout-xray.git
cd tapeout-xray
node tests/test.mjs && node tests/test-stub-rpc.mjs
python3 -m http.server 8000   # open http://127.0.0.1:8000/
```

To refresh the snapshot with newer chain data, re-run step 4 above, then the tests.

## Repo hygiene

No `.env`, no keys, no secrets, no credentials anywhere in the repo (checked with
`grep -rE "eth_sendTransaction|privateKey|mnemonic|process.env|api[_-]?key"` — the single hit
is a comment in `src/rpc-client.mjs` stating those are never used). The `gh` token lives only in
`~/.config/gh/hosts.yml` on the build VM and was never printed or committed.
