/**
 * Procedural Web Audio Synthesizer for AEGIS VECTOR.
 * Simulates real military UHF cockpit radio chatter, squelch bursts,
 * AIM-9 seeker lock tones, afterburner launches, and RWR caution alarms
 * with zero external audio files.
 */
let audioCtx = null;
let noiseBuffer = null;
let muted = false;
let radioActive = false;
let radioTimer = null;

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
  if (!noiseBuffer && audioCtx) {
    const len = audioCtx.sampleRate * 2;
    noiseBuffer = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Slightly warm pink-ish radio static
      last = (last + 0.08 * white) / 1.08;
      data[i] = white * 0.55 + last * 1.4;
    }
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
  osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t0 + duration);
  gain.gain.setValueAtTime(gainVal, t0);
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + duration);
}

function playFilteredNoise(duration, centerFreq, q, gainVal, delay = 0, endFreq = null) {
  const ctx = getCtx();
  if (!ctx || !noiseBuffer) return;
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(centerFreq, t0);
  if (endFreq) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), t0 + duration);
  }
  filter.Q.value = q;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0008, t0);
  gain.gain.linearRampToValueAtTime(gainVal, t0 + Math.min(0.02, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0008, t0 + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t0, Math.random() * 1.2);
  src.stop(t0 + duration);
}

/**
 * Synthesizes a realistic UHF aviation radio transmission:
 * PTT click -> bandpass static bed -> cadenced formant syllables -> squelch tail.
 */
function playRadioBurst(syllables = 3, gainScale = 1.0) {
  const ctx = getCtx();
  if (!ctx) return;

  const totalDur = 0.22 + syllables * 0.14;
  // PTT key-up click
  playTone(1350, 900, 0.018, 'square', 0.022 * gainScale, 0);
  // UHF carrier static bed (300-2600 Hz bandpass feel)
  playFilteredNoise(totalDur, 1450, 1.4, 0.026 * gainScale, 0.015);

  // Cadenced voice-like formant bursts
  let offset = 0.05;
  const basePitch = 125 + Math.random() * 55;
  for (let i = 0; i < syllables; i++) {
    const sylDur = 0.075 + Math.random() * 0.045;
    const t0 = ctx.currentTime + offset;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(basePitch * (0.94 + Math.random() * 0.16), t0);
    osc.frequency.linearRampToValueAtTime(basePitch * (0.88 + Math.random() * 0.14), t0 + sylDur);

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(900 + Math.random() * 850, t0);
    bp.Q.value = 3.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0008, t0);
    g.gain.linearRampToValueAtTime(0.024 * gainScale, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + sylDur);

    osc.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + sylDur);

    offset += sylDur + 0.03 + Math.random() * 0.025;
  }

  // Squelch release tail ("ksshh-chk")
  playFilteredNoise(0.065, 2100, 1.1, 0.032 * gainScale, totalDur - 0.05);
  playTone(760, 420, 0.02, 'square', 0.018 * gainScale, totalDur);
}

function scheduleNextChatter() {
  if (radioTimer) {
    clearTimeout(radioTimer);
    radioTimer = null;
  }
  if (!radioActive || muted) return;
  const delayMs = 4500 + Math.random() * 6500;
  radioTimer = setTimeout(() => {
    if (radioActive && !muted) {
      playRadioBurst(2 + Math.floor(Math.random() * 4), 0.85);
      scheduleNextChatter();
    }
  }, delayMs);
}

export function setRadioActive(active) {
  const next = Boolean(active);
  if (next === radioActive) return;
  radioActive = next;
  if (radioActive && !muted) {
    scheduleNextChatter();
  } else if (radioTimer) {
    clearTimeout(radioTimer);
    radioTimer = null;
  }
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
  if (!muted && radioActive) {
    scheduleNextChatter();
  } else if (radioTimer) {
    clearTimeout(radioTimer);
    radioTimer = null;
  }
  return muted;
}

export function sfxRadarPing() {
  playTone(1240, 1180, 0.08, 'sine', 0.02);
  playTone(2480, 2360, 0.04, 'sine', 0.008);
}

export function sfxLockOn() {
  // AIM-9 seeker growl -> crisp solid lock tone
  playTone(340, 410, 0.07, 'sawtooth', 0.03, 0);
  playTone(1380, 1380, 0.11, 'sine', 0.055, 0.06);
  playTone(1100, 900, 0.018, 'square', 0.02, 0);
}

export function sfxLaunch() {
  // Afterburner spool + filtered noise whoosh + quick tactical callout
  playFilteredNoise(0.32, 320, 1.2, 0.075, 0, 1650);
  playTone(110, 340, 0.24, 'sawtooth', 0.04, 0);
  playRadioBurst(2, 0.75);
}

export function sfxIntercept() {
  // Sub-bass kinetic thump + debris burst + squelch confirmation
  playTone(125, 32, 0.28, 'triangle', 0.1, 0);
  playFilteredNoise(0.26, 950, 0.9, 0.085, 0, 180);
  setTimeout(() => {
    if (radioActive && !muted) playRadioBurst(2, 0.7);
  }, 160);
}

export function sfxAlarm() {
  // RWR / Master Caution alternating dual-tone + static burst
  playTone(840, 820, 0.14, 'square', 0.055, 0);
  playTone(620, 610, 0.14, 'square', 0.055, 0.15);
  playTone(840, 820, 0.14, 'square', 0.055, 0.30);
  playFilteredNoise(0.1, 1800, 1.4, 0.035, 0.02);
}

export function sfxCivilianPenalty() {
  playTone(620, 480, 0.1, 'triangle', 0.06, 0);
  playTone(440, 260, 0.16, 'triangle', 0.06, 0.11);
  playRadioBurst(3, 0.85);
}
