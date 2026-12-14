[![make.fun · best-turn-based-tactics-game-20261214-1600](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/yuumu2/best-turn-based-tactics-game-20261214-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261214-1600/yuumu2/best-turn-based-tactics-game-20261214-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261214-1600)

Competition — [make.fun Best Turn-Based Tactics Game](https://make.fun/bounty/best-turn-based-tactics-game-20261214-1600)

# BELLSTRIKE R2

Fight on a 12×8 tactical grid and a 12-Beat initiative rail. Attacks can shunt a unit’s token along the rail, lining up a Timeline Crash or Ally Intercept. If the shunted unit survives, Resonance Echo can deal true damage to a neighboring token on its own team or Jam a neighboring token on the opposing team.

**8 CLASSES - 48 ABILITIES - 21 ENEMIES + TWIN-BEAT BOSS - 18 MAPS - 15 RELICS**

## Play locally

Run `node serve.ts` from the repository root and open [http://localhost:8080](http://localhost:8080).

| Control | Action |
| --- | --- |
| Click, or arrow keys then Enter | Move to a reachable tile |
| 1–3 | Choose a skill |
| Tab | Cycle targets |
| Enter | Confirm |
| Space | Wait |
| Z | Undo movement |
| T | Toggle the danger overlay |
| M | Toggle sound |
| H | Toggle help |
| Esc | Cancel |

## Verify and package

Run `node game/check-sheets.mjs` to verify the census, staged forecasts, and victory ledger. The locked rules and sheet specifications are in [DESIGN.md](DESIGN.md).

With the local server running, capture each staged view as a 1280×720 PNG, up to 256 KiB per image. Save the captures under `screenshots/` with the names below.

| Staged view | Filename |
| --- | --- |
| [Battle · ?sheet=1](http://localhost:8080/?sheet=1) | `1-battle.png` |
| [Movement · ?sheet=2](http://localhost:8080/?sheet=2) | `2-move.png` |
| [Briefing · ?sheet=3](http://localhost:8080/?sheet=3) | `3-briefing.png` |
| [Victory · ?sheet=4](http://localhost:8080/?sheet=4) | `4-victory.png` |

After all four captures are in place, package the game and build the dossier with `MAKEFUN_OUTPUT_DIR=out node main.ts` using a fresh output directory.
