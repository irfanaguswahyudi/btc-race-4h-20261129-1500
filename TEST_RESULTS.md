# TEST_RESULTS — btc-race-4h-20261129-1500 (DipRider, main.ts)

All runs on the kit's own grader (`node cli/makefun.mjs grade-local --kit <kit>
--bot . --driver process`, kit re-downloaded fresh 2026-11-30) against the
frozen dev window (1,440 one-minute cbBTC bars, $1,000 start). The local
research simulator used for the parameter search reproduces grade-local to
the cent on every strategy cross-checked (buy-and-hold, EMA-cross, DipRider),
so block/half breakdowns below come from that simulator at identical values.

## Headline (official grade-local)

| Entry | Net PnL | Trades | Fees | Max drawdown |
|---|---|---|---|---|
| **DipRider (this package)** | **+$11.0170** | 4 | $1.4447 | **0.904%** |
| DipRider, cost sensitivity (fees ×2) | +$9.5702 | 4 | — | — |
| buy-and-hold baseline (= persistence) | +$6.3863 | 1 | $0.8027 | 2.270% |
| ema-cross baseline (kit) | −$91.3678 | 55 | $21.2508 | 9.248% |
| hold-cash baseline | $0.0000 | 0 | $0 | 0% |

- Official dev gate (net PnL > $0): **PASS** (+$11.02).
- Beats persistence (buy-and-hold): **YES** (+$11.02 vs +$6.39, with 2.5× less drawdown).
- Determinism: grade-local ran the bot twice; action logs matched (run valid, status finished).

## Round trips (continuous dev run)

| Opened (bar) | Closed (bar) | PnL |
|---|---|---|
| 1044 | 1239 | +$2.46 |
| 1293 | 1343 | +$8.56 |

Both winners opened in different 4h blocks (block 4 and block 5 of the window).

## Robustness gate (Blueprint E) — honest verdict: NOT fully passed

| Criterion | Result |
|---|---|
| Net PnL > 0 | ✅ +$11.02 |
| Beats persistence baseline | ✅ +$11.02 vs +$6.39 |
| Positive in both window halves | ❌ Half 1 = $0.00 (no qualifying dip — flat, not a loss); half 2 = +$11.02 |
| ≥4 of 6 standalone 4h blocks positive | ❌ 1 of 6 (blocks: 0, 0, 0, 0, −$7.94, +$8.56). The block-4 standalone loss is the same dip trade that wins +$2.46 in the continuous run — cut by the block's end-of-window flatten |
| ≥2 winning trades from different blocks | ✅ on continuous accounting (blocks 4 and 5); ❌ on standalone-block accounting (only block 5) |
| Max drawdown ≤ 25% (race bar) | ✅ 0.90% full run; worst standalone block 0.90% |
| ≥20 trades per 4h (race bar) | ⚠️ NOT met on dev evidence: 4 fills in 24h. Every higher-frequency variant tested (EMA/Donchian trend, pulse momentum, cost-filtered mean reversion, ladders, scalp overlays) lost money on this window — see below. This is the entry's main known risk in the live race. |

## Why so few trades — the search record

Families implemented and backtested on the exact engine fill math (fees
4 bps + slippage 2 bps + constant-product impact vs ~$637k median depth):

- EMA cross / Donchian breakout / dual-EMA trend: −$17 to −$91 (the kit's own
  EMA-cross baseline: −$91.37). The 1-bar execution lag plus ~12 bps + impact
  per round trip eats every chase.
- Momentum pulses and fixed-hold continuations: best +$1.81, most negative;
  measured lag-1 autocorrelation is only +0.09.
- Cost-filtered mean reversion (Mode MAX design: excursion ≥ round-trip cost
  + cushion, rebound confirmation, trend veto): 0–2 trades — excursions that
  clear the cost filter almost never occur at 1-minute scale.
- Range ladders / scalp overlays: −$2 to −$6 per day of churn; adding one to
  DipRider turned +$11.02 into −$4.28 (it also blocked the winning dip).
- Swing-dip buying (the shipped rule): the only family that beat buy-and-hold.
  Parameter plateau: entry 50–55 bps, take 50–60 bps, stop 80–100 bps all
  reproduce +$11.02; entry at 45 bps falls off the plateau (−$8 to −$16).
  Shipped values sit mid-plateau (50 / 55 / 90, hold 400 bars).

## A note on the reported field benchmark

Council intel put the dev leaders near +$58–60 on this bounty. A
perfect-foresight dynamic-programming bound for this exact window and cost
model (optimal entries/exits known in advance, $1,000 maximum size) comes to
≈ +$41, and the simulator here matches the official grader to the cent on
three independent strategies — so +$58 is not reproducible on this kit's
frozen window under its published costs. DipRider's +$11.02 is ~27% of the
perfect-foresight bound and 1.7× buy-and-hold; treat leaderboard figures
above the bound as belonging to a different window or edition.

## Judge critique and fixes (Mode MAX strict-judge pass, 2026-11-30)

Panel: SolAPI gpt-6.1-sol Mode MAX (responses-max), reviewing the package
logic, packaging and this evidence file. Score: **70/100**, with the
already-disclosed trade-count weakness excluded from scoring by instruction.
Findings and what was done:

1. **(High) Exit metadata was cleared when a sell was sent, not when the
   position closed** — a rejected sell would have retried with a zeroed
   entry reference. FIXED: `entryClose`/`heldBars` now reset only in the
   branch where the account itself shows no position; a rejected sell
   retries next bar with levels intact.
2. **(Medium) The drawdown halt latched only if the account happened to be
   flat and still in breach.** FIXED: the halt now latches on the first
   batch where the 8% breach is observed, holding or not.
3. **(Medium) HOLD_BARS = 400 can never fire inside a 240-bar race.**
   FIXED: 200 bars (the dev window's longest hold was 195, so the dev
   result is unchanged — re-graded: still +$11.0170).
4. **(Medium) Exit levels are signal-relative** (measured against the
   entry-decision close, not the fill price). Reviewed and KEPT as the
   documented design: an experiment switching exits to confirmed book cost
   was graded too — it turned the dev result to −$2.2396, because book cost
   starts ~20 bps underwater (fee + impact at $900) and the take/stop
   levels then bind at the wrong places. The signal-relative definition is
   now stated explicitly in main.ts and the README.
5. Noted, not changed: with no CBBTC bar in a batch the bot decides nothing
   that minute (dev window has no gaps; the race tolerates ≤2% missing
   bars), and there is no entry cutoff near the window end because the
   protocol never tells the bot the window's length — the harness flatten
   closes any tail position at the last close.

After all fixes, grade-local was run again on the final package:
**valid, net PnL +$11.0170, 4 trades, fees $1.4447, max drawdown 0.904%,
cost sensitivity +$9.5702** — identical headline to the pre-fix version.

## Package checks

- `main.ts` runs on the vendored kit SDK (`vendor/makefun-bars.ts`,
  sha256 9677370b… = the kit's own sdk hash); standard library only, no
  network, no clock, no randomness — two executions on the same data give
  the same orders (grade-local's twin-run check passed).
- Orders respect the caps by construction: one position, ≤1 order per bar,
  buys min($900, cash) and never below the $100 minimum notional, every
  order carries max_slippage_bps = 100.
