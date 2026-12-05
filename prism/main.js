import { LEVELS, TIERS } from './levels.js';
import {
  isLevelSolved,
  MASK_HEX,
  MASK_NAME,
  normalizeAngleDeg,
  traceOptics
} from './optics.js';
import {
  getBoardTransform,
  GRID_COLS,
  GRID_ROWS,
  pixelToGrid,
  renderScene
} from './renderer.js';
import {
  isMuted,
  sfxLevelClear,
  sfxReceiverLock,
  sfxRotate,
  sfxSnap,
  toggleMute
} from './audio.js';

const STORAGE_SOLVED = 'prism:solved';
const HOLD_DURATION_MS = 400;

const canvas = document.getElementById('prism-canvas');
const stageEl = document.getElementById('board-stage');
const ctx = canvas.getContext('2d');

const btnLevelModal = document.getElementById('btn-level-modal');
const levelModalEl = document.getElementById('level-modal');
const modalBackdropEl = document.getElementById('modal-backdrop');
const btnCloseModal = document.getElementById('btn-close-modal');
const modalSolvedSummaryEl = document.getElementById('modal-solved-summary');
const tierGridListEl = document.getElementById('tier-grid-list');
const levelTitleEl = document.getElementById('level-title');
const levelHintEl = document.getElementById('level-hint');
const solvedCountEl = document.getElementById('solved-count');
const receiverBadgesEl = document.getElementById('receiver-badges');
const selectedInfoEl = document.getElementById('selected-info');

const btnReset = document.getElementById('btn-reset');
const btnAngles = document.getElementById('btn-angles');
const btnMute = document.getElementById('btn-mute');
const btnRotLeft = document.getElementById('btn-rot-left');
const btnRotRight = document.getElementById('btn-rot-right');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');

const winBannerEl = document.getElementById('win-banner');
const winSubEl = document.getElementById('win-sub');
const btnNextLevel = document.getElementById('btn-next-level');

let solvedSet = loadSolvedSet();
let currentLevelIndex = 0;
let levelState = null;
let traceResult = null;
let selectedId = null;
let dragState = null;
let showAngles = false;
let holdStartMs = null;
let levelCleared = false;
let lastMatchedCount = 0;

let cssWidth = 960;
let cssHeight = 640;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

function loadSolvedSet() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_SOLVED) || '[]');
    if (Array.isArray(raw)) return new Set(raw);
  } catch {
    // ignore corrupted storage
  }
  return new Set();
}

function saveSolvedSet() {
  try {
    localStorage.setItem(STORAGE_SOLVED, JSON.stringify([...solvedSet]));
  } catch {
    // ignore storage quota errors
  }
}

function cloneLevel(template) {
  return {
    ...template,
    emitters: template.emitters.map((e) => ({ ...e })),
    receivers: template.receivers.map((r) => ({ ...r })),
    walls: (template.walls || []).map((w) => ({ ...w })),
    pieces: template.pieces.map((p) => ({ ...p }))
  };
}

function loadLevel(index) {
  currentLevelIndex = (index + LEVELS.length) % LEVELS.length;
  levelState = cloneLevel(LEVELS[currentLevelIndex]);
  selectedId = levelState.pieces[0] ? levelState.pieces[0].id : null;
  dragState = null;
  holdStartMs = null;
  levelCleared = false;
  lastMatchedCount = 0;
  winBannerEl.classList.add('hidden');
  retrace(false);
  syncChrome();
}

function retrace(playLockAudio = true) {
  traceResult = traceOptics(levelState, GRID_COLS, GRID_ROWS);
  let matched = 0;
  for (const rec of levelState.receivers) {
    if ((traceResult.receiverMasks.get(rec.id) || 0) === rec.requiredMask) {
      matched++;
    }
  }
  if (playLockAudio && matched > lastMatchedCount) {
    sfxReceiverLock(matched - 1);
  }
  lastMatchedCount = matched;

  if (!isLevelSolved(levelState, traceResult)) {
    holdStartMs = null;
  }
  renderReceiverBadges();
}

function renderReceiverBadges() {
  receiverBadgesEl.innerHTML = '';
  for (const rec of levelState.receivers) {
    const current = traceResult.receiverMasks.get(rec.id) || 0;
    const ok = current === rec.requiredMask;
    const chip = document.createElement('span');
    chip.className = `rec-chip${ok ? ' locked' : ''}`;
    const reqHex = MASK_HEX[rec.requiredMask] || '#ffffff';
    chip.style.setProperty('--chip-color', reqHex);
    chip.innerHTML = `<span class="rec-dot"></span>${MASK_NAME[rec.requiredMask] || '?'}`;
    receiverBadgesEl.appendChild(chip);
  }
}

function syncChrome() {
  levelTitleEl.textContent = levelState.name;
  levelHintEl.textContent = levelState.hint;
  solvedCountEl.textContent = `${solvedSet.size}/${LEVELS.length} SOLVED`;
  const numStr = String(currentLevelIndex + 1).padStart(2, '0');
  const totStr = String(LEVELS.length).padStart(2, '0');
  btnLevelModal.textContent = `LVL ${numStr} / ${totStr}`;
  btnAngles.classList.toggle('active', showAngles);
  btnAngles.setAttribute('aria-pressed', String(showAngles));
  updateMuteUi();
  if (!levelModalEl.classList.contains('hidden')) {
    rebuildLevelModal();
  }
  updateSelectionUi();
}

function rebuildLevelModal() {
  modalSolvedSummaryEl.textContent = `${solvedSet.size} / ${LEVELS.length} SOLVED`;
  tierGridListEl.innerHTML = '';

  for (const tier of TIERS) {
    const tierLevels = LEVELS.filter((l) => l.tier === tier.id);
    const tierSolved = tierLevels.filter((l) => solvedSet.has(l.id)).length;

    const section = document.createElement('section');
    section.className = 'tier-section';

    const header = document.createElement('div');
    header.className = 'tier-header';
    header.innerHTML = `<span class="tier-name">${tier.name}</span><span class="tier-meta">${tier.range} · ${tierSolved}/${tierLevels.length}</span>`;
    section.appendChild(header);

    const grid = document.createElement('div');
    grid.className = 'tier-grid';

    for (const lvl of tierLevels) {
      const idx = LEVELS.findIndex((x) => x.id === lvl.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lvl-tile';
      if (solvedSet.has(lvl.id)) btn.classList.add('solved');
      if (idx === currentLevelIndex) {
        btn.classList.add('current');
        btn.setAttribute('aria-current', 'true');
      }
      btn.textContent = String(lvl.id).padStart(2, '0');
      btn.title = lvl.name;
      btn.addEventListener('click', () => {
        closeLevelModal();
        loadLevel(idx);
      });
      grid.appendChild(btn);
    }

    section.appendChild(grid);
    tierGridListEl.appendChild(section);
  }
}

function openLevelModal() {
  rebuildLevelModal();
  levelModalEl.classList.remove('hidden');
  btnLevelModal.setAttribute('aria-expanded', 'true');
}

function closeLevelModal() {
  levelModalEl.classList.add('hidden');
  btnLevelModal.setAttribute('aria-expanded', 'false');
}

function updateMuteUi() {
  const muted = isMuted();
  btnMute.textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
  btnMute.classList.toggle('muted', muted);
  btnMute.setAttribute('aria-pressed', String(!muted));
}

function updateSelectionUi() {
  const piece = levelState.pieces.find((p) => p.id === selectedId);
  if (!piece) {
    selectedInfoEl.textContent = 'SELECT AN ELEMENT';
    btnRotLeft.disabled = true;
    btnRotRight.disabled = true;
    return;
  }
  const kindLabel =
    piece.type === 'filter'
      ? `${MASK_NAME[piece.channelMask] || ''} FILTER`
      : piece.type.toUpperCase();
  selectedInfoEl.textContent = `${kindLabel} · (${piece.x}, ${piece.y}) · ${normalizeAngleDeg(piece.angleDeg)}°`;
  btnRotLeft.disabled = !piece.rotatable;
  btnRotRight.disabled = !piece.rotatable;
}

function rotateSelected(deltaDeg) {
  const piece = levelState.pieces.find((p) => p.id === selectedId);
  if (!piece || !piece.rotatable) return;
  piece.angleDeg = normalizeAngleDeg((piece.angleDeg || 0) + deltaDeg);
  sfxRotate();
  holdStartMs = null;
  retrace(true);
  updateSelectionUi();
}

function isCellOccupied(gx, gy, ignorePieceId) {
  for (const e of levelState.emitters) {
    if (e.x === gx && e.y === gy) return true;
  }
  for (const r of levelState.receivers) {
    if (r.x === gx && r.y === gy) return true;
  }
  for (const w of levelState.walls || []) {
    if (w.x === gx && w.y === gy) return true;
  }
  for (const p of levelState.pieces) {
    if (p.id !== ignorePieceId && p.x === gx && p.y === gy) return true;
  }
  return false;
}

function getCanvasPointerCoords(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    px: e.clientX - rect.left,
    py: e.clientY - rect.top
  };
}

function findPieceAt(gx, gy) {
  // Generous hit radius for effortless desktop & mobile touch interaction
  const hitRadius = 0.62;
  let best = null;
  let bestDist = Infinity;
  for (const piece of levelState.pieces) {
    const d = Math.hypot(piece.x - gx, piece.y - gy);
    if (d <= hitRadius && d < bestDist) {
      bestDist = d;
      best = piece;
    }
  }
  return best;
}

canvas.addEventListener('pointerdown', (e) => {
  if (levelCleared) return;
  const { px, py } = getCanvasPointerCoords(e);
  const tf = getBoardTransform(cssWidth, cssHeight);
  const g = pixelToGrid(px, py, tf);
  const hit = findPieceAt(g.x, g.y);

  if (hit) {
    selectedId = hit.id;
    updateSelectionUi();
    if (hit.draggable) {
      canvas.setPointerCapture(e.pointerId);
      dragState = {
        pointerId: e.pointerId,
        pieceId: hit.id,
        originX: hit.x,
        originY: hit.y,
        snapX: hit.x,
        snapY: hit.y,
        moved: false
      };
    }
  } else {
    selectedId = null;
    updateSelectionUi();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragState || dragState.pointerId !== e.pointerId) return;
  const piece = levelState.pieces.find((p) => p.id === dragState.pieceId);
  if (!piece) return;

  const { px, py } = getCanvasPointerCoords(e);
  const tf = getBoardTransform(cssWidth, cssHeight);
  const g = pixelToGrid(px, py, tf);
  const snapX = Math.max(1, Math.min(GRID_COLS - 1, Math.round(g.x)));
  const snapY = Math.max(1, Math.min(GRID_ROWS - 1, Math.round(g.y)));

  dragState.snapX = snapX;
  dragState.snapY = snapY;

  if ((snapX !== piece.x || snapY !== piece.y) && !isCellOccupied(snapX, snapY, piece.id)) {
    piece.x = snapX;
    piece.y = snapY;
    dragState.moved = true;
    holdStartMs = null;
    sfxSnap();
    retrace(true);
    updateSelectionUi();
  }
});

function finishDrag(e) {
  if (!dragState || dragState.pointerId !== e.pointerId) return;
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch {
    // ignore if capture already released
  }
  dragState = null;
}

canvas.addEventListener('pointerup', finishDrag);
canvas.addEventListener('pointercancel', finishDrag);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !levelModalEl.classList.contains('hidden')) {
    e.preventDefault();
    closeLevelModal();
    return;
  }
  if (!levelModalEl.classList.contains('hidden')) {
    return;
  }
  if (e.target && (e.target.tagName === 'SELECT' || e.target.tagName === 'INPUT')) {
    return;
  }
  const k = e.key.toLowerCase();
  if (k === 'r' || k === 'e' || e.key === 'ArrowRight') {
    e.preventDefault();
    rotateSelected(e.shiftKey ? 15 : 45);
  } else if (k === 'q' || e.key === 'ArrowLeft') {
    e.preventDefault();
    rotateSelected(e.shiftKey ? -15 : -45);
  } else if (k === 'a') {
    e.preventDefault();
    toggleAngles();
  } else if (k === 'm') {
    e.preventDefault();
    toggleMute();
    updateMuteUi();
  } else if (e.key === 'Enter' && levelCleared) {
    loadLevel(currentLevelIndex + 1);
  }
});

function toggleAngles() {
  showAngles = !showAngles;
  btnAngles.classList.toggle('active', showAngles);
  btnAngles.setAttribute('aria-pressed', String(showAngles));
}

btnReset.addEventListener('click', () => loadLevel(currentLevelIndex));
btnAngles.addEventListener('click', toggleAngles);
btnMute.addEventListener('click', () => {
  toggleMute();
  updateMuteUi();
});
btnRotLeft.addEventListener('click', (e) => rotateSelected(e.shiftKey ? -15 : -45));
btnRotRight.addEventListener('click', (e) => rotateSelected(e.shiftKey ? 15 : 45));
btnPrev.addEventListener('click', () => loadLevel(currentLevelIndex - 1));
btnNext.addEventListener('click', () => loadLevel(currentLevelIndex + 1));
btnNextLevel.addEventListener('click', () => loadLevel(currentLevelIndex + 1));
btnLevelModal.addEventListener('click', openLevelModal);
btnCloseModal.addEventListener('click', closeLevelModal);
modalBackdropEl.addEventListener('click', closeLevelModal);

function resizeCanvas() {
  const rect = stageEl.getBoundingClientRect();
  cssWidth = Math.max(280, Math.floor(rect.width));
  cssHeight = Math.max(220, Math.floor(rect.height));
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(cssWidth * dpr);
  canvas.height = Math.round(cssHeight * dpr);
  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
}

window.addEventListener('resize', resizeCanvas);

function frame(nowMs) {
  let chargeRatio = 0;

  if (!levelCleared && isLevelSolved(levelState, traceResult)) {
    if (holdStartMs === null) {
      holdStartMs = nowMs;
    }
    const elapsed = nowMs - holdStartMs;
    chargeRatio = Math.min(1, elapsed / HOLD_DURATION_MS);

    if (elapsed >= HOLD_DURATION_MS) {
      levelCleared = true;
      chargeRatio = 1;
      solvedSet.add(levelState.id);
      saveSolvedSet();
      sfxLevelClear();
      syncChrome();

      const isFinal = currentLevelIndex === LEVELS.length - 1;
      winSubEl.textContent = isFinal
        ? `All ${LEVELS.length} optical puzzles solved cleanly.`
        : `${levelState.name} synchronized for 400ms.`;
      btnNextLevel.textContent = isFinal ? 'PLAY AGAIN FROM 01' : 'NEXT LEVEL →';
      winBannerEl.classList.remove('hidden');
    }
  } else if (levelCleared) {
    chargeRatio = 1;
  }

  renderScene(
    ctx,
    {
      cssWidth,
      cssHeight,
      dpr,
      level: levelState,
      trace: traceResult,
      selectedId,
      dragState,
      showAngles,
      chargeRatio
    },
    nowMs
  );

  requestAnimationFrame(frame);
}

resizeCanvas();
loadLevel(0);
requestAnimationFrame(frame);
