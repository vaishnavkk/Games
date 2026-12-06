/**
 * Subtle procedural Web Audio foley for CRUCIBLE.
 * Soft granular sand hiss, gentle water trickle, muted ember/acid crackle, and sensor lock chimes.
 */

const STORAGE_MUTE = 'crucible:muted';

let audioCtx = null;
let muted = loadMuted();
let lastGranularMs = 0;

function loadMuted() {
  try {
    return localStorage.getItem(STORAGE_MUTE) === '1';
  } catch {
    return false;
  }
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem(STORAGE_MUTE, muted ? '1' : '0');
  } catch {
    // ignore storage restrictions
  }
  return muted;
}

function getCtx() {
  if (muted) return null;
  if (!audioCtx && typeof window !== 'undefined') {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function sfxFoley(events) {
  const ctx = getCtx();
  if (!ctx || !events) return;

  const nowMs = performance.now();
  if (nowMs - lastGranularMs < 85) return;

  if (events.reactions > 0) {
    lastGranularMs = nowMs;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180 + Math.min(240, events.reactions * 18), t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.045);
    gain.gain.setValueAtTime(0.02, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.055);
  } else if (events.sandMoved > 18 || events.waterMoved > 24) {
    lastGranularMs = nowMs;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const baseFreq = events.sandMoved > events.waterMoved ? 320 : 240;
    osc.frequency.setValueAtTime(baseFreq + Math.random() * 60, t);
    gain.gain.setValueAtTime(0.012, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.04);
  }
}

export function sfxSensorLock(index = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  const freqs = [523.25, 659.25, 783.99];
  const f = freqs[index % freqs.length];
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f, t);
  gain.gain.setValueAtTime(0.055, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.27);
}

export function sfxLevelClear() {
  const ctx = getCtx();
  if (!ctx) return;
  const t = ctx.currentTime;
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((f, idx) => {
    const start = t + idx * 0.065;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, start);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(0.06, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.44);
  });
}
