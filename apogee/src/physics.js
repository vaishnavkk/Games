import { WORLD_W, WORLD_H } from './levels.js';

export const MAX_DRAG_PX = 220;
export const MAX_LAUNCH_SPEED = 320;
const SOFTENING_SQ = 64; // prevents numerical singularity inside core
const THRUST_ACCEL = 82; // m/s^2 (px/s^2)

export class OrbitalWorld {
  constructor() {
    this.level = null;
    this.bodies = [];
    this.beacons = [];
    this.probes = [];
    this.activeProbe = null;

    this.state = 'ready'; // 'ready' | 'flying' | 'pass' | 'fail'
    this.failReason = '';
    this.simTime = 0;
    this.timeWarp = 1;
    this.launchPos = { x: 120, y: 300 };
    this.aimVec = { vx: 185, vy: -75 };

    this.burnInput = {
      prograde: false,
      retrograde: false,
      normal: false,
      antinormal: false
    };

    this.onBeaconHit = null;
    this.onCrash = null;
    this.onFinish = null;
    this.onThrustState = null;
    this._wasThrusting = false;
  }

  loadLevel(level, preserveAim = false) {
    const prevAim = preserveAim ? { ...this.aimVec } : null;
    this.level = level;
    this.simTime = 0;
    this.state = 'ready';
    this.failReason = '';
    this.probes = [];
    this.activeProbe = null;
    this.launchPos = { ...level.launch };

    this.bodies = level.bodies.map((b, i) => ({
      ...b,
      id: i,
      x: b.x || 0,
      y: b.y || 0
    }));
    this._updateBodyPositions(0);

    this.beacons = (level.beacons || []).map((bc, i) => ({
      ...bc,
      id: i,
      x: bc.x || 0,
      y: bc.y || 0,
      collected: false
    }));
    this._updateBeaconPositions();

    this.aimVec = prevAim || { ...level.defaultAim };
    this._setThrustAudio(false);
  }

  resetFlight() {
    this.loadLevel(this.level, true);
  }

  addSandboxBody(x, y, massMillions, hasAtmo) {
    const r = Math.round(20 + massMillions * 5.2);
    this.bodies.push({
      id: Date.now(),
      x,
      y,
      r,
      mu: massMillions * 1e6,
      atmoR: hasAtmo ? r + 48 : 0,
      atmoDrag: hasAtmo ? 0.003 : 0,
      name: `B-${this.bodies.length + 1}`
    });
  }

  removeSandboxBodyAt(x, y) {
    const idx = this.bodies.findIndex(b => Math.hypot(b.x - x, b.y - y) <= b.r + 14);
    if (idx !== -1) {
      this.bodies.splice(idx, 1);
      return true;
    }
    return false;
  }

  clearProbes() {
    this.probes = [];
    this.activeProbe = null;
    this.state = 'ready';
    this._setThrustAudio(false);
  }

  getBodiesAtTime(t) {
    const out = this.bodies.map(b => ({ ...b }));
    for (const b of out) {
      if (typeof b.orbitParent === 'number') {
        const p = out[b.orbitParent];
        if (p) {
          const ang = (b.orbitPhase || 0) + (b.orbitSpeed || 0) * t;
          b.x = p.x + Math.cos(ang) * b.orbitR;
          b.y = p.y + Math.sin(ang) * b.orbitR;
        }
      }
    }
    return out;
  }

  _updateBodyPositions(t) {
    const snap = this.getBodiesAtTime(t);
    for (let i = 0; i < this.bodies.length; i++) {
      this.bodies[i].x = snap[i].x;
      this.bodies[i].y = snap[i].y;
    }
  }

  _updateBeaconPositions() {
    for (const bc of this.beacons) {
      if (typeof bc.attachBody === 'number' && this.bodies[bc.attachBody]) {
        const b = this.bodies[bc.attachBody];
        bc.x = b.x + (bc.ox || 0);
        bc.y = b.y + (bc.oy || 0);
      }
    }
  }

  setAimFromWorldPoint(wx, wy) {
    const dx = wx - this.launchPos.x;
    const dy = wy - this.launchPos.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return;
    const clamped = Math.min(MAX_DRAG_PX, dist);
    const speed = (clamped / MAX_DRAG_PX) * MAX_LAUNCH_SPEED;
    this.aimVec.vx = (dx / dist) * speed;
    this.aimVec.vy = (dy / dist) * speed;
  }

  launch() {
    if (!this.level.sandbox && this.state === 'flying') return;
    const probe = {
      x: this.launchPos.x,
      y: this.launchPos.y,
      vx: this.aimVec.vx,
      vy: this.aimVec.vy,
      dv: this.level.dvBudget,
      maxDv: this.level.dvBudget,
      alive: true,
      trail: [{ x: this.launchPos.x, y: this.launchPos.y }],
      trailTimer: 0,
      orbitSweep: 0,
      prevOrbitAng: null,
      inAtmo: false,
      firingDir: null
    };

    if (this.level.sandbox) {
      this.probes.push(probe);
      if (this.probes.length > 12) this.probes.shift();
      this.activeProbe = probe;
      this.state = 'flying';
    } else {
      this.simTime = 0;
      this._updateBodyPositions(0);
      this._updateBeaconPositions();
      for (const bc of this.beacons) bc.collected = false;
      this.probes = [probe];
      this.activeProbe = probe;
      this.state = 'flying';
      this.failReason = '';
    }
  }

  _accelAt(x, y, vx, vy, bodies, thrustAx = 0, thrustAy = 0) {
    let ax = thrustAx;
    let ay = thrustAy;
    let inAtmo = false;

    for (const b of bodies) {
      const dx = b.x - x;
      const dy = b.y - y;
      const distSq = dx * dx + dy * dy + SOFTENING_SQ;
      const dist = Math.sqrt(distSq);
      const grav = b.mu / (distSq * dist);
      ax += dx * grav;
      ay += dy * grav;

      // Exponential atmospheric drag for aerobraking
      if (b.atmoR && dist < b.atmoR && dist > b.r) {
        inAtmo = true;
        const speed = Math.hypot(vx, vy);
        if (speed > 1e-3) {
          const h = (dist - b.r) / (b.atmoR - b.r);
          const rho = Math.exp(-3.2 * h);
          const dragMag = (b.atmoDrag || 0.003) * rho * speed * speed;
          ax -= (vx / speed) * dragMag;
          ay -= (vy / speed) * dragMag;
        }
      }
    }
    return { ax, ay, inAtmo };
  }

  _rk4Step(p, dt, t0, thrustAx, thrustAy) {
    const b0 = this.getBodiesAtTime(t0);
    const bMid = this.getBodiesAtTime(t0 + dt * 0.5);
    const b1 = this.getBodiesAtTime(t0 + dt);

    const k1a = this._accelAt(p.x, p.y, p.vx, p.vy, b0, thrustAx, thrustAy);
    const k1x = p.vx, k1y = p.vy;

    const x2 = p.x + k1x * dt * 0.5;
    const y2 = p.y + k1y * dt * 0.5;
    const vx2 = p.vx + k1a.ax * dt * 0.5;
    const vy2 = p.vy + k1a.ay * dt * 0.5;
    const k2a = this._accelAt(x2, y2, vx2, vy2, bMid, thrustAx, thrustAy);

    const x3 = p.x + vx2 * dt * 0.5;
    const y3 = p.y + vy2 * dt * 0.5;
    const vx3 = p.vx + k2a.ax * dt * 0.5;
    const vy3 = p.vy + k2a.ay * dt * 0.5;
    const k3a = this._accelAt(x3, y3, vx3, vy3, bMid, thrustAx, thrustAy);

    const x4 = p.x + vx3 * dt;
    const y4 = p.y + vy3 * dt;
    const vx4 = p.vx + k3a.ax * dt;
    const vy4 = p.vy + k3a.ay * dt;
    const k4a = this._accelAt(x4, y4, vx4, vy4, b1, thrustAx, thrustAy);

    p.x += (dt / 6) * (k1x + 2 * vx2 + 2 * vx3 + vx4);
    p.y += (dt / 6) * (k1y + 2 * vy2 + 2 * vy3 + vy4);
    p.vx += (dt / 6) * (k1a.ax + 2 * k2a.ax + 2 * k3a.ax + k4a.ax);
    p.vy += (dt / 6) * (k1a.ay + 2 * k2a.ay + 2 * k3a.ay + k4a.ay);
    p.inAtmo = k1a.inAtmo;
  }

  predictTrajectory(steps = 260, dt = 1 / 42) {
    const startT = this.level.sandbox ? this.simTime : 0;
    const ghost = {
      x: this.launchPos.x,
      y: this.launchPos.y,
      vx: this.aimVec.vx,
      vy: this.aimVec.vy,
      inAtmo: false
    };

    const points = [{ x: ghost.x, y: ghost.y, inAtmo: false }];
    let hitBody = false;
    let periapsis = null;
    let minBodyClearance = Infinity;
    let moonCPA = null;
    let minMoonDist = Infinity;

    for (let i = 1; i <= steps; i++) {
      const t = startT + (i - 1) * dt;
      this._rk4Step(ghost, dt, t, 0, 0);
      const bodiesNow = this.getBodiesAtTime(t + dt);

      points.push({ x: ghost.x, y: ghost.y, inAtmo: ghost.inAtmo });

      for (const b of bodiesNow) {
        const d = Math.hypot(ghost.x - b.x, ghost.y - b.y);
        const clearance = d - b.r;
        if (clearance < minBodyClearance && clearance > 0) {
          minBodyClearance = clearance;
          periapsis = { x: ghost.x, y: ghost.y, alt: Math.round(clearance) };
        }
        if (typeof b.orbitParent === 'number' && d < minMoonDist) {
          minMoonDist = d;
          moonCPA = {
            moonX: b.x,
            moonY: b.y,
            moonR: b.r,
            probeX: ghost.x,
            probeY: ghost.y,
            dist: Math.round(d)
          };
        }
        if (d <= b.r + 3) {
          hitBody = true;
          break;
        }
      }
      if (hitBody) break;
      if (ghost.x < -120 || ghost.x > WORLD_W + 120 || ghost.y < -120 || ghost.y > WORLD_H + 120) {
        break;
      }
    }

    return { points, hitBody, periapsis, moonCPA };
  }

  step(frameDt = 1 / 60) {
    if (this.state !== 'flying') {
      this._setThrustAudio(false);
      return;
    }

    const clamped = Math.min(frameDt, 1 / 30) * this.timeWarp;
    const SUBSTEPS = 3 * this.timeWarp;
    const dt = clamped / SUBSTEPS;
    let isAnyThrusting = false;

    for (let s = 0; s < SUBSTEPS; s++) {
      const t0 = this.simTime;
      this.simTime += dt;

      for (const p of this.probes) {
        if (!p.alive) continue;

        let thrustAx = 0;
        let thrustAy = 0;
        p.firingDir = null;

        if (p === this.activeProbe && p.dv > 0) {
          const speed = Math.hypot(p.vx, p.vy);
          if (speed > 2) {
            const px = p.vx / speed;
            const py = p.vy / speed;
            const nx = -py;
            const ny = px;

            let dirX = 0, dirY = 0;
            if (this.burnInput.prograde) { dirX += px; dirY += py; p.firingDir = 'pro'; }
            if (this.burnInput.retrograde) { dirX -= px; dirY -= py; p.firingDir = 'retro'; }
            if (this.burnInput.normal) { dirX += nx; dirY += ny; p.firingDir = 'norm'; }
            if (this.burnInput.antinormal) { dirX -= nx; dirY -= ny; p.firingDir = 'norm'; }

            const dLen = Math.hypot(dirX, dirY);
            if (dLen > 0.1) {
              const burn = Math.min(p.dv, THRUST_ACCEL * dt);
              const actualAccel = burn / dt;
              thrustAx = (dirX / dLen) * actualAccel;
              thrustAy = (dirY / dLen) * actualAccel;
              p.dv = Math.max(0, p.dv - burn);
              isAnyThrusting = true;
            }
          }
        }

        this._rk4Step(p, dt, t0, thrustAx, thrustAy);

        p.trailTimer += dt;
        if (p.trailTimer >= 0.025) {
          p.trailTimer = 0;
          p.trail.push({ x: p.x, y: p.y, inAtmo: p.inAtmo });
          if (p.trail.length > 420) p.trail.shift();
        }
      }

      this._updateBodyPositions(this.simTime);
      this._updateBeaconPositions();
      this._checkCollisionsAndGoals();
      if (this.state !== 'flying') break;
    }

    this._setThrustAudio(isAnyThrusting);
  }

  _setThrustAudio(active) {
    if (active !== this._wasThrusting) {
      this._wasThrusting = active;
      if (this.onThrustState) this.onThrustState(active);
    }
  }

  _checkCollisionsAndGoals() {
    for (const p of this.probes) {
      if (!p.alive) continue;

      // 1. Planet impact
      for (const b of this.bodies) {
        const d = Math.hypot(p.x - b.x, p.y - b.y);
        if (d <= b.r + 3) {
          p.alive = false;
          if (this.onCrash) this.onCrash();
          if (!this.level.sandbox) {
            this.state = 'fail';
            this.failReason = `SURFACE IMPACT // ${b.name || 'BODY'}`;
            this._setThrustAudio(false);
            if (this.onFinish) this.onFinish('fail', this.failReason);
          }
          return;
        }
      }

      // 2. Out-of-bounds escape
      if (p.x < -140 || p.x > WORLD_W + 140 || p.y < -140 || p.y > WORLD_H + 140) {
        p.alive = false;
        if (!this.level.sandbox) {
          this.state = 'fail';
          this.failReason = 'LOST TO DEEP SPACE';
          this._setThrustAudio(false);
          if (this.onFinish) this.onFinish('fail', this.failReason);
        }
        return;
      }

      if (this.level.sandbox) continue;

      // 3. Beacon collection
      for (const bc of this.beacons) {
        if (bc.collected) continue;
        const d = Math.hypot(p.x - bc.x, p.y - bc.y);
        if (d <= (bc.radius || 22) + 5) {
          bc.collected = true;
          if (this.onBeaconHit) this.onBeaconHit();
        }
      }

      // 4. Orbit capture goal (swept central angle inside target orbital band)
      let orbitComplete = true;
      const orbitBody = this.bodies.find(b => b.orbitGoal);
      if (orbitBody) {
        const g = orbitBody.orbitGoal;
        const dx = p.x - orbitBody.x;
        const dy = p.y - orbitBody.y;
        const d = Math.hypot(dx, dy);
        if (d >= g.minR - 8 && d <= g.maxR + 12) {
          const ang = Math.atan2(dy, dx);
          if (p.prevOrbitAng !== null) {
            const delta = Math.atan2(Math.sin(ang - p.prevOrbitAng), Math.cos(ang - p.prevOrbitAng));
            p.orbitSweep += delta;
          }
          p.prevOrbitAng = ang;
        } else {
          p.orbitSweep *= 0.96;
          p.prevOrbitAng = null;
        }
        orbitComplete = Math.abs(p.orbitSweep) >= g.sweepRad;
      }

      // 5. Verify all mission objectives
      const allBeacons = this.beacons.every(bc => bc.collected);
      if (allBeacons && orbitComplete) {
        this.state = 'pass';
        this._setThrustAudio(false);
        const msg = orbitBody ? 'ORBIT LOCKED' : 'ALL BEACONS VERIFIED';
        if (this.onFinish) this.onFinish('pass', msg);
        return;
      }
    }
  }
}
