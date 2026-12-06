import {
  COLOR_R,
  COLOR_G,
  COLOR_B,
  COLOR_Y,
  COLOR_C,
  COLOR_M,
  COLOR_W,
  normalizeAngleDeg
} from './optics.js';
import { GRID_COLS, GRID_ROWS } from './renderer.js';

export const EMITTER_MASKS = [COLOR_W, COLOR_R, COLOR_G, COLOR_B];
export const RECEIVER_MASKS = [COLOR_R, COLOR_G, COLOR_B, COLOR_Y, COLOR_C, COLOR_M, COLOR_W];
export const FILTER_MASKS = [COLOR_R, COLOR_G, COLOR_B];

const TYPE_TO_CODE = { mirror: 'm', prism: 'p', splitter: 's', filter: 'f' };
const CODE_TO_TYPE = { m: 'mirror', p: 'prism', s: 'splitter', f: 'filter' };
const VALID_RECEIVER_MASKS = new Set(RECEIVER_MASKS);
const VALID_FILTER_MASKS = new Set(FILTER_MASKS);

export function cycleMask(currentMask, list) {
  const idx = list.indexOf(currentMask);
  return list[(idx + 1) % list.length];
}

export function createEmptySandboxLevel() {
  return {
    id: 'custom',
    name: 'SANDBOX · CUSTOM BENCH',
    hint: 'Select a tool below and click the grid to place emitters, optics, walls, or receivers.',
    emitters: [],
    receivers: [],
    walls: [],
    pieces: []
  };
}

/**
 * Serialize a custom/sandbox level into a compact URL-safe Base64 string.
 */
export function encodeCustomLevel(level) {
  const payload = {
    v: 1,
    e: (level.emitters || []).map((em) => [
      Math.round(em.x),
      Math.round(em.y),
      normalizeAngleDeg(em.angleDeg || 0),
      em.mask
    ]),
    r: (level.receivers || []).map((rec) => [
      Math.round(rec.x),
      Math.round(rec.y),
      rec.requiredMask
    ]),
    w: (level.walls || []).map((wall) => [
      Math.round(wall.x),
      Math.round(wall.y),
      normalizeAngleDeg(wall.angleDeg || 0)
    ]),
    p: (level.pieces || []).map((piece) => {
      const code = TYPE_TO_CODE[piece.type] || 'm';
      const arr = [
        code,
        Math.round(piece.x),
        Math.round(piece.y),
        normalizeAngleDeg(piece.angleDeg || 0)
      ];
      if (piece.type === 'filter') {
        arr.push(piece.channelMask || COLOR_R);
      }
      return arr;
    })
  };

  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Decode & strictly validate a URL-safe Base64 custom puzzle payload.
 * Returns null cleanly if malformed, corrupted, out-of-bounds, or overlapping.
 */
export function decodeCustomLevel(encoded) {
  if (!encoded || typeof encoded !== 'string' || encoded.length > 4096) {
    return null;
  }

  try {
    let b64 = encoded.replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const data = JSON.parse(json);

    if (!data || typeof data !== 'object' || data.v !== 1) return null;
    if (!Array.isArray(data.e) || !Array.isArray(data.r) || !Array.isArray(data.w) || !Array.isArray(data.p)) {
      return null;
    }

    const totalItems = data.e.length + data.r.length + data.w.length + data.p.length;
    if (totalItems === 0 || totalItems > 80) return null;

    const used = new Set();
    const validCoord = (x, y) => {
      if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
      if (x < 1 || x >= GRID_COLS || y < 1 || y >= GRID_ROWS) return false;
      const key = `${x},${y}`;
      if (used.has(key)) return false;
      used.add(key);
      return true;
    };

    const emitters = data.e.map((item, idx) => {
      if (!Array.isArray(item) || item.length < 4) throw new Error('bad emitter');
      const [x, y, ang, mask] = item;
      if (!validCoord(x, y) || !Number.isFinite(ang) || !VALID_RECEIVER_MASKS.has(mask)) {
        throw new Error('bad emitter vals');
      }
      return { id: `ce${idx + 1}`, x, y, angleDeg: normalizeAngleDeg(ang), mask };
    });

    const receivers = data.r.map((item, idx) => {
      if (!Array.isArray(item) || item.length < 3) throw new Error('bad receiver');
      const [x, y, mask] = item;
      if (!validCoord(x, y) || !VALID_RECEIVER_MASKS.has(mask)) {
        throw new Error('bad receiver vals');
      }
      return { id: `cr${idx + 1}`, x, y, requiredMask: mask };
    });

    const walls = data.w.map((item, idx) => {
      if (!Array.isArray(item) || item.length < 3) throw new Error('bad wall');
      const [x, y, ang] = item;
      if (!validCoord(x, y) || !Number.isFinite(ang)) {
        throw new Error('bad wall vals');
      }
      return { id: `cw${idx + 1}`, type: 'wall', x, y, angleDeg: normalizeAngleDeg(ang) };
    });

    const pieces = data.p.map((item, idx) => {
      if (!Array.isArray(item) || item.length < 4) throw new Error('bad piece');
      const [code, x, y, ang, chMask] = item;
      const type = CODE_TO_TYPE[code];
      if (!type || !validCoord(x, y) || !Number.isFinite(ang)) {
        throw new Error('bad piece vals');
      }
      const piece = {
        id: `cp${idx + 1}`,
        type,
        x,
        y,
        angleDeg: normalizeAngleDeg(ang),
        rotatable: true,
        draggable: true
      };
      if (type === 'filter') {
        if (!VALID_FILTER_MASKS.has(chMask)) throw new Error('bad filter mask');
        piece.channelMask = chMask;
      }
      return piece;
    });

    return {
      id: 'custom',
      name: 'CUSTOM PUZZLE',
      hint: 'Shared optical challenge: align the movable optics to lock every receiver.',
      emitters,
      receivers,
      walls,
      pieces
    };
  } catch {
    return null;
  }
}
