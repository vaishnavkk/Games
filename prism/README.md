# PRISM — Optical Laser & Prism Puzzle

A minimalist, razor-sharp 2D optical bench and laser refraction puzzle game built with pure HTML5 Canvas, modular ES JavaScript, and Web Audio synthesis — zero external image or audio assets.

## How to Play

1. **Align Optical Elements:** Drag mirrors, beam splitters, color filters, and triangular prisms across the `12 × 8` snap grid.
2. **Rotate Precision Angles:** Select any element and click **`-45°` / `+45°`** (or press **`Q` / `R` / `E` / Arrow keys**; hold **`Shift`** for fine `15°` steps).
3. **Power Every Receiver:** Match every receiver's exact target RGB wavelength (`RED`, `GREEN`, `BLUE`, `YELLOW`, `CYAN`, `MAGENTA`, or `WHITE`) continuously for **`400ms`** to achieve optical lock.
4. **Inspect the Physics:** Toggle **`ANGLES [A]`** to visualize surface normals (`N`) and live incidence / reflection angles ($\theta_i = \theta_r$).

## Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| Move piece | Drag &amp; snap to grid | Touch &amp; drag with `0.62` cell hit radius |
| Rotate ±45° | `R` / `E` / `Right` and `Q` / `Left` | Tap piece &rarr; `-45°` / `+45°` buttons |
| Fine ±15° | Hold `Shift` + rotate key | Hold `Shift` + rotate button |
| Angle telemetry | `A` or **ANGLES [A]** button | **ANGLES [A]** button |
| Mute / Unmute | `M` or **SOUND** button | **SOUND** button |

## Under the Hood

- **2D Ray-Segment &amp; Ray-Circle Intersection ([`optics.js`](optics.js)):** Every frame, emitters spawn directional rays traced iteratively against level boundaries, circular receivers, walls, mirrors, splitters, filters, and prisms (`traceOptics`). Newly spawned outgoing rays are offset by `EPS = 1e-4` along their exit vector to prevent self-intersection.
- **Exact Specular Reflection:** Mirrors and 50/50 splitters compute reflected direction vectors from the outward-facing unit surface normal $\mathbf{N}$ via $\mathbf{R} = \mathbf{D} - 2(\mathbf{D} \cdot \mathbf{N})\mathbf{N}$.
- **Infinite-Loop Guard:** Recursive propagation enforces `MAX_BOUNCES = 24` per beam path and `MAX_SEGMENTS = 128` total scene segments, keeping parallel-mirror cavities and feedback splitters instant and crash-proof.
- **Additive RGB Bitmasking:** Colors are encoded as 3-bit RGB channel masks (`1 = Red`, `2 = Green`, `4 = Blue`). Multiple beams hitting the same receiver merge via bitwise OR (`prev | ray.mask` — e.g., `1 | 2 = 3` Yellow, `1 | 4 = 5` Magenta, `2 | 4 = 6` Cyan, `1 | 2 | 4 = 7` White), while Color Filters apply bitwise AND (`ray.mask & filter.channelMask`). Canvas beams render with `globalCompositeOperation = 'lighter'` for physical additive glow.
- **Procedural Audio ([`audio.js`](audio.js)):** Zero audio files — crystal snap ticks, rotation chimes, receiver lock harmonics, and a level-clear chord synthesized live via Web Audio API, persisted under `prism:muted`.

## Architecture

- [`index.html`](index.html) &amp; [`style.css`](style.css) — Minimal laboratory HUD &amp; full-viewport responsive Canvas bench
- [`optics.js`](optics.js) — Pure geometric raytracer, prism dispersion, filters, and additive RGB logic
- [`levels.js`](levels.js) — 12 mathematically verified solvable optical puzzles
- [`renderer.js`](renderer.js) — DPR-scaled 60fps Canvas rendering &amp; `ANGLES [A]` telemetry
- [`audio.js`](audio.js) — Procedural Web Audio crystal synthesizer
- [`main.js`](main.js) — Pointer/keyboard interaction, `400ms` lock timer, and `prism:solved` persistence
