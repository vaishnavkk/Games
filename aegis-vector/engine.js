import { solveLeadIntercept, computeThreatScore, computeCPA } from './ai.js';

export const CORE_RADIUS = 0.14;
export const SQUADRON_SIZE = 4;
export const INTERCEPTOR_SPEED = 0.34; // radar radii per sec
export const MAX_FUEL_SEC = 7.5;
export const REFUEL_COOLDOWN_SEC = 3.2;
export const TRAIL_MAX = 14;

export const CONTACT_TYPES = {
  fast: { label: 'FAST MOVER', speed: 0.165, points: 120, stealth: false, radius: 0.024 },
  bomber: { label: 'HEAVY BOMBER', speed: 0.088, points: 180, stealth: false, radius: 0.032 },
  stealth: { label: 'STEALTH DRONE', speed: 0.135, points: 240, stealth: true, radius: 0.021 },
  neutral: { label: 'CIVILIAN', speed: 0.115, points: -250, stealth: false, radius: 0.025, isNeutral: true }
};

export function loadBestScore() {
  try {
    const v = parseInt(localStorage.getItem('av:best_score') || '', 10);
    return Number.isFinite(v) && v >= 0 ? v : 0;
  } catch (_e) {
    return 0;
  }
}

export function saveBestScore(score) {
  try {
    localStorage.setItem('av:best_score', String(Math.floor(score)));
  } catch (_e) {
    // Ignore storage errors
  }
}

export function createGameState() {
  const squadron = Array.from({ length: SQUADRON_SIZE }, (_, idx) => ({
    id: `INT-${idx + 1}`,
    status: 'READY', // 'READY' | 'AIRBORNE' | 'REFUELING'
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    fuel: MAX_FUEL_SEC,
    maxFuel: MAX_FUEL_SEC,
    refuelTimer: 0,
    targetId: null,
    waypoint: null,
    returning: false,
    trail: []
  }));

  return {
    mode: 'title', // 'title' | 'playing' | 'gameover'
    paused: false,
    speed: 1,
    telemetry: true,
    sweepAngle: -Math.PI / 2,
    wave: 1,
    waveTimer: 0,
    spawnTimer: 0.8,
    contactsToSpawn: 6,
    nextContactSeq: 1,
    score: 0,
    bestScore: loadBestScore(),
    coreIntegrity: 3,
    maxIntegrity: 3,
    shotsFired: 0,
    hostilesDestroyed: 0,
    civiliansHit: 0,
    selectedContactId: null,
    shakeTimer: 0,
    shakeMag: 0,
    contacts: [],
    squadron,
    explosions: [],
    cpaWarnings: [],
    events: [] // drained by main.js for audio + tactical log
  };
}

export function startNewGame(state) {
  state.mode = 'playing';
  state.paused = false;
  state.wave = 1;
  state.waveTimer = 0;
  state.spawnTimer = 0.6;
  state.contactsToSpawn = 6;
  state.nextContactSeq = 1;
  state.score = 0;
  state.coreIntegrity = state.maxIntegrity;
  state.shotsFired = 0;
  state.hostilesDestroyed = 0;
  state.civiliansHit = 0;
  state.selectedContactId = null;
  state.shakeTimer = 0;
  state.shakeMag = 0;
  state.contacts = [];
  state.explosions = [];
  state.cpaWarnings = [];
  state.events = [{ kind: 'log', level: 'info', text: 'AEGIS VECTOR ONLINE — WAVE 1 INBOUND' }];

  for (const unit of state.squadron) {
    unit.status = 'READY';
    unit.x = 0;
    unit.y = 0;
    unit.vx = 0;
    unit.vy = 0;
    unit.fuel = MAX_FUEL_SEC;
    unit.refuelTimer = 0;
    unit.targetId = null;
    unit.waypoint = null;
    unit.returning = false;
    unit.trail = [];
  }
}

function spawnContact(state) {
  const angle = Math.random() * Math.PI * 2;
  const r = 1.02;
  const x = Math.cos(angle) * r;
  const y = Math.sin(angle) * r;

  // Decide type based on wave
  const roll = Math.random();
  let typeKey = 'fast';
  if (roll < 0.16) {
    typeKey = 'neutral';
  } else if (state.wave >= 3 && roll < 0.36) {
    typeKey = 'stealth';
  } else if (state.wave >= 2 && roll < 0.62) {
    typeKey = 'bomber';
  }

  const spec = CONTACT_TYPES[typeKey];
  const speedMult = 1 + Math.min(0.85, (state.wave - 1) * 0.08);
  const speed = spec.speed * speedMult;

  let vx = 0;
  let vy = 0;
  if (spec.isNeutral) {
    // Crosses airspace along a chord avoiding the core
    const chordAngle = angle + Math.PI + (Math.random() > 0.5 ? 0.55 : -0.55);
    vx = Math.cos(chordAngle) * speed;
    vy = Math.sin(chordAngle) * speed;
  } else {
    // Curves or heads toward inner core
    const aimOffset = typeKey === 'fast' ? (Math.random() - 0.5) * 0.28 : (Math.random() - 0.5) * 0.14;
    const toCenter = Math.atan2(-y, -x) + aimOffset;
    vx = Math.cos(toCenter) * speed;
    vy = Math.sin(toCenter) * speed;
  }

  const id = `${spec.isNeutral ? 'CIV' : 'BOG'}-${String(state.nextContactSeq++).padStart(2, '0')}`;
  const contact = {
    id,
    typeKey,
    label: spec.label,
    isNeutral: !!spec.isNeutral,
    stealth: !!spec.stealth,
    radius: spec.radius,
    points: spec.points,
    x,
    y,
    vx,
    vy,
    threat: 0,
    detectedAlpha: spec.stealth ? 0.25 : 1.0,
    trail: []
  };
  contact.threat = computeThreatScore(contact, CORE_RADIUS);
  state.contacts.push(contact);
}

export function launchInterceptor(state, targetId) {
  if (state.mode !== 'playing') return null;
  const target = state.contacts.find(c => c.id === targetId);
  if (!target) return null;

  const readyUnit = state.squadron.find(u => u.status === 'READY');
  if (!readyUnit) {
    state.events.push({ kind: 'log', level: 'warn', text: 'ALL INTERCEPTORS AIRBORNE / REFUELING' });
    return null;
  }

  readyUnit.status = 'AIRBORNE';
  readyUnit.x = 0;
  readyUnit.y = 0;
  readyUnit.fuel = MAX_FUEL_SEC;
  readyUnit.targetId = target.id;
  readyUnit.waypoint = null;
  readyUnit.returning = false;
  readyUnit.trail = [];
  state.shotsFired++;

  const lead = solveLeadIntercept(0, 0, INTERCEPTOR_SPEED, target.x, target.y, target.vx, target.vy);
  const ang = Math.atan2(lead.y, lead.x);
  readyUnit.vx = Math.cos(ang) * INTERCEPTOR_SPEED;
  readyUnit.vy = Math.sin(ang) * INTERCEPTOR_SPEED;

  state.events.push({ kind: 'sfx', name: 'launch' });
  state.events.push({ kind: 'log', level: 'info', text: `${readyUnit.id} SCRAMBLED -> ${target.id}` });
  return readyUnit;
}

export function setInterceptorWaypoint(state, unitId, wx, wy) {
  const unit = state.squadron.find(u => u.id === unitId && u.status === 'AIRBORNE');
  if (!unit) return false;
  const mag = Math.hypot(wx, wy);
  const clampedX = mag > 0.96 ? (wx / mag) * 0.96 : wx;
  const clampedY = mag > 0.96 ? (wy / mag) * 0.96 : wy;
  unit.waypoint = { x: clampedX, y: clampedY };
  unit.targetId = null;
  unit.returning = false;
  return true;
}

export function stepSimulation(state, dt) {
  if (state.mode !== 'playing' || state.paused) return;

  const effDt = dt * state.speed;

  // Sweep line rotation (~2.1 rad/s)
  const prevSweep = state.sweepAngle;
  state.sweepAngle = (state.sweepAngle + effDt * 2.1) % (Math.PI * 2);
  if (state.sweepAngle < prevSweep) {
    state.events.push({ kind: 'sfx', name: 'ping' });
  }

  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  }

  // Wave spawning
  if (state.contactsToSpawn > 0) {
    state.spawnTimer -= effDt;
    if (state.spawnTimer <= 0) {
      spawnContact(state);
      state.contactsToSpawn--;
      state.spawnTimer = Math.max(0.55, 1.85 - state.wave * 0.11);
    }
  } else if (state.contacts.length === 0) {
    state.waveTimer += effDt;
    if (state.waveTimer >= 1.8) {
      state.wave++;
      state.waveTimer = 0;
      state.contactsToSpawn = 5 + state.wave * 2;
      state.spawnTimer = 0.5;
      state.events.push({ kind: 'log', level: 'info', text: `WAVE ${state.wave} DETECTED — ${state.contactsToSpawn} CONTACTS` });
    }
  }

  // Update contacts
  for (let i = state.contacts.length - 1; i >= 0; i--) {
    const c = state.contacts[i];
    if (!c.isNeutral) {
      // Subtle steering correction toward core so grazing miss still curves inward
      const d = Math.hypot(c.x, c.y) || 1;
      const spd = Math.hypot(c.vx, c.vy);
      const desiredVx = (-c.x / d) * spd;
      const desiredVy = (-c.y / d) * spd;
      c.vx += (desiredVx - c.vx) * Math.min(1, effDt * 0.45);
      c.vy += (desiredVy - c.vy) * Math.min(1, effDt * 0.45);
    }

    c.x += c.vx * effDt;
    c.y += c.vy * effDt;
    c.threat = computeThreatScore(c, CORE_RADIUS);

    // Stealth shimmer on sweep pass
    if (c.stealth) {
      const cAng = (Math.atan2(c.y, c.x) + Math.PI * 2) % (Math.PI * 2);
      const diff = Math.abs(cAng - state.sweepAngle);
      if (diff < 0.25 || diff > Math.PI * 2 - 0.25) {
        c.detectedAlpha = 1.0;
      } else {
        c.detectedAlpha = Math.max(0.2, c.detectedAlpha - effDt * 0.45);
      }
    }

    if (c.trail.length === 0 || Math.hypot(c.x - c.trail[0].x, c.y - c.trail[0].y) > 0.025) {
      c.trail.unshift({ x: c.x, y: c.y });
      if (c.trail.length > TRAIL_MAX) c.trail.pop();
    }

    const r = Math.hypot(c.x, c.y);

    // Neutral exited radar perimeter
    if (c.isNeutral && r > 1.12) {
      state.contacts.splice(i, 1);
      if (state.selectedContactId === c.id) state.selectedContactId = null;
      continue;
    }

    // Hostile breached inner core
    if (!c.isNeutral && r <= CORE_RADIUS) {
      state.contacts.splice(i, 1);
      if (state.selectedContactId === c.id) state.selectedContactId = null;
      state.coreIntegrity = Math.max(0, state.coreIntegrity - 1);
      state.shakeTimer = 0.35;
      state.shakeMag = 9;
      state.explosions.push({ x: c.x, y: c.y, life: 0.45, maxLife: 0.45, color: '#ff3b5c', maxR: 0.14 });
      state.events.push({ kind: 'sfx', name: 'alarm' });
      state.events.push({ kind: 'log', level: 'danger', text: `CORE BREACH BY ${c.id}! INTEGRITY ${state.coreIntegrity}/${state.maxIntegrity}` });

      if (state.coreIntegrity <= 0) {
        state.mode = 'gameover';
        if (state.score > state.bestScore) {
          state.bestScore = state.score;
          saveBestScore(state.bestScore);
        }
        state.events.push({ kind: 'log', level: 'danger', text: 'AIRBASE OVERRUN — MISSION FAILED' });
        return;
      }
    }
  }

  // Update Squadron Interceptors
  for (const unit of state.squadron) {
    if (unit.status === 'REFUELING') {
      unit.refuelTimer -= effDt;
      if (unit.refuelTimer <= 0) {
        unit.status = 'READY';
        unit.fuel = MAX_FUEL_SEC;
        unit.refuelTimer = 0;
        state.events.push({ kind: 'log', level: 'info', text: `${unit.id} REFUELED & READY` });
      }
      continue;
    }

    if (unit.status !== 'AIRBORNE') continue;

    unit.fuel = Math.max(0, unit.fuel - effDt);
    if (unit.fuel <= 0) {
      unit.returning = true;
      unit.targetId = null;
      unit.waypoint = null;
    }

    let aimX = 0;
    let aimY = 0;
    let hasAim = false;

    if (unit.returning) {
      aimX = 0;
      aimY = 0;
      hasAim = true;
    } else if (unit.waypoint) {
      aimX = unit.waypoint.x;
      aimY = unit.waypoint.y;
      hasAim = true;
      if (Math.hypot(aimX - unit.x, aimY - unit.y) < 0.04) {
        unit.waypoint = null;
        // Re-acquire closest hostile automatically if fuel remains
        const nearest = findNearestHostile(state, unit.x, unit.y);
        if (nearest) unit.targetId = nearest.id;
        else unit.returning = true;
      }
    } else if (unit.targetId) {
      const target = state.contacts.find(c => c.id === unit.targetId);
      if (target) {
        const lead = solveLeadIntercept(unit.x, unit.y, INTERCEPTOR_SPEED, target.x, target.y, target.vx, target.vy);
        aimX = lead.x;
        aimY = lead.y;
        hasAim = true;
      } else {
        unit.returning = true;
      }
    } else {
      unit.returning = true;
    }

    if (hasAim) {
      const dx = aimX - unit.x;
      const dy = aimY - unit.y;
      const d = Math.hypot(dx, dy) || 1;
      unit.vx = (dx / d) * INTERCEPTOR_SPEED;
      unit.vy = (dy / d) * INTERCEPTOR_SPEED;
    }

    unit.x += unit.vx * effDt;
    unit.y += unit.vy * effDt;

    if (unit.trail.length === 0 || Math.hypot(unit.x - unit.trail[0].x, unit.y - unit.trail[0].y) > 0.02) {
      unit.trail.unshift({ x: unit.x, y: unit.y });
      if (unit.trail.length > 10) unit.trail.pop();
    }

    // Returned to base
    if (unit.returning && Math.hypot(unit.x, unit.y) <= CORE_RADIUS * 0.75) {
      unit.status = 'REFUELING';
      unit.refuelTimer = REFUEL_COOLDOWN_SEC;
      unit.x = 0;
      unit.y = 0;
      unit.vx = 0;
      unit.vy = 0;
      unit.trail = [];
      continue;
    }

    // Check collision with contacts
    for (let i = state.contacts.length - 1; i >= 0; i--) {
      const c = state.contacts[i];
      const hitDist = c.radius + 0.025;
      if (Math.hypot(unit.x - c.x, unit.y - c.y) <= hitDist) {
        state.contacts.splice(i, 1);
        if (state.selectedContactId === c.id) state.selectedContactId = null;

        if (c.isNeutral) {
          state.civiliansHit++;
          state.score = Math.max(0, state.score + c.points);
          state.explosions.push({ x: c.x, y: c.y, life: 0.4, maxLife: 0.4, color: '#ffb800', maxR: 0.11 });
          state.events.push({ kind: 'sfx', name: 'civilian' });
          state.events.push({ kind: 'log', level: 'warn', text: `CIVILIAN ${c.id} STRUCK! ${c.points} PTS` });
        } else {
          state.hostilesDestroyed++;
          state.score += c.points;
          if (state.score > state.bestScore) {
            state.bestScore = state.score;
            saveBestScore(state.bestScore);
          }
          state.explosions.push({ x: c.x, y: c.y, life: 0.36, maxLife: 0.36, color: '#00ff9d', maxR: 0.1 });
          state.events.push({ kind: 'sfx', name: 'intercept' });
          state.events.push({ kind: 'log', level: 'ok', text: `${unit.id} INTERCEPTED ${c.id} (+${c.points})` });
        }

        // Interceptor returns to base to refuel
        unit.status = 'REFUELING';
        unit.refuelTimer = REFUEL_COOLDOWN_SEC;
        unit.targetId = null;
        unit.waypoint = null;
        unit.x = 0;
        unit.y = 0;
        unit.vx = 0;
        unit.vy = 0;
        unit.trail = [];
        break;
      }
    }
  }

  // Update CPA warnings between airborne interceptors and neutral aircraft
  state.cpaWarnings = [];
  for (const unit of state.squadron) {
    if (unit.status !== 'AIRBORNE') continue;
    for (const c of state.contacts) {
      if (!c.isNeutral) continue;
      const cpa = computeCPA(unit, c, 0.11, 4.5);
      if (cpa.warning) {
        state.cpaWarnings.push({ unitId: unit.id, neutralId: c.id, ...cpa });
      }
    }
  }

  // Update explosions
  for (let i = state.explosions.length - 1; i >= 0; i--) {
    state.explosions[i].life -= dt;
    if (state.explosions[i].life <= 0) state.explosions.splice(i, 1);
  }
}

function findNearestHostile(state, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const c of state.contacts) {
    if (c.isNeutral) continue;
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}
