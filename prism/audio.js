/**
 * Procedural Web Audio crystal chimes for PRISM (zero external audio files).
 */
let audioCtx = null;
let muted = false;

try {
  muted = localStorage.getItem('prism:muted') === '1';
} catch (_e) {
  muted = false;
}

function getCtx() {
  if (muted || typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function chime(freq, dur, gainVal = 0.05, delay = 0, type = 'sine') {
  const ctx = getCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  gain.gain.setValueAtTime(0.0008, t0);
  gain.gain.linearRampToValueAtTime(gainVal, t0 + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0005, t0 + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur);
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem('prism:muted', muted ? '1' : '0');
  } catch (_e) {
    // Ignore storage errors
  }
  return muted;
}

export function sfxSnap() {
  chime(920, 0.07, 0.045, 0, 'sine');
}

export function sfxRotate() {
  chime(1280, 0.055, 0.038, 0, 'triangle');
}

export function sfxReceiverLock() {
  chime(660, 0.14, 0.05, 0, 'sine');
  chime(990, 0.16, 0.04, 0.04, 'sine');
}

export function sfxLevelClear() {
  // Harmonic major-9th crystal chord
  chime(523.25, 0.45, 0.055, 0.00, 'sine');
  chime(659.25, 0.45, 0.050, 0.06, 'sine');
  chime(783.99, 0.50, 0.050, 0.12, 'sine');
  chime(1046.5, 0.55, 0.045, 0.18, 'sine');
}
