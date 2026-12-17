# Games — Browser Arcade

[![Play Live](https://img.shields.io/badge/Play_Live-GitHub_Pages-0f766e?style=for-the-badge&logo=githubpages&logoColor=white)](https://vaishnavkk.github.io/Games/)
[![HTML5 Canvas2D](https://img.shields.io/badge/Graphics-Canvas2D_%7C_SVG_%7C_WebGL-1e293b?style=for-the-badge)](index.html)
[![ES Modules](https://img.shields.io/badge/JavaScript-ES_Modules-eab308?style=for-the-badge&logo=javascript&logoColor=black)](index.html)
[![Web Audio API](https://img.shields.io/badge/Audio-Procedural_Web_Audio-334155?style=for-the-badge)](index.html)
[![PWA Offline](https://img.shields.io/badge/PWA-Offline_Ready-2563eb?style=for-the-badge)](manifest.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-16a34a?style=for-the-badge)](LICENSE)

**Eleven handcrafted, zero-install browser games built with pure HTML5 Canvas2D, SVG, WebGL, ES Modules, and procedural Web Audio.**

Play directly in your browser at **[vaishnavkk.github.io/Games](https://vaishnavkk.github.io/Games/)** — instant loading, **installable offline-capable Progressive Web App (PWA)**, mobile-friendly, and zero ads or tracking. When supported by your browser, use the subtle **`INSTALL`** button in the header to add the arcade to your device for offline play.

## Important Tags & Stack Overview

- **Simulation & Physics:** `RK4 Integrator` · `XPBD Verlet` · `Marching Squares` · `Raytracer` · `Cellular Automata` · `Aerobraking` · `Lead-Pursuit` · `CPA Detection` · `60Hz Fixed Timestep`
- **Algorithms & Data:** `Dijkstra` · `Kruskal` · `Kahn` · `Edmonds-Karp` · `Mulberry32 RNG` · `RGB Bitmask` · `Uint8Array` · `SRS Wall-Kick` · `TopoJSON`
- **Rendering & Media:** `Canvas 2D` · `SVG` · `Three.js` · `WebGL` · `ImageData` · `DPR Scaling` · `Procedural Web Audio` · `Zero External Assets`
- **Architecture & UX:** `ES Modules` · `Zero-Deps` · `Sandbox Editors` · `URL State Sharing` · `Touch & Mobile` · `Offline PWA`

## The Collection

| Game | Genre | Tech | Important Tags | Status | Live | Source |
| --- | --- | --- | --- | --- | --- | --- |
| GeoTrivia: Earth Explorer | 3D Geography Trivia | Three.js / WebGL | `Three.js` `WebGL` `TopoJSON` `Raycasting` `Geodesics` | v0.1 | [Play](https://vaishnavkk.github.io/Games/earth-trivia/) | [earth-trivia/](earth-trivia/) |
| Matrixfall | Falling-Blocks Arcade | Canvas2D | `Canvas 2D` `SRS Wall-Kick` `Bullet Time` `Quantum Phase` `Web Audio` | v0.1 | [Play](https://vaishnavkk.github.io/Games/matrix-fall/) | [matrix-fall/](matrix-fall/) |
| Tricky Meadow | Science Puzzle | Vite / Canvas2D | `Canvas 2D` `Vite` `72 Puzzles` `Trick Logic` `Fact Cards` | v0.1 | [Play](https://vaishnavkk.github.io/Games/tricky-meadow/dist/) | [tricky-meadow/](tricky-meadow/) |
| Robot Factory Defense | Tactical Tower Defense | Vite / Canvas2D | `Canvas 2D` `Vite` `60Hz Sim` `Dual Economy` `15 Waves` | v0.1 | [Play](https://vaishnavkk.github.io/Games/robot-factory-defense/) | [robot-factory-defense/](robot-factory-defense/) |
| Pulse Dodge | Arcade Arena Dodge | ES Modules / Canvas2D | `Canvas 2D` `Graze Combo` `Pooled Particles` `Web Audio` `3 Themes` | v0.1 | [Play](https://vaishnavkk.github.io/Games/pulse-dodge/) | [pulse-dodge/](pulse-dodge/) |
| Aegis Vector | Radar Intercept Sim | ES Modules / Canvas2D | `Canvas 2D` `Lead-Pursuit` `CPA Detection` `Radar Sweep` `Web Audio` | v0.1 | [Play](https://vaishnavkk.github.io/Games/aegis-vector/) | [aegis-vector/](aegis-vector/) |
| PRISM | Optical Laser Puzzle | ES Modules / Canvas2D | `Canvas 2D` `Raytracer` `RGB Bitmask` `50 Levels` `URL Sandbox` | v0.1 | [Play](https://vaishnavkk.github.io/Games/prism/) | [prism/](prism/) |
| CRUCIBLE | Falling-Sand Puzzle Lab | ES Modules / Uint8Array | `Canvas 2D` `Uint8Array` `Cellular Automata` `15 Chambers` `Sandbox` | v0.1 | [Play](https://vaishnavkk.github.io/Games/crucible/) | [crucible/](crucible/) |
| Algorithm Arena | Graph Strategy & Algorithms | ES Modules / SVG | `SVG` `Dijkstra` `Kruskal` `Kahn` `Edmonds-Karp` | v0.1 | [Play](https://vaishnavkk.github.io/Games/algorithm-arena/) | [algorithm-arena/](algorithm-arena/) |
| CANTILEVER | Structural Physics Blueprint | ES Modules / XPBD Verlet | `Canvas 2D` `XPBD Verlet` `Truss Stress` `Wind Shear` `Web Audio` | v0.1 | [Play](https://vaishnavkk.github.io/Games/cantilever/) | [cantilever/](cantilever/) |
| APOGEE | Orbital Mechanics Plotter | ES Modules / RK4 + Marching Squares | `Canvas 2D` `RK4 Integrator` `Marching Squares` `Aerobraking` `3-Body CPA` | v0.1 | [Play](https://vaishnavkk.github.io/Games/apogee/) | [apogee/](apogee/) |

## Highlights & Feature Breakdown

- **APOGEE** (`RK4 Integrator` · `Marching Squares` · `Aerobraking` · `RCS Burns` · `Sandbox`) — Cyanotype orbital plotter across 8 plates featuring live predicted trajectories, gravitational potential contour extraction, moving-moon CPA tracking, atmospheric drag capture, and multi-probe Free Observatory mode.
- **CANTILEVER** (`XPBD Verlet` · `Truss Stress` · `Catenary Cables` · `Wind Shear` · `Foley Audio`) — Archival blueprint bridge builder across 8 plates (including Sandbox load & wind tuning) with real-time tension/compression heatmaps, two-way deck wheel coupling, and fracture thresholds.
- **Algorithm Arena** (`SVG` · `Dijkstra` · `Kruskal` · `Kahn` · `Edmonds-Karp` · `Daily Challenge`) — Four graph-algorithm worlds across 20 levels plus a local-date Daily Challenge, strict zero-DOM pure-JS engine, `?puzzle=` JSON sharing, and step-by-step "Beat the Machine" replay.
- **CRUCIBLE** (`Uint8Array` · `Cellular Automata` · `ImageData` · `60Hz Accumulator` · `Sandbox`) — Tactile 2D falling-sand puzzle lab built on flat typed arrays (`200×150`), direct 32-bit `ImageData` rendering, 9 interacting elements across 15 finite-budget chambers, and freeform Sandbox mode.
- **PRISM** (`Raytracer` · `RGB Bitmask` · `50 Levels` · `URL Sandbox` · `Angle Telemetry`) — 2D optical bench with mirror/splitter/prism raytracing, additive RGB mixing, normal & angle telemetry (`[A]`), Base64 `?custom=` shareable sandbox puzzles, and procedural crystal chimes.
- **Aegis Vector** (`Lead-Pursuit` · `CPA Detection` · `Threat Scoring` · `Radar Sweep` · `Web Audio`) — Minimalist 2D airspace command with quadratic lead-pursuit intercept vectors, live Closest Point of Approach warnings, custom interceptor waypoints, and synthesized radar/radio audio.
- **GeoTrivia: Earth Explorer** (`Three.js` · `WebGL` · `50m TopoJSON` · `Raycasting` · `Geodesic Arcs`) — Interactive 3D Earth globe featuring 195 sovereign nations, spherical country picking, progressive flag/capital clues, and close-miss geodesic distance telemetry.
- **Robot Factory Defense** (`60Hz Deterministic` · `Dual Economy` · `Workshop Upgrades` · `15 Waves`) — Tactical grid tower defense balancing Scrap and Circuit resources across 4 turret archetypes, persistent Workshop upgrades, and 3 switchable visual themes.
- **Pulse Dodge** (`Graze Combo` · `Pulse Blast` · `Pooled Particles` · `3 Themes` · `Web Audio`) — High-speed 60fps arena dodge game rewarding close drone grazes, radial Pulse Blast clears, exponential steering, and switchable Cyber/Solar/Matrix palettes.
- **Tricky Meadow** (`72 Puzzles` · `Trick Logic` · `Fact Cards` · `Zero External Assets`) — Gentle science-trick puzzles across 3 themed worlds (`Pick`, `Tap All`, `Order`) for ages 6–10 with procedural audio and cited educational fact cards.
- **Matrixfall** (`Dual-Buffered Canvas2D` · `SRS Wall-Kick` · `Matrix Surge` · `Quantum Phase`) — Classic falling-block arcade upgraded with bullet-time surge clears, solid-passing Quantum Phase pieces, touch gesture controls, and Web Audio synthesis.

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
