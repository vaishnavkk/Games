/**
 * 2D Optical Ray-Tracing Engine for PRISM.
 * Coordinates are in logical grid units (default 12 x 8).
 * RGB channels use a 3-bit mask: 1 = Red, 2 = Green, 4 = Blue.
 */

export const MAX_BOUNCES = 24;
export const MAX_SEGMENTS = 128;
export const EPS = 1e-4;
export const PIECE_HALF = 0.42;
export const PRISM_RADIUS = 0.42;
export const RECEIVER_RADIUS = 0.34;

export const COLOR_R = 1;
export const COLOR_G = 2;
export const COLOR_B = 4;
export const COLOR_Y = COLOR_R | COLOR_G; // 3
export const COLOR_M = COLOR_R | COLOR_B; // 5
export const COLOR_C = COLOR_G | COLOR_B; // 6
export const COLOR_W = COLOR_R | COLOR_G | COLOR_B; // 7

export const MASK_HEX = {
  1: '#d96b6b',
  2: '#7dc4a0',
  4: '#7ba7cc',
  3: '#dfb074',
  5: '#b98cc4',
  6: '#7bbcb8',
  7: '#e8e6df'
};

export const MASK_NAME = {
  1: 'RED',
  2: 'GREEN',
  4: 'BLUE',
  3: 'YELLOW',
  5: 'MAGENTA',
  6: 'CYAN',
  7: 'WHITE'
};

export function degToRad(deg) {
  return (deg * Math.PI) / 180;
}

export function normalizeAngleDeg(deg) {
  return ((deg % 360) + 360) % 360;
}

/**
 * Ray-Segment intersection: ray P + t*D vs segment A->B.
 * Returns { t, x, y, nx, ny } or null. Normal N always faces opposing D (dot(D, N) < 0).
 */
export function intersectRaySegment(px, py, dx, dy, ax, ay, bx, by) {
  const ex = bx - ax;
  const ey = by - ay;
  const denom = dx * ey - dy * ex;
  if (Math.abs(denom) < 1e-8) return null;

  const qpx = ax - px;
  const qpy = ay - py;
  const t = (qpx * ey - qpy * ex) / denom;
  const u = (qpx * dy - qpy * dx) / denom;

  if (t <= EPS || u < -1e-6 || u > 1 + 1e-6) return null;

  const segLen = Math.hypot(ex, ey) || 1;
  let nx = -ey / segLen;
  let ny = ex / segLen;
  if (dx * nx + dy * ny > 0) {
    nx = -nx;
    ny = -ny;
  }

  return {
    t,
    x: px + dx * t,
    y: py + dy * t,
    nx,
    ny
  };
}

/**
 * Ray-Circle intersection against a circle centered at (cx, cy) with radius r.
 */
export function intersectRayCircle(px, py, dx, dy, cx, cy, r) {
  const ox = px - cx;
  const oy = py - cy;
  const b = ox * dx + oy * dy;
  const c = ox * ox + oy * oy - r * r;
  const disc = b * b - c;
  if (disc < 0) return null;
  const sqrtD = Math.sqrt(disc);
  let t = -b - sqrtD;
  if (t <= EPS) t = -b + sqrtD;
  if (t <= EPS) return null;

  const hx = px + dx * t;
  const hy = py + dy * t;
  let nx = (hx - cx) / r;
  let ny = (hy - cy) / r;
  if (dx * nx + dy * ny > 0) {
    nx = -nx;
    ny = -ny;
  }
  return { t, x: hx, y: hy, nx, ny };
}

/**
 * Exact surface normal reflection: R = D - 2(D·N)N
 */
export function reflectVector(dx, dy, nx, ny) {
  const dot = dx * nx + dy * ny;
  const rx = dx - 2 * dot * nx;
  const ry = dy - 2 * dot * ny;
  const len = Math.hypot(rx, ry) || 1;
  return { x: rx / len, y: ry / len };
}

/**
 * Get the endpoints of a flat optical element (mirror, splitter, filter, wall).
 */
export function getSegmentEndpoints(piece) {
  const rad = degToRad(piece.angleDeg || 0);
  const hx = Math.cos(rad) * PIECE_HALF;
  const hy = Math.sin(rad) * PIECE_HALF;
  return {
    ax: piece.x - hx,
    ay: piece.y - hy,
    bx: piece.x + hx,
    by: piece.y + hy
  };
}

/**
 * Trace all optical rays for the current board state.
 * Returns { segments, receiverMasks, hitAngles }.
 */
export function traceOptics(level, cols = 12, rows = 8) {
  const segments = [];
  const receiverMasks = new Map();
  const hitAngles = [];

  for (const rec of level.receivers) {
    receiverMasks.set(rec.id, 0);
  }

  const queue = [];
  for (const em of level.emitters) {
    const rad = degToRad(em.angleDeg || 0);
    queue.push({
      px: em.x,
      py: em.y,
      dx: Math.cos(rad),
      dy: Math.sin(rad),
      mask: em.mask,
      bounces: 0,
      ignoreId: null
    });
  }

  let hitBounceCap = false;
  const boundsWalls = [
    { ax: 0, ay: 0, bx: cols, ay2: 0, by: 0 },
    { ax: cols, ay: 0, bx: cols, by: rows },
    { ax: cols, ay: rows, bx: 0, by: rows },
    { ax: 0, ay: rows, bx: 0, by: 0 }
  ];

  while (queue.length > 0 && segments.length < MAX_SEGMENTS) {
    const ray = queue.shift();
    if (!ray || ray.mask === 0) continue;

    let bestHit = null;
    let bestObj = null;
    let bestKind = 'bound';

    // 1. Level bounds
    for (const w of boundsWalls) {
      const h = intersectRaySegment(ray.px, ray.py, ray.dx, ray.dy, w.ax, w.ay, w.bx, w.by);
      if (h && (!bestHit || h.t < bestHit.t)) {
        bestHit = h;
        bestKind = 'bound';
        bestObj = null;
      }
    }

    // 2. Receivers
    for (const rec of level.receivers) {
      if (ray.ignoreId === rec.id) continue;
      const h = intersectRayCircle(ray.px, ray.py, ray.dx, ray.dy, rec.x, rec.y, RECEIVER_RADIUS);
      if (h && (!bestHit || h.t < bestHit.t)) {
        bestHit = h;
        bestKind = 'receiver';
        bestObj = rec;
      }
    }

    // 3. Static walls (line segments or blocks)
    for (const wall of level.walls || []) {
      const { ax, ay, bx, by } = getSegmentEndpoints(wall);
      const h = intersectRaySegment(ray.px, ray.py, ray.dx, ray.dy, ax, ay, bx, by);
      if (h && (!bestHit || h.t < bestHit.t)) {
        bestHit = h;
        bestKind = 'wall';
        bestObj = wall;
      }
    }

    // 4. Interactive pieces
    for (const piece of level.pieces) {
      if (ray.ignoreId === piece.id) continue;
      if (piece.type === 'prism') {
        const h = intersectRayCircle(ray.px, ray.py, ray.dx, ray.dy, piece.x, piece.y, PRISM_RADIUS);
        if (h && (!bestHit || h.t < bestHit.t)) {
          bestHit = h;
          bestKind = 'prism';
          bestObj = piece;
        }
      } else {
        const { ax, ay, bx, by } = getSegmentEndpoints(piece);
        const h = intersectRaySegment(ray.px, ray.py, ray.dx, ray.dy, ax, ay, bx, by);
        if (h && (!bestHit || h.t < bestHit.t)) {
          bestHit = h;
          bestKind = piece.type;
          bestObj = piece;
        }
      }
    }

    if (!bestHit) continue;

    // Clamp ray termination visually inside piece center for prisms so dispersion fans look centered
    const endX = bestKind === 'prism' ? bestObj.x : bestHit.x;
    const endY = bestKind === 'prism' ? bestObj.y : bestHit.y;

    segments.push({
      x1: ray.px,
      y1: ray.py,
      x2: endX,
      y2: endY,
      mask: ray.mask,
      color: MASK_HEX[ray.mask] || '#ffffff'
    });

    if (bestKind === 'bound' || bestKind === 'wall') {
      continue;
    }

    if (bestKind === 'receiver') {
      const prev = receiverMasks.get(bestObj.id) || 0;
      receiverMasks.set(bestObj.id, prev | ray.mask);
      continue;
    }

    if (ray.bounces >= MAX_BOUNCES) {
      hitBounceCap = true;
      continue;
    }

    if (bestKind === 'mirror' || bestKind === 'splitter') {
      const refl = reflectVector(ray.dx, ray.dy, bestHit.nx, bestHit.ny);
      hitAngles.push({
        x: bestHit.x,
        y: bestHit.y,
        nx: bestHit.nx,
        ny: bestHit.ny,
        inX: -ray.dx,
        inY: -ray.dy,
        outX: refl.x,
        outY: refl.y
      });

      queue.push({
        px: bestHit.x + refl.x * EPS,
        py: bestHit.y + refl.y * EPS,
        dx: refl.x,
        dy: refl.y,
        mask: ray.mask,
        bounces: ray.bounces + 1,
        ignoreId: bestObj.id
      });

      if (bestKind === 'splitter') {
        queue.push({
          px: bestHit.x + ray.dx * EPS,
          py: bestHit.y + ray.dy * EPS,
          dx: ray.dx,
          dy: ray.dy,
          mask: ray.mask,
          bounces: ray.bounces + 1,
          ignoreId: bestObj.id
        });
      }
    } else if (bestKind === 'filter') {
      const passMask = ray.mask & (bestObj.channelMask || COLOR_W);
      if (passMask !== 0) {
        queue.push({
          px: bestHit.x + ray.dx * EPS,
          py: bestHit.y + ray.dy * EPS,
          dx: ray.dx,
          dy: ray.dy,
          mask: passMask,
          bounces: ray.bounces + 1,
          ignoreId: bestObj.id
        });
      }
    } else if (bestKind === 'prism') {
      // Prism disperses RGB channels along prism's exit axis (R: -45°, G: 0°, B: +45°)
      const baseDeg = normalizeAngleDeg(bestObj.angleDeg || 0);
      const channels = [
        { mask: COLOR_R, offsetDeg: -45 },
        { mask: COLOR_G, offsetDeg: 0 },
        { mask: COLOR_B, offsetDeg: 45 }
      ];
      for (const ch of channels) {
        if ((ray.mask & ch.mask) === 0) continue;
        const outRad = degToRad(baseDeg + ch.offsetDeg);
        const odx = Math.cos(outRad);
        const ody = Math.sin(outRad);
        queue.push({
          px: bestObj.x + odx * EPS,
          py: bestObj.y + ody * EPS,
          dx: odx,
          dy: ody,
          mask: ch.mask,
          bounces: ray.bounces + 1,
          ignoreId: bestObj.id
        });
      }
    }
  }

  const overflow = hitBounceCap || (queue.length > 0 && segments.length >= MAX_SEGMENTS);
  return { segments, receiverMasks, hitAngles, overflow };
}

export function isLevelSolved(level, traceResult) {
  if (!level || !traceResult) return false;
  for (const rec of level.receivers) {
    if ((traceResult.receiverMasks.get(rec.id) || 0) !== rec.requiredMask) {
      return false;
    }
  }
  return true;
}
