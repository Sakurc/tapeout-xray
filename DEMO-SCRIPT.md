# DEMO-SCRIPT.md — TapeOut X-Ray demo video (≤ 3 minutes)

Target length: **~2:30–2:45**. Record in a real browser at https://sakurc.github.io/tapeout-xray/
(or `python3 -m http.server 8000` locally). Speak the narration while doing each action;
keep the mouse slow and the clicks deliberate. If the live RPC check is slow or blocked by the
recording network, say so on camera and show the snapshot result instead — do not fake the live step.

## 0:00–0:20 — The problem (show: dashboard header + stats)

> “TapeOut turns the blockchain into silicon — circuits are NFTs, processors are contracts,
> websites live inside circuit containers. But before you buy or build on a circuit, one question
> matters: does it actually exist on-chain, and who holds it? TapeOut X-Ray answers that —
> read-only, no wallet, no gas, no sign-up.”
>
**On screen:** scroll slowly over the header and the four X Layer stat cards
(481 processors · 12,493 circuits · 361 with circuits · factory address).

## 0:20–0:55 — Verify a real circuit (show: verifier, input `1.0`)

> “Here is circuit 1 on processor 0 — the Genesis CPU. I type `1.0` and hit Verify.
> The format checks out, processor 0 is in range — X Layer has 481 processors — but the public
> API only publishes chain totals, so the circuit itself is honestly marked ‘unknown’ until we
> read the chain.”
>
**On screen:** type `1.0`, click **Verify (snapshot)**. Point at the two checks:
`Processor exists — PASS`, `Circuit exists — UNKNOWN` (with its explanation).

## 0:55–1:30 — Live on-chain check (show: “Run live on-chain check”)

> “Now the live check — this runs from my browser straight to a public X Layer RPC.
> Read-only calls only: it asks the factory how many processors exist, asks for processor 0's
> contract, asks that processor for its next circuit ID, and asks who owns circuit 1.
> No wallet, no transaction — the page never asks me to sign anything.”
>
**On screen:** click **Run live on-chain check**. Wait for the checks to land; read the verdict
aloud (`VERIFIED` with the holder address, or `INCONCLUSIVE` if the RPC is unreachable — if the
latter, say: “the RPC is unreachable from this network, so the tool says unavailable instead of
guessing — that honesty is the point”).

## 1:30–1:50 — Catch a fake (show: input `1.99999`)

> “And it catches fakes. Processor 99999 doesn't exist — X Layer only has 481 — so the check
> fails immediately, with the reason shown.”
>
**On screen:** type `1.99999`, click Verify. Show the red `FAIL — Processor exists` check.

## 1:50–2:15 — Gate lab (show: simulator)

> “TapeOut circuits are built from NAND gates and latches. The gate lab shows how — this AND gate
> is three NANDs, this half-adder is NANDs only — evaluated right here in the browser, as a
> teaching demo of the model.”
>
**On screen:** toggle the AND inputs 0/1 and the half-adder inputs; show the truth tables updating.

## 2:15–2:40 — Ecosystem view + close (show: DeWEB table, honesty notes)

> “The dashboard also indexes the DeWEB sites living inside circuit containers — 184 sites,
> with their domain expiry — and it's upfront about scope: those tables are BNB Smart Chain
> reference data, because the public API doesn't publish X Layer DeWEB listings yet.
> TapeOut X-Ray: verify first, trust the chain, never the claim.”
>
**On screen:** scroll the DeWEB table and the “Honesty notes” section, then end on the header.

## Shot list (checklist for the recording)

- [ ] 0:00 header + X Layer stats visible, snapshot timestamp legible
- [ ] 0:20 type `1.0`, snapshot verify → PASS + UNKNOWN shown
- [ ] 0:55 live check clicked; verdict read aloud (whatever it honestly is)
- [ ] 1:30 `1.99999` → FAIL shown
- [ ] 1:50 gate lab toggles + truth tables
- [ ] 2:15 DeWEB table scroll + honesty notes
- [ ] Total ≤ 3:00 — trim pauses, not content, if over

## After recording

1. Upload to YouTube (unlisted is fine) — **user's browser step**.
2. Paste the YouTube link into `SUBMIT.md` (field: Demo video URL) and into the submission form.
3. Do not re-record to hide an “unavailable” live check — the honest result is a feature, not a flaw.
