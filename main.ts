// DipRider: a swing-dip buyer for the cbBTC 1-minute scalp race.
//
// Thesis, from studying the frozen dev window bar by bar: on this pool the
// 1-minute tape is mostly noise around a slow drift — 498 of 1,440 dev bars
// were flat, a 1-minute return's standard deviation is ~5.7 bps, and a round
// trip costs ~12 bps in fees and slippage plus price impact that grows with
// size. Chasing pulses, EMA crosses and breakouts all paid that toll far
// oftener than the tape repaid it (the kit's own EMA-cross baseline loses
// $91 on the dev window). What the tape did repay was patience: the rare
// deep, fast sell-offs — a drop of half a percent or more inside half an
// hour — bounced, because the pool's price is set by sporadic on-chain
// trades and a one-sided rush overshoots. DipRider therefore sits in cash
// almost all the time and commits nearly the whole account only when all
// of these hold at a bar's close (the order then fills at the next open):
//
//   - the close is at least ENTRY_BPS below the close LOOKBACK bars ago;
//   - the latest bar ticks up (the rush has stopped, not merely paused);
//   - the account is not in its drawdown halt (below).
//
// The position is then ridden, not scalped: it is sold whole when the
// close reaches TAKE_BPS over the close at which the entry was decided,
// cut when it falls STOP_BPS under that close, and closed after
// HOLD_BARS bars regardless — levels deliberately measured against the
// entry-decision close (signal-relative, not the fill price; the fill
// lands one open later, within ~a bip of it on this tape), and every exit
// fills at the next open, so nothing is judged on intra-bar extremes. A
// peak-equity halt guards the live race: the first time marked equity is
// seen HALT_PCT percent under its high-water mark the halt latches for
// the rest of the run — the bot sells any position and opens no new one,
// so a trending crash window can cost it one stopped trade, not a spiral
// of dip-buys into the fall.
//
// Parameters sit in the middle of the plateau the dev window gives this
// rule (entry 50-55 bps, take 50-60 bps, stop 80-100 bps all reproduce the
// same dev result; an entry of 45 bps falls off the plateau and loses).
// Sizes: one position, min($900, cash) — under the 100% weight cap, far
// inside the pool's depth, so impact stays near 14 bps a side.
//
// Deterministic: closes only, float64 arithmetic, no clock, no randomness,
// no I/O beyond the protocol. vendor/makefun-bars.ts is the kit's SDK,
// vendored unchanged, as the rules allow.

import { runBars, type BarsState, type BuyInput, type SellInput } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
/** Bars of history the entry drop is measured over. */
const LOOKBACK = 30;
/** Entry: the close must sit at least this many bps under its close LOOKBACK bars ago. */
const ENTRY_BPS = 50;
/** Exit: gain at which the whole position is sold, in bps over the entry close. */
const TAKE_BPS = 55;
/** Exit: loss at which the whole position is cut, in bps under the entry close. */
const STOP_BPS = 90;
/** Exit: bars after the entry decision at which the position is closed
 *  regardless. 200 stays inside the 240-bar race window, so the timeout
 *  can actually fire there; the dev window's longest hold was 195 bars. */
const HOLD_BARS = 200;
/** Intended buy size in USDC raw units ($900); the cash balance caps it. */
const SIZE_UNITS = 900_000_000n;
/** Peak-equity drawdown (in percent) that halts all further entries. */
const HALT_PCT = 8;
/** Every order refuses a fill priced more than 1% past the close it was decided on. */
const MAX_SLIPPAGE_BPS = 100;

/** The closes the bot has seen, oldest first; only the tail is ever read. */
const closes: number[] = [];
/** The close at which the open position's entry was decided (0 while flat).
 *  Exit levels are deliberately signal-relative — measured against this
 *  decision close, not the fill price — and the backtest evidence in
 *  TEST_RESULTS.md is for exactly this definition. */
let entryClose = 0;
/** Batches answered while the current position has been on the books. */
let heldBars = 0;
/** Highest marked equity seen, in raw units; the halt measures from it. */
let peakEquity = 0n;
/** Latched the first time the drawdown breach is observed; never clears. */
let halted = false;

function decide(state: BarsState, batch: { bars: { symbol: string; c: string }[] }): (BuyInput | SellInput)[] {
  let close = 0;
  for (const bar of batch.bars) {
    if (bar.symbol !== SYMBOL) continue;
    close = Number(bar.c);
    closes.push(close);
    if (closes.length > LOOKBACK + 2) closes.splice(0, closes.length - (LOOKBACK + 2));
  }
  if (close === 0 || state.warmingUp) return [];

  if (state.equity > peakEquity) peakEquity = state.equity;
  const inHalt = peakEquity > 0n && (peakEquity - state.equity) * 100n >= peakEquity * BigInt(HALT_PCT);
  if (inHalt) halted = true;

  const held = state.positions.get(SYMBOL);
  if (held !== undefined) {
    // The exit metadata (entryClose, heldBars) is never cleared when a
    // sell is sent — only when the account itself confirms the position
    // is gone (the flat branch below). A sell the market rejects is
    // therefore retried on the next bar with its levels intact.
    heldBars += 1;
    const gainBps = ((close - entryClose) / entryClose) * 10_000;
    if (inHalt || gainBps >= TAKE_BPS || gainBps <= -STOP_BPS || heldBars >= HOLD_BARS) {
      return [{ side: 'sell', symbol: SYMBOL, qty: held.qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
    }
    return [];
  }
  entryClose = 0;
  heldBars = 0;

  if (halted) return [];
  if (closes.length < LOOKBACK + 1) return [];

  const past = closes[closes.length - 1 - LOOKBACK];
  const dropBps = ((past - close) / past) * 10_000;
  const tickedUp = close > closes[closes.length - 2];
  if (dropBps < ENTRY_BPS || !tickedUp) return [];

  const minNotional = BigInt(state.hello.fees.min_notional_quote_units);
  const notional = SIZE_UNITS < state.cash ? SIZE_UNITS : state.cash;
  if (notional < minNotional) return [];
  entryClose = close;
  return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS }];
}

await runBars({
  onBatch(state, batch) {
    return decide(state, batch);
  },
});
