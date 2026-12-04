# AEGIS VECTOR — Radar Intercept & Airspace Command

A minimalist, 60fps 2D tactical radar intercept simulation built with pure HTML5 Canvas2D, ES Modules, and Web Audio synthesis (zero external images, fonts, or audio assets).

Play live: **[vaishnavkk.github.io/Games/aegis-vector](https://vaishnavkk.github.io/Games/aegis-vector/)**

## Controls

- **Select Contact**: Click any radar contact (`BOG-*` or `CIV-*`).
- **Scramble Interceptor**: Click **LAUNCH INTERCEPTOR**, press `Space`, double-click, or right-click a contact.
- **Custom Waypoint**: Click and drag from any airborne interceptor (`INT-*`) to vector it manually.
- **Telemetry Overlay**: Press `T` or click **TELEMETRY OVERLAY [T]**.
- **Speed / Pause / Sound**: Use the top HUD controls (`1X / 2X`, `PAUSE` / `P`, `🔊`).

## Under the Hood

### Architecture
- `engine.js`: Fixed-frame physics in normalized radar coordinates (`[-1, 1]`), wave spawning (Fast Movers, Heavy Bombers, Stealth Drones, Civilian traffic), fuel/refuel squadron state, and breach/intercept resolution.
- `ai.js`: Threat scoring, quadratic lead-pursuit intercept solver, and analytical CPA detection.
- `renderer.js`: Offscreen-cached static radar grid, rotating phosphor sweep wedge, fading trails, and live telemetry vectors.
- `audio.js`: Procedural Web Audio synthesizer for radar sweep pings, lock-on chimes, launch thrust, intercept explosions, and breach alarms.
- `main.js`: `requestAnimationFrame` loop (`dt` capped at `50 ms`), pointer/keyboard controls, squadron panel, tactical event log, and debrief modal.

### Quadratic Lead-Pursuit Intercept
Rather than tail-chasing a moving target's current position, `solveLeadIntercept` solves for the exact future collision time $t > 0$ where $|\mathbf{p} + \mathbf{v}t|^2 = (s \cdot t)^2$:

$$(\mathbf{v}\cdot\mathbf{v} - s^2)t^2 + 2(\mathbf{p}\cdot\mathbf{v})t + (\mathbf{p}\cdot\mathbf{p}) = 0$$

where $\mathbf{p} = \mathbf{p}_{\text{target}} - \mathbf{p}_{\text{interceptor}}$, $\mathbf{v}$ is target velocity, and $s$ is interceptor speed. The smallest positive root gives the predicted intercept coordinate $\mathbf{p}_{\text{target}} + \mathbf{v}t$.

### Closest Point of Approach (CPA)
`computeCPA` evaluates the relative position $\Delta\mathbf{p}$ and relative velocity $\Delta\mathbf{v}$ between each airborne interceptor and civilian aircraft over a `4.5s` lookahead window:

$$t_{\text{CPA}} = \operatorname{clamp}\!\left(-\frac{\Delta\mathbf{p}\cdot\Delta\mathbf{v}}{|\Delta\mathbf{v}|^2},\, 0,\, 4.5\right)$$

If $|\Delta\mathbf{p} + \Delta\mathbf{v} \cdot t_{\text{CPA}}| \le 0.11$, a live amber `CPA WARN` vector is rendered.

### Web Audio Synthesis
All sound effects use native `OscillatorNode` + `GainNode` exponential frequency/gain ramps (`sine`, `triangle`, `sawtooth`, `square`) with zero audio files.
