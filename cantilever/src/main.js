import { LEVELS } from './levels.js';
import { PhysicsWorld, PX_PER_M, MAX_MEMBER_LEN } from './physics.js';
import { BlueprintRenderer } from './renderer.js';
import { FoleyAudio } from './audio.js';

const canvas = document.getElementById('blueprint');
const world = new PhysicsWorld();
const renderer = new BlueprintRenderer(canvas);
const audio = new FoleyAudio();

const els = {
  levelName: document.getElementById('level-name'),
  levelBrief: document.getElementById('level-brief'),
  budget: document.getElementById('val-budget'),
  stress: document.getElementById('val-stress'),
  load: document.getElementById('val-load'),
  stamp: document.getElementById('status-stamp'),
  stampTitle: document.getElementById('stamp-title'),
  stampSub: document.getElementById('stamp-sub'),
  btnNextStamp: document.getElementById('btn-stamp-next'),
  btnRetryStamp: document.getElementById('btn-stamp-retry'),
  btnSim: document.getElementById('btn-sim'),
  btnUndo: document.getElementById('btn-undo'),
  btnClear: document.getElementById('btn-clear'),
  btnMute: document.getElementById('btn-mute'),
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  toolBtns: [...document.querySelectorAll('.tool-btn')],
  sbPanel: document.getElementById('sandbox-panel'),
  sbLoad: document.getElementById('sb-load'),
  sbLoadVal: document.getElementById('sb-load-val'),
  sbWind: document.getElementById('sb-wind'),
  sbWindVal: document.getElementById('sb-wind-val')
};

let levelIdx = 0;
let undoStack = [];
const levelCache = new Map();

const ui = {
  tool: 'deck',
  cursor: null,
  dragStart: null,
  dragEnd: null,
  hoverNodeId: null,
  hoverMemberId: null
};

world.onSnap = () => audio.playSnap();
world.onCreak = (intensity) => audio.playCreak(intensity);
world.onFinish = (result, reason) => {
  if (result === 'pass') {
    const overBudget = world.getBudgetUsed() > currentLevel().budget;
    audio.playSuccess();
    els.stamp.className = 'stamp pass';
    els.stampTitle.textContent = overBudget ? 'PASS (OVER BUDGET)' : 'BLUEPRINT CERTIFIED';
    els.stampSub.textContent = `PEAK STRESS ${Math.round(world.peakStress * 100)}% // COST $${world.getBudgetUsed()}`;
    els.btnNextStamp.style.display = levelIdx < LEVELS.length - 1 ? 'inline-block' : 'none';
  } else {
    els.stamp.className = 'stamp fail';
    els.stampTitle.textContent = 'FAILURE';
    els.stampSub.textContent = `${reason} // PEAK STRESS ${Math.round(world.peakStress * 100)}%`;
    els.btnNextStamp.style.display = 'none';
  }
};

function currentLevel() {
  return LEVELS[levelIdx];
}

function loadLevel(idx) {
  if (world.running) world.stop();
  if (world.members.length > 0) {
    levelCache.set(currentLevel().id, world.snapshot());
  }
  levelIdx = (idx + LEVELS.length) % LEVELS.length;
  const lvl = currentLevel();
  const cached = levelCache.get(lvl.id);

  world.loadLevel(lvl, cached?.nodes, cached?.members);
  undoStack = [];
  ui.dragStart = null;
  ui.dragEnd = null;

  els.levelName.textContent = lvl.name;
  els.levelBrief.textContent = lvl.brief;
  els.stamp.className = 'stamp hidden';
  els.sbPanel.classList.toggle('hidden', !lvl.sandbox);

  if (lvl.sandbox) {
    els.sbLoad.value = lvl.cartMass;
    els.sbLoadVal.textContent = `${lvl.cartMass.toFixed(1)} T`;
    els.sbWind.value = 0;
    els.sbWindVal.textContent = '0';
  }

  updateHUD();
}

function pushUndo() {
  undoStack.push(world.snapshot());
  if (undoStack.length > 40) undoStack.shift();
}

function setTool(tool) {
  ui.tool = tool;
  els.toolBtns.forEach(b => b.classList.toggle('active', b.dataset.tool === tool));
}

function toggleSim() {
  if (world.running) {
    world.stop();
    els.stamp.className = 'stamp hidden';
  } else {
    els.stamp.className = 'stamp hidden';
    world.start();
  }
  updateHUD();
}

function snapPoint(pt) {
  const existing = world.findNodeAt(pt.x, pt.y, 18);
  if (existing) return { x: existing.bx, y: existing.by };
  return {
    x: Math.max(40, Math.min(960, Math.round(pt.x / PX_PER_M) * PX_PER_M)),
    y: Math.max(40, Math.min(560, Math.round(pt.y / PX_PER_M) * PX_PER_M))
  };
}

function clampToMaxLen(start, target) {
  const dx = target.x - start.x;
  const dy = target.y - start.y;
  const d = Math.hypot(dx, dy);
  if (d <= MAX_MEMBER_LEN) return target;
  const ratio = MAX_MEMBER_LEN / d;
  const cx = start.x + dx * ratio;
  const cy = start.y + dy * ratio;
  const base = snapPoint({ x: cx, y: cy });
  if (Math.hypot(base.x - start.x, base.y - start.y) <= MAX_MEMBER_LEN) return base;

  // Search neighboring grid cells so snapped endpoint never overshoots MAX_MEMBER_LEN
  const gx = Math.round(cx / PX_PER_M) * PX_PER_M;
  const gy = Math.round(cy / PX_PER_M) * PX_PER_M;
  let best = base;
  let bestDist = Infinity;
  for (let ox = -PX_PER_M; ox <= PX_PER_M; ox += PX_PER_M) {
    for (let oy = -PX_PER_M; oy <= PX_PER_M; oy += PX_PER_M) {
      const px = Math.max(40, Math.min(960, gx + ox));
      const py = Math.max(40, Math.min(560, gy + oy));
      const len = Math.hypot(px - start.x, py - start.y);
      if (len >= 20 && len <= MAX_MEMBER_LEN) {
        const err = Math.hypot(px - cx, py - cy);
        if (err < bestDist) {
          bestDist = err;
          best = { x: px, y: py };
        }
      }
    }
  }
  return bestDist < Infinity ? best : snapPoint({ x: start.x + dx * (ratio * 0.85), y: start.y + dy * (ratio * 0.85) });
}

function findMemberAt(pt, threshold = 11) {
  const nodeMap = new Map();
  for (const n of world.nodes) nodeMap.set(n.id, n);
  let best = null;
  let bestD = threshold;

  for (const m of world.members) {
    const a = nodeMap.get(m.aId);
    const b = nodeMap.get(m.bId);
    if (!a || !b) continue;
    const abx = b.bx - a.bx;
    const aby = b.by - a.by;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1) continue;
    const t = Math.max(0, Math.min(1, ((pt.x - a.bx) * abx + (pt.y - a.by) * aby) / lenSq));
    const d = Math.hypot(pt.x - (a.bx + t * abx), pt.y - (a.by + t * aby));
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
}

function updateHUD() {
  const lvl = currentLevel();
  const used = world.getBudgetUsed();
  const budgetText = lvl.sandbox ? `$${used}` : `$${used} / $${lvl.budget}`;
  els.budget.textContent = budgetText;
  els.budget.classList.toggle('over', !lvl.sandbox && used > lvl.budget);

  const stressPct = Math.round(world.peakStress * 100);
  els.stress.textContent = `${stressPct}%`;
  els.stress.classList.toggle('over', stressPct >= 85);

  els.load.textContent = `${world.cartConfig.mass.toFixed(1)} T`;
  els.btnSim.textContent = world.running ? 'STOP / EDIT [SPACE]' : 'RUN TEST [SPACE]';
  els.btnSim.classList.toggle('running', world.running);
}

// Pointer Interactions
canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('pointerdown', e => {
  if (world.running) return;
  canvas.setPointerCapture(e.pointerId);
  const raw = renderer.screenToWorld(e.clientX, e.clientY);

  // Right-click or Erase tool deletes member
  if (e.button === 2 || ui.tool === 'erase') {
    const hit = findMemberAt(raw, 13);
    if (hit) {
      pushUndo();
      world.removeMember(hit.id);
      audio.playErase();
      updateHUD();
    }
    return;
  }

  const start = snapPoint(raw);
  ui.dragStart = start;
  ui.dragEnd = start;
});

canvas.addEventListener('pointermove', e => {
  const raw = renderer.screenToWorld(e.clientX, e.clientY);
  const snapped = snapPoint(raw);
  ui.cursor = snapped;

  if (!world.running) {
    const nodeHit = world.findNodeAt(raw.x, raw.y, 16);
    ui.hoverNodeId = nodeHit ? nodeHit.id : null;
    const memHit = ui.tool === 'erase' ? findMemberAt(raw, 13) : null;
    ui.hoverMemberId = memHit ? memHit.id : null;

    if (ui.dragStart) {
      ui.dragEnd = clampToMaxLen(ui.dragStart, snapped);
    }
  }
});

canvas.addEventListener('pointerup', () => {
  if (!world.running && ui.dragStart && ui.dragEnd) {
    const d = Math.hypot(ui.dragEnd.x - ui.dragStart.x, ui.dragEnd.y - ui.dragStart.y);
    if (d >= 20 && d <= MAX_MEMBER_LEN + 2) {
      pushUndo();
      if (world.addMember(ui.dragStart.x, ui.dragStart.y, ui.dragEnd.x, ui.dragEnd.y, ui.tool)) {
        audio.playPlace(ui.tool);
        updateHUD();
      } else {
        undoStack.pop();
      }
    }
  }
  ui.dragStart = null;
  ui.dragEnd = null;
});

canvas.addEventListener('pointercancel', () => {
  ui.dragStart = null;
  ui.dragEnd = null;
});

// UI Controls & Keyboard Shortcuts
els.toolBtns.forEach(btn => btn.addEventListener('click', () => setTool(btn.dataset.tool)));
els.btnSim.addEventListener('click', toggleSim);
els.btnPrev.addEventListener('click', () => loadLevel(levelIdx - 1));
els.btnNext.addEventListener('click', () => loadLevel(levelIdx + 1));
els.btnRetryStamp.addEventListener('click', () => { if (world.running) toggleSim(); });
els.btnNextStamp.addEventListener('click', () => loadLevel(levelIdx + 1));

els.btnUndo.addEventListener('click', () => {
  if (world.running || undoStack.length === 0) return;
  world.restore(undoStack.pop());
  audio.playErase();
  updateHUD();
});

els.btnClear.addEventListener('click', () => {
  if (world.running) world.stop();
  pushUndo();
  levelCache.delete(currentLevel().id);
  world.loadLevel(currentLevel());
  audio.playErase();
  updateHUD();
});

els.btnMute.addEventListener('click', () => {
  audio.muted = !audio.muted;
  els.btnMute.textContent = audio.muted ? 'AUDIO OFF' : 'AUDIO ON';
});

els.sbLoad.addEventListener('input', () => {
  const val = parseFloat(els.sbLoad.value);
  world.cartConfig.mass = val;
  els.sbLoadVal.textContent = `${val.toFixed(1)} T`;
  updateHUD();
});

els.sbWind.addEventListener('input', () => {
  const val = parseFloat(els.sbWind.value);
  world.wind.amp = val;
  els.sbWindVal.textContent = `${val}`;
});

window.addEventListener('keydown', e => {
  if (e.code === 'Space') {
    e.preventDefault();
    toggleSim();
  } else if (e.key === '1') setTool('deck');
  else if (e.key === '2') setTool('strut');
  else if (e.key === '3') setTool('cable');
  else if (e.key === '4') setTool('erase');
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault();
    els.btnUndo.click();
  }
});

window.addEventListener('resize', () => renderer.resize());
if (window.ResizeObserver) {
  new ResizeObserver(() => renderer.resize()).observe(canvas.parentElement);
}

// Main Loop
let lastTime = performance.now();
function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  if (world.running) {
    world.step(dt);
    updateHUD();
  }
  renderer.render(world, currentLevel(), ui);
  requestAnimationFrame(loop);
}

renderer.resize();
loadLevel(0);
requestAnimationFrame(loop);
