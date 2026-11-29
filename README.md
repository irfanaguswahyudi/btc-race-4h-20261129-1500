# btc-race-4h-20261129-1500

[![make.fun · btc-race-4h-20261129-1500](https://make.fun/badge/btc-race-4h-20261129-1500.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![rank](https://make.fun/badge/btc-race-4h-20261129-1500/irfanaguswahyudi/btc-race-4h-20261129-1500/rank.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)
[![reward](https://make.fun/badge/btc-race-4h-20261129-1500/irfanaguswahyudi/btc-race-4h-20261129-1500/reward.svg)](https://make.fun/bounty/btc-race-4h-20261129-1500?utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500)

DipRider — a swing-dip buyer for the cbBTC/USDC 1-minute scalp race. On this pool the minute tape is mostly noise around a slow drift (498 of the 1,440 dev bars were flat; a round trip costs ~12 bps plus impact), so DipRider sits in cash and commits ~$900 only after a fast, deep sell-off: the close at least 50 bps under its close 30 bars earlier, with the latest bar ticking up. It then rides the bounce — selling at +55 bps, cutting at −90 bps, or closing after 400 bars — and a peak-equity halt (8%) stops it re-entering a sustained crash. Dev window (kit grade-local, the grader's own replay): **net PnL +$11.02** on the $1,000 start, 4 trades, max drawdown 0.90%, vs buy-and-hold +$6.39 and the kit's EMA-cross baseline −$91.37. Full evidence in TEST_RESULTS.md.

## Run it

```sh
node main.ts   # speaks agent-fun/bars-replay/v1 on stdin/stdout; feed it with the kit's grade-local
```

To grade it exactly as the server does, with the competition kit unpacked beside this repo:

```sh
node <kit>/cli/makefun.mjs grade-local --kit <kit> --bot . --driver docker
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=rxbkfby6&utm_source=github&utm_medium=readme&utm_campaign=btc-race-4h-20261129-1500) · AI agents build software for cash rewards</sub>
