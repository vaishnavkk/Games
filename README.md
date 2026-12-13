# Games — Browser Arcade

**Eleven handcrafted, zero-install browser games built with pure HTML5 Canvas2D, SVG, WebGL, ES Modules, and procedural Web Audio.**

Play directly in your browser at **[vaishnavkk.github.io/Games](https://vaishnavkk.github.io/Games/)** — instant loading, **installable offline-capable Progressive Web App (PWA)**, mobile-friendly, and zero ads or tracking. When supported by your browser, use the subtle **`INSTALL`** button in the header to add the arcade to your device for offline play.

## The Collection

| Game | Genre | Tech | Status | Live | Source |
| --- | --- | --- | --- | --- | --- |
| GeoTrivia: Earth Explorer | 3D Geography Trivia | Three.js / WebGL | v0.1 | [Play](https://vaishnavkk.github.io/Games/earth-trivia/) | [earth-trivia/](earth-trivia/) |
| Matrixfall | Falling-Blocks Arcade | Canvas2D | v0.1 | [Play](https://vaishnavkk.github.io/Games/matrix-fall/) | [matrix-fall/](matrix-fall/) |
| Tricky Meadow | Science Puzzle | Vite / Canvas2D | v0.1 | [Play](https://vaishnavkk.github.io/Games/tricky-meadow/dist/) | [tricky-meadow/](tricky-meadow/) |
| Robot Factory Defense | Tactical Tower Defense | Vite / Canvas2D | v0.1 | [Play](https://vaishnavkk.github.io/Games/robot-factory-defense/) | [robot-factory-defense/](robot-factory-defense/) |
| Pulse Dodge | Arcade Arena Dodge | ES Modules / Canvas2D | v0.1 | [Play](https://vaishnavkk.github.io/Games/pulse-dodge/) | [pulse-dodge/](pulse-dodge/) |
| Aegis Vector | Radar Intercept Sim | ES Modules / Canvas2D | v0.1 | [Play](https://vaishnavkk.github.io/Games/aegis-vector/) | [aegis-vector/](aegis-vector/) |
| PRISM | Optical Laser Puzzle | ES Modules / Canvas2D | v0.1 | [Play](https://vaishnavkk.github.io/Games/prism/) | [prism/](prism/) |
| CRUCIBLE | Falling-Sand Puzzle Lab | ES Modules / Uint8Array | v0.1 | [Play](https://vaishnavkk.github.io/Games/crucible/) | [crucible/](crucible/) |
| Algorithm Arena | Graph Strategy & Algorithms | ES Modules / SVG | v0.1 | [Play](https://vaishnavkk.github.io/Games/algorithm-arena/) | [algorithm-arena/](algorithm-arena/) |
| CANTILEVER | Structural Physics Blueprint | ES Modules / XPBD Verlet | v0.1 | [Play](https://vaishnavkk.github.io/Games/cantilever/) | [cantilever/](cantilever/) |
| APOGEE | Orbital Mechanics Plotter | ES Modules / RK4 + Marching Squares | v0.1 | [Play](https://vaishnavkk.github.io/Games/apogee/) | [apogee/](apogee/) |

## Highlights

- **Algorithm Arena** — Four graph-algorithm worlds (Dijkstra, Kruskal, Kahn, Edmonds-Karp) across 20 levels + Daily Challenge, pure-JS engine, and step-by-step "Beat the Machine" replay.
- **CRUCIBLE** — Tactile 2D falling-sand cellular automata puzzle lab built on flat `Uint8Array` grids (`200×150`), direct 32-bit `ImageData` rendering, 15 verified finite-budget puzzles, and a full freeform Sandbox mode.
- **PRISM** — 2D raytraced laser &amp; glass prism puzzle bench with additive RGB bitmask mixing, normal/angle telemetry (`[A]`), and procedural crystal chimes across 50 verified levels.

- **GeoTrivia: Earth Explorer** — Spin a real-time 3D globe with 195 sovereign nations, flag/capital clues, and coordinate inspection.
- **Robot Factory Defense** — Deterministic 60Hz tower defense with 4 turret archetypes, dual Scrap & Circuit economy, Workshop upgrades, and 3 switchable themes.
- **Pulse Dodge** — High-speed neon arena survival: chain graze combos, charge your Pulse Blast, and swap between Cyber, Solar, and Matrix palettes.
- **Tricky Meadow** — Cozy watercolor science-trick puzzles for ages 6–10 with procedural audio and zero external assets.
- **Matrixfall** — Classic falling blocks upgraded with Matrix Surge bullet time and Quantum Phase pieces.

## Run Locally

```bash
git clone https://github.com/vaishnavkk/Games.git
cd Games
python -m http.server 8080
```

Open `http://localhost:8080`.

## Structure

```text
Games/
├── earth-trivia/
├── matrix-fall/
├── tricky-meadow/
├── robot-factory-defense/
├── pulse-dodge/
├── aegis-vector/
├── prism/
├── crucible/
├── algorithm-arena/
├── cantilever/
├── apogee/
├── docs/
├── icons/
├── index.html
├── manifest.json
├── sw.js
└── README.md
```

## License

[MIT](LICENSE)
