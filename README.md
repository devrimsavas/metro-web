# Metro Network (web)

A browser version of the metro visualizer: a city map with stations, colored
lines, trains that run back and forth, and a live panel showing where each train
is and when the next train reaches a given station.

The station coordinates are carried over 1:1 from the original C# project. The
lines are fixed, hand-designed routes (Red / Blue / Green / Purple). Several
stations are interchanges served by more than one line — e.g. Grand Market and
Misty Hollow (Red + Purple), Deepvale (Blue + Purple), Lantern Row and Twin
Pines (Green + Purple).

## Run it

```bash
npm install
npm run dev
```

- Each line runs **two trains**, starting at opposite ends in opposite directions.
- Trains move segment by segment and dwell briefly at each station.
- The top-left header lists every train: which stations it is between, and its
  direction — the same status line as the original.
- The right panel shows the simulated clock, the lines with each train's next
  stop and ETA, and — when you **click a station** — an arrivals board listing
  the next trains to that station, soonest first.

The clock advances one simulated minute per real second, so an ETA shown as
"4 min" is four simulated minutes away.


## Scripts

| Command             | What it does                               |
|---------------------|--------------------------------------------|
| `npm run dev`       | Vite dev server with the live map          |
| `npm test`          | Runs the simulation-core tests (12 cases)  |
| `npm run typecheck` | `tsc --noEmit`                             |
| `npm run build`     | Type-checks and builds to `dist/`          |

## How it's built

The **pure simulation core** is separate from **rendering**:

- `src/stations.ts` — the 30 stations and their coordinates.
- `src/lines.ts` — the fixed line routes, colors, and speeds.
- `src/sim.ts` — train movement (segment stepping, dwell, direction flips at the
  ends) and the arrival-time estimator. No DOM; this is what the tests cover.
- `src/clock.ts` — the simulated calendar (time / date / season).
- `src/main.ts` — Canvas rendering, the status header, the side panel, click
  interaction, and the animation loop. The only file that touches the DOM.
- `test/sim.test.ts` — tests for movement, ETA, and the network.

Keeping the core pure means the arrival logic is tested in isolation and the
renderer is a thin layer on top.
