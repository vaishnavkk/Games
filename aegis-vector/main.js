import {
  createGameState,
  startNewGame,
  launchInterceptor,
  setInterceptorWaypoint,
  stepSimulation
} from './engine.js';
import { createRenderer } from './renderer.js';
import {
  isMuted,
  toggleMute,
  setRadioActive,
  sfxRadarPing,
  sfxLockOn,
  sfxLaunch,
  sfxIntercept,
  sfxAlarm,
  sfxCivilianPenalty
} from './audio.js';

const canvas = document.getElementById('radarCanvas');
const radarWrap = document.getElementById('radarWrap');
const renderer = createRenderer(canvas);
const state = createGameState();

const hudScore = document.getElementById('hudScore');
const hudWave = document.getElementById('hudWave');
const hudIntegrity = document.getElementById('hudIntegrity');
const hudBest = document.getElementById('hudBest');
const btnTelemetry = document.getElementById('btnTelemetry');
const btnSpeed = document.getElementById('btnSpeed');
const btnPause = document.getElementById('btnPause');
const btnMute = document.getElementById('btnMute');
const btnLaunch = document.getElementById('btnLaunch');
const squadronList = document.getElementById('squadronList');
const eventLog = document.getElementById('eventLog');

const titleModal = document.getElementById('titleModal');
const debriefModal = document.getElementById('debriefModal');
const btnStart = document.getElementById('btnStart');
const btnPlayAgain = document.getElementById('btnPlayAgain');
const debriefWaves = document.getElementById('debriefWaves');
const debriefScore = document.getElementById('debriefScore');
const debriefEff = document.getElementById('debriefEff');
const debriefBest = document.getElementById('debriefBest');

let dragUnitId = null;
let dragPreview = null;

function pushLog(level, text) {
  const row = document.createElement('div');
  row.className = `log-item log-${level}`;
  row.textContent = text;
  eventLog.prepend(row);
  while (eventLog.children.length > 36) {
    eventLog.removeChild(eventLog.lastChild);
  }
}

function syncUI() {
  setRadioActive(state.mode === 'playing' && !state.paused);
  hudScore.textContent = String(state.score);
  hudWave.textContent = String(state.wave);
  hudIntegrity.textContent = `${state.coreIntegrity} / ${state.maxIntegrity}`;
  hudBest.textContent = String(state.bestScore);
  btnTelemetry.classList.toggle('is-active', state.telemetry);
  btnTelemetry.textContent = `TELEMETRY OVERLAY [T] ${state.telemetry ? 'ON' : 'OFF'}`;
  btnSpeed.textContent = `${state.speed}X`;
  btnPause.textContent = state.paused ? 'RESUME' : 'PAUSE';
  btnMute.textContent = isMuted() ? '🔇' : '🔊';

  const readyCount = state.squadron.filter(u => u.status === 'READY').length;
  btnLaunch.disabled = !state.selectedContactId || readyCount === 0 || state.mode !== 'playing';

  squadronList.innerHTML = state.squadron.map(u => {
    const cls = u.status.toLowerCase();
    const detail = u.status === 'AIRBORNE'
      ? `FUEL ${Math.round((u.fuel / u.maxFuel) * 100)}%`
      : (u.status === 'REFUELING' ? `REFUEL ${u.refuelTimer.toFixed(1)}s` : 'STANDBY');
    return `<div class="squad-row ${cls}"><span>${u.id}</span><span>${u.status} · ${detail}</span></div>`;
  }).join('');

  if (state.mode === 'gameover' && debriefModal.classList.contains('hidden')) {
    const eff = state.shotsFired > 0 ? Math.round((state.hostilesDestroyed / state.shotsFired) * 100) : 0;
    debriefWaves.textContent = String(state.wave);
    debriefScore.textContent = String(state.score);
    debriefEff.textContent = `${eff}%`;
    debriefBest.textContent = String(state.bestScore);
    debriefModal.classList.remove('hidden');
  }
}

function handleEvents() {
  if (state.events.length === 0) return;
  const evs = state.events.splice(0, state.events.length);
  for (const ev of evs) {
    if (ev.kind === 'log') {
      pushLog(ev.level, ev.text);
    } else if (ev.kind === 'sfx') {
      if (ev.name === 'ping') sfxRadarPing();
      else if (ev.name === 'launch') sfxLaunch();
      else if (ev.name === 'intercept') sfxIntercept();
      else if (ev.name === 'alarm') sfxAlarm();
      else if (ev.name === 'civilian') sfxCivilianPenalty();
    }
  }
}

function findContactAt(nx, ny) {
  let best = null;
  let bestD = 0.085;
  for (const c of state.contacts) {
    const d = Math.hypot(c.x - nx, c.y - ny);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

function findAirborneAt(nx, ny) {
  for (const u of state.squadron) {
    if (u.status !== 'AIRBORNE') continue;
    if (Math.hypot(u.x - nx, u.y - ny) < 0.085) return u;
  }
  return null;
}

function getNormFromPointer(e) {
  const rect = canvas.getBoundingClientRect();
  return renderer.toNorm(e.clientX - rect.left, e.clientY - rect.top);
}

canvas.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'playing') return;
  const p = getNormFromPointer(e);

  // Check if dragging an airborne interceptor for custom waypoint
  const unit = findAirborneAt(p.x, p.y);
  if (unit) {
    dragUnitId = unit.id;
    dragPreview = { fromX: unit.x, fromY: unit.y, toX: p.x, toY: p.y };
    return;
  }

  const contact = findContactAt(p.x, p.y);
  if (contact) {
    state.selectedContactId = contact.id;
    sfxLockOn();
    syncUI();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragUnitId) return;
  const p = getNormFromPointer(e);
  const u = state.squadron.find(x => x.id === dragUnitId);
  if (u) {
    dragPreview = { fromX: u.x, fromY: u.y, toX: p.x, toY: p.y };
  }
});

window.addEventListener('pointerup', (e) => {
  if (!dragUnitId) return;
  const p = getNormFromPointer(e);
  setInterceptorWaypoint(state, dragUnitId, p.x, p.y);
  pushLog('info', `${dragUnitId} VECTORED TO CUSTOM WAYPOINT`);
  dragUnitId = null;
  dragPreview = null;
});

canvas.addEventListener('dblclick', (e) => {
  if (state.mode !== 'playing') return;
  const p = getNormFromPointer(e);
  const contact = findContactAt(p.x, p.y);
  if (contact) {
    state.selectedContactId = contact.id;
    launchInterceptor(state, contact.id);
    syncUI();
  }
});

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (state.mode !== 'playing') return;
  const p = getNormFromPointer(e);
  const contact = findContactAt(p.x, p.y);
  if (contact) {
    state.selectedContactId = contact.id;
    launchInterceptor(state, contact.id);
    syncUI();
  }
});

btnLaunch.addEventListener('click', () => {
  if (state.selectedContactId) {
    launchInterceptor(state, state.selectedContactId);
    syncUI();
  }
});

btnTelemetry.addEventListener('click', () => {
  state.telemetry = !state.telemetry;
  syncUI();
});

btnSpeed.addEventListener('click', () => {
  state.speed = state.speed === 1 ? 2 : 1;
  syncUI();
});

btnPause.addEventListener('click', () => {
  state.paused = !state.paused;
  syncUI();
});

btnMute.addEventListener('click', () => {
  toggleMute();
  syncUI();
});

function begin() {
  eventLog.innerHTML = '';
  startNewGame(state);
  titleModal.classList.add('hidden');
  debriefModal.classList.add('hidden');
  handleEvents();
  syncUI();
}

btnStart.addEventListener('click', begin);
btnPlayAgain.addEventListener('click', begin);

window.addEventListener('keydown', (e) => {
  if (e.key === 't' || e.key === 'T') {
    state.telemetry = !state.telemetry;
    syncUI();
  } else if (e.key === 'p' || e.key === 'P') {
    if (state.mode === 'playing') {
      state.paused = !state.paused;
      syncUI();
    }
  } else if (e.code === 'Space' && state.mode === 'playing' && state.selectedContactId) {
    e.preventDefault();
    launchInterceptor(state, state.selectedContactId);
    syncUI();
  }
});

function handleResize() {
  const r = radarWrap.getBoundingClientRect();
  renderer.resize(r.width, r.height);
}
window.addEventListener('resize', handleResize);
handleResize();
syncUI();

let last = performance.now();
let uiAccum = 0;
function loop(now) {
  const dt = Math.min(Math.max(0, (now - last) / 1000), 0.05);
  last = now;

  stepSimulation(state, dt);
  handleEvents();
  renderer.render(state, dragPreview);

  uiAccum += dt;
  if (uiAccum >= 0.1) {
    uiAccum = 0;
    syncUI();
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
