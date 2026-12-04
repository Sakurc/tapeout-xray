# SUBMIT.md — OKX X Layer TapeOut Accelerate submission (paste-ready)

Submit through the form linked on the official page:
https://web3.okx.com/xlayer/build-x-series
(The form URL itself is inside that page — open it in a browser and click the submission link.
The form is a Google Form and will likely ask you to sign in with Google.)

> ⚠️ BEFORE SUBMITTING: re-check the official page — the deadline (currently 2026-12-07 23:59 UTC)
> is provisional and the page confirms the final date.

## Fields to paste

### Project name
```
TapeOut X-Ray
```

### Project description (paste as-is)
```
TapeOut X-Ray is a read-only verification and analytics dashboard for the TapeOut ecosystem on X Layer (chain 196). It answers the question every TapeOut developer and circuit buyer needs first: does this circuit or processor actually exist on-chain, and who holds it?

What it does:
- Ecosystem stats for X Layer: 481 processors, 12,493 circuits (live on-chain read via the tapeout.work public API: factory cpuCount(), cpuAt(i), each processor's nextId()).
- Circuit / processor verifier: enter a circuit as circuit.processor (e.g. 4339.0), a processor number (e.g. 0), or a contract address. It range-checks against live totals, then — in the visitor's browser — reads the chain directly via public X Layer RPC (cpuCount, cpuAt, nextId, ownerOf, eth_getCode; read-only eth_call only). Unknown IDs, out-of-range processors and reverted ownerOf() calls are flagged; anything unavailable is shown as unavailable, never invented.
- Gate lab: an interactive NAND-only AND gate and half-adder with truth tables — a local, clearly-labelled teaching demo of TapeOut's NAND/LATCH gate model.
- DeWEB site index (184 sites with domain expiry) and 7-day activity — explicitly labelled BNB Smart Chain reference data, because the public API does not yet publish X Layer DeWEB listings.

Target users: TapeOut developers, circuit buyers, and anyone evaluating a TapeOut circuit before building on it or paying for it. They reach it as a free public web page — no wallet, no gas, no sign-up.

Business model: free developer tool; future options are a hosted pro tier (alerts on new processors/circuits, bulk verification API) and verification badges for circuit marketplaces. No revenue is required to use it today, and the tool itself costs nothing to run (static site + public read-only APIs).

TapeOut features used: X Layer factory and processor/circuit ERC-721 contracts (chain 196; factory 0x1f09daefa827f02cbb40967cc91b259763760761), the tapeout.work public research API, the DeWEB container model (site index), and the NAND/LATCH gate model (gate lab). The UI runs entirely off-chain, which the hackathon FAQ allows — only the data it verifies is on-chain. All work was built during the event period. Nothing is minted, deployed, or written on-chain by this project: it is a read-only tool by design.
```

### Project / app link (public website)
```
https://sakurc.github.io/tapeout-xray/
```

### Source code (public GitHub repository)
```
https://github.com/Sakurc/tapeout-xray
```

### TapeOut processor contract address
```
TBD — this project is a read-only tool and does not mint its own processor.
The X Layer TapeOut factory it reads is 0x1f09daefa827f02cbb40967cc91b259763760761 (chain 196).
If the form requires a processor address, enter the factory address above and note in the
description that the project verifies existing processors/circuits rather than owning one.
```

### Circuit ID
```
TBD — same as above: the tool verifies any circuit (e.g. 1.0 on the Genesis CPU, processor 0),
it does not own a circuit of its own. If the form requires one, enter 1.0 and note it is an
example circuit verified by the tool.
```

### Demo video URL (≤ 3 minutes)
```
TBD — record with DEMO-SCRIPT.md in the repo, upload to YouTube, paste the link here.
```

### TapeOut ecosystem features used
```
- X Layer TapeOut factory + processor/circuit ERC-721 contracts (chain 196)
- tapeout.work public research API (/api/v1/chains, /api/v1/site-index, /api/v1/deweb, /api/v1/daily-activity)
- DeWEB container model (on-chain websites inside circuit containers)
- NAND / LATCH gate model (gate lab)
- X Layer public RPC, read-only eth_call (browser-side)
```

## User-only fields (do NOT let the agent fill these)

- Your name / team name
- Contact email
- Self-custodial wallet address for prize payment (only if asked; never share a private key or seed phrase — the organisers will never ask for one)
- Identity verification at prize stage (only if you win; the form stage needs no ID documents)
- Eligibility confirmation: 18+ and not a Restricted Person under the X Layer Terms of Service (check your own jurisdiction — Taiwan is not in the listed restricted locations, but confirm for yourself)

## Known conditions to accept before submitting

- Prizes are paid in stages against agreed milestones with continued development — not a lump sum.
- Shortlisted teams attend an offline Demo Day at an unannounced location/date, at their own cost.
- Winners must complete identity checks and provide a self-custodial wallet.
