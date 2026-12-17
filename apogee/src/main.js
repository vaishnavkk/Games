import { LEVELS } from './levels.js';
import { OrbitalWorld } from './physics.js';
import { CyanotypeRenderer } from './renderer.js';
import { TelemetryAudio } from './audio.js';

const canvas = document.getElementById('chart');
const world = new OrbitalWorld();
const renderer = new CyanotypeRenderer(canvas);
const audio = new TelemetryAudio();

const els = {
  missionName: document.getElementById('mission-name'),
  missionBrief: document.getElementById('mission-brief'),
  vel: document.getElementById('val-vel'),
  dv: document.getElementById('val-dv'),
  obj: document.getElementById('val-obj'),
  stamp: document.getElementById('mission-stamp'),
  stampTitle: document.getElementById('stamp-title'),
  stampSub: document.getElementById('stamp-sub'),
  btnRetryStamp: document.getElementById('btn-stamp-retry'),
  btnNextStamp: document.getElementById('btn-stamp-next'),
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  btnLaunch: document.getElementById('btn-launch'),
  btnContours: document.getElementById('btn-contours'),
  btnWarp: document.getElementById('btn-warp'),
  btnMute: document.getElementById('btn-mute'),
  rcsBtns: [...document.querySelectorAll('.rcs-btn')],
  sbPanel: document.getElementById('sandbox-panel'),
  sbBtns: [...document.querySelectorAll('.sb-btn[data-sb]')],
  sbMass: document.getElementById('sb-mass'),
  sbMassVal: document.getElementById('sb-mass-val'),
  sbAtmo: document.getElementById('sb-atmo'),
  btnClearProbes: document.getElementById('btn-clear-probes')
};

let levelIdx = 0;
let aiming = false;

const ui = {
  showContours: true,
  sbMode: 'launch', // 'launch' | 'add' | 'remove'
  sbMass: 3.5,
  sbAtmo: false,
  cursor: null
};

world.onBeaconHit = () => audio.playBeacon();
world.onCrash = () => audio.playCrash();
world.onThrustState = (active) => audio.setThruster(active);
world.onFinish = (result, reason) => {
  if (result === 'pass') {
    audio.playSuccess();
    const dvLeft = world.activeProbe ? Math.round(world.activeProbe.dv) : 0;
    els.stamp.className = 'stamp pass';
    els.stampTitle.textContent = 'MISSION VERIFIED';
    els.stampSub.textContent = `${reason} // DELTA-V REMAINING ${dvLeft} m/s`;
    els.btnNextStamp.style.display = levelIdx < LEVELS.length - 1 ? 'inline-block' : 'none';
  } else {
    els.stamp.className = 'stamp fail';
    els.stampTitle.textContent = 'SIGNAL LOST';
    els.stampSub.textContent = reason;
    els.btnNextStamp.style.display = 'none';
  }
  updateHUD();
};

function loadLevel(idx) {
  clearAllBurns();
  aiming = false;
  levelIdx = (idx + LEVELS.length) % LEVELS.length;
  const lvl = LEVELS[levelIdx];
  world.loadLevel(lvl, false);
  renderer.invalidateContours();

  els.missionName.textContent = lvl.name;
  els.missionBrief.textContent = lvl.brief;
  els.stamp.className = 'stamp hidden';
  els.sbPanel.classList.toggle('hidden', !lvl.sandbox);
  updateHUD();
}

function triggerLaunchOrReset() {
  if (world.level.sandbox) {
    world.launch();
    audio.playLaunch();
    updateHUD();
    return;
  }

  if (world.state === 'ready') {
    els.stamp.className = 'stamp hidden';
    world.launch();
    audio.playLaunch();
  } else {
    clearAllBurns();
    els.stamp.className = 'stamp hidden';
    world.resetFlight();
  }
  updateHUD();
}

function setBurn(dir, active) {
  world.burnInput[dir] = active;
  const btn = els.rcsBtns.find(b => b.dataset.burn === dir);
  if (btn) btn.classList.toggle('firing', active);
}

function clearAllBurns() {
  ['prograde', 'retrograde', 'normal', 'antinormal'].forEach(d => setBurn(d, false));
}

function updateHUD() {
  const p = world.activeProbe;
  const speed = p && p.alive
    ? Math.hypot(p.vx, p.vy)
    : Math.hypot(world.aimVec.vx, world.aimVec.vy);

  els.vel.textContent = `${Math.round(speed)} m/s`;

  const dv = p ? Math.round(p.dv) : world.level.dvBudget;
  els.dv.textContent = `${dv} / ${world.level.dvBudget}`;
  els.dv.classList.toggle('warn', dv < world.level.dvBudget * 0.2);

  if (world.level.sandbox) {
    els.obj.textContent = `${world.probes.length} PROBES`;
    els.obj.className = 'value';
    els.btnLaunch.textContent = 'FIRE PROBE [SPACE]';
    els.btnLaunch.className = 'launch-btn';
  } else if (world.state === 'pass') {
    els.obj.textContent = 'VERIFIED';
    els.obj.className = 'value ok';
    els.btnLaunch.textContent = 'REPLOT [SPACE]';
    els.btnLaunch.className = 'launch-btn flying';
  } else if (world.state === 'fail') {
    els.obj.textContent = 'LOST';
    els.obj.className = 'value warn';
    els.btnLaunch.textContent = 'REPLOT [SPACE]';
    els.btnLaunch.className = 'launch-btn flying';
  } else if (world.state === 'flying') {
    const orbitBody = world.bodies.find(b => b.orbitGoal);
    if (orbitBody && p) {
      const pct = Math.min(100, Math.round((Math.abs(p.orbitSweep) / orbitBody.orbitGoal.sweepRad) * 100));
      els.obj.textContent = `ORBIT ${pct}%`;
    } else {
      const got = world.beacons.filter(b => b.collected).length;
      els.obj.textContent = `BCN ${got}/${world.beacons.length}`;
    }
    els.obj.className = 'value';
    els.btnLaunch.textContent = 'ABORT / REPLOT [SPACE]';
    els.btnLaunch.className = 'launch-btn flying';
  } else {
    els.obj.textContent = 'PLOTTING';
    els.obj.className = 'value';
    els.btnLaunch.textContent = 'LAUNCH [SPACE]';
    els.btnLaunch.className = 'launch-btn';
  }
}

// Canvas Pointer Controls
canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('pointerdown', e => {
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  ui.cursor = pt;

  if (world.level.sandbox) {
    if (e.button === 2 || ui.sbMode === 'remove') {
      if (world.removeSandboxBodyAt(pt.x, pt.y)) renderer.invalidateContours();
      return;
    }
    if (ui.sbMode === 'add') {
      world.addSandboxBody(pt.x, pt.y, ui.sbMass, ui.sbAtmo);
      renderer.invalidateContours();
      return;
    }
  }

  if (world.state === 'ready' || world.level.sandbox) {
    canvas.setPointerCapture(e.pointerId);
    aiming = true;
    world.setAimFromWorldPoint(pt.x, pt.y);
    updateHUD();
  }
});

canvas.addEventListener('pointermove', e => {
  const pt = renderer.screenToWorld(e.clientX, e.clientY);
  ui.cursor = pt;
  if (aiming) {
    world.setAimFromWorldPoint(pt.x, pt.y);
    updateHUD();
  }
});

canvas.addEventListener('pointerup', () => {
  aiming = false;
});

canvas.addEventListener('pointercancel', () => {
  aiming = false;
});

// RCS Thruster Buttons (Mouse & Touch Hold)
els.rcsBtns.forEach(btn => {
  const dir = btn.dataset.burn;
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    btn.setPointerCapture(e.pointerId);
    setBurn(dir, true);
  });
  btn.addEventListener('pointerup', () => setBurn(dir, false));
  btn.addEventListener('pointercancel', () => setBurn(dir, false));
});

// Header, Footer & Sandbox Buttons
els.btnLaunch.addEventListener('click', triggerLaunchOrReset);
els.btnPrev.addEventListener('click', () => loadLevel(levelIdx - 1));
els.btnNext.addEventListener('click', () => loadLevel(levelIdx + 1));
els.btnRetryStamp.addEventListener('click', () => {
  clearAllBurns();
  els.stamp.className = 'stamp hidden';
  world.resetFlight();
  updateHUD();
});
els.btnNextStamp.addEventListener('click', () => loadLevel(levelIdx + 1));

els.btnContours.addEventListener('click', () => {
  ui.showContours = !ui.showContours;
  els.btnContours.textContent = ui.showContours ? 'CONTOURS ON' : 'CONTOURS OFF';
  els.btnContours.classList.toggle('active', ui.showContours);
});

els.btnWarp.addEventListener('click', () => {
  world.timeWarp = world.timeWarp === 1 ? 2 : 1;
  els.btnWarp.textContent = `${world.timeWarp}X SPEED`;
  els.btnWarp.classList.toggle('active', world.timeWarp > 1);
});

els.btnMute.addEventListener('click', () => {
  audio.muted = !audio.muted;
  if (audio.muted) audio.setThruster(false);
  els.btnMute.textContent = audio.muted ? 'AUDIO OFF' : 'AUDIO ON';
});

els.sbBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    ui.sbMode = btn.dataset.sb;
    els.sbBtns.forEach(b => b.classList.toggle('active', b === btn));
  });
});

els.sbMass.addEventListener('input', () => {
  ui.sbMass = parseFloat(els.sbMass.value);
  els.sbMassVal.textContent = ui.sbMass.toFixed(1);
});

els.sbAtmo.addEventListener('change', () => {
  ui.sbAtmo = els.sbAtmo.checked;
});

els.btnClearProbes.addEventListener('click', () => {
  world.clearProbes();
  updateHUD();
});

// Keyboard Controls
const KEY_MAP = {
  KeyW: 'prograde',
  ArrowUp: 'prograde',
  KeyS: 'retrograde',
  ArrowDown: 'retrograde',
  KeyA: 'normal',
  ArrowLeft: 'normal',
  KeyD: 'antinormal',
  ArrowRight: 'antinormal'
};

window.addEventListener('keydown', e => {
  if (e.code === 'Space') {
    e.preventDefault();
    triggerLaunchOrReset();
  } else if (e.code === 'KeyR' && !world.level.sandbox) {
    clearAllBurns();
    els.stamp.className = 'stamp hidden';
    world.resetFlight();
    updateHUD();
  } else if (e.code === 'KeyT') {
    els.btnWarp.click();
  } else if (KEY_MAP[e.code]) {
    e.preventDefault();
    setBurn(KEY_MAP[e.code], true);
  }
});

window.addEventListener('keyup', e => {
  if (KEY_MAP[e.code]) setBurn(KEY_MAP[e.code], false);
});

window.addEventListener('blur', clearAllBurns);
window.addEventListener('resize', () => renderer.resize());
if (window.ResizeObserver) {
  new ResizeObserver(() => renderer.resize()).observe(canvas.parentElement);
}

// Main Loop
let lastTime = performance.now();
function loop(now) {
  const dt = (now - lastTime) / 1000;
  lastTime = now;

  if (world.state === 'flying') {
    world.step(dt);
    updateHUD();
  }
  renderer.render(world, ui);
  requestAnimationFrame(loop);
}

renderer.resize();
loadLevel(0);
requestAnimationFrame(loop);
