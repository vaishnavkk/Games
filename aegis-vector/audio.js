/**
 * Procedural Web Audio Synthesizer for AEGIS VECTOR (zero external audio files).
 */
let audioCtx = null;
let muted = false;

try {
  muted = localStorage.getItem('av:muted') === '1';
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

function playTone(freq, endFreq, duration, type = 'sine', gainVal = 0.06, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + duration);
  gain.gain.setValueAtTime(gainVal, t0);
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration);
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    localStorage.setItem('av:muted', muted ? '1' : '0');
  } catch (_e) {
    // Ignore storage errors
  }
  return muted;
}

export function sfxRadarPing() {
  playTone(1040, 980, 0.09, 'sine', 0.025);
}

export function sfxLockOn() {
  playTone(720, 1180, 0.07, 'triangle', 0.055);
  playTone(1180, 1440, 0.08, 'sine', 0.045, 0.06);
}

export function sfxLaunch() {
  playTone(320, 860, 0.16, 'sawtooth', 0.045);
}

export function sfxIntercept() {
  playTone(210, 52, 0.24, 'sawtooth', 0.09);
  playTone(540, 160, 0.15, 'triangle', 0.05);
}

export function sfxAlarm() {
  playTone(620, 440, 0.18, 'square', 0.065);
  playTone(620, 440, 0.18, 'square', 0.065, 0.2);
}

export function sfxCivilianPenalty() {
  playTone(380, 190, 0.22, 'triangle', 0.07);
}
