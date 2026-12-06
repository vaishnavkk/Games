# CRUCIBLE — Falling-Sand Cellular Automata Puzzle Lab

A minimalist, tactile 2D cellular automata puzzle game built in modular ES6 JavaScript on HTML5 Canvas with a calm matte studio aesthetic and procedural Web Audio foley.

## Features

- **15 Handcrafted Chambers (`levels.js`):** Progressive puzzles teaching gravity funnels, liquid displacement, granular bridging, wood/oil combustion, rising steam distillation, acidic stone etching, neutralization, and multi-chamber refineries — each verified solvable under finite element budgets.
- **9 Interactive Elements (`sim.js`):** Stone Wall, Cracked Stone, Cedar Wood, Desert Sand, Water, Oil (floats on Water, highly flammable), Fire, Rising Steam, and Corrosive Acid (dissolves Stone/Wood/Sand, neutralized by Water).
- **Sandbox Lab Mode:** Switch to `SANDBOX` anytime for unlimited materials, `S / M / L` brush sizing, and instant grid clearing.
- **Procedural Audio (`audio.js`):** Zero external audio files — particle grain ticks, bubbling water droplets, chemical fizz, sensor lock tones, and chamber-clear chords synthesized via Web Audio API (`M` to mute).

## Controls

- **Paint Element:** Left click / touch drag on the grid (smooth Bresenham line interpolation)
- **Select Element:** Click dock buttons or press `1–9`
- **Pause / Resume Simulation:** `Space` (you can still inspect or paint carefully while paused)
- **Reset Chamber:** `R`
- **Toggle Sound:** `M`

## Under the Hood

- **Flat Typed-Array Grid (`Uint8Array`):** The `200 × 150` world (`30,000` cells) lives in four cache-friendly typed arrays (`type`, `life`, `tone`, `updated`) rather than JavaScript object allocations, keeping simulation ticks under a millisecond with zero GC jitter.
- **Alternating Scanlines & Dual-Pass Kinematics:** Falling materials (`SAND`, `WATER`, `OIL`, `ACID`) evaluate bottom-to-top while rising elements (`FIRE`, `STEAM`) evaluate top-to-bottom. Horizontal scan order alternates per tick (`ltr = (tick & 1) === 0`) so piles and flows stay physically symmetric without directional drift bias.
- **Direct 32-Bit `ImageData` Rasterization (`renderer.js`):** Each frame maps cell types and per-particle luminance tones directly into a `Uint32Array` view over a single `ImageData` buffer (`blit` once to an offscreen canvas, then upscaled with `imageSmoothingEnabled = false` for crisp pixel tiles), overlaid with sharp vector sensor gauges and brush cursors.
- **Fixed-Timestep Accumulator (`main.js`):** Physics advances at a deterministic `60 Hz` step (`1000 / 60 ms`) with frame `dt` clamped to `50 ms`, decoupling reaction speed cleanly from `60 Hz`, `120 Hz`, or `144 Hz` monitor refresh rates.
