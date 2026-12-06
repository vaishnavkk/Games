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

export class CrucibleSim {
  constructor(width = GRID_W, height = GRID_H, seed = 0x5f3759df) {
    this.w = width;
    this.h = height;
    this.size = width * height;
    this.type = new Uint8Array(this.size);
    this.life = new Uint8Array(this.size);
    this.tone = new Uint8Array(this.size);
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
    this.updated.fill(0);
    this.tick = 0;
    this.rng = seed >>> 0 || 1;
  }

  setCell(x, y, elemType, lifeVal = 0) {
    if (!this.inBounds(x, y)) return false;
    const i = this.idx(x, y);
    this.type[i] = elemType;
    this.life[i] = lifeVal;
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

        // In finite-budget puzzle mode, do not overwrite static solids or identical cells
        if (cur === elemType || cur === ELEM.WALL || cur === ELEM.CRACKED || cur === ELEM.WOOD) {
          if (!budgetObj) {
            if (cur !== elemType && cur === ELEM.EMPTY) {
              // unreachable
            }
          }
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

    this.type[i1] = this.type[i2];
    this.life[i1] = this.life[i2];
    this.tone[i1] = this.tone[i2];

    this.type[i2] = t;
    this.life[i2] = l;
    this.tone[i2] = tn;

    this.updated[i1] = 1;
    this.updated[i2] = 1;
  }

  step() {
    this.updated.fill(0);
    this.events.sandMoved = 0;
    this.events.waterMoved = 0;
    this.events.reactions = 0;

    const ltr = (this.tick & 1) === 0;
    const w = this.w;
    const h = this.h;

    // 1. Bottom-to-top pass for falling powders & liquids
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
          this.stepSteam(x, y, i);
        }
      }
    }

    this.tick++;
  }

  canSandDisplace(t) {
    return t === ELEM.EMPTY || t === ELEM.WATER || t === ELEM.OIL || t === ELEM.STEAM || t === ELEM.FIRE;
  }

  stepSand(x, y, i) {
    if (y + 1 >= this.h) return;
    const below = this.idx(x, y + 1);
    if (!this.updated[below] && this.canSandDisplace(this.type[below])) {
      this.swapCells(i, below);
      this.events.sandMoved++;
      return;
    }

    const first = this.randBool() ? -1 : 1;
    for (const dx of [first, -first]) {
      const nx = x + dx;
      if (nx < 0 || nx >= this.w) continue;
      const diag = this.idx(nx, y + 1);
      if (!this.updated[diag] && this.canSandDisplace(this.type[diag])) {
        this.swapCells(i, diag);
        this.events.sandMoved++;
        return;
      }
    }
  }

  canWaterDisplace(t) {
    return t === ELEM.EMPTY || t === ELEM.OIL || t === ELEM.STEAM;
  }

  stepWater(x, y, i, ltr) {
    if (y + 1 < this.h) {
      const below = this.idx(x, y + 1);
      const bt = this.type[below];
      if (bt === ELEM.FIRE) {
        this.type[i] = ELEM.STEAM;
        this.life[i] = 240;
        this.type[below] = ELEM.STEAM;
        this.life[below] = 240;
        this.updated[i] = 1;
        this.updated[below] = 1;
        this.events.reactions++;
        return;
      }
      if (!this.updated[below] && this.canWaterDisplace(bt)) {
        this.swapCells(i, below);
        this.events.waterMoved++;
        return;
      }

      const first = this.randBool() ? -1 : 1;
      for (const dx of [first, -first]) {
        const nx = x + dx;
        if (nx < 0 || nx >= this.w) continue;
        const diag = this.idx(nx, y + 1);
        if (!this.updated[diag] && this.canWaterDisplace(this.type[diag])) {
          this.swapCells(i, diag);
          this.events.waterMoved++;
          return;
        }
      }
    }

    // Bounded horizontal dispersion (up to 3 cells, random preferred dir prevents lockstep oscillation)
    const dir = this.randBool() ? 1 : -1;
    for (const d of [dir, -dir]) {
      for (let dist = 1; dist <= 3; dist++) {
        const nx = x + d * dist;
        if (nx < 0 || nx >= this.w) break;
        const ni = this.idx(nx, y);
        if (this.type[ni] !== ELEM.EMPTY && this.type[ni] !== ELEM.OIL && this.type[ni] !== ELEM.STEAM) {
          break;
        }
        if (!this.updated[ni]) {
          this.swapCells(i, ni);
          this.events.waterMoved++;
          return;
        }
      }
    }
  }

  canOilDisplace(t) {
    // Notice OIL cannot displace WATER -> naturally floats on water!
    return t === ELEM.EMPTY || t === ELEM.STEAM;
  }

  stepOil(x, y, i, ltr) {
    if (y + 1 < this.h) {
      const below = this.idx(x, y + 1);
      if (!this.updated[below] && this.canOilDisplace(this.type[below])) {
        this.swapCells(i, below);
        return;
      }

      const first = this.randBool() ? -1 : 1;
      for (const dx of [first, -first]) {
        const nx = x + dx;
        if (nx < 0 || nx >= this.w) continue;
        const diag = this.idx(nx, y + 1);
        if (!this.updated[diag] && this.canOilDisplace(this.type[diag])) {
          this.swapCells(i, diag);
          return;
        }
      }
    }

    const dir = this.randBool() ? 1 : -1;
    for (const d of [dir, -dir]) {
      for (let dist = 1; dist <= 3; dist++) {
        const nx = x + d * dist;
        if (nx < 0 || nx >= this.w) break;
        const ni = this.idx(nx, y);
        if (this.type[ni] !== ELEM.EMPTY && this.type[ni] !== ELEM.STEAM) {
          break;
        }
        if (!this.updated[ni]) {
          this.swapCells(i, ni);
          return;
        }
      }
    }
  }

  stepAcid(x, y, i, ltr) {
    // Check orthogonal contact reactions (corrode CRACKED / WOOD / SAND; neutralize with WATER)
    const dirs = [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1]
    ];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (!this.inBounds(nx, ny)) continue;
      const ni = this.idx(nx, ny);
      const nt = this.type[ni];

      if (nt === ELEM.WATER) {
        if (this.randChance(48)) {
          this.type[i] = ELEM.EMPTY;
          this.life[i] = 0;
          this.type[ni] = ELEM.EMPTY;
          this.life[ni] = 0;
          this.updated[i] = 1;
          this.updated[ni] = 1;
          this.events.reactions++;
          return;
        }
      } else if (nt === ELEM.CRACKED || nt === ELEM.WOOD || nt === ELEM.SAND) {
        const rate = nt === ELEM.WOOD ? 30 : nt === ELEM.CRACKED ? 26 : 30;
        if (this.randChance(rate)) {
          this.type[ni] = ELEM.EMPTY;
          this.life[ni] = 0;
          this.updated[ni] = 1;
          if (this.randChance(62)) {
            this.type[i] = ELEM.EMPTY;
            this.life[i] = 0;
            this.updated[i] = 1;
          }
          this.events.reactions++;
          return;
        }
      }
    }

    // Standard liquid movement when not reacting
    if (y + 1 < this.h) {
      const below = this.idx(x, y + 1);
      if (!this.updated[below] && (this.type[below] === ELEM.EMPTY || this.type[below] === ELEM.STEAM || this.type[below] === ELEM.OIL)) {
        this.swapCells(i, below);
        this.events.waterMoved++;
        return;
      }

      const first = this.randBool() ? -1 : 1;
      for (const dx of [first, -first]) {
        const nx = x + dx;
        if (nx < 0 || nx >= this.w) continue;
        const diag = this.idx(nx, y + 1);
        if (!this.updated[diag] && (this.type[diag] === ELEM.EMPTY || this.type[diag] === ELEM.STEAM)) {
          this.swapCells(i, diag);
          this.events.waterMoved++;
          return;
        }
      }
    }

    const dir = this.randBool() ? 1 : -1;
    for (const d of [dir, -dir]) {
      const nx = x + d;
      if (nx >= 0 && nx < this.w) {
        const ni = this.idx(nx, y);
        if (!this.updated[ni] && (this.type[ni] === ELEM.EMPTY || this.type[ni] === ELEM.STEAM)) {
          this.swapCells(i, ni);
          this.events.waterMoved++;
          return;
        }
      }
    }
  }

  stepFire(x, y, i) {
    // Decrement fuel life
    if (this.life[i] <= 1) {
      this.type[i] = ELEM.EMPTY;
      this.life[i] = 0;
      this.updated[i] = 1;
      return;
    }
    this.life[i]--;

    // Check orthogonal neighbors for ignition (WOOD / OIL) or boiling (WATER -> STEAM)
    const dirs = [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1]
    ];
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      if (!this.inBounds(nx, ny)) continue;
      const ni = this.idx(nx, ny);
      const nt = this.type[ni];

      if (nt === ELEM.WATER) {
        // Boil adjacent water + convert fire into rising steam
        this.type[ni] = ELEM.STEAM;
        this.life[ni] = 255;
        this.updated[ni] = 1;
        this.type[i] = ELEM.STEAM;
        this.life[i] = 255;
        this.updated[i] = 1;
        // Also flash-boil 1 neighboring water cell for crisp thermodynamic steam yield
        if (this.inBounds(nx, ny + 1) && this.type[this.idx(nx, ny + 1)] === ELEM.WATER && this.randChance(65)) {
          const b2 = this.idx(nx, ny + 1);
          this.type[b2] = ELEM.STEAM;
          this.life[b2] = 255;
          this.updated[b2] = 1;
        }
        this.events.reactions++;
        return;
      }

      if (nt === ELEM.OIL && this.randChance(48)) {
        this.type[ni] = ELEM.FIRE;
        this.life[ni] = 75 + (this.nextRand() % 35);
        this.updated[ni] = 1;
        this.events.reactions++;
      } else if (nt === ELEM.WOOD && this.randChance(18)) {
        this.type[ni] = ELEM.FIRE;
        this.life[ni] = 95 + (this.nextRand() % 45);
        this.updated[ni] = 1;
        this.events.reactions++;
      }
    }

    // Fresh dropped embers sink toward fuel/water; older flames flicker upward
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

  stepSteam(x, y, i) {
    // Very slow dissipation (~16s) so ceiling domes stay filled while vents disperse cleanly
    if ((this.tick & 3) === 0 && this.randChance(15)) {
      if (this.life[i] <= 1) {
        this.type[i] = ELEM.EMPTY;
        this.life[i] = 0;
        this.updated[i] = 1;
        return;
      }
      this.life[i]--;
    }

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

    // Gentle horizontal mist spread along ceilings
    const dx = this.randBool() ? 1 : -1;
    for (let dist = 1; dist <= 2; dist++) {
      const nx = x + dx * dist;
      if (nx < 0 || nx >= this.w) break;
      const side = this.idx(nx, y);
      if (this.type[side] !== ELEM.EMPTY) break;
      if (!this.updated[side]) {
        this.swapCells(i, side);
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
