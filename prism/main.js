import { LEVELS, TIERS } from './levels.js';
import {
  COLOR_G,
  COLOR_R,
  COLOR_W,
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
import {
  createEmptySandboxLevel,
  cycleMask,
  decodeCustomLevel,
  EMITTER_MASKS,
  encodeCustomLevel,
  FILTER_MASKS,
  RECEIVER_MASKS
} from './sandbox.js';

const STORAGE_SOLVED = 'prism:solved';
const HOLD_DURATION_MS = 400;

const canvas = document.getElementById('prism-canvas');
const stageEl = document.getElementById('board-stage');
const ctx = canvas.getContext('2d');

const campaignNavEl = document.getElementById('campaign-nav');
const btnLevelModal = document.getElementById('btn-level-modal');
const levelModalEl = document.getElementById('level-modal');
const modalBackdropEl = document.getElementById('modal-backdrop');
const btnCloseModal = document.getElementById('btn-close-modal');
const modalSolvedSummaryEl = document.getElementById('modal-solved-summary');
const tierGridListEl = document.getElementById('tier-grid-list');

const levelTitleEl = document.getElementById('level-title');
const levelHintEl = document.getElementById('level-hint');
const solvedCountEl = document.getElementById('solved-count');
const customBadgeEl = document.getElementById('custom-badge');
const receiverBadgesEl = document.getElementById('receiver-badges');
const selectedInfoEl = document.getElementById('selected-info');

const btnSandbox = document.getElementById('btn-sandbox');
const sandboxControlsEl = document.getElementById('sandbox-controls');
const btnTestMode = document.getElementById('btn-test-mode');
const btnShareLink = document.getElementById('btn-share-link');
const btnClearGrid = document.getElementById('btn-clear-grid');
const btnReturnCampaign = document.getElementById('btn-return-campaign');
const sandboxBarEl = document.getElementById('sandbox-bar');
const toolButtons = Array.from(document.querySelectorAll('.tool-btn'));

const btnReset = document.getElementById('btn-reset');
const btnAngles = document.getElementById('btn-angles');
const btnMute = document.getElementById('btn-mute');
const btnRotLeft = document.getElementById('btn-rot-left');
const btnRotRight = document.getElementById('btn-rot-right');
const btnCycleColor = document.getElementById('btn-cycle-color');
const btnDeleteSelected = document.getElementById('btn-delete-selected');
const btnPrev = document.getElementById('btn-prev');
const btnNext = document.getElementById('btn-next');

const toastBannerEl = document.getElementById('toast-banner');
const winBannerEl = document.getElementById('win-banner');
const winSubEl = document.getElementById('win-sub');
const btnNextLevel = document.getElementById('btn-next-level');

let solvedSet = loadSolvedSet();
let currentLevelIndex = 0;
let appMode = 'campaign'; // 'campaign' | 'sandbox-edit' | 'sandbox-test' | 'custom'
let levelState = null;
let sandboxDraft = createEmptySandboxLevel();
let customSourceTemplate = null;
let sandboxCounter = 1;

let activeTool = 'mirror';
const toolMasks = {
  emitter: COLOR_W,
  receiver: COLOR_R,
  filter: COLOR_G
};

let traceResult = null;
let selectedId = null;
let dragState = null;
let showAngles = false;
let holdStartMs = null;
let levelCleared = false;
let lastMatchedCount = 0;
let toastTimer = null;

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
    emitters: (template.emitters || []).map((e) => ({ ...e })),
    receivers: (template.receivers || []).map((r) => ({ ...r })),
    walls: (template.walls || []).map((w) => ({ ...w })),
    pieces: (template.pieces || []).map((p) => ({ ...p }))
  };
}

function showToast(message, warn = false) {
  if (toastTimer) clearTimeout(toastTimer);
  toastBannerEl.textContent = message;
  toastBannerEl.classList.toggle('warn', warn);
  toastBannerEl.classList.remove('hidden');
  toastTimer = setTimeout(() => {
    toastBannerEl.classList.add('hidden');
  }, 2400);
}

function clearCustomQueryParam() {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('custom')) {
      url.searchParams.delete('custom');
      window.history.replaceState(null, '', url.toString());
    }
  } catch {
    // ignore history errors
  }
}

function loadLevel(index) {
  appMode = 'campaign';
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

function loadCustomPuzzle(template) {
  appMode = 'custom';
  customSourceTemplate = cloneLevel(template);
  levelState = cloneLevel(template);
  selectedId = levelState.pieces[0] ? levelState.pieces[0].id : null;
  dragState = null;
  holdStartMs = null;
  levelCleared = false;
  lastMatchedCount = 0;
  winBannerEl.classList.add('hidden');
  retrace(false);
  syncChrome();
}

function enterSandboxEdit(preserveCurrent = true) {
  if (!preserveCurrent) {
    sandboxDraft = createEmptySandboxLevel();
  }
  appMode = 'sandbox-edit';
  levelState = cloneLevel(sandboxDraft);
  levelState.name = 'SANDBOX · EDIT BENCH';
  levelState.hint = 'Pick a tool below and click empty cells to build, drag to move, or test-play live.';
  selectedId = null;
  dragState = null;
  holdStartMs = null;
  levelCleared = false;
  lastMatchedCount = 0;
  winBannerEl.classList.add('hidden');
  retrace(false);
  syncChrome();
}

function enterSandboxTest() {
  sandboxDraft = cloneLevel(levelState);
  if ((levelState.emitters || []).length === 0 || (levelState.receivers || []).length === 0) {
    showToast('Place at least 1 Emitter & 1 Receiver to test.', true);
  }
  appMode = 'sandbox-test';
  levelState = cloneLevel(sandboxDraft);
  levelState.name = 'SANDBOX · TEST PLAY';
  levelState.hint = 'World elements locked. Drag and rotate player optics to satisfy every receiver.';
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

  if (!checkCurrentSolved()) {
    holdStartMs = null;
  }
  renderReceiverBadges();
}

function checkCurrentSolved() {
  if (appMode === 'sandbox-edit') return false;
  if (!levelState.receivers || levelState.receivers.length === 0) return false;
  return isLevelSolved(levelState, traceResult);
}

function renderReceiverBadges() {
  receiverBadgesEl.innerHTML = '';
  for (const rec of levelState.receivers) {
    const current = traceResult.receiverMasks.get(rec.id) || 0;
    const ok = current === rec.requiredMask;
    const chip = document.createElement('span');
    chip.className = `rec-chip${ok ? ' locked' : ''}`;
    const reqHex = MASK_HEX[rec.requiredMask] || '#e8e6df';
    chip.style.setProperty('--chip-color', reqHex);
    chip.innerHTML = `<span class="rec-dot"></span>${MASK_NAME[rec.requiredMask] || '?'}`;
    receiverBadgesEl.appendChild(chip);
  }
}

function syncChrome() {
  const isSandboxEdit = appMode === 'sandbox-edit';
  const isSandboxTest = appMode === 'sandbox-test';
  const isSandbox = isSandboxEdit || isSandboxTest;
  const isCustom = appMode === 'custom';

  levelTitleEl.textContent = levelState.name;
  levelHintEl.textContent = levelState.hint;

  solvedCountEl.textContent = `${solvedSet.size}/${LEVELS.length} SOLVED`;
  solvedCountEl.classList.toggle('hidden', isSandbox || isCustom);
  customBadgeEl.classList.toggle('hidden', !isCustom);

  campaignNavEl.classList.toggle('hidden', isSandbox || isCustom);
  btnSandbox.classList.toggle('hidden', isCustom);
  btnSandbox.classList.toggle('active', isSandbox);
  btnSandbox.setAttribute('aria-pressed', String(isSandbox));

  sandboxControlsEl.classList.toggle('hidden', !isSandbox);
  btnTestMode.textContent = isSandboxTest ? 'EDIT' : 'TEST';
  btnTestMode.classList.toggle('active', isSandboxTest);
  btnTestMode.setAttribute('aria-pressed', String(isSandboxTest));
  btnClearGrid.classList.toggle('hidden', !isSandboxEdit);
  btnReset.classList.toggle('hidden', isSandboxEdit);
  btnReturnCampaign.classList.toggle('hidden', !isCustom);

  sandboxBarEl.classList.toggle('hidden', !isSandboxEdit);
  syncToolPalette();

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

function syncToolPalette() {
  for (const btn of toolButtons) {
    const t = btn.dataset.tool;
    btn.classList.toggle('active', t === activeTool);
  }
  for (const key of ['emitter', 'receiver', 'filter']) {
    const dot = sandboxBarEl.querySelector(`[data-dot="${key}"]`);
    if (dot) {
      dot.style.setProperty('--dot-color', MASK_HEX[toolMasks[key]] || '#e8e6df');
    }
  }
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
        clearCustomQueryParam();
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

function findSelectedEntry() {
  if (!selectedId || !levelState) return null;
  const em = levelState.emitters.find((x) => x.id === selectedId);
  if (em) return { kind: 'emitter', list: levelState.emitters, item: em };
  const rec = levelState.receivers.find((x) => x.id === selectedId);
  if (rec) return { kind: 'receiver', list: levelState.receivers, item: rec };
  const wall = (levelState.walls || []).find((x) => x.id === selectedId);
  if (wall) return { kind: 'wall', list: levelState.walls, item: wall };
  const piece = levelState.pieces.find((x) => x.id === selectedId);
  if (piece) return { kind: 'piece', list: levelState.pieces, item: piece };
  return null;
}

function updateSelectionUi() {
  const found = findSelectedEntry();
  const isEdit = appMode === 'sandbox-edit';

  if (!found) {
    selectedInfoEl.textContent = isEdit ? 'TAP GRID TO PLACE OR SELECT' : 'SELECT AN ELEMENT';
    btnRotLeft.disabled = true;
    btnRotRight.disabled = true;
    btnCycleColor.classList.add('hidden');
    btnDeleteSelected.classList.add('hidden');
    return;
  }

  const { kind, item } = found;
  let kindLabel = kind.toUpperCase();
  let colorMask = null;

  if (kind === 'emitter') {
    colorMask = item.mask;
    kindLabel = `${MASK_NAME[item.mask] || ''} EMITTER`;
  } else if (kind === 'receiver') {
    colorMask = item.requiredMask;
    kindLabel = `${MASK_NAME[item.requiredMask] || ''} RECEIVER`;
  } else if (kind === 'piece') {
    kindLabel =
      item.type === 'filter'
        ? `${MASK_NAME[item.channelMask] || ''} FILTER`
        : item.type.toUpperCase();
    if (item.type === 'filter') colorMask = item.channelMask;
  }

  const canRotate =
    isEdit
      ? kind !== 'receiver'
      : kind === 'piece' && !!item.rotatable;

  const angleSuffix = kind === 'receiver' ? '' : ` · ${normalizeAngleDeg(item.angleDeg || 0)}°`;
  selectedInfoEl.textContent = `${kindLabel} · (${item.x}, ${item.y})${angleSuffix}`;
  btnRotLeft.disabled = !canRotate;
  btnRotRight.disabled = !canRotate;

  if (isEdit && colorMask !== null) {
    btnCycleColor.textContent = `COLOR: ${MASK_NAME[colorMask] || ''}`;
    btnCycleColor.classList.remove('hidden');
  } else {
    btnCycleColor.classList.add('hidden');
  }
  btnDeleteSelected.classList.toggle('hidden', !isEdit);
}

function rotateSelected(deltaDeg) {
  const found = findSelectedEntry();
  if (!found) return;
  const { kind, item } = found;
  const canRotate = appMode === 'sandbox-edit' ? kind !== 'receiver' : kind === 'piece' && item.rotatable;
  if (!canRotate) return;

  item.angleDeg = normalizeAngleDeg((item.angleDeg || 0) + deltaDeg);
  sfxRotate();
  holdStartMs = null;
  if (appMode === 'sandbox-edit') sandboxDraft = cloneLevel(levelState);
  retrace(true);
  updateSelectionUi();
}

function cycleSelectedColor() {
  if (appMode !== 'sandbox-edit') return;
  const found = findSelectedEntry();
  if (!found) return;
  const { kind, item } = found;

  if (kind === 'emitter') {
    item.mask = cycleMask(item.mask, EMITTER_MASKS);
    toolMasks.emitter = item.mask;
  } else if (kind === 'receiver') {
    item.requiredMask = cycleMask(item.requiredMask, RECEIVER_MASKS);
    toolMasks.receiver = item.requiredMask;
  } else if (kind === 'piece' && item.type === 'filter') {
    item.channelMask = cycleMask(item.channelMask, FILTER_MASKS);
    toolMasks.filter = item.channelMask;
  } else {
    return;
  }

  sfxRotate();
  sandboxDraft = cloneLevel(levelState);
  syncToolPalette();
  retrace(false);
  updateSelectionUi();
}

function deleteSelected() {
  if (appMode !== 'sandbox-edit') return;
  const found = findSelectedEntry();
  if (!found) return;
  const idx = found.list.findIndex((x) => x.id === selectedId);
  if (idx >= 0) {
    found.list.splice(idx, 1);
    selectedId = null;
    sfxRotate();
    sandboxDraft = cloneLevel(levelState);
    retrace(false);
    updateSelectionUi();
  }
}

function isCellOccupied(gx, gy, ignoreId) {
  for (const e of levelState.emitters) {
    if (e.id !== ignoreId && e.x === gx && e.y === gy) return true;
  }
  for (const r of levelState.receivers) {
    if (r.id !== ignoreId && r.x === gx && r.y === gy) return true;
  }
  for (const w of levelState.walls || []) {
    if (w.id !== ignoreId && w.x === gx && w.y === gy) return true;
  }
  for (const p of levelState.pieces) {
    if (p.id !== ignoreId && p.x === gx && p.y === gy) return true;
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

function findObjectAt(gx, gy, includeWorld) {
  const hitRadius = 0.62;
  const candidates = includeWorld
    ? [...levelState.pieces, ...levelState.emitters, ...levelState.receivers, ...(levelState.walls || [])]
    : [...levelState.pieces];

  let best = null;
  let bestDist = Infinity;
  for (const obj of candidates) {
    const d = Math.hypot(obj.x - gx, obj.y - gy);
    if (d <= hitRadius && d < bestDist) {
      bestDist = d;
      best = obj;
    }
  }
  return best;
}

function placeSandboxObjectAt(gx, gy) {
  if (gx < 1 || gx >= GRID_COLS || gy < 1 || gy >= GRID_ROWS) return null;
  if (isCellOccupied(gx, gy, null)) return null;

  const id = `sb_${sandboxCounter++}`;
  if (activeTool === 'emitter') {
    const obj = { id, x: gx, y: gy, angleDeg: 0, mask: toolMasks.emitter };
    levelState.emitters.push(obj);
    return obj;
  }
  if (activeTool === 'receiver') {
    const obj = { id, x: gx, y: gy, requiredMask: toolMasks.receiver };
    levelState.receivers.push(obj);
    return obj;
  }
  if (activeTool === 'wall') {
    const obj = { id, type: 'wall', x: gx, y: gy, angleDeg: 90 };
    levelState.walls.push(obj);
    return obj;
  }
  if (['mirror', 'prism', 'splitter', 'filter'].includes(activeTool)) {
    const obj = {
      id,
      type: activeTool,
      x: gx,
      y: gy,
      angleDeg: activeTool === 'prism' ? 0 : 45,
      rotatable: true,
      draggable: true
    };
    if (activeTool === 'filter') {
      obj.channelMask = toolMasks.filter;
    }
    levelState.pieces.push(obj);
    return obj;
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  if (levelCleared) return;
  const isEdit = appMode === 'sandbox-edit';
  const { px, py } = getCanvasPointerCoords(e);
  const tf = getBoardTransform(cssWidth, cssHeight);
  const g = pixelToGrid(px, py, tf);
  const hit = findObjectAt(g.x, g.y, isEdit);

  if (isEdit && activeTool === 'erase') {
    if (hit) {
      selectedId = hit.id;
      deleteSelected();
    } else {
      selectedId = null;
      updateSelectionUi();
    }
    return;
  }

  if (hit) {
    selectedId = hit.id;
    updateSelectionUi();
    const canDrag = isEdit || !!hit.draggable;
    if (canDrag) {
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
    return;
  }

  if (isEdit && activeTool !== 'select') {
    const snapX = Math.max(1, Math.min(GRID_COLS - 1, Math.round(g.x)));
    const snapY = Math.max(1, Math.min(GRID_ROWS - 1, Math.round(g.y)));
    const created = placeSandboxObjectAt(snapX, snapY);
    if (created) {
      selectedId = created.id;
      sandboxDraft = cloneLevel(levelState);
      sfxSnap();
      retrace(false);
      updateSelectionUi();
      canvas.setPointerCapture(e.pointerId);
      dragState = {
        pointerId: e.pointerId,
        pieceId: created.id,
        originX: created.x,
        originY: created.y,
        snapX: created.x,
        snapY: created.y,
        moved: false
      };
    }
    return;
  }

  selectedId = null;
  updateSelectionUi();
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragState || dragState.pointerId !== e.pointerId) return;
  const found =
    appMode === 'sandbox-edit'
      ? findSelectedEntry()?.item
      : levelState.pieces.find((p) => p.id === dragState.pieceId);
  if (!found || found.id !== dragState.pieceId) return;

  const { px, py } = getCanvasPointerCoords(e);
  const tf = getBoardTransform(cssWidth, cssHeight);
  const g = pixelToGrid(px, py, tf);
  const snapX = Math.max(1, Math.min(GRID_COLS - 1, Math.round(g.x)));
  const snapY = Math.max(1, Math.min(GRID_ROWS - 1, Math.round(g.y)));

  dragState.snapX = snapX;
  dragState.snapY = snapY;

  if ((snapX !== found.x || snapY !== found.y) && !isCellOccupied(snapX, snapY, found.id)) {
    found.x = snapX;
    found.y = snapY;
    dragState.moved = true;
    holdStartMs = null;
    if (appMode === 'sandbox-edit') sandboxDraft = cloneLevel(levelState);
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
  if ((e.key === 'Delete' || e.key === 'Backspace') && appMode === 'sandbox-edit') {
    e.preventDefault();
    deleteSelected();
  } else if (k === 'r' || k === 'e' || e.key === 'ArrowRight') {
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
    handleWinContinue();
  }
});

function toggleAngles() {
  showAngles = !showAngles;
  btnAngles.classList.toggle('active', showAngles);
  btnAngles.setAttribute('aria-pressed', String(showAngles));
}

function handleWinContinue() {
  if (appMode === 'sandbox-test') {
    enterSandboxEdit(true);
  } else if (appMode === 'custom') {
    clearCustomQueryParam();
    loadLevel(0);
  } else {
    loadLevel(currentLevelIndex + 1);
  }
}

async function handleShareLink() {
  const sourceLevel = appMode === 'sandbox-test' ? sandboxDraft : levelState;
  const totalCount =
    sourceLevel.emitters.length +
    sourceLevel.receivers.length +
    sourceLevel.walls.length +
    sourceLevel.pieces.length;
  if (totalCount === 0) {
    showToast('Place elements before sharing.', true);
    return;
  }

  const encoded = encodeCustomLevel(sourceLevel);
  const url = new URL(window.location.href);
  url.searchParams.set('custom', encoded);
  const shareUrl = url.toString();

  try {
    window.history.replaceState(null, '', shareUrl);
  } catch {
    // ignore URL update restrictions
  }

  let copied = false;
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
    }
  } catch {
    copied = false;
  }

  if (!copied) {
    try {
      const ta = document.createElement('textarea');
      ta.value = shareUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    } catch {
      // ignore fallback copy errors in locked contexts
    }
  }

  showToast('LINK COPIED');
}

for (const btn of toolButtons) {
  btn.addEventListener('click', () => {
    const tool = btn.dataset.tool;
    if (activeTool === tool && (tool === 'emitter' || tool === 'receiver' || tool === 'filter')) {
      const list = tool === 'emitter' ? EMITTER_MASKS : tool === 'receiver' ? RECEIVER_MASKS : FILTER_MASKS;
      toolMasks[tool] = cycleMask(toolMasks[tool], list);
      const found = findSelectedEntry();
      if (found) {
        if (tool === 'emitter' && found.kind === 'emitter') found.item.mask = toolMasks.emitter;
        if (tool === 'receiver' && found.kind === 'receiver') found.item.requiredMask = toolMasks.receiver;
        if (tool === 'filter' && found.kind === 'piece' && found.item.type === 'filter') {
          found.item.channelMask = toolMasks.filter;
        }
        sandboxDraft = cloneLevel(levelState);
        retrace(false);
        updateSelectionUi();
      }
      sfxRotate();
    } else {
      activeTool = tool;
    }
    syncToolPalette();
  });
}

btnSandbox.addEventListener('click', () => {
  if (appMode === 'sandbox-edit' || appMode === 'sandbox-test') {
    clearCustomQueryParam();
    loadLevel(currentLevelIndex);
  } else {
    clearCustomQueryParam();
    enterSandboxEdit(true);
  }
});

btnTestMode.addEventListener('click', () => {
  if (appMode === 'sandbox-test') {
    enterSandboxEdit(true);
  } else {
    enterSandboxTest();
  }
});

btnClearGrid.addEventListener('click', () => {
  enterSandboxEdit(false);
  showToast('GRID CLEARED');
});

btnShareLink.addEventListener('click', handleShareLink);

btnReturnCampaign.addEventListener('click', () => {
  clearCustomQueryParam();
  loadLevel(0);
});

btnReset.addEventListener('click', () => {
  if (appMode === 'sandbox-test') {
    levelState = cloneLevel(sandboxDraft);
    levelState.name = 'SANDBOX · TEST PLAY';
    levelState.hint = 'World elements locked. Drag and rotate player optics to satisfy every receiver.';
    selectedId = levelState.pieces[0] ? levelState.pieces[0].id : null;
    dragState = null;
    holdStartMs = null;
    levelCleared = false;
    lastMatchedCount = 0;
    winBannerEl.classList.add('hidden');
    retrace(false);
    syncChrome();
  } else if (appMode === 'custom' && customSourceTemplate) {
    loadCustomPuzzle(customSourceTemplate);
  } else {
    loadLevel(currentLevelIndex);
  }
});

btnAngles.addEventListener('click', toggleAngles);
btnMute.addEventListener('click', () => {
  toggleMute();
  updateMuteUi();
});
btnRotLeft.addEventListener('click', (e) => rotateSelected(e.shiftKey ? -15 : -45));
btnRotRight.addEventListener('click', (e) => rotateSelected(e.shiftKey ? 15 : 45));
btnCycleColor.addEventListener('click', cycleSelectedColor);
btnDeleteSelected.addEventListener('click', deleteSelected);
btnPrev.addEventListener('click', () => loadLevel(currentLevelIndex - 1));
btnNext.addEventListener('click', () => loadLevel(currentLevelIndex + 1));
btnNextLevel.addEventListener('click', handleWinContinue);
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

  if (!levelCleared && checkCurrentSolved()) {
    if (holdStartMs === null) {
      holdStartMs = nowMs;
    }
    const elapsed = nowMs - holdStartMs;
    chargeRatio = Math.min(1, elapsed / HOLD_DURATION_MS);

    if (elapsed >= HOLD_DURATION_MS) {
      levelCleared = true;
      chargeRatio = 1;
      sfxLevelClear();

      if (appMode === 'campaign') {
        solvedSet.add(levelState.id);
        saveSolvedSet();
        syncChrome();
        const isFinal = currentLevelIndex === LEVELS.length - 1;
        winSubEl.textContent = isFinal
          ? `All ${LEVELS.length} optical puzzles solved cleanly.`
          : `${levelState.name} synchronized for 400ms.`;
        btnNextLevel.textContent = isFinal ? 'PLAY AGAIN FROM 01' : 'NEXT LEVEL →';
      } else if (appMode === 'sandbox-test') {
        winSubEl.textContent = 'Custom Sandbox puzzle verified cleanly for 400ms.';
        btnNextLevel.textContent = 'BACK TO EDIT';
      } else if (appMode === 'custom') {
        winSubEl.textContent = 'Shared custom puzzle solved cleanly for 400ms.';
        btnNextLevel.textContent = 'RETURN TO CAMPAIGN';
      }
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

// Startup: inspect ?custom=<encoded> query param safely
const params = new URLSearchParams(window.location.search);
if (params.has('custom')) {
  const parsed = decodeCustomLevel(params.get('custom'));
  if (parsed) {
    loadCustomPuzzle(parsed);
  } else {
    clearCustomQueryParam();
    loadLevel(0);
    showToast('Invalid custom puzzle link — loaded Level 1.', true);
  }
} else {
  loadLevel(0);
}

requestAnimationFrame(frame);
