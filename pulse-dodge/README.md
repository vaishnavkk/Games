# Pulse Dodge — Neon Arena

> **Skim the edge. Build your combo. Shatter the swarm.**

A fast, pick-up-and-play 60fps neon arena dodge game built with pure HTML5 Canvas2D, frosted glassmorphic CSS, ES Modules, and procedural Web Audio.

Play live: **[vaishnavkk.github.io/Games/pulse-dodge](https://vaishnavkk.github.io/Games/pulse-dodge/)**

## How to Play

1. **Collect Cyan Energy Cores** to score points, climb your combo multiplier (`x1` → `x12`), and charge **Pulse Blast**.
2. **Graze Drones** by skimming just outside their hitbox for bonus `GRAZE` points and extra Blast charge.
3. **Unleash Pulse Blast** (`Space` or Double-Tap when **READY!**) for brief invulnerability and a radial shockwave that shatters nearby drones for massive combo points.
4. **Watch the Telegraph Rings** — incoming drones flash an orange warning ring before activating so every dodge is fair.

## Controls

| Action | Desktop | Mobile / Touch |
| --- | --- | --- |
| Move | Mouse or `WASD` / `Arrow Keys` | Touch & drag anywhere |
| Pulse Blast | `Space` | Double-tap |
| Pause | `P` / `Esc` or `⏸` button | `⏸` button |
| Switch Theme | `🎨` button (`Cyber` / `Solar` / `Matrix`) | `🎨` button |
| Sound | `🔊` button (Web Audio synth) | `🔊` button |

## Under the Hood

- Frame-rate-independent exponential steering & trail interpolation (`1 - Math.exp(-k * dt)`)
- Cached offscreen arena grid & pooled particles (`180` max) for zero-stutter 60fps+ rendering
- Zero external images, fonts, or audio files; high score & best combo saved locally (`pd:best_score`, `pd:best_combo`)
