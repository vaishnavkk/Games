# Algorithm Arena

> **Play Live:** [https://vaishnavkk.github.io/Games/algorithm-arena/](https://vaishnavkk.github.io/Games/algorithm-arena/)

An interactive static browser puzzle game where you solve classic graph-algorithm challenges by hand across 20 campaign levels (4 worlds × 5 levels), earn up to 3 stars (`ratio === 1.0` for 3★, `>= 0.90` for 2★, valid suboptimal for 1★; task ordering uses inversion-count thresholds `0` / `1..ceil(N/4)` / `> ceil(N/4)`), and watch **Beat the Machine** step-by-step replays (`Prev / Play / Next / Reset`, `0.5x–2x`) to see how the optimal reference solver makes every move.

## Screenshots

| Shortest Path (Dijkstra's Algorithm) | Minimum Spanning Tree (Cycle Rejection) |
| --- | --- |
| ![Shortest Path — 3-Star Optimal Solution](./logs/desktop-shortest-path-optimal.png) | ![MST — Kruskal Cycle Rejection Shake](./logs/desktop-mst-cycle-reject.png) |

| Maximum Flow (Edmonds-Karp) | Beat the Machine (Step-by-Step Replay) |
| --- | --- |
| ![Max Flow — 3-Star Optimal Balanced Flow](./logs/desktop-max-flow-optimal.png) | ![Beat the Machine — Step-by-Step Replay](./logs/desktop-replay.png) |

## Algorithms & Daily Challenge

- **Dijkstra's Algorithm** (*World 1 — Pathfinder's Ridge*): Walk connected nodes from **Start** to **Target** to build the minimum-weight simple path.
- **Kruskal's Algorithm** (*World 2 — Spanning Archipelago*): Select edges to connect all nodes at minimum total weight while cycle-forming picks shake and are rejected in real time.
- **Kahn's Algorithm** (*World 3 — Dependency Citadel*): Order dependent tasks with an **alphabetical priority-inversion optimality metric** (`cost = N + inversions` against the canonical alphabetical tie-break `optOrder`, awarding 3★ for `0` inversions, 2★ for `1..ceil(N/4)`, and 1★ for `> ceil(N/4)`).
- **Edmonds-Karp Max Flow** (*World 4 — Conduit Basin*): Tune pipe flows from **Source** to **Sink** to maximize net flow while respecting pipe capacities and intermediate node flow conservation.
- **Daily Challenge**: The **Daily Challenge uses the player's local calendar date** (`YYYY-MM-DD`) to seed a deterministic daily puzzle for the player's local day.
- **Custom Seeds, Scenarios & Progress**: Supports `?type=&seed=&difficulty=` URLs and schema-validated `?puzzle=<json>` scenarios, with up to 3 hints per level and local progress saved under `algo-arena:progress`.

## How It Works

Algorithm Arena strictly separates a zero-DOM pure ES-module core (`engine/` — `rng.js`, `generators.js`, `solvers.js`, `validators.js`, `rules.js`, and `index.js` implementing Mulberry32 seeded generation, reference solvers, move rules, strict `?puzzle=` schema validation, hints, and star scoring) from a thin interactive SVG presentation layer (`index.html`, `ui/svgBoard.js`, `ui/app.js`, `ui/replay.js`, and 60fps matte-studio `styles/theme.css` / `styles/base.css`). The engine is verified by `node --test` (`tests/engine.test.mjs`, 18/18 passing across 880 seeded puzzles, brute-force small-graph and `2^(n-2)` min-cut checks, `N = 5..14` topological inversion scoring, schema rejection tests, and local-date determinism), while the live UI is verified end-to-end by Playwright (`scripts/verify.mjs`) across independent hardcoded and adversarial `?puzzle=` fixtures, 16 desktop (`1280×800`) and mobile (`390×844`) seeded runs, `requestAnimationFrame` 60Hz frame-timing checks (including 4x CPU throttling at `390×844`), and hub + stale service-worker cache-eviction regression checks.

## Local Run & Verification Logs

```bash
cd algorithm-arena && npm test
```

Serve the repository root with any static HTTP server (e.g. `npx serve .` or `python -m http.server`) and open `/algorithm-arena/`.

- Engine test suite (`18/18` passing): [logs/tests.txt](./logs/tests.txt)
- Playwright UI & hardcoded puzzle verification: [logs/verify.txt](./logs/verify.txt)
- `requestAnimationFrame` 60Hz frame timing (1x desktop/mobile `mean 16.66–16.67ms`, `0` frames `>33.4ms`; 4x CPU mobile `p50 16.70ms`): [logs/frames.txt](./logs/frames.txt)
- Hub & stale service-worker regression log: [logs/regression.txt](./logs/regression.txt)
