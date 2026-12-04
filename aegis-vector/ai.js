/**
 * Threat Scoring, Quadratic Lead-Pursuit Intercept Solver, and CPA Detection.
 * Coordinates are in normalized radar units (center = (0,0), perimeter = 1.0).
 */

/**
 * Solve exact quadratic lead-pursuit intercept point between an interceptor at (ix, iy)
 * with speed `s` and a target at (tx, ty) moving with velocity (vx, vy).
 * Solves |p + v*t|^2 = (s*t)^2 => (v·v - s^2) t^2 + 2(p·v) t + (p·p) = 0.
 * Returns { x, y, t } or null if no positive intercept exists.
 */
export function solveLeadIntercept(ix, iy, interceptorSpeed, tx, ty, vx, vy) {
  const px = tx - ix;
  const py = ty - iy;
  const s = interceptorSpeed;

  const a = (vx * vx + vy * vy) - s * s;
  const b = 2 * (px * vx + py * vy);
  const c = px * px + py * py;

  let t = null;
  if (Math.abs(a) < 1e-6) {
    if (Math.abs(b) > 1e-6) {
      const tLin = -c / b;
      if (tLin > 0) t = tLin;
    }
  } else {
    const disc = b * b - 4 * a * c;
    if (disc >= 0) {
      const sqrtD = Math.sqrt(disc);
      const t1 = (-b - sqrtD) / (2 * a);
      const t2 = (-b + sqrtD) / (2 * a);
      if (t1 > 0 && t2 > 0) t = Math.min(t1, t2);
      else if (t1 > 0) t = t1;
      else if (t2 > 0) t = t2;
    }
  }

  if (t === null || !Number.isFinite(t) || t > 30) {
    // Fallback to direct current position if unreachable
    return { x: tx, y: ty, t: Math.hypot(px, py) / Math.max(0.01, s) };
  }

  return {
    x: tx + vx * t,
    y: ty + vy * t,
    t
  };
}

/**
 * Compute Threat Priority Score (0 - 100) for a hostile contact
 * based on distance to core, speed, and heading alignment toward (0, 0).
 */
export function computeThreatScore(contact, coreRadius = 0.14) {
  if (!contact || contact.isNeutral) return 0;

  const dist = Math.hypot(contact.x, contact.y);
  const speed = Math.hypot(contact.vx, contact.vy);

  // Proximity factor (0..45): closer to core => higher threat
  const normDist = Math.max(0, Math.min(1, (dist - coreRadius) / (1.0 - coreRadius)));
  const proximityScore = (1 - normDist) * 45;

  // Speed factor (0..25)
  const speedScore = Math.min(25, (speed / 0.24) * 25);

  // Heading alignment factor (0..30): dot(-pos_hat, vel_hat)
  let headingScore = 15;
  if (dist > 1e-5 && speed > 1e-5) {
    const align = ((-contact.x / dist) * (contact.vx / speed)) + ((-contact.y / dist) * (contact.vy / speed));
    headingScore = Math.max(0, Math.min(30, ((align + 1) * 0.5) * 30));
  }

  return Math.round(Math.max(1, Math.min(100, proximityScore + speedScore + headingScore)));
}

/**
 * Compute Closest Point of Approach (CPA) between an interceptor and a neutral aircraft
 * over a lookahead window (seconds). Returns warning details if minDist <= dangerRadius.
 */
export function computeCPA(interceptor, neutral, dangerRadius = 0.11, lookaheadSec = 4.5) {
  const dpX = interceptor.x - neutral.x;
  const dpY = interceptor.y - neutral.y;
  const dvX = interceptor.vx - neutral.vx;
  const dvY = interceptor.vy - neutral.vy;

  const dvSq = dvX * dvX + dvY * dvY;
  let t = 0;
  if (dvSq > 1e-7) {
    t = Math.max(0, Math.min(lookaheadSec, -(dpX * dvX + dpY * dvY) / dvSq));
  }

  const ix = interceptor.x + interceptor.vx * t;
  const iy = interceptor.y + interceptor.vy * t;
  const nx = neutral.x + neutral.vx * t;
  const ny = neutral.y + neutral.vy * t;
  const minDist = Math.hypot(ix - nx, iy - ny);

  return {
    warning: minDist <= dangerRadius,
    t,
    minDist,
    ix,
    iy,
    nx,
    ny
  };
}
