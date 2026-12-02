# arcade-game-v2

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/yorstann/arcade-game-v2/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/yorstann/arcade-game-v2/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**NOVA DRIFT II** — a neon arena survival shooter. Fly with WASD, aim with the mouse, auto-fire shreds the drift while you dodge. Six enemy kinds (drifters, weavers, dashers, spinners, splitters that burst into mites, and snipers with laser telegraphs), a VOID MAW boss every third wave, combo multiplier up to x8, pickups (rapid fire, spread shot, bombs, shield), particles, screen shake and hit flashes, all with synthesized WebAudio sound. No network requests, no build step — plain static files.

## Run it

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Or open `game/index.html` from any static server. `main.ts` hands the game in: it copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json`.

## Controls

- **WASD / arrows** — move
- **Mouse** — aim (auto-fire is always on)
- **Space / right-click** — bomb (clears bullets, damages everything)
- **P / Esc** — pause · **M** — mute · **R** — retry after game over

---

<sub>Entered on [make.fun](https://make.fun/?ref=2qd39n6s&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
