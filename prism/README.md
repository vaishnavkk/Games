# PRISM — Optical Laser & Prism Puzzle

A minimalist, razor-sharp 2D optical bench and laser refraction puzzle game built with pure HTML5 Canvas, modular ES JavaScript, and Web Audio synthesis — zero external image or audio assets. Features a **50-level progressive campaign** organized across 5 tiers in a matte indie UI.

## 50-Level Campaign Tiers

1. **Tier 1 · Calibration (01–04):** Gentle onboarding stages covering mirrors, wall detours, 50/50 beam splitters, and prism RGB dispersion.
2. **Tier 2 · Dispersion &amp; Mixing (05–15):** Tighter corridor detours and additive RGB color synthesis (`Yellow`, `Cyan`, `Magenta`) across multiple receivers.
3. **Tier 3 · Splitters &amp; Filters (16–30):** Multi-emitter crossing paths, beam splitters, and orthogonal R/G/B color filter gates.
4. **Tier 4 · Precision Circuits (31–45):** Tight piece budgets with zero spare pieces, obstacle mazes, split-and-recombine White beams, and 3–4 simultaneous targets.
5. **Tier 5 · Master Optics (46–50):** Dense, multi-layered optical circuits demanding exact beam routing, color filtering, and simultaneous convergence.

## How to Play

1. **Align Optical Elements:** Drag mirrors, beam splitters, color filters, and triangular prisms across the `12 × 8` snap grid.
2. **Rotate Precision Angles:** Select any element and click **`-45°` / `+45°`** (or press **`Q` / `R` / `E` / Arrow keys**; hold **`Shift`** for fine `15°` steps).
3. **Power Every Receiver:** Match every receiver's exact target RGB wavelength (`RED`, `GREEN`, `BLUE`, `YELLOW`, `CYAN`, `MAGENTA`, or `WHITE`) continuously for **`400ms`** to achieve optical lock.
4. **Inspect the Physics:** Toggle **`ANGLES [A]`** to visualize surface normals ($\mathbf{N}$) and live incidence / reflection angles ($\theta_i = \theta_r$).
5. **Level Directory:** Click **`LVL 01 / 50`** in the top bar to jump across all 5 tiers and view **Solved**, **Current**, and **Unsolved** progress persisted via `localStorage` (`prism:solved`).

## Controls

| Action | Desktop | Mobile / Touch |
| :--- | :--- | :--- |
| Move piece | Drag &amp; snap to grid | Touch &amp; drag with `0.62` cell hit radius |
| Rotate ±45° | `R` / `E` / `Right` and `Q` / `Left` | Tap piece &rarr; `-45°` / `+45°` buttons |
| Fine ±15° | Hold `Shift` + rotate key | Hold `Shift` + rotate button |
| Level Directory | Click `LVL XX / 50` (`Esc` to close) | Tap `LVL XX / 50` (scrollable 5-tier modal) |
| Angle telemetry | `A` or **ANGLES [A]** button | **ANGLES [A]** button |
| Mute / Unmute | `M` or **SOUND** button | **SOUND** button |

## Automated Solvability Verification

Every level definition in [`levels.js`](levels.js) includes a `solution` array storing verified grid coordinates and rotation angles for automated verification (never shown in the player UI). Running the Node.js check against `traceOptics()` and `isLevelSolved()` verifies:

- **50 / 50 levels** start unsolved with zero grid-cell overlaps.
- **50 / 50 levels** satisfy 100% of their receivers with zero ray-cap overflows (`MAX_BOUNCES = 24`, `MAX_SEGMENTS = 128`) and zero spare/unused pieces.

## Sandbox Level Editor & URL Sharing

Click **`SANDBOX`** in the top bar to switch to the live optical level editor:

- **World &amp; Optics Tools:** Place **Emitters** (`White / R / G / B`), **Receivers** (`R / G / B / Y / C / M / White`), **Wall** blocks, and interactive **Mirrors**, **Prisms**, **Beam Splitters**, and **RGB Filters**, or use **Eraser** / **Clear** (`Delete` / `Backspace` removes selected pieces).
- **Test-Play Verification (`TEST` / `EDIT`):** Toggle **`TEST`** to lock emitters, walls, and receivers while dragging/rotating player optics to verify the `400ms` receiver convergence timer.
- **Shareable Custom URLs ([`sandbox.js`](sandbox.js)):** Clicking **`SHARE LINK`** serializes the bench into a compact URL-safe Base64 `?custom=<encoded>` query parameter and copies it to the clipboard. Opening `prism/?custom=<encoded>` auto-loads the shared puzzle with a `CUSTOM PUZZLE` badge and `RETURN TO CAMPAIGN` button; invalid links fall back safely to Level 1 with a toast alert.

## Under the Hood

- **2D Ray-Segment &amp; Ray-Circle Intersection ([`optics.js`](optics.js)):** Every frame, emitters spawn directional rays traced iteratively against level boundaries, circular receivers, walls, mirrors, splitters, filters, and prisms (`traceOptics`). Newly spawned outgoing rays are offset by `EPS = 1e-4` along their exit vector to prevent self-intersection.
- **Exact Specular Reflection:** Mirrors and 50/50 splitters compute reflected direction vectors from the outward-facing unit surface normal $\mathbf{N}$ via $\mathbf{R} = \mathbf{D} - 2(\mathbf{D} \cdot \mathbf{N})\mathbf{N}$.
- **Infinite-Loop Guard:** Recursive propagation enforces `MAX_BOUNCES = 24` per beam path and `MAX_SEGMENTS = 128` total scene segments, keeping parallel-mirror cavities and feedback splitters instant and crash-proof.
- **Additive RGB Bitmasking:** Colors are encoded as 3-bit RGB channel masks (`1 = Red`, `2 = Green`, `4 = Blue`). Multiple beams hitting the same receiver merge via bitwise OR (`prev | ray.mask` — e.g., `1 | 2 = 3` Yellow, `1 | 4 = 5` Magenta, `2 | 4 = 6` Cyan, `1 | 2 | 4 = 7` White), while Color Filters apply bitwise AND (`ray.mask & filter.channelMask`). Canvas beams render with `globalCompositeOperation = 'lighter'` for physical additive glow.
- **Procedural Audio ([`audio.js`](audio.js)):** Zero audio files — crystal snap ticks, rotation chimes, receiver lock harmonics, and a level-clear chord synthesized live via Web Audio API, persisted under `prism:muted`.

## Architecture

- [`index.html`](index.html) &amp; [`style.css`](style.css) — Calm matte studio HUD, 5-tier Level Directory modal, and full-viewport Canvas bench
- [`optics.js`](optics.js) — Pure geometric raytracer, prism dispersion, filters, and additive RGB logic
- [`levels.js`](levels.js) — 50 mathematically verified optical puzzles across 5 progressive tiers (`TIERS`, `LEVELS`)
- [`renderer.js`](renderer.js) — DPR-scaled 60fps Canvas rendering &amp; `ANGLES [A]` telemetry
- [`audio.js`](audio.js) — Procedural Web Audio crystal synthesizer
- [`sandbox.js`](sandbox.js) — Compact URL-safe Base64 `?custom=` puzzle serializer &amp; strict validator
- [`main.js`](main.js) — Pointer/keyboard interaction, Level Select modal, Sandbox editor, `400ms` lock timer, and `prism:solved` persistence
