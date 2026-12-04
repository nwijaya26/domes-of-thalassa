# DOMES OF THALASSA

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/nwijaya26/domes-of-thalassa/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/nwijaya26/domes-of-thalassa/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

**Keep the green alive through the storm season.**

On the dead world Thalassa-9, a rover crew must keep five greenhouse domes
alive through a 30-sol dust-storm season. Drive the rover between the domes
on a surface map, haul water-ice from the ice field, pipe geothermal power
from the vent, patch storm damage with salvage from the old lander wreck, and
grow crops inside the domes. Every sol the storm grows stronger. Lose the
last dome and the run is over; keep at least one dome breathing to sol 30
and the crew eats fresh greens under an alien sky.

## How to play

- **WASD / arrow keys** — drive the rover (it has weight: thrust, momentum,
  and dust to slide on)
- **E** — harvest at a site, unload cargo and repair at a dome
- **Q** — ping scan: briefly lights up every site on the map (costs battery)
- **P** — pause · **M** — mute · **R** — restart after the run ends
- Mouse: click the SCAN and WORK buttons on screen.

## The loop

Explore the surface → collect water, power and salvage → spend them on the
domes (water, power, biomass) → the storm bites harder each sol → the
discovery log records every site found: the ice field, the geothermal vent,
the wreck of the first lander, the fossil bed, the buried relay.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Open `game/index.html` in desktop Chrome. No build step, no network: the
game is plain static files under `game/`.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
into the output directory and writes `dossier.json` with `buildDossier`
from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Entry for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200).
MIT licensed. All art, names and sounds are original to this entry.
