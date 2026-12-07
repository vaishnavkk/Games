import { CrucibleSim, ELEM, ELEM_META, KEY_TO_ELEM, GRID_W, GRID_H } from './sim.js';
import { LEVELS } from './levels.js';
import { CrucibleRenderer } from './renderer.js';
import { isMuted, toggleMute, sfxFoley, sfxSensorLock, sfxLevelClear } from './audio.js';

const SOLVED_KEY = 'crucible:solved';
const STEP_MS = 1000 / 60;
const WIN_HOLD_TICKS = 30;
const BRUSH_SIZES = { S: 1, M: 3, L: 6 };

const SANDBOX_TOOLS = [
  { key: 'sand', elem: ELEM.SAND },
  { key: 'water', elem: ELEM.WATER },
  { key: 'oil', elem: ELEM.OIL },
  { key: 'fire', elem: ELEM.FIRE },
  { key: 'steam', elem: ELEM.STEAM },
  { key: 'acid', elem: ELEM.ACID },
  { key: 'wood', elem: ELEM.WOOD },
  { key: 'cracked', elem: ELEM.CRACKED },
  { key: 'wall', elem: ELEM.WALL },
  { key: 'empty', elem: ELEM.EMPTY }
];

const sim = new CrucibleSim(GRID_W, GRID_H, 1001);
const renderer = new CrucibleRenderer(GRID_W, GRID_H);

const canvas = document.getElementById('sim-canvas');
const ctx = canvas.getContext('2d', { alpha: false });
const stageEl = document.getElementById('stage-wrap');
const levelTriggerBtn = document.getElementById('level-trigger');
const levelPrevBtn = document.getElementById('prev-level-btn');
const levelNextBtn = document.getElementById('next-level-btn');
const sandboxBtn = document.getElementById('sandbox-btn');
const pauseBtn = document.getElementById('pause-btn');
const resetBtn = document.getElementById('reset-btn');
const muteBtn = document.getElementById('mute-btn');
const levelTitleEl = document.getElementById('level-title');
const levelHintEl = document.getElementById('level-hint');
const sensorStripEl = document.getElementById('sensor-strip');
const paletteEl = document.getElementById('element-palette');
const sandboxControlsEl = document.getElementById('sandbox-controls');
const clearGridBtn = document.getElementById('clear-grid-btn');
const clearBannerEl = document.getElementById('clear-banner');
const nextClearBtn = document.getElementById('next-clear-btn');
const replayClearBtn = document.getElementById('replay-clear-btn');
const levelModalEl = document.getElementById('level-modal');
const levelGridEl = document.getElementById('level-grid');
const closeModalBtn = document.getElementById('close-modal-btn');

const state = {
  mode: 'puzzle', // 'puzzle' | 'sandbox'
  levelIndex: 0,
  paused: false,
  cleared: false,
  holdTicks: 0,
  budgets: {},
  activeTool: ELEM.SAND,
  brushKey: 'M',
  brushRadius: 3,
  sandboxSizeKey: 'M',
  solvedSet: loadSolved(),
  sensorLocked: [],
  sensorPulseUntil: [],
  sensorInitialWrong: [],
  sensorMetrics: [],
  pointerDown: false,
  activePointerId: null,
  lastCell: null,
  hoverCell: null,
  hoverBlocked: false,
  pourTickCounter: 0,
  boardTransform: null,
  cssWidth: 600,
  cssHeight: 450,
  dpr: 1
};

function loadSolved() {
  try {
    const raw = localStorage.getItem(SOLVED_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr) : new Set();
  } catch {
    return new Set();
  }
}

function saveSolved() {
  try {
    localStorage.setItem(SOLVED_KEY, JSON.stringify([...state.solvedSet].sort((a, b) => a - b)));
  } catch {
    // ignore storage limits
  }
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function getCurrentLevel() {
  return LEVELS[state.levelIndex];
}

function getActivePuzzleBrushRadius(elemType) {
  if (elemType === ELEM.ACID) return 2;
  if (elemType === ELEM.FIRE) return 3;
  return 4;
}

function loadLevel(index) {
  state.mode = 'puzzle';
  state.levelIndex = Math.max(0, Math.min(LEVELS.length - 1, index));
  const lvl = getCurrentLevel();

  sim.clear(1000 + lvl.id);
  lvl.build(sim);

  state.budgets = { ...lvl.budgets };
  state.cleared = false;
  state.holdTicks = 0;
  state.paused = false;
  state.sensorLocked = lvl.sensors.map(() => false);
  state.sensorPulseUntil = lvl.sensors.map(() => 0);
  state.sensorInitialWrong = lvl.sensors.map((s) => inspectSensorWrong(s).wrongCount);

  const firstKey = Object.keys(state.budgets)[0] || 'sand';
  state.activeTool = KEY_TO_ELEM[firstKey] ?? ELEM.SAND;
  state.brushRadius = getActivePuzzleBrushRadius(state.activeTool);

  clearBannerEl.hidden = true;
  sandboxControlsEl.hidden = true;
  sandboxBtn.classList.remove('active');
  sandboxBtn.setAttribute('aria-pressed', 'false');

  updateSensorMetrics();
  renderPalette();
  updateHeader();
  updatePauseUI();
}

function enterSandbox() {
  state.mode = 'sandbox';
  state.cleared = false;
  state.holdTicks = 0;
  state.paused = false;
  state.budgets = null;
  state.sensorLocked = [];
  state.sensorPulseUntil = [];
  state.sensorInitialWrong = [];
  state.sensorMetrics = [];
  state.activeTool = ELEM.SAND;
  state.brushRadius = BRUSH_SIZES[state.sandboxSizeKey];

  sim.clear(Date.now() & 0xfffffff);
  // Seed a clean open-border sandbox tray with floor wall
  sim.fillRect(0, GRID_H - 3, GRID_W, 3, ELEM.WALL);

  clearBannerEl.hidden = true;
  sandboxControlsEl.hidden = false;
  sandboxBtn.classList.add('active');
  sandboxBtn.setAttribute('aria-pressed', 'true');

  renderPalette();
  updateHeader();
  updatePauseUI();
}

function updateHeader() {
  if (state.mode === 'sandbox') {
    levelTriggerBtn.textContent = 'SANDBOX';
    levelTitleEl.textContent = 'SANDBOX LAB';
    levelHintEl.textContent = 'Freeform crucible — unlimited elements, adjustable brush, live reactions.';
    levelPrevBtn.disabled = true;
    levelNextBtn.disabled = true;
  } else {
    const lvl = getCurrentLevel();
    levelTriggerBtn.textContent = `LVL ${pad2(lvl.id)} / ${pad2(LEVELS.length)}`;
    levelTitleEl.textContent = lvl.name;
    levelHintEl.textContent = lvl.hint;
    levelPrevBtn.disabled = state.levelIndex === 0;
    levelNextBtn.disabled = state.levelIndex === LEVELS.length - 1;
  }
  renderSensorStrip();
}

function updateMuteUI() {
  const muted = isMuted();
  muteBtn.textContent = muted ? 'MUTED' : 'SOUND';
  muteBtn.classList.toggle('is-muted', muted);
  muteBtn.setAttribute('aria-pressed', String(muted));
}

function updatePauseUI() {
  pauseBtn.textContent = state.paused ? 'RESUME' : 'PAUSE';
  pauseBtn.classList.toggle('active', state.paused);
  pauseBtn.setAttribute('aria-pressed', String(state.paused));
}

function inspectSensorWrong(sensor) {
  const x0 = Math.max(0, Math.floor(sensor.x));
  const y0 = Math.max(0, Math.floor(sensor.y));
  const x1 = Math.min(sim.w, Math.floor(sensor.x + sensor.w));
  const y1 = Math.min(sim.h, Math.floor(sensor.y + sensor.h));

  let available = 0;
  let wrongCount = 0;
  const wrongCounts = new Map();
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const t = sim.type[sim.idx(x, y)];
      if (t === ELEM.WALL) continue;
      available++;
      if (t === ELEM.EMPTY || t === sensor.targetType) continue;
      // Steam inside non-steam sensors is transient mist; count solid/liquid/fire contaminants
      if (t === ELEM.STEAM) continue;
      wrongCount++;
      wrongCounts.set(t, (wrongCounts.get(t) || 0) + 1);
    }
  }
  let dominantElem = null;
  let maxC = 0;
  for (const [el, c] of wrongCounts.entries()) {
    if (c > maxC) {
      maxC = c;
      dominantElem = el;
    }
  }
  return { available, wrongCount, dominantElem };
}

function updateSensorMetrics() {
  if (state.mode !== 'puzzle') {
    state.sensorMetrics = [];
    return;
  }
  const lvl = getCurrentLevel();
  const now = performance.now();
  state.sensorMetrics = lvl.sensors.map((sensor, idx) => {
    const m = sim.measureSensor(sensor);
    if (m.satisfied && !state.sensorLocked[idx]) {
      state.sensorLocked[idx] = true;
      state.sensorPulseUntil[idx] = now + 480;
      sfxSensorLock(idx);
    } else if (!m.satisfied) {
      state.sensorLocked[idx] = false;
    }

    const wrongInfo = inspectSensorWrong(sensor);
    const baseline = state.sensorInitialWrong[idx] || 0;
    const extraWrong = wrongInfo.wrongCount - baseline;
    const hasContaminant =
      !m.satisfied && extraWrong > Math.max(8, wrongInfo.available * 0.06) && wrongInfo.dominantElem !== null;
    const contaminantName = hasContaminant ? (ELEM_META[wrongInfo.dominantElem]?.name || 'MIX') : '';
    const pulseRem = Math.max(0, (state.sensorPulseUntil[idx] || 0) - now);
    const lockPulse = pulseRem > 0 ? pulseRem / 480 : 0;

    return {
      sensor,
      metric: m,
      ratio: m.ratio,
      satisfied: m.satisfied,
      hasContaminant,
      contaminantName,
      lockPulse
    };
  });
}

function renderSensorStrip() {
  if (state.mode === 'sandbox') {
    sensorStripEl.innerHTML = '<span class="sensor-chip">FREEFORM · ∞ BUDGET</span>';
    return;
  }

  sensorStripEl.innerHTML = state.sensorMetrics
    .map(({ sensor, metric, hasContaminant, contaminantName }) => {
      const meta = ELEM_META[sensor.targetType];
      const pct = Math.min(100, Math.round(metric.ratio * 100));
      const cls = metric.satisfied
        ? 'sensor-chip is-locked'
        : hasContaminant
        ? 'sensor-chip is-warning'
        : 'sensor-chip';
      const warnSuffix = hasContaminant ? ` · !${contaminantName}` : '';
      return `<span class="${cls}"><i class="swatch" style="background:${meta.color}"></i>${meta.name} <b class="num">${pct}%${warnSuffix}</b></span>`;
    })
    .join('');
}

function updateSensorStripValues() {
  if (state.mode !== 'puzzle') return;
  const nums = sensorStripEl.querySelectorAll('.num');
  const chips = sensorStripEl.querySelectorAll('.sensor-chip');
  state.sensorMetrics.forEach(({ metric, hasContaminant, contaminantName }, idx) => {
    const warnSuffix = hasContaminant ? ` · !${contaminantName}` : '';
    if (nums[idx]) nums[idx].textContent = `${Math.min(100, Math.round(metric.ratio * 100))}%${warnSuffix}`;
    if (chips[idx]) {
      chips[idx].classList.toggle('is-locked', metric.satisfied);
      chips[idx].classList.toggle('is-warning', !metric.satisfied && Boolean(hasContaminant));
    }
  });
}

function renderPalette() {
  if (state.mode === 'sandbox') {
    paletteEl.innerHTML = SANDBOX_TOOLS.map((item) => {
      const meta = ELEM_META[item.elem];
      const active = state.activeTool === item.elem ? 'is-active' : '';
      return `
        <button type="button" class="tool-btn ${active}" data-elem="${item.elem}">
          <span class="swatch" style="background:${meta.color}"></span>
          <span class="tool-name">${meta.name}</span>
          <span class="tool-count">∞</span>
        </button>`;
    }).join('');
    return;
  }

  const entries = Object.entries(state.budgets);
  paletteEl.innerHTML = entries
    .map(([key, count], idx) => {
      const elem = KEY_TO_ELEM[key];
      const meta = ELEM_META[elem];
      const active = state.activeTool === elem ? 'is-active' : '';
      const empty = count <= 0 ? 'is-empty' : '';
      return `
        <button type="button" class="tool-btn ${active} ${empty}" data-elem="${elem}" data-key="${key}">
          <span class="swatch" style="background:${meta.color}"></span>
          <span class="tool-name">${meta.name}</span>
          <span class="tool-count" data-count-key="${key}">${count}</span>
          <span class="tool-hotkey">${idx + 1}</span>
        </button>`;
    })
    .join('');
}

function syncBudgetCounts() {
  if (state.mode !== 'puzzle') return;
  for (const [key, count] of Object.entries(state.budgets)) {
    const el = paletteEl.querySelector(`[data-count-key="${key}"]`);
    if (el) el.textContent = String(count);
    const btn = paletteEl.querySelector(`[data-key="${key}"]`);
    if (btn) btn.classList.toggle('is-empty', count <= 0);
  }
}

function selectTool(elemType) {
  state.activeTool = elemType;
  if (state.mode === 'puzzle') {
    state.brushRadius = getActivePuzzleBrushRadius(elemType);
  } else {
    state.brushRadius = BRUSH_SIZES[state.sandboxSizeKey];
  }
  const btns = paletteEl.querySelectorAll('.tool-btn');
  btns.forEach((btn) => {
    btn.classList.toggle('is-active', Number(btn.dataset.elem) === elemType);
  });
}

function getActiveBudgetKey() {
  if (state.mode !== 'puzzle') return null;
  const meta = ELEM_META[state.activeTool];
  return meta ? meta.key : null;
}

function isCellBlocked(cell) {
  if (!cell) return true;
  const gx = Math.round(cell.x);
  const gy = Math.round(cell.y);
  if (!sim.inBounds(gx, gy)) return true;
  if (state.activeTool === ELEM.EMPTY) return false;
  const cur = sim.type[sim.idx(gx, gy)];
  return cur === ELEM.WALL || cur === ELEM.CRACKED || cur === ELEM.WOOD;
}

function applyPaint(prevCell, cell) {
  if (isCellBlocked(cell)) return;
  const budgetObj = state.mode === 'puzzle' ? state.budgets : null;
  const budgetKey = getActiveBudgetKey();
  if (budgetObj && budgetKey && (budgetObj[budgetKey] || 0) <= 0) return;

  if (prevCell && !isCellBlocked(prevCell)) {
    sim.paintLine(
      prevCell.x,
      prevCell.y,
      cell.x,
      cell.y,
      state.brushRadius,
      state.activeTool,
      budgetObj,
      budgetKey
    );
  } else {
    sim.paintBrush(
      cell.x,
      cell.y,
      state.brushRadius,
      state.activeTool,
      budgetObj,
      budgetKey
    );
  }
  syncBudgetCounts();
}

function eventToGridCell(e) {
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  if (!state.boardTransform) {
    state.boardTransform = renderer.getBoardTransform(state.cssWidth, state.cssHeight);
  }
  return renderer.clientToGrid(px, py, state.boardTransform);
}

function handleResize() {
  const rect = stageEl.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = Math.max(200, Math.floor(rect.width));
  const cssH = Math.max(160, Math.floor(rect.height));

  state.cssWidth = cssW;
  state.cssHeight = cssH;
  state.dpr = dpr;

  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  canvas.style.width = `${cssW}px`;
  canvas.style.height = `${cssH}px`;

  state.boardTransform = renderer.getBoardTransform(cssW, cssH);
}

function renderLevelModal() {
  levelGridEl.innerHTML = LEVELS.map((lvl, idx) => {
    const isSolved = state.solvedSet.has(lvl.id);
    const isCurrent = state.mode === 'puzzle' && state.levelIndex === idx;
    return `
      <button type="button" class="lvl-card ${isCurrent ? 'is-current' : ''} ${isSolved ? 'is-solved' : ''}" data-lvl-idx="${idx}">
        <span class="lvl-num">${pad2(lvl.id)}</span>
        <span class="lvl-label">${lvl.name.replace(/^\d+\s·\s/, '')}</span>
      </button>`;
  }).join('');
}

function openModal() {
  renderLevelModal();
  levelModalEl.hidden = false;
}

function closeModal() {
  levelModalEl.hidden = true;
}

function checkWinCondition() {
  if (state.mode !== 'puzzle' || state.cleared) return;
  const allOk = state.sensorMetrics.length > 0 && state.sensorMetrics.every((m) => m.metric.satisfied);
  if (allOk) {
    state.holdTicks++;
    if (state.holdTicks >= WIN_HOLD_TICKS) {
      state.cleared = true;
      const lvl = getCurrentLevel();
      state.solvedSet.add(lvl.id);
      saveSolved();
      sfxLevelClear();
      nextClearBtn.hidden = state.levelIndex >= LEVELS.length - 1;
      clearBannerEl.hidden = false;
    }
  } else {
    state.holdTicks = 0;
  }
}

// Canvas pointer bindings
canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  canvas.setPointerCapture(e.pointerId);
  state.pointerDown = true;
  state.activePointerId = e.pointerId;
  state.pourTickCounter = 0;
  const cell = eventToGridCell(e);
  state.hoverCell = cell;
  state.hoverBlocked = isCellBlocked(cell);
  if (cell && !state.hoverBlocked) {
    applyPaint(null, cell);
    state.lastCell = cell;
  }
});

canvas.addEventListener('pointermove', (e) => {
  const cell = eventToGridCell(e);
  state.hoverCell = cell;
  state.hoverBlocked = isCellBlocked(cell);
  if (!state.pointerDown || e.pointerId !== state.activePointerId) return;
  if (cell && !state.hoverBlocked) {
    applyPaint(state.lastCell, cell);
    state.lastCell = cell;
  } else {
    state.lastCell = null;
  }
});

function releasePointer(e) {
  if (e.pointerId !== state.activePointerId) return;
  if (canvas.hasPointerCapture(e.pointerId)) {
    canvas.releasePointerCapture(e.pointerId);
  }
  state.pointerDown = false;
  state.activePointerId = null;
  state.lastCell = null;
}

canvas.addEventListener('pointerup', releasePointer);
canvas.addEventListener('pointercancel', releasePointer);
canvas.addEventListener('pointerleave', () => {
  if (!state.pointerDown) {
    state.hoverCell = null;
    state.hoverBlocked = false;
  }
});

// UI Buttons
paletteEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.tool-btn');
  if (!btn) return;
  selectTool(Number(btn.dataset.elem));
});

sandboxControlsEl.addEventListener('click', (e) => {
  const btn = e.target.closest('.size-btn');
  if (!btn) return;
  const sz = btn.dataset.size;
  if (!BRUSH_SIZES[sz]) return;
  state.sandboxSizeKey = sz;
  state.brushRadius = BRUSH_SIZES[sz];
  sandboxControlsEl.querySelectorAll('.size-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.size === sz);
  });
});

clearGridBtn.addEventListener('click', () => {
  if (state.mode !== 'sandbox') return;
  sim.clear(Date.now() & 0xfffffff);
  sim.fillRect(0, GRID_H - 3, GRID_W, 3, ELEM.WALL);
});

sandboxBtn.addEventListener('click', () => {
  if (state.mode === 'sandbox') {
    loadLevel(state.levelIndex);
  } else {
    enterSandbox();
  }
});

pauseBtn.addEventListener('click', () => {
  state.paused = !state.paused;
  updatePauseUI();
});

resetBtn.addEventListener('click', () => {
  if (state.mode === 'sandbox') {
    enterSandbox();
  } else {
    loadLevel(state.levelIndex);
  }
});

muteBtn.addEventListener('click', () => {
  toggleMute();
  updateMuteUI();
});

levelPrevBtn.addEventListener('click', () => {
  if (state.levelIndex > 0) loadLevel(state.levelIndex - 1);
});

levelNextBtn.addEventListener('click', () => {
  if (state.levelIndex < LEVELS.length - 1) loadLevel(state.levelIndex + 1);
});

levelTriggerBtn.addEventListener('click', () => {
  if (levelModalEl.hidden) openModal();
  else closeModal();
});

closeModalBtn.addEventListener('click', closeModal);
levelModalEl.addEventListener('click', (e) => {
  if (e.target === levelModalEl) closeModal();
  const card = e.target.closest('.lvl-card');
  if (!card) return;
  const idx = Number(card.dataset.lvlIdx);
  closeModal();
  loadLevel(idx);
});

nextClearBtn.addEventListener('click', () => {
  if (state.levelIndex < LEVELS.length - 1) loadLevel(state.levelIndex + 1);
});

replayClearBtn.addEventListener('click', () => {
  loadLevel(state.levelIndex);
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  if (e.code === 'Space') {
    e.preventDefault();
    state.paused = !state.paused;
    updatePauseUI();
  } else if (e.key === 'r' || e.key === 'R') {
    if (state.mode === 'sandbox') enterSandbox();
    else loadLevel(state.levelIndex);
  } else if (e.key === 'm' || e.key === 'M') {
    toggleMute();
    updateMuteUI();
  } else if (e.key === 'Escape' && !levelModalEl.hidden) {
    closeModal();
  } else if (e.key >= '1' && e.key <= '9') {
    const idx = Number(e.key) - 1;
    const btns = paletteEl.querySelectorAll('.tool-btn');
    if (btns[idx]) selectTool(Number(btns[idx].dataset.elem));
  }
});

// Fixed 60Hz simulation loop decoupled from variable display refresh rates
let lastFrameMs = performance.now();
let accumulatorMs = 0;

function frame(now) {
  const rawDt = now - lastFrameMs;
  lastFrameMs = now;
  const clampedDt = Math.min(rawDt, 50);

  if (!state.paused) {
    accumulatorMs += clampedDt;
    while (accumulatorMs >= STEP_MS) {
      // Smooth continuous pour tied strictly to fixed 60Hz simulation ticks while pointer held
      if (state.pointerDown && state.hoverCell) {
        state.hoverBlocked = isCellBlocked(state.hoverCell);
        if (!state.hoverBlocked && (state.pourTickCounter % 2) === 0) {
          applyPaint(null, state.hoverCell);
        }
        state.pourTickCounter++;
      }

      sim.step();
      accumulatorMs -= STEP_MS;

      if (state.mode === 'puzzle') {
        updateSensorMetrics();
        checkWinCondition();
      }
      if ((sim.tick & 3) === 0) {
        sfxFoley(sim.events);
      }
    }
    if (state.mode === 'puzzle') {
      updateSensorStripValues();
    }
  }

  renderer.render(ctx, sim, {
    cssWidth: state.cssWidth,
    cssHeight: state.cssHeight,
    dpr: state.dpr,
    sensorMetrics: state.sensorMetrics,
    hoverCell: state.hoverCell,
    hoverBlocked: state.hoverBlocked,
    brushRadius: state.brushRadius,
    activeTool: state.activeTool,
    paused: state.paused
  });

  requestAnimationFrame(frame);
}

// Init
window.addEventListener('resize', handleResize);
handleResize();
updateMuteUI();
loadLevel(0);

// Expose read-only diagnostics on window for automated QA without altering gameplay
window.__CRUCIBLE__ = {
  sim,
  state,
  step: () => sim.step()
};

requestAnimationFrame(frame);
