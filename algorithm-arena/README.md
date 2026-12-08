# Algorithm Arena

An interactive static browser puzzle game where you solve classic graph-algorithm challenges by hand, earn up to 3 stars per level, and watch **Beat the Machine** step-by-step algorithm replays to see why the optimal reference solver makes each move.

## How to Play

1. Pick one of the **4 Algorithm Worlds** (5 levels each, 20 campaign levels total), launch the **Daily Challenge**, or load any **Custom Seed** (`type`, `seed`, `difficulty` 1–5).
2. Solve the graph directly on the SVG board (`800×520`) or side control panel.
3. Use up to **3 free Hints** per puzzle when stuck, or **Reset** to clear your moves.
4. Click **Submit Solution** to score your answer:
   - **3 Stars**: Optimal solution (`ratio === 1.0`)
   - **2 Stars**: Near-optimal valid solution (`ratio >= 0.90`)
   - **1 Star**: Valid sub-optimal solution (`ratio < 0.90`)
   - **0 Stars**: Invalid move or constraint violation (with exact reason shown)
5. Click **Beat the Machine** (or use **Prev / Play / Next / Reset** and speed `0.5x–2x`) to step through the reference algorithm with smooth SVG highlights, frontier/queue badges, and per-step explanations.

Progress (`stars` and `bestCost`) is saved locally in `localStorage` under `algo-arena:progress`.

## The 4 Algorithm Worlds

| World | Title | Algorithm | Goal & Controls |
| --- | --- | --- | --- |
| 1 | **Pathfinder's Ridge** | Dijkstra's Algorithm | Click connected nodes from **Start** to **Target** to build the minimum-weight simple path (click the last or previous node, or **Step Back**, to undo). |
| 2 | **Spanning Archipelago** | Kruskal's Algorithm | Click edges to connect every node at minimum total cable weight without forming a cycle (cycle-forming edges shake via `.is-shaking` and are rejected). |
| 3 | **Dependency Citadel** | Kahn's Algorithm | Order all tasks via drag-and-drop, tap-to-swap, or **↑ / ↓** controls so every prerequisite runs before its dependents. |
| 4 | **Conduit Basin** | Edmonds-Karp Max Flow | Adjust pipe flows (`-` / `+` or numeric input) from **Source** to **Sink** to maximize net flow while obeying pipe capacities and intermediate node flow conservation. |

## Daily Challenge

Click **Daily Challenge** in the header to generate the deterministic puzzle for today's UTC date (`YYYY-MM-DD`). Everyone playing on the same date receives the exact same puzzle type, difficulty, graph layout, and optimal target.

## Running Locally & Verification

From `algorithm-arena/`:

```bash
# Pure-JS engine test suite (Node >= 20)
npm test
```

Serve the repository root with any static HTTP server (for example `npx serve .` or `python -m http.server`) and open `/algorithm-arena/`.

- Engine test log: [logs/tests.txt](./logs/tests.txt) (`12/12` tests passing)
- Playwright UI verification log: [logs/verify.txt](./logs/verify.txt) (`12` desktop `1280×800` runs + `4` mobile `390×844` runs, `0` console/page errors, `0` horizontal overflow)

### Verifier Screenshots (`logs/`)

**Desktop (`1280×800`)**
- [Shortest Path — 3-Star Optimal Solution](./logs/desktop-shortest-path-optimal.png)
- [MST — 3-Star Optimal Solution](./logs/desktop-mst-optimal.png)
- [MST — Cycle Rejection Shake](./logs/desktop-mst-cycle-reject.png)
- [Topological Sort — 3-Star Optimal Order](./logs/desktop-topo-sort-optimal.png)
- [Max Flow — 3-Star Optimal Flow & Conservation](./logs/desktop-max-flow-optimal.png)
- [Beat the Machine — Step-by-Step Replay](./logs/desktop-replay.png)

**Mobile (`390×844`)**
- [Mobile Shortest Path — 3-Star Optimal](./logs/mobile-shortest-path-optimal.png)
- [Mobile MST — 3-Star Optimal](./logs/mobile-mst-optimal.png)
- [Mobile Topological Sort — 3-Star Optimal](./logs/mobile-topo-sort-optimal.png)
- [Mobile Max Flow — 3-Star Optimal](./logs/mobile-max-flow-optimal.png)
