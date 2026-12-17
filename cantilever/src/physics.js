export const PX_PER_M = 40;
export const GRAVITY = 392.4; // 9.81 m/s^2 * 40 px/m
export const MAX_MEMBER_LEN = 136; // 3.4 m

export const MATERIALS = {
  deck: {
    name: 'DECK',
    costPerM: 110,
    massPerM: 0.52,
    stiffness: 0.98,
    maxTension: 165,
    maxCompression: 195,
    tensionOnly: false
  },
  strut: {
    name: 'STRUT',
    costPerM: 75,
    massPerM: 0.30,
    stiffness: 0.96,
    maxTension: 175,
    maxCompression: 155,
    tensionOnly: false
  },
  cable: {
    name: 'CABLE',
    costPerM: 45,
    massPerM: 0.08,
    stiffness: 0.93,
    maxTension: 245,
    maxCompression: 0,
    tensionOnly: true
  }
};

export class PhysicsWorld {
  constructor() {
    this.nodes = [];
    this.members = [];
    this.groundSegments = [];
    this.debris = [];
    this.cart = null;

    this.running = false;
    this.simTime = 0;
    this.peakStress = 0;
    this.holdTimer = 0;
    this.status = 'edit'; // 'edit' | 'running' | 'pass' | 'fail'
    this.failReason = '';

    this.wind = { amp: 0, freq: 1.5, currentForce: 0 };
    this.goal = { x: 760, y: 320, holdTime: 0 };
    this.cartConfig = { x: 80, y: 300, mass: 5.0 };

    this.onSnap = null;
    this.onCreak = null;
    this.onFinish = null;
    this._creakCooldown = 0;
  }

  loadLevel(level, savedNodes = null, savedMembers = null) {
    this.stop();
    this.groundSegments = level.groundSegments.map(s => ({ ...s }));
    this.wind = { amp: level.wind?.amp || 0, freq: level.wind?.freq || 1.6, currentForce: 0 };
    this.goal = { ...level.goal };
    this.cartConfig = { ...level.cartStart, mass: level.cartMass };
    this.debris = [];

    if (savedNodes && savedMembers) {
      this.nodes = savedNodes.map(n => ({ ...n }));
      this.members = savedMembers.map(m => ({ ...m }));
      this.resetPositions();
    } else {
      this.nodes = level.anchors.map((a, idx) => ({
        id: idx + 1,
        bx: a.x, by: a.y,
        x: a.x, y: a.y,
        ox: a.x, oy: a.y,
        pinned: true,
        isAnchor: true,
        mass: 1,
        invMass: 0
      }));
      this.members = [];
    }
    this._recomputeMasses();
  }

  _nextNodeId() {
    let max = 0;
    for (const n of this.nodes) if (n.id > max) max = n.id;
    return max + 1;
  }

  _nextMemberId() {
    let max = 0;
    for (const m of this.members) if (m.id > max) max = m.id;
    return max + 1;
  }

  findNodeAt(x, y, radius = 16) {
    let best = null;
    let bestD = radius;
    for (const n of this.nodes) {
      const d = Math.hypot(n.bx - x, n.by - y);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  getOrCreateNode(x, y) {
    const existing = this.findNodeAt(x, y, 10);
    if (existing) return existing;
    const node = {
      id: this._nextNodeId(),
      bx: x, by: y,
      x, y,
      ox: x, oy: y,
      pinned: false,
      isAnchor: false,
      mass: 0.3,
      invMass: 1 / 0.3
    };
    this.nodes.push(node);
    return node;
  }

  addMember(ax, ay, bx, by, type) {
    const dist = Math.hypot(bx - ax, by - ay);
    if (dist < 20 || dist > MAX_MEMBER_LEN + 2) return false;

    const na = this.getOrCreateNode(ax, ay);
    const nb = this.getOrCreateNode(bx, by);
    if (na.id === nb.id) return false;

    const existing = this.members.find(
      m => (m.aId === na.id && m.bId === nb.id) || (m.aId === nb.id && m.bId === na.id)
    );
    if (existing) {
      if (existing.type === type) return false;
      existing.type = type;
      this._recomputeMasses();
      return true;
    }

    this.members.push({
      id: this._nextMemberId(),
      aId: na.id,
      bId: nb.id,
      type,
      restLength: dist,
      forceKN: 0,
      stressRatio: 0,
      broken: false,
      slack: false
    });
    this._recomputeMasses();
    return true;
  }

  removeMember(memberId) {
    const idx = this.members.findIndex(m => m.id === memberId);
    if (idx === -1) return false;
    this.members.splice(idx, 1);
    this._pruneOrphanNodes();
    this._recomputeMasses();
    return true;
  }

  _pruneOrphanNodes() {
    const used = new Set();
    for (const m of this.members) {
      used.add(m.aId);
      used.add(m.bId);
    }
    this.nodes = this.nodes.filter(n => n.isAnchor || used.has(n.id));
  }

  getBudgetUsed() {
    let total = 0;
    for (const m of this.members) {
      const mat = MATERIALS[m.type];
      total += (m.restLength / PX_PER_M) * mat.costPerM;
    }
    return Math.round(total);
  }

  snapshot() {
    return {
      nodes: this.nodes.map(n => ({ ...n })),
      members: this.members.map(m => ({ ...m }))
    };
  }

  restore(snap) {
    this.nodes = snap.nodes.map(n => ({ ...n }));
    this.members = snap.members.map(m => ({ ...m }));
    this._recomputeMasses();
  }

  _recomputeMasses() {
    const map = new Map();
    for (const n of this.nodes) {
      n.mass = 0.22;
      map.set(n.id, n);
    }
    for (const m of this.members) {
      const a = map.get(m.aId);
      const b = map.get(m.bId);
      if (!a || !b) continue;
      const mat = MATERIALS[m.type];
      const segMass = (m.restLength / PX_PER_M) * mat.massPerM;
      a.mass += segMass * 0.5;
      b.mass += segMass * 0.5;
    }
    for (const n of this.nodes) {
      n.invMass = n.pinned ? 0 : 1 / n.mass;
    }
  }

  start() {
    this.resetPositions();
    this._recomputeMasses();
    this.running = true;
    this.status = 'running';
    this.failReason = '';
    this.simTime = 0;
    this.peakStress = 0;
    this.holdTimer = 0;
    this.debris = [];
    this._creakCooldown = 0;
    this._spawnCart();
  }

  stop() {
    this.running = false;
    this.status = 'edit';
    this.failReason = '';
    this.simTime = 0;
    this.holdTimer = 0;
    this.peakStress = 0;
    this.debris = [];
    this.cart = null;
    this.resetPositions();
  }

  resetPositions() {
    for (const n of this.nodes) {
      n.x = n.bx;
      n.y = n.by;
      n.ox = n.bx;
      n.oy = n.by;
    }
    for (const m of this.members) {
      m.forceKN = 0;
      m.stressRatio = 0;
      m.broken = false;
      m.slack = false;
    }
  }

  _spawnCart() {
    const { x, y, mass } = this.cartConfig;
    const wb = 46; // wheelbase
    const ch = 20; // chassis height
    const wheelMass = mass * 0.35;
    const topMass = mass * 0.15;

    const mkPt = (px, py, m) => ({
      x: px, y: py, ox: px, oy: py,
      mass: m, invMass: 1 / m, grounded: false
    });

    const rw = mkPt(x - wb / 2, y, wheelMass);
    const fw = mkPt(x + wb / 2, y, wheelMass);
    const rt = mkPt(x - wb / 2, y - ch, topMass);
    const ft = mkPt(x + wb / 2, y - ch, topMass);
    const diag = Math.hypot(wb, ch);

    this.cart = {
      pts: [rw, fw, rt, ft],
      rw, fw, rt, ft,
      wheelRadius: 12,
      wheelAngle: 0,
      constraints: [
        [rw, fw, wb],
        [rt, ft, wb],
        [rw, rt, ch],
        [fw, ft, ch],
        [rw, ft, diag],
        [fw, rt, diag]
      ]
    };
  }

  step(frameDt = 1 / 60) {
    if (!this.running) return;
    const clampedDt = Math.min(frameDt, 1 / 30);
    const SUBSTEPS = 4;
    const ITERATIONS = 16;
    const dt = clampedDt / SUBSTEPS;
    const dt2 = dt * dt;
    const damping = 0.9991;

    const nodeMap = new Map();
    for (const n of this.nodes) nodeMap.set(n.id, n);

    for (let s = 0; s < SUBSTEPS; s++) {
      this.simTime += dt;
      this._creakCooldown = Math.max(0, this._creakCooldown - dt);

      // Oscillating wind shear force
      const windAx = this.wind.amp > 0
        ? Math.sin(this.simTime * this.wind.freq) * this.wind.amp +
          Math.sin(this.simTime * this.wind.freq * 2.3) * (this.wind.amp * 0.35)
        : 0;
      const windAy = this.wind.amp > 0
        ? Math.cos(this.simTime * this.wind.freq * 1.4) * (this.wind.amp * 0.25)
        : 0;
      this.wind.currentForce = windAx;

      // 1. Verlet integration for structure nodes
      for (const n of this.nodes) {
        if (n.pinned) {
          n.x = n.bx; n.y = n.by;
          n.ox = n.bx; n.oy = n.by;
          continue;
        }
        const vx = (n.x - n.ox) * damping;
        const vy = (n.y - n.oy) * damping;
        n.ox = n.x;
        n.oy = n.y;
        n.x += vx + windAx * dt2;
        n.y += vy + (GRAVITY + windAy) * dt2;
      }

      // 2. Verlet integration for cart points
      if (this.cart) {
        for (const p of this.cart.pts) {
          const vx = (p.x - p.ox) * 0.9994;
          const vy = (p.y - p.oy) * 0.9994;
          p.ox = p.x;
          p.oy = p.y;
          p.x += vx;
          p.y += vy + GRAVITY * dt2;
          p.grounded = false;
        }
      }

      // Reset Lagrange impulse accumulators
      const activeMembers = [];
      for (const m of this.members) {
        if (m.broken) continue;
        const a = nodeMap.get(m.aId);
        const b = nodeMap.get(m.bId);
        if (a && b) {
          m._lambda = 0;
          activeMembers.push({ m, a, b, mat: MATERIALS[m.type] });
        }
      }

      // 3. Iterative XPBD Constraint Solver
      for (let it = 0; it < ITERATIONS; it++) {
        // Structural members
        for (const item of activeMembers) {
          const { m, a, b, mat } = item;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 1e-6) continue;

          const diff = dist - m.restLength;
          if (mat.tensionOnly && diff <= 0) continue;

          const wSum = a.invMass + b.invMass;
          if (wSum === 0) continue;

          const dLambda = (diff * mat.stiffness) / wSum;
          m._lambda += dLambda;

          const nx = dx / dist;
          const ny = dy / dist;
          if (a.invMass > 0) {
            a.x += nx * dLambda * a.invMass;
            a.y += ny * dLambda * a.invMass;
          }
          if (b.invMass > 0) {
            b.x -= nx * dLambda * b.invMass;
            b.y -= ny * dLambda * b.invMass;
          }
        }

        // Cart internal rigid constraints
        if (this.cart) {
          for (const [p1, p2, len] of this.cart.constraints) {
            const dx = p2.x - p1.x;
            const dy = p2.y - p1.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 1e-6) continue;
            const diff = dist - len;
            const wSum = p1.invMass + p2.invMass;
            const corr = (diff / dist) / wSum;
            p1.x += dx * corr * p1.invMass;
            p1.y += dy * corr * p1.invMass;
            p2.x -= dx * corr * p2.invMass;
            p2.y -= dy * corr * p2.invMass;
          }

          // Wheel collisions against static banks and deck members
          const wheels = [this.cart.rw, this.cart.fw];
          const R = this.cart.wheelRadius;
          const cartX = (this.cart.rw.x + this.cart.fw.x) * 0.5;
          const vTarget = this._desiredCartSpeed(cartX);

          for (const w of wheels) {
            // Static approach banks
            for (const seg of this.groundSegments) {
              this._resolveWheelStatic(w, R, seg.x1, seg.y1, seg.x2, seg.y2, vTarget, dt, it === 0);
            }
            // Dynamic deck members (two-way Newton's 3rd Law coupling)
            for (const item of activeMembers) {
              if (item.m.type !== 'deck') continue;
              this._resolveWheelDynamic(w, R, item.a, item.b, vTarget, dt, it === 0);
            }
          }
        }
      }

      // 4. Extract physical axial forces (kN) and check fracture thresholds
      let stepMaxStress = 0;
      for (const item of activeMembers) {
        const { m, a, b, mat } = item;
        const dist = Math.hypot(b.x - a.x, b.y - a.y);
        m.slack = mat.tensionOnly && dist < m.restLength - 0.8;

        const forceKN = (m._lambda / dt2) / PX_PER_M;
        m.forceKN = m.forceKN * 0.78 + forceKN * 0.22;

        let rawRatio = 0;
        if (m.forceKN >= 0) {
          rawRatio = m.forceKN / mat.maxTension;
        } else if (!mat.tensionOnly) {
          rawRatio = Math.abs(m.forceKN) / mat.maxCompression;
        }

        // Brief 0.25s settling grace window
        if (this.simTime < 0.25) rawRatio *= 0.45;
        m.stressRatio = m.stressRatio * 0.82 + rawRatio * 0.18;

        if (m.stressRatio > stepMaxStress) stepMaxStress = m.stressRatio;

        if (m.stressRatio >= 1.0 && this.simTime >= 0.25) {
          m.broken = true;
          this._spawnDebris(a, b, m.type);
          if (this.onSnap) this.onSnap(m.type);
        }
      }

      if (stepMaxStress > this.peakStress) this.peakStress = stepMaxStress;
      if (stepMaxStress > 0.76 && this._creakCooldown <= 0 && this.status === 'running') {
        this._creakCooldown = 0.55;
        if (this.onCreak) this.onCreak(Math.min(1, (stepMaxStress - 0.72) / 0.28));
      }

      // 5. Update cart visual wheel rotation & win/fail checks
      if (this.cart) {
        const dx = this.cart.fw.x - this.cart.fw.ox;
        this.cart.wheelAngle += dx / this.cart.wheelRadius;
        this._checkOutcome(dt);
      }
    }

    // Update fracture debris
    for (const d of this.debris) {
      d.vy += GRAVITY * clampedDt;
      d.x += d.vx * clampedDt;
      d.y += d.vy * clampedDt;
      d.angle += d.va * clampedDt;
      d.life -= clampedDt;
    }
    this.debris = this.debris.filter(d => d.life > 0);
  }

  _desiredCartSpeed(cartX) {
    if (this.status === 'pass') return 0;
    if (this.goal.holdTime > 0) {
      // Smoothly brake onto the cantilever sensor pad
      const distToGoal = this.goal.x - cartX;
      if (distToGoal <= 4) return 0;
      if (distToGoal < 70) return Math.max(12, (distToGoal / 70) * 76);
    }
    return 76; // ~1.9 m/s steady engineering load speed
  }

  _resolveWheelStatic(w, R, x1, y1, x2, y2, vTarget, dt, applyDrive) {
    const abx = x2 - x1;
    const aby = y2 - y1;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-4) return;

    const t = Math.max(0, Math.min(1, ((w.x - x1) * abx + (w.y - y1) * aby) / lenSq));
    const px = x1 + t * abx;
    const py = y1 + t * aby;
    const nx = w.x - px;
    const ny = w.y - py;
    const d = Math.hypot(nx, ny);

    if (d >= R || d < 1e-5) return;
    const ux = nx / d;
    const uy = ny / d;
    if (uy > 0.35) return; // Don't pull wheel upward from underneath

    const pen = R - d;
    w.x += ux * pen;
    w.y += uy * pen;
    w.grounded = true;

    if (applyDrive) {
      this._applyWheelTraction(w, ux, uy, vTarget, dt);
    }
  }

  _resolveWheelDynamic(w, R, a, b, vTarget, dt, applyDrive) {
    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-4) return;

    const t = Math.max(0, Math.min(1, ((w.x - a.x) * abx + (w.y - a.y) * aby) / lenSq));
    const px = a.x + t * abx;
    const py = a.y + t * aby;
    const nx = w.x - px;
    const ny = w.y - py;
    const d = Math.hypot(nx, ny);

    if (d >= R || d < 1e-5) return;
    const ux = nx / d;
    const uy = ny / d;
    if (uy > 0.35) return;

    const pen = R - d;
    const w0 = 1 - t;
    const w1 = t;
    const wSeg = w0 * w0 * a.invMass + w1 * w1 * b.invMass;
    const wTot = w.invMass + wSeg;
    if (wTot === 0) return;

    w.x += ux * pen * (w.invMass / wTot);
    w.y += uy * pen * (w.invMass / wTot);
    if (a.invMass > 0) {
      a.x -= ux * pen * (w0 * a.invMass / wTot);
      a.y -= uy * pen * (w0 * a.invMass / wTot);
    }
    if (b.invMass > 0) {
      b.x -= ux * pen * (w1 * b.invMass / wTot);
      b.y -= uy * pen * (w1 * b.invMass / wTot);
    }
    w.grounded = true;

    if (applyDrive) {
      this._applyWheelTraction(w, ux, uy, vTarget, dt);
    }
  }

  _applyWheelTraction(w, ux, uy, vTarget, dt) {
    const tx = -uy;
    const ty = ux;
    const vx = w.x - w.ox;
    const vy = w.y - w.oy;
    const vt = vx * tx + vy * ty;
    const targetStep = vTarget * dt;
    const gain = vTarget === 0 ? 0.32 : 0.16;
    const delta = Math.max(-0.08, Math.min(0.08, (targetStep - vt) * gain));
    w.ox -= tx * delta;
    w.oy -= ty * delta;
  }

  _spawnDebris(a, b, type) {
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const ang = Math.atan2(b.y - a.y, b.x - a.x);
    const half = Math.hypot(b.x - a.x, b.y - a.y) * 0.45;
    for (const side of [-1, 1]) {
      this.debris.push({
        x: mx + Math.cos(ang) * half * 0.5 * side,
        y: my + Math.sin(ang) * half * 0.5 * side,
        len: half,
        angle: ang,
        vx: (Math.random() - 0.5) * 70 + side * 25,
        vy: -40 - Math.random() * 50,
        va: (Math.random() - 0.5) * 6,
        type,
        life: 1.6
      });
    }
  }

  _checkOutcome(dt) {
    if (this.status !== 'running') return;
    const cx = (this.cart.rw.x + this.cart.fw.x) * 0.5;
    const cy = (this.cart.rw.y + this.cart.fw.y) * 0.5;

    if (cy > 590 || cx < -40 || cx > 1040) {
      this.status = 'fail';
      this.failReason = 'STRUCTURAL COLLAPSE';
      if (this.onFinish) this.onFinish('fail', this.failReason);
      return;
    }

    if (this.goal.holdTime > 0) {
      const nearGoal = Math.abs(cx - this.goal.x) < 42 && Math.abs(cy - this.goal.y) < 55;
      if (nearGoal) {
        this.holdTimer += dt;
        if (this.holdTimer >= this.goal.holdTime) {
          this.status = 'pass';
          if (this.onFinish) this.onFinish('pass', 'CANTILEVER HELD');
        }
      }
    } else if (cx >= this.goal.x) {
      this.status = 'pass';
      if (this.onFinish) this.onFinish('pass', 'SPAN CLEARED');
    }
  }
}
