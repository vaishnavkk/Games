/**
 * CRUCIBLE — Deterministic 2D Falling-Sand Cellular Automata Engine
 * Fixed 200 x 150 grid using flat Uint8Array buffers and alternating horizontal scans.
 */

export const GRID_W = 200;
export const GRID_H = 150;
export const GRID_SIZE = GRID_W * GRID_H;

export const ELEM = {
  EMPTY: 0,
  WALL: 1,
  CRACKED: 2,
  WOOD: 3,
  SAND: 4,
  WATER: 5,
  OIL: 6,
  FIRE: 7,
  STEAM: 8,
  ACID: 9
};

export const ELEM_META = {
  [ELEM.EMPTY]: { key: 'erase', name: 'ERASE', color: '#14161b', category: 'tool' },
  [ELEM.WALL]: { key: 'wall', name: 'WALL', color: '#2b303a', category: 'solid' },
  [ELEM.CRACKED]: { key: 'cracked', name: 'STONE', color: '#484d57', category: 'solid' },
  [ELEM.WOOD]: { key: 'wood', name: 'WOOD', color: '#7a5c43', category: 'solid' },
  [ELEM.SAND]: { key: 'sand', name: 'SAND', color: '#d6b88d', category: 'powder' },
  [ELEM.WATER]: { key: 'water', name: 'WATER', color: '#5b8fb9', category: 'liquid' },
  [ELEM.OIL]: { key: 'oil', name: 'OIL', color: '#3b3d2b', category: 'liquid' },
  [ELEM.FIRE]: { key: 'fire', name: 'FIRE', color: '#d96b6b', category: 'energy' },
  [ELEM.STEAM]: { key: 'steam', name: 'STEAM', color: '#aeb6bf', category: 'gas' },
  [ELEM.ACID]: { key: 'acid', name: 'ACID', color: '#7dc4a0', category: 'liquid' }
};

export const KEY_TO_ELEM = {
  erase: ELEM.EMPTY,
  wall: ELEM.WALL,
  cracked: ELEM.CRACKED,
  wood: ELEM.WOOD,
  sand: ELEM.SAND,
  water: ELEM.WATER,
  oil: ELEM.OIL,
  fire: ELEM.FIRE,
  steam: ELEM.STEAM,
  acid: ELEM.ACID
};

/**
 * Strict density ordering:
 * Stone/Wood (solid) > Sand > Acid > Water > Oil > Steam/Fire > Air
 */
export const ELEM_DENSITY = {
  [ELEM.EMPTY]: 0,
  [ELEM.STEAM]: 1,
  [ELEM.FIRE]: 2,
  [ELEM.OIL]: 20,
  [ELEM.WATER]: 30,
  [ELEM.ACID]: 40,
  [ELEM.SAND]: 50,
  [ELEM.WOOD]: 255,
  [ELEM.CRACKED]: 255,
  [ELEM.WALL]: 255
};

const ORTHO_DIRS = [
  [0, 1],
  [1, 0],
  [-1, 0],
  [0, -1]
];

export class CrucibleSim {
  constructor(width = GRID_W, height = GRID_H, seed = 0x5f3759df) {
    this.w = width;
    this.h = height;
    this.size = width * height;
    this.type = new Uint8Array(this.size);
    this.life = new Uint8Array(this.size);
    this.tone = new Uint8Array(this.size);
    this.vy = new Uint8Array(this.size);
    this.updated = new Uint8Array(this.size);
    this.tick = 0;
    this.rng = seed >>> 0 || 1;
    this.events = {
      sandMoved: 0,
      waterMoved: 0,
      reactions: 0
    };
  }

  nextRand() {
    let x = this.rng;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.rng = x >>> 0;
    return this.rng;
  }

  randBool() {
    return (this.nextRand() & 1) === 1;
  }

  randChance(percent) {
    return (this.nextRand() % 100) < percent;
  }

  inBounds(x, y) {
    return x >= 0 && x < this.w && y >= 0 && y < this.h;
  }

  clampX(x) {
    return x < 0 ? 0 : x >= this.w ? this.w - 1 : x;
  }

  clampY(y) {
    return y < 0 ? 0 : y >= this.h ? this.h - 1 : y;
  }

  idx(x, y) {
    return y * this.w + x;
  }

  clear(seed = 0x5f3759df) {
    this.type.fill(ELEM.EMPTY);
    this.life.fill(0);
    this.tone.fill(0);
    this.vy.fill(0);
    this.updated.fill(0);
    this.tick = 0;
    this.rng = seed >>> 0 || 1;
  }

  setCell(x, y, elemType, lifeVal = 0) {
    if (!this.inBounds(x, y)) return false;
    const i = this.idx(x, y);
    this.type[i] = elemType;
    this.life[i] = lifeVal;
    this.vy[i] = 0;
    this.tone[i] = this.nextRand() & 255;
    return true;
  }

  fillRect(x, y, w, h, elemType) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.w, Math.floor(x + w));
    const y1 = Math.min(this.h, Math.floor(y + h));
    const defaultLife = elemType === ELEM.FIRE ? 55 : elemType === ELEM.STEAM ? 240 : 0;
    for (let cy = y0; cy < y1; cy++) {
      for (let cx = x0; cx < x1; cx++) {
        this.setCell(cx, cy, elemType, defaultLife);
      }
    }
  }

  /**
   * Paint circular brush of radius r at (cx, cy).
   * If budgetObj & budgetKey provided, only deducts for newly placed cells.
   * Returns count of modified cells.
   */
  paintBrush(cx, cy, radius, elemType, budgetObj = null, budgetKey = null) {
    const ix = Math.round(cx);
    const iy = Math.round(cy);
    const r = Math.max(0, Math.round(radius));
    const rSq = r * r;
    let placed = 0;

    for (let dy = -r; dy <= r; dy++) {
      const py = iy + dy;
      if (py < 0 || py >= this.h) continue;
      for (let dx = -r; dx <= r; dx++) {
        if (dx * dx + dy * dy > rSq + 0.5) continue;
        const px = ix + dx;
        if (px < 0 || px >= this.w) continue;
        const i = this.idx(px, py);
        const cur = this.type[i];

        if (elemType === ELEM.EMPTY) {
          if (cur !== ELEM.EMPTY) {
            this.setCell(px, py, ELEM.EMPTY, 0);
            placed++;
          }
          continue;
        }

        // Do not overwrite static solids or identical cells
        if (cur === elemType || cur === ELEM.WALL || cur === ELEM.CRACKED || cur === ELEM.WOOD) {
          continue;
        }

        if (budgetObj && budgetKey) {
          if ((budgetObj[budgetKey] || 0) <= 0) return placed;
          if (cur !== ELEM.EMPTY && cur !== ELEM.STEAM) continue;
          budgetObj[budgetKey]--;
        }

        const lifeVal =
          elemType === ELEM.FIRE
            ? 70 + (this.nextRand() % 25)
            : elemType === ELEM.STEAM
            ? 255
            : 0;
        this.setCell(px, py, elemType, lifeVal);
        this.updated[i] = 1;
        placed++;
      }
    }
    return placed;
  }

  /**
   * Paint continuous gap-free stroke between (x0, y0) and (x1, y1) using Bresenham interpolation.
   */
  paintLine(x0, y0, x1, y1, radius, elemType, budgetObj = null, budgetKey = null) {
    let cx = this.clampX(Math.round(x0));
    let cy = this.clampY(Math.round(y0));
    const tx = this.clampX(Math.round(x1));
    const ty = this.clampY(Math.round(y1));

    const dx = Math.abs(tx - cx);
    const dy = Math.abs(ty - cy);
    const sx = cx < tx ? 1 : -1;
    const sy = cy < ty ? 1 : -1;
    let err = dx - dy;
    let total = 0;

    while (true) {
      total += this.paintBrush(cx, cy, radius, elemType, budgetObj, budgetKey);
      if (budgetObj && budgetKey && (budgetObj[budgetKey] || 0) <= 0) break;
      if (cx === tx && cy === ty) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        cx += sx;
      }
      if (e2 < dx) {
        err += dx;
        cy += sy;
      }
    }
    return total;
  }

  swapCells(i1, i2) {
    const t = this.type[i1];
    const l = this.life[i1];
    const tn = this.tone[i1];
    const v = this.vy[i1];

    this.type[i1] = this.type[i2];
    this.life[i1] = this.life[i2];
    this.tone[i1] = this.tone[i2];
    this.vy[i1] = this.vy[i2];

    this.type[i2] = t;
    this.life[i2] = l;
    this.tone[i2] = tn;
    this.vy[i2] = v;

    // Only mark slots holding particles as updated; newly vacated EMPTY cells remain open for upper particles to fall into
    this.updated[i1] = this.type[i1] === ELEM.EMPTY ? 0 : 1;
    this.updated[i2] = this.type[i2] === ELEM.EMPTY ? 0 : 1;
  }

  isLiquid(t) {
    return t === ELEM.WATER || t === ELEM.OIL || t === ELEM.ACID;
  }

  step() {
    this.updated.fill(0);
    this.events.sandMoved = 0;
    this.events.waterMoved = 0;
    this.events.reactions = 0;

    const ltr = (this.tick & 1) === 0;
    const w = this.w;
    const h = this.h;

    // 1. Bottom-to-top pass for falling powders, liquids, and burning timber
    for (let y = h - 1; y >= 0; y--) {
      for (let stepX = 0; stepX < w; stepX++) {
        const x = ltr ? stepX : w - 1 - stepX;
        const i = y * w + x;
        if (this.updated[i]) continue;
        const el = this.type[i];

        if (el === ELEM.SAND) {
          this.stepSand(x, y, i);
        } else if (el === ELEM.WATER) {
          this.stepWater(x, y, i, ltr);
        } else if (el === ELEM.OIL) {
          this.stepOil(x, y, i, ltr);
        } else if (el === ELEM.ACID) {
          this.stepAcid(x, y, i, ltr);
        } else if (el === ELEM.WOOD && this.life[i] > 0) {
          this.stepBurningWood(x, y, i);
        }
      }
    }

    // 2. Top-to-bottom pass for rising gases & fire
    for (let y = 0; y < h; y++) {
      for (let stepX = 0; stepX < w; stepX++) {
        const x = ltr ? stepX : w - 1 - stepX;
        const i = y * w + x;
        if (this.updated[i]) continue;
        const el = this.type[i];

        if (el === ELEM.FIRE) {
          this.stepFire(x, y, i);
        } else if (el === ELEM.STEAM) {
          this.stepSteam(x, y, i, ltr);
        }
      }
    }

    this.tick++;
  }

  canSandDisplace(t) {
    return ELEM_DENSITY[t] < ELEM_DENSITY[ELEM.SAND];
  }

  /**
   * Freefall helper with vertical momentum (vy = 1..3 cells/tick) through air/gas.
   * Returns destination index if displaced downward through air/gas, else -1.
   */
  tryFreefall(x, y, i, maxVy = 3) {
    if (y + 1 >= this.h) {
      this.vy[i] = 0;
      return -1;
    }

    const below = this.idx(x, y + 1);
    const bt = this.type[below];
    if (bt !== ELEM.EMPTY && bt !== ELEM.STEAM && bt !== ELEM.FIRE) {
      return -1;
    }

    const nextVy = Math.min(maxVy, (this.vy[i] || 0) + 1);
    let destY = y;
    for (let step = 1; step <= nextVy; step++) {
      const ny = y + step;
      if (ny >= this.h) break;
      const ni = this.idx(x, ny);
      const nt = this.type[ni];
      if (this.updated[ni]) break;
      if (nt !== ELEM.EMPTY && nt !== ELEM.STEAM && nt !== ELEM.FIRE) break;
      destY = ny;
    }

    if (destY === y) return -1;
    const destIdx = this.idx(x, destY);
    this.vy[i] = nextVy;
    this.swapCells(i, destIdx);
    return destIdx;
  }

  stepSand(x, y, i) {
    if (y + 1 >= this.h) {
      this.vy[i] = 0;
      return;
    }

    // 1. Accelerate through air/gas up to 3 cells/tick
    if (this.tryFreefall(x, y, i, 3) !== -1) {
      this.events.sandMoved++;
      return;
    }

    // 2. Sink through denser liquids with slight viscous drag (vy reset to 1, slower cadence)
    const below = this.idx(x, y + 1);
    const bt = this.type[below];
    if (!this.updated[below] && this.isLiquid(bt)) {
      this.vy[i] = 0;
      if (this.randChance(62)) {
        this.swapCells(i, below);
        this.events.sandMoved++;
      }
      return;
    }

    // 3. Diagonal slide / underwater dune settling
    this.vy[i] = 0;
    const first = this.randBool() ? -1 : 1;
    for (const dx of [first, -first]) {
      const nx = x + dx;
      if (nx < 0 || nx >= this.w) continue;
      const diag = this.idx(nx, y + 1);
      if (this.updated[diag]) continue;
      const dt = this.type[diag];
      if (!this.canSandDisplace(dt)) continue;

      if (this.isLiquid(dt) && !this.randChance(52)) {
        continue;
      }
      this.swapCells(i, diag);
      this.events.sandMoved++;
      return;
    }
  }

  /**
   * Shared liquid kinematics:
   * - Gravity momentum (vy = 1..3 cells/tick through free space)
   * - Density displacement downward/diagonally through lighter fluids
   * - Multi-cell horizontal dispersion (dispRate 4..6) across open surfaces/pools
   */
  stepLiquid(x, y, i, myType, dispRate, canDisplace, ltr) {
    // 1. Gravity freefall (1..3 cells/tick)
    if (this.tryFreefall(x, y, i, 3) !== -1) {
      this.events.waterMoved++;
      return true;
    }

    // 2. Vertical / diagonal displacement into lighter fluids (1 cell at a time with drag)
    this.vy[i] = 0;
    if (y + 1 < this.h) {
      const below = this.idx(x, y + 1);
      if (!this.updated[below] && canDisplace(this.type[below])) {
        this.swapCells(i, below);
        this.events.waterMoved++;
        return true;
      }

      const first = this.randBool() ? -1 : 1;
      for (const dx of [first, -first]) {
        const nx = x + dx;
        if (nx < 0 || nx >= this.w) continue;
        const diag = this.idx(nx, y + 1);
        if (!this.updated[diag] && canDisplace(this.type[diag])) {
          this.swapCells(i, diag);
          this.events.waterMoved++;
          return true;
        }
      }
    }

    // 3. Horizontal dispersion (4..6 cells/tick) across fluid surfaces into nearest open space
    const isSurface = y === 0 || this.type[this.idx(x, y - 1)] !== myType;
    let primary;
    if (this.life[i] === 1 && !this.randChance(12)) primary = 1;
    else if (this.life[i] === 2 && !this.randChance(12)) primary = -1;
    else {
      const leftFull = x > 0 && !canDisplace(this.type[this.idx(x - 1, y)]);
      const rightFull = x + 1 < this.w && !canDisplace(this.type[this.idx(x + 1, y)]);
      if (leftFull && !rightFull) primary = 1;
      else if (rightFull && !leftFull) primary = -1;
      else primary = this.randBool() ? 1 : -1;
    }

    for (const d of [primary, -primary]) {
      let bestIdx = -1;
      for (let dist = 1; dist <= dispRate; dist++) {
        const nx = x + d * dist;
        if (nx < 0 || nx >= this.w) break;
        const ni = this.idx(nx, y);
        const nt = this.type[ni];

        if (nt === myType) {
          // Only top-surface droplets traverse contiguous same-liquid layers to flatten mounds
          if (isSurface) continue;
          break;
        }
        if (!canDisplace(nt)) {
          break;
        }
        if (!this.updated[ni]) {
          bestIdx = ni;
          // Stop cleanly over drop-offs so waterfalls cascade naturally
          if (y + 1 < this.h && canDisplace(this.type[this.idx(nx, y + 1)])) {
            break;
          }
        }
      }
      if (bestIdx !== -1) {
        this.life[i] = d > 0 ? 1 : 2;
        this.swapCells(i, bestIdx);
        this.events.waterMoved++;
        return true;
      }
    }
    this.life[i] = 0;

    return false;
  }

  canWaterDisplace(t) {
    return ELEM_DENSITY[t] < ELEM_DENSITY[ELEM.WATER];
  }

  stepWater(x, y, i, ltr) {
    // Immediate thermal quench if touching adjacent Fire
    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!this.inBounds(nx, ny)) continue;
      const ni = this.idx(nx, ny);
      if (this.type[ni] === ELEM.FIRE) {
        this.type[i] = ELEM.STEAM;
        this.life[i] = 255;
        this.vy[i] = 0;
        this.type[ni] = ELEM.EMPTY;
        this.life[ni] = 0;
        this.vy[ni] = 0;
        this.updated[i] = 1;
        this.updated[ni] = 1;
        this.events.reactions++;
        return;
      }
    }

    this.stepLiquid(
      x,
      y,
      i,
      ELEM.WATER,
      6,
      (t) => t === ELEM.EMPTY || t === ELEM.OIL || t === ELEM.STEAM,
      ltr
    );
  }

  canOilDisplace(t) {
    return ELEM_DENSITY[t] < ELEM_DENSITY[ELEM.OIL];
  }

  stepOil(x, y, i, ltr) {
    // Active buoyancy: if Oil is submerged below denser Water or Acid, float upward
    if (y > 0) {
      const above = this.idx(x, y - 1);
      const at = this.type[above];
      if (!this.updated[above] && (at === ELEM.WATER || at === ELEM.ACID)) {
        this.vy[i] = 0;
        this.swapCells(i, above);
        return;
      }
      const first = this.randBool() ? -1 : 1;
      for (const dx of [first, -first]) {
        const nx = x + dx;
        if (nx < 0 || nx >= this.w) continue;
        const diagUp = this.idx(nx, y - 1);
        const dt = this.type[diagUp];
        if (!this.updated[diagUp] && (dt === ELEM.WATER || dt === ELEM.ACID)) {
          this.vy[i] = 0;
          this.swapCells(i, diagUp);
          return;
        }
      }
    }

    this.stepLiquid(
      x,
      y,
      i,
      ELEM.OIL,
      5,
      (t) => t === ELEM.EMPTY || t === ELEM.STEAM,
      ltr
    );
  }

  stepAcid(x, y, i, ltr) {
    // Check orthogonal contact reactions:
    // - Water dilutes/neutralizes Acid on contact
    // - Acid dissolves Wood, Sand, and Cracked Stone at a steady pace (1:1 consumption)
    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!this.inBounds(nx, ny)) continue;
      const ni = this.idx(nx, ny);
      const nt = this.type[ni];

      if (nt === ELEM.WATER) {
        if (this.randChance(72)) {
          this.type[i] = ELEM.EMPTY;
          this.life[i] = 0;
          this.vy[i] = 0;
          this.type[ni] = ELEM.EMPTY;
          this.life[ni] = 0;
          this.vy[ni] = 0;
          this.updated[i] = 1;
          this.updated[ni] = 1;
          this.events.reactions++;
          return;
        }
      } else if (nt === ELEM.CRACKED || nt === ELEM.WOOD || nt === ELEM.SAND) {
        const rate = nt === ELEM.CRACKED ? 45 : nt === ELEM.WOOD ? 30 : 32;
        if (this.randChance(rate)) {
          // Consume exactly 1 Acid cell per 1 dissolved target cell
          this.type[ni] = ELEM.EMPTY;
          this.life[ni] = 0;
          this.vy[ni] = 0;
          this.updated[ni] = 1;

          this.type[i] = ELEM.EMPTY;
          this.life[i] = 0;
          this.vy[i] = 0;
          this.updated[i] = 1;

          this.events.reactions++;
          return;
        }
      }
    }

    this.stepLiquid(
      x,
      y,
      i,
      ELEM.ACID,
      6,
      (t) => t === ELEM.EMPTY || t === ELEM.OIL || t === ELEM.STEAM,
      ltr
    );
  }

  /**
   * Wood ignited by Fire burns through a short ember timer before turning to fading flame/air,
   * while steadily igniting adjacent unlit Wood cells.
   */
  stepBurningWood(x, y, i) {
    if (this.life[i] <= 1) {
      // Transition charred ember into short-lived flame before clearing to air
      this.type[i] = ELEM.FIRE;
      this.life[i] = 16 + (this.nextRand() % 12);
      this.vy[i] = 0;
      this.updated[i] = 1;
      this.events.reactions++;
      return;
    }

    this.life[i]--;

    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!this.inBounds(nx, ny)) continue;
      const ni = this.idx(nx, ny);
      const nt = this.type[ni];

      if (nt === ELEM.WATER) {
        // Hot burning embers boil touching water into steam wisps while charring through
        if (this.randChance(35)) {
          this.type[ni] = ELEM.STEAM;
          this.life[ni] = 240;
          this.vy[ni] = 0;
          this.updated[ni] = 1;
          this.events.reactions++;
        }
      } else if (nt === ELEM.WOOD && this.life[ni] === 0 && this.randChance(24)) {
        this.life[ni] = 24 + (this.nextRand() % 14);
        this.updated[ni] = 1;
        this.events.reactions++;
      } else if (nt === ELEM.OIL && this.randChance(58)) {
        this.type[ni] = ELEM.FIRE;
        this.life[ni] = 55 + (this.nextRand() % 25);
        this.updated[ni] = 1;
        this.events.reactions++;
      }
    }

    // Occasional upward ember spark into adjacent open space
    if (y > 0 && this.randChance(16)) {
      const nx = this.clampX(x + (this.nextRand() % 3) - 1);
      const above = this.idx(nx, y - 1);
      if (this.type[above] === ELEM.EMPTY && !this.updated[above]) {
        this.setCell(nx, y - 1, ELEM.FIRE, 18 + (this.nextRand() % 12));
        this.updated[above] = 1;
      }
    }

    this.updated[i] = 1;
  }

  stepFire(x, y, i) {
    if (this.life[i] <= 1) {
      this.type[i] = ELEM.EMPTY;
      this.life[i] = 0;
      this.vy[i] = 0;
      this.updated[i] = 1;
      return;
    }
    this.life[i]--;

    // Check orthogonal neighbors for Water quench, Oil flash ignition, or Wood ember ignition
    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!this.inBounds(nx, ny)) continue;
      const ni = this.idx(nx, ny);
      const nt = this.type[ni];

      if (nt === ELEM.WATER) {
        // Immediately extinguish Fire and convert Water into rising Steam
        this.type[i] = ELEM.EMPTY;
        this.life[i] = 0;
        this.vy[i] = 0;
        this.updated[i] = 1;

        this.type[ni] = ELEM.STEAM;
        this.life[ni] = 255;
        this.vy[ni] = 0;
        this.updated[ni] = 1;

        // Boil adjacent surface water cells on thermal transfer while extinguishing Fire
        let extraBoiled = 0;
        for (const [bx, by] of [[0, 1], [1, 0], [-1, 0], [1, 1], [-1, 1]]) {
          const bnx = nx + bx;
          const bny = ny + by;
          if (this.inBounds(bnx, bny) && this.type[this.idx(bnx, bny)] === ELEM.WATER) {
            if (extraBoiled === 0 || this.randChance(60)) {
              const b2 = this.idx(bnx, bny);
              this.type[b2] = ELEM.STEAM;
              this.life[b2] = 255;
              this.vy[b2] = 0;
              this.updated[b2] = 1;
              extraBoiled++;
              if (extraBoiled >= 2) break;
            }
          }
        }
        this.events.reactions++;
        return;
      }

      if (nt === ELEM.OIL && this.randChance(65)) {
        this.type[ni] = ELEM.FIRE;
        this.life[ni] = 52 + (this.nextRand() % 28);
        this.vy[ni] = 0;
        this.updated[ni] = 1;
        this.events.reactions++;
      } else if (nt === ELEM.WOOD && this.life[ni] === 0 && this.randChance(28)) {
        // Ignite wood with short glowing burn timer rather than instant deletion
        this.life[ni] = 24 + (this.nextRand() % 14);
        this.updated[ni] = 1;
        this.events.reactions++;
      }
    }

    // Fresh dropped embers sink toward fuel/water; burning wisps flicker upward
    if (this.life[i] > 42 && y + 1 < this.h) {
      const dx = (this.nextRand() % 3) - 1;
      const nx = this.clampX(x + dx);
      const below = this.idx(nx, y + 1);
      if (!this.updated[below] && this.type[below] === ELEM.EMPTY) {
        this.swapCells(i, below);
        return;
      }
    }

    if (y > 0 && this.randChance(52)) {
      const dx = (this.nextRand() % 3) - 1;
      const nx = this.clampX(x + dx);
      const above = this.idx(nx, y - 1);
      if (!this.updated[above] && this.type[above] === ELEM.EMPTY) {
        this.swapCells(i, above);
      }
    }
  }

  stepSteam(x, y, i, ltr) {
    // Check confinement: steam cooled against walls condenses into Water once cooled; unconfined disperses
    let emptyNeighbors = 0;
    let touchingCeiling = false;
    for (const [dx, dy] of ORTHO_DIRS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!this.inBounds(nx, ny)) {
        touchingCeiling = true;
        continue;
      }
      const nt = this.type[this.idx(nx, ny)];
      if (nt === ELEM.EMPTY) emptyNeighbors++;
      else if (dy === -1 && (nt === ELEM.WALL || nt === ELEM.CRACKED)) touchingCeiling = true;
    }

    // Gradual cooling: unconfined steam cools faster; confined domes stay filled ~20s before condensing
    const coolStep = emptyNeighbors >= 3 ? 2 : 1;
    if ((this.tick & 3) === 0 && this.randChance(28)) {
      if (this.life[i] <= coolStep) {
        if (touchingCeiling || this.randChance(42)) {
          // Condense cooled steam back into a falling Water droplet
          this.type[i] = ELEM.WATER;
          this.life[i] = 0;
          this.vy[i] = 1;
          this.events.reactions++;
        } else {
          this.type[i] = ELEM.EMPTY;
          this.life[i] = 0;
          this.vy[i] = 0;
        }
        this.updated[i] = 1;
        return;
      }
      this.life[i] -= coolStep;
    }

    // Buoyant rise through air and denser falling fluids/fire
    if (y > 0) {
      const above = this.idx(x, y - 1);
      const at = this.type[above];
      if (!this.updated[above] && (at === ELEM.EMPTY || at === ELEM.WATER || at === ELEM.OIL || at === ELEM.FIRE)) {
        this.swapCells(i, above);
        return;
      }

      const first = this.randBool() ? -1 : 1;
      for (const dx of [first, -first]) {
        const nx = x + dx;
        if (nx < 0 || nx >= this.w) continue;
        const diag = this.idx(nx, y - 1);
        const dt = this.type[diag];
        if (!this.updated[diag] && (dt === ELEM.EMPTY || dt === ELEM.WATER || dt === ELEM.OIL)) {
          this.swapCells(i, diag);
          return;
        }
      }
    }

    // Horizontal gas dispersion (up to 4 cells) when hitting ceilings
    const dir = ltr ? 1 : -1;
    const primary = this.randBool() ? dir : -dir;
    for (const d of [primary, -primary]) {
      let bestIdx = -1;
      for (let dist = 1; dist <= 4; dist++) {
        const nx = x + d * dist;
        if (nx < 0 || nx >= this.w) break;
        const side = this.idx(nx, y);
        const st = this.type[side];
        if (st === ELEM.STEAM) continue;
        if (st !== ELEM.EMPTY) break;
        if (!this.updated[side]) bestIdx = side;
      }
      if (bestIdx !== -1) {
        this.swapCells(i, bestIdx);
        return;
      }
    }
  }

  /**
   * Evaluate sensor progress in a rectangular grid region.
   * Ignores permanent WALL cells in denominator so wall-bounded hoods read 100% accurately.
   */
  measureSensor(sensor) {
    const x0 = Math.max(0, Math.floor(sensor.x));
    const y0 = Math.max(0, Math.floor(sensor.y));
    const x1 = Math.min(this.w, Math.floor(sensor.x + sensor.w));
    const y1 = Math.min(this.h, Math.floor(sensor.y + sensor.h));

    let available = 0;
    let matched = 0;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const t = this.type[this.idx(x, y)];
        if (t === ELEM.WALL) continue;
        available++;
        if (t === sensor.targetType) matched++;
      }
    }
    const targetCount = Math.max(1, Math.round(available * (sensor.threshold ?? 0.65)));
    const ratio = Math.min(1, matched / targetCount);
    return { matched, targetCount, ratio, satisfied: matched >= targetCount };
  }
}
