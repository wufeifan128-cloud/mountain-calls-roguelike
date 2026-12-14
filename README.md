# mountain-calls-roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/wufeifan128-cloud/mountain-calls-roguelike/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/wufeifan128-cloud/mountain-calls-roguelike/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

**When the Mountain Calls** — an original ASCII roguelike in the browser. One `@` crosses a seeded mountain pass of **nine connected regions** (Pinefoot to Summit Shrine), one keyboard turn at a time. Each seed sets exactly one quest — recover the Sun Relic Ω, break the cursed altar †, or drive out the Pass Beast D — and a cairn clue that is always true points the way. Gear gates the danger: a storm lantern for the dark hollow, crampons for the ice, a rope for chasms and wind, an ember cloak for the lava vents. Finish the quest and the pass changes behind you: storm, rockfalls sealing passes, fresh hunters. Get back to the gate `<` alive. Death ends the run, and the run reports its outcome.

Every monster telegraphs its intent in red — a wolf's charge line, a brute's crushing smash, a spitter's venom — so an ordinary encounter is a real choice: step off the line, brace, dash through, flare the lantern to blind, throw a stone, hide in brush, or claim a high stone (`^`, +2 damage) and trade blows on your terms.

Everything is original and offline: ASCII drawn in code on canvas, no libraries, no network requests, no external assets.

## Run it

```sh
python3 -m http.server 8080 --directory game
# then open http://localhost:8080  (add ?seed=7 for a fixed pass)
```

Hand in (writes `out/game`, `out/screenshots`, `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls

- **Arrows / WASD / HJKL / YUGV diagonals / click** — move, bump to fight
- **F** then direction — dash 2 tiles · **E** — lantern flare (blind) · **B** — brace
- **T** — throw stone · **Q** — healing draught · **.** — wait · **?** — help

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
