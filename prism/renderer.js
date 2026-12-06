import {
  degToRad,
  getSegmentEndpoints,
  MASK_HEX,
  MASK_NAME,
  PIECE_HALF,
  PRISM_RADIUS,
  RECEIVER_RADIUS
} from './optics.js';

export const GRID_COLS = 12;
export const GRID_ROWS = 8;

const PALETTE = {
  bg: '#14161b',
  boardTint: '#181b22',
  gridLine: 'rgba(235, 232, 224, 0.04)',
  gridDot: 'rgba(235, 232, 224, 0.08)',
  boardBorder: 'rgba(235, 232, 224, 0.09)',
  chalk: '#e8e6df',
  muted: '#8e939e',
  sage: '#7dc4a0',
  amber: '#dfb074',
  terracotta: '#d96b6b',
  steel: '#7ba7cc'
};

/**
 * Compute logical-grid-to-CSS-pixel transform preserving 12:8 aspect ratio cleanly.
 */
export function getBoardTransform(cssWidth, cssHeight) {
  const padX = Math.max(12, Math.min(28, cssWidth * 0.03));
  const padY = Math.max(12, Math.min(28, cssHeight * 0.03));
  const availW = Math.max(100, cssWidth - padX * 2);
  const availH = Math.max(100, cssHeight - padY * 2);
  const cell = Math.min(availW / GRID_COLS, availH / GRID_ROWS);
  const boardW = cell * GRID_COLS;
  const boardH = cell * GRID_ROWS;
  const offsetX = (cssWidth - boardW) * 0.5;
  const offsetY = (cssHeight - boardH) * 0.5;
  return { cell, boardW, boardH, offsetX, offsetY };
}

export function gridToPixel(gx, gy, tf) {
  return {
    x: tf.offsetX + gx * tf.cell,
    y: tf.offsetY + gy * tf.cell
  };
}

export function pixelToGrid(px, py, tf) {
  return {
    x: (px - tf.offsetX) / tf.cell,
    y: (py - tf.offsetY) / tf.cell
  };
}

/**
 * Render one frame of the optical bench onto the Canvas.
 */
export function renderScene(ctx, state, nowMs) {
  const { cssWidth, cssHeight, dpr, level, trace, selectedId, dragState, showAngles, chargeRatio } = state;
  const tf = getBoardTransform(cssWidth, cssHeight);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // 1. Deep matte charcoal surface
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  // Subtle matte bench cavity
  ctx.fillStyle = PALETTE.boardTint;
  ctx.fillRect(tf.offsetX, tf.offsetY, tf.boardW, tf.boardH);

  // 2. Soft optical snap-grid lines & node pips
  ctx.strokeStyle = PALETTE.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c <= GRID_COLS; c++) {
    const x = Math.round(tf.offsetX + c * tf.cell) + 0.5;
    ctx.moveTo(x, tf.offsetY);
    ctx.lineTo(x, tf.offsetY + tf.boardH);
  }
  for (let r = 0; r <= GRID_ROWS; r++) {
    const y = Math.round(tf.offsetY + r * tf.cell) + 0.5;
    ctx.moveTo(tf.offsetX, y);
    ctx.lineTo(tf.offsetX + tf.boardW, y);
  }
  ctx.stroke();

  // Inner snap vertices (x: 1..11, y: 1..7)
  ctx.fillStyle = PALETTE.gridDot;
  for (let gx = 1; gx < GRID_COLS; gx++) {
    for (let gy = 1; gy < GRID_ROWS; gy++) {
      const p = gridToPixel(gx, gy, tf);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Tactile hairline perimeter frame
  ctx.strokeStyle = PALETTE.boardBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(
    Math.round(tf.offsetX) + 0.5,
    Math.round(tf.offsetY) + 0.5,
    Math.round(tf.boardW),
    Math.round(tf.boardH)
  );

  // Snap target preview while dragging
  if (dragState && dragState.snapX != null && dragState.snapY != null) {
    const sp = gridToPixel(dragState.snapX, dragState.snapY, tf);
    ctx.save();
    ctx.strokeStyle = 'rgba(123, 167, 204, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, tf.cell * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Laser beams with calm, additive studio luminosity
  renderBeams(ctx, trace.segments, tf);

  // 4. Static walls
  for (const wall of level.walls || []) {
    renderWall(ctx, wall, tf, wall.id === selectedId);
  }

  // 5. Emitters
  for (const em of level.emitters) {
    renderEmitter(ctx, em, tf, em.id === selectedId);
  }

  // 6. Receivers
  for (const rec of level.receivers) {
    const recMask = trace.receiverMasks.get(rec.id) || 0;
    renderReceiver(ctx, rec, recMask, tf, chargeRatio, rec.id === selectedId);
  }

  // 7. Interactive optical pieces
  for (const piece of level.pieces) {
    const isSelected = piece.id === selectedId;
    renderPiece(ctx, piece, tf, isSelected, nowMs);
  }

  // 8. Engineering Telemetry Overlay: ANGLES [A]
  if (showAngles && trace.hitAngles) {
    renderAngleTelemetry(ctx, trace.hitAngles, tf);
  }

  ctx.restore();
}

function renderBeams(ctx, segments, tf) {
  if (!segments || segments.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const seg of segments) {
    const p1 = gridToPixel(seg.x1, seg.y1, tf);
    const p2 = gridToPixel(seg.x2, seg.y2, tf);
    const hex = seg.color || PALETTE.chalk;

    // Gentle wide diffusion halo (eye-friendly, no harsh neon blow-out)
    ctx.strokeStyle = hex;
    ctx.globalAlpha = 0.11;
    ctx.lineWidth = Math.max(7, tf.cell * 0.18);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    // Soft colored body
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = Math.max(3.5, tf.cell * 0.08);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    // Crisp filament core
    ctx.strokeStyle = seg.mask === 7 ? PALETTE.chalk : mixTowardChalk(hex, 0.38);
    ctx.globalAlpha = 0.86;
    ctx.lineWidth = Math.max(1.6, tf.cell * 0.032);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  ctx.restore();
}

function renderSelectionRing(ctx, cx, cy, tf) {
  ctx.save();
  ctx.strokeStyle = PALETTE.steel;
  ctx.globalAlpha = 0.72;
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.arc(cx, cy, tf.cell * 0.48, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function renderEmitter(ctx, em, tf, isSelected = false) {
  const p = gridToPixel(em.x, em.y, tf);
  const rad = degToRad(em.angleDeg || 0);
  const r = tf.cell * 0.3;
  const hex = MASK_HEX[em.mask] || PALETTE.chalk;

  if (isSelected) renderSelectionRing(ctx, p.x, p.y, tf);

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(rad);

  // Tactile graphite housing body
  ctx.fillStyle = '#22262f';
  ctx.strokeStyle = 'rgba(235, 232, 224, 0.2)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-r * 0.95, -r * 0.6, r * 1.72, r * 1.2, r * 0.22);
  ctx.fill();
  ctx.stroke();

  // Emitter machining grooves
  ctx.strokeStyle = 'rgba(235, 232, 224, 0.1)';
  ctx.lineWidth = 1.1;
  for (const fx of [-r * 0.55, -r * 0.25, r * 0.05]) {
    ctx.beginPath();
    ctx.moveTo(fx, -r * 0.4);
    ctx.lineTo(fx, r * 0.4);
    ctx.stroke();
  }

  // Clean aperture lens
  ctx.fillStyle = hex;
  ctx.globalAlpha = 0.92;
  ctx.beginPath();
  ctx.arc(r * 0.62, 0, r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function renderReceiver(ctx, rec, currentMask, tf, chargeRatio, isSelected = false) {
  const p = gridToPixel(rec.x, rec.y, tf);
  const r = tf.cell * RECEIVER_RADIUS;
  const reqHex = MASK_HEX[rec.requiredMask] || PALETTE.chalk;
  const curHex = MASK_HEX[currentMask] || null;
  const matched = currentMask === rec.requiredMask;

  if (isSelected) renderSelectionRing(ctx, p.x, p.y, tf);

  ctx.save();

  // Outer target ring
  ctx.strokeStyle = reqHex;
  ctx.globalAlpha = matched ? 0.92 : 0.45;
  ctx.lineWidth = matched ? 2 : 1.4;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inner matte socket
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#111318';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Currently received color core
  if (curHex) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = curHex;
    ctx.globalAlpha = matched ? 0.8 : 0.42;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (matched ? 0.52 : 0.36), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Calm unpowered center indicator
    ctx.fillStyle = reqHex;
    ctx.globalAlpha = 0.28;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  // 400ms charge lock ring when all receivers match
  if (matched && chargeRatio > 0) {
    ctx.strokeStyle = PALETTE.chalk;
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, chargeRatio));
    ctx.stroke();
  }

  // Clean sans-serif label underneath receiver
  const label = MASK_NAME[rec.requiredMask] || '';
  ctx.globalAlpha = matched ? 0.95 : 0.65;
  ctx.fillStyle = reqHex;
  ctx.font = `600 ${Math.max(9, Math.round(tf.cell * 0.155))}px -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(label, p.x, p.y + r + 6);

  ctx.restore();
}

function renderWall(ctx, wall, tf, isSelected = false) {
  const { ax, ay, bx, by } = getSegmentEndpoints(wall);
  const p1 = gridToPixel(ax, ay, tf);
  const p2 = gridToPixel(bx, by, tf);
  const center = gridToPixel(wall.x, wall.y, tf);

  if (isSelected) renderSelectionRing(ctx, center.x, center.y, tf);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#2d313b';
  ctx.lineWidth = Math.max(7, tf.cell * 0.14);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();

  ctx.strokeStyle = '#181b21';
  ctx.lineWidth = Math.max(2.5, tf.cell * 0.05);
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.restore();
}

function renderPiece(ctx, piece, tf, isSelected) {
  const center = gridToPixel(piece.x, piece.y, tf);

  ctx.save();

  // Steady tactile selection ring (no jarring pulse)
  if (isSelected) {
    ctx.save();
    ctx.strokeStyle = PALETTE.steel;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(center.x, center.y, tf.cell * 0.48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (piece.type === 'prism') {
    const r = tf.cell * PRISM_RADIUS;
    const rad = degToRad(piece.angleDeg || 0);
    ctx.translate(center.x, center.y);
    ctx.rotate(rad);

    // Matte frosted optical glass triangle
    const pts = [
      { x: -r * 0.65, y: -r * 0.85 },
      { x: r * 0.92, y: 0 },
      { x: -r * 0.65, y: r * 0.85 }
    ];

    ctx.fillStyle = 'rgba(235, 232, 224, 0.06)';
    ctx.strokeStyle = isSelected ? PALETTE.chalk : 'rgba(180, 200, 218, 0.65)';
    ctx.lineWidth = isSelected ? 2 : 1.5;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle RGB refraction ticks inside exit face
    ctx.lineWidth = 1.5;
    const ticks = [
      { y: -r * 0.26, c: PALETTE.terracotta },
      { y: 0, c: PALETTE.sage },
      { y: r * 0.26, c: PALETTE.steel }
    ];
    for (const tk of ticks) {
      ctx.strokeStyle = tk.c;
      ctx.beginPath();
      ctx.moveTo(0, tk.y);
      ctx.lineTo(r * 0.34, tk.y);
      ctx.stroke();
    }
  } else {
    const { ax, ay, bx, by } = getSegmentEndpoints(piece);
    const p1 = gridToPixel(ax, ay, tf);
    const p2 = gridToPixel(bx, by, tf);

    if (piece.type === 'mirror') {
      // Dark anodized backing bar
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#323744';
      ctx.lineWidth = Math.max(6, tf.cell * 0.12);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Matte silvered optical face
      ctx.strokeStyle = isSelected ? PALETTE.chalk : '#cbc9c0';
      ctx.lineWidth = Math.max(2.4, tf.cell * 0.046);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    } else if (piece.type === 'splitter') {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(123, 167, 204, 0.28)';
      ctx.lineWidth = Math.max(6, tf.cell * 0.11);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.strokeStyle = isSelected ? PALETTE.chalk : '#a7c3dc';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = Math.max(2, tf.cell * 0.042);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (piece.type === 'filter') {
      const hex = MASK_HEX[piece.channelMask] || PALETTE.chalk;
      ctx.lineCap = 'round';
      ctx.strokeStyle = hex;
      ctx.globalAlpha = 0.78;
      ctx.lineWidth = Math.max(6, tf.cell * 0.12);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = PALETTE.bg;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // Center pivot pin
    ctx.globalAlpha = 1;
    ctx.fillStyle = isSelected ? PALETTE.steel : '#1c1f26';
    ctx.strokeStyle = isSelected ? PALETTE.chalk : 'rgba(235, 232, 224, 0.35)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(center.x, center.y, Math.max(3.4, tf.cell * 0.062), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function renderAngleTelemetry(ctx, hitAngles, tf) {
  ctx.save();
  ctx.font = `500 ${Math.max(9, Math.round(tf.cell * 0.155))}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

  const normalLen = tf.cell * 0.48;
  const arcRadius = tf.cell * 0.25;

  for (const ha of hitAngles) {
    const p = gridToPixel(ha.x, ha.y, tf);

    // Surface normal dashed vector
    ctx.strokeStyle = PALETTE.amber;
    ctx.lineWidth = 1.2;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + ha.nx * normalLen, p.y + ha.ny * normalLen);
    ctx.stroke();
    ctx.setLineDash([]);

    // Angle between normal and incoming/outgoing vectors
    const nAng = Math.atan2(ha.ny, ha.nx);
    const inAng = Math.atan2(ha.inY, ha.inX);
    const outAng = Math.atan2(ha.outY, ha.outX);
    const dot = Math.max(-1, Math.min(1, ha.inX * ha.nx + ha.inY * ha.ny));
    const deg = Math.round((Math.acos(dot) * 180) / Math.PI);

    ctx.strokeStyle = 'rgba(123, 167, 204, 0.8)';
    ctx.lineWidth = 1.2;
    drawShortestArc(ctx, p.x, p.y, arcRadius, nAng, inAng);
    ctx.strokeStyle = 'rgba(125, 196, 160, 0.8)';
    drawShortestArc(ctx, p.x, p.y, arcRadius, nAng, outAng);

    if (deg > 0) {
      const tx = p.x + ha.nx * (normalLen + 11);
      const ty = p.y + ha.ny * (normalLen + 11);
      ctx.fillStyle = PALETTE.amber;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${deg}°`, tx, ty);
    }
  }

  ctx.restore();
}

function drawShortestArc(ctx, cx, cy, r, a1, a2) {
  let diff = a2 - a1;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, a1, a1 + diff, diff < 0);
  ctx.stroke();
}

function mixTowardChalk(hex, factor) {
  const num = parseInt(hex.slice(1), 16);
  const tr = 232;
  const tg = 230;
  const tb = 223;
  const r = Math.min(255, Math.round(((num >> 16) & 255) + (tr - ((num >> 16) & 255)) * factor));
  const g = Math.min(255, Math.round(((num >> 8) & 255) + (tg - ((num >> 8) & 255)) * factor));
  const b = Math.min(255, Math.round((num & 255) + (tb - (num & 255)) * factor));
  return `rgb(${r},${g},${b})`;
}

export { PIECE_HALF };
