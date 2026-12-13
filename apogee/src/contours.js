import { WORLD_W, WORLD_H } from './levels.js';

// Standard 16-case Marching Squares edge-pair lookup table
// Edges: 0 = top, 1 = right, 2 = bottom, 3 = left
const MS_TABLE = [
  [],
  [[3, 2]],
  [[2, 1]],
  [[3, 1]],
  [[0, 1]],
  [[3, 0], [2, 1]],
  [[0, 2]],
  [[3, 0]],
  [[0, 3]],
  [[0, 2]],
  [[0, 1], [3, 2]],
  [[0, 1]],
  [[3, 1]],
  [[2, 1]],
  [[3, 2]],
  []
];

const ISO_LEVELS = [9000, 13000, 18500, 26000, 36000, 50000, 68000, 92000];

function lerpEdge(edge, x, y, step, v0, v1, v2, v3, iso) {
  const safeT = (a, b) => {
    const denom = b - a;
    if (Math.abs(denom) < 1e-6) return 0.5;
    return Math.max(0, Math.min(1, (iso - a) / denom));
  };

  switch (edge) {
    case 0: return [x + safeT(v0, v1) * step, y];
    case 1: return [x + step, y + safeT(v1, v2) * step];
    case 2: return [x + safeT(v3, v2) * step, y + step];
    case 3: return [x, y + safeT(v0, v3) * step];
    default: return [x, y];
  }
}

export function extractContours(bodies, step = 16) {
  if (!bodies || bodies.length === 0) return [];

  const cols = Math.ceil(WORLD_W / step) + 1;
  const rows = Math.ceil(WORLD_H / step) + 1;
  const field = new Float32Array(cols * rows);

  // Sample gravitational potential magnitude Phi(x, y) = sum(mu / sqrt(r^2 + eps^2))
  for (let j = 0; j < rows; j++) {
    const py = j * step;
    for (let i = 0; i < cols; i++) {
      const px = i * step;
      let phi = 0;
      for (const b of bodies) {
        const dx = px - b.x;
        const dy = py - b.y;
        phi += b.mu / Math.sqrt(dx * dx + dy * dy + 144);
      }
      field[j * cols + i] = phi;
    }
  }

  const layers = [];
  for (let k = 0; k < ISO_LEVELS.length; k++) {
    const iso = ISO_LEVELS[k];
    const segs = [];

    for (let j = 0; j < rows - 1; j++) {
      const y = j * step;
      const row0 = j * cols;
      const row1 = (j + 1) * cols;

      for (let i = 0; i < cols - 1; i++) {
        const v0 = field[row0 + i];
        const v1 = field[row0 + i + 1];
        const v2 = field[row1 + i + 1];
        const v3 = field[row1 + i];

        const mask =
          (v0 > iso ? 8 : 0) |
          (v1 > iso ? 4 : 0) |
          (v2 > iso ? 2 : 0) |
          (v3 > iso ? 1 : 0);

        const pairs = MS_TABLE[mask];
        if (pairs.length === 0) continue;

        const x = i * step;
        for (const [eA, eB] of pairs) {
          const pA = lerpEdge(eA, x, y, step, v0, v1, v2, v3, iso);
          const pB = lerpEdge(eB, x, y, step, v0, v1, v2, v3, iso);
          segs.push(pA[0], pA[1], pB[0], pB[1]);
        }
      }
    }
    layers.push({ iso, major: k % 2 === 1, segs });
  }
  return layers;
}
