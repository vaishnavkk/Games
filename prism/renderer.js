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

  // 1. Deep dark laboratory slate
  ctx.fillStyle = '#06080d';
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  // Board cavity subtle gradient
  const grad = ctx.createRadialGradient(
    tf.offsetX + tf.boardW * 0.5,
    tf.offsetY + tf.boardH * 0.5,
    tf.cell * 0.5,
    tf.offsetX + tf.boardW * 0.5,
    tf.offsetY + tf.boardH * 0.5,
    Math.max(tf.boardW, tf.boardH) * 0.72
  );
  grad.addColorStop(0, '#0b101b');
  grad.addColorStop(1, '#06080d');
  ctx.fillStyle = grad;
  ctx.fillRect(tf.offsetX, tf.offsetY, tf.boardW, tf.boardH);

  // 2. Optical snap-grid lines & node pips
  ctx.strokeStyle = '#141b26';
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
  ctx.fillStyle = '#1f2b3d';
  for (let gx = 1; gx < GRID_COLS; gx++) {
    for (let gy = 1; gy < GRID_ROWS; gy++) {
      const p = gridToPixel(gx, gy, tf);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Board perimeter frame
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(tf.offsetX, tf.offsetY, tf.boardW, tf.boardH);

  // Snap target preview while dragging
  if (dragState && dragState.snapX != null && dragState.snapY != null) {
    const sp = gridToPixel(dragState.snapX, dragState.snapY, tf);
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, tf.cell * 0.44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Laser beams with authentic additive bloom
  renderBeams(ctx, trace.segments, tf, nowMs);

  // 4. Static walls
  for (const wall of level.walls || []) {
    renderWall(ctx, wall, tf);
  }

  // 5. Emitters
  for (const em of level.emitters) {
    renderEmitter(ctx, em, tf, nowMs);
  }

  // 6. Receivers
  for (const rec of level.receivers) {
    const recMask = trace.receiverMasks.get(rec.id) || 0;
    renderReceiver(ctx, rec, recMask, tf, chargeRatio, nowMs);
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

function renderBeams(ctx, segments, tf, nowMs) {
  if (!segments || segments.length === 0) return;

  const pulse = 0.92 + 0.08 * Math.sin(nowMs * 0.008);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const seg of segments) {
    const p1 = gridToPixel(seg.x1, seg.y1, tf);
    const p2 = gridToPixel(seg.x2, seg.y2, tf);
    const hex = seg.color || '#ffffff';

    // Wide outer atmospheric halo
    ctx.strokeStyle = hex;
    ctx.globalAlpha = 0.2 * pulse;
    ctx.lineWidth = Math.max(8, tf.cell * 0.22);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    // Medium saturated glow
    ctx.globalAlpha = 0.52 * pulse;
    ctx.lineWidth = Math.max(4, tf.cell * 0.095);
    ctx.shadowColor = hex;
    ctx.shadowBlur = tf.cell * 0.28;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();

    // Razor-sharp bright filament core
    ctx.shadowBlur = 0;
    ctx.strokeStyle = seg.mask === 7 ? '#ffffff' : mixTowardWhite(hex, 0.55);
    ctx.globalAlpha = 0.96;
    ctx.lineWidth = Math.max(1.8, tf.cell * 0.036);
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.stroke();
  }

  ctx.restore();
}

function renderEmitter(ctx, em, tf, nowMs) {
  const p = gridToPixel(em.x, em.y, tf);
  const rad = degToRad(em.angleDeg || 0);
  const r = tf.cell * 0.3;
  const hex = MASK_HEX[em.mask] || '#ffffff';

  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(rad);

  // Housing body
  ctx.fillStyle = '#111827';
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-r * 0.95, -r * 0.62, r * 1.75, r * 1.24, r * 0.24);
  ctx.fill();
  ctx.stroke();

  // Emitter cooling fins
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.2;
  for (const fx of [-r * 0.55, -r * 0.25, r * 0.05]) {
    ctx.beginPath();
    ctx.moveTo(fx, -r * 0.44);
    ctx.lineTo(fx, r * 0.44);
    ctx.stroke();
  }

  // Glowing aperture nozzle
  const glow = 0.8 + 0.2 * Math.sin(nowMs * 0.006);
  ctx.fillStyle = hex;
  ctx.shadowColor = hex;
  ctx.shadowBlur = 10 * glow;
  ctx.beginPath();
  ctx.arc(r * 0.65, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function renderReceiver(ctx, rec, currentMask, tf, chargeRatio, nowMs) {
  const p = gridToPixel(rec.x, rec.y, tf);
  const r = tf.cell * RECEIVER_RADIUS;
  const reqHex = MASK_HEX[rec.requiredMask] || '#ffffff';
  const curHex = MASK_HEX[currentMask] || null;
  const matched = currentMask === rec.requiredMask;

  ctx.save();

  // Outer dashed target ring
  ctx.strokeStyle = reqHex;
  ctx.globalAlpha = matched ? 0.95 : 0.42;
  ctx.lineWidth = matched ? 2.4 : 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inner dark socket
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.78, 0, Math.PI * 2);
  ctx.fill();

  // Currently received color core
  if (curHex) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = curHex;
    ctx.shadowColor = curHex;
    ctx.shadowBlur = matched ? 18 : 8;
    ctx.globalAlpha = matched ? 0.85 : 0.45;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (matched ? 0.56 : 0.4), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // Unpowered center pip indicating target color
    ctx.fillStyle = reqHex;
    ctx.globalAlpha = 0.25 + 0.1 * Math.sin(nowMs * 0.004);
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  // 400ms charge lock ring when all receivers match
  if (matched && chargeRatio > 0) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * 1.18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, chargeRatio));
    ctx.stroke();
  }

  // Color label underneath receiver
  const label = MASK_NAME[rec.requiredMask] || '';
  ctx.globalAlpha = matched ? 0.95 : 0.68;
  ctx.fillStyle = reqHex;
  ctx.font = `600 ${Math.max(9, Math.round(tf.cell * 0.16))}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(label, p.x, p.y + r + 5);

  ctx.restore();
}

function renderWall(ctx, wall, tf) {
  const { ax, ay, bx, by } = getSegmentEndpoints(wall);
  const p1 = gridToPixel(ax, ay, tf);
  const p2 = gridToPixel(bx, by, tf);

  ctx.save();
  ctx.lineCap = 'butt';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = Math.max(7, tf.cell * 0.14);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = Math.max(3, tf.cell * 0.06);
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(p1.x, p1.y);
  ctx.lineTo(p2.x, p2.y);
  ctx.stroke();
  ctx.restore();
}

function renderPiece(ctx, piece, tf, isSelected, nowMs) {
  const center = gridToPixel(piece.x, piece.y, tf);

  ctx.save();

  // Selection ring
  if (isSelected) {
    const pulse = 0.72 + 0.28 * Math.sin(nowMs * 0.008);
    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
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

    // Equilateral glass triangle pointing along dispersion exit axis
    const pts = [
      { x: -r * 0.65, y: -r * 0.85 },
      { x: r * 0.92, y: 0 },
      { x: -r * 0.65, y: r * 0.85 }
    ];

    const glassGrad = ctx.createLinearGradient(-r, -r, r, r);
    glassGrad.addColorStop(0, 'rgba(186, 230, 253, 0.24)');
    glassGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.12)');
    glassGrad.addColorStop(1, 'rgba(56, 189, 248, 0.28)');

    ctx.fillStyle = glassGrad;
    ctx.strokeStyle = isSelected ? '#7dd3fc' : '#bae6fd';
    ctx.lineWidth = isSelected ? 2.2 : 1.7;
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = isSelected ? 14 : 6;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Micro RGB spectrum ticks inside prism exit edge
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1.6;
    const ticks = [
      { y: -r * 0.26, c: '#ff3b5c' },
      { y: 0, c: '#2ed573' },
      { y: r * 0.26, c: '#38bdf8' }
    ];
    for (const tk of ticks) {
      ctx.strokeStyle = tk.c;
      ctx.beginPath();
      ctx.moveTo(0, tk.y);
      ctx.lineTo(r * 0.35, tk.y);
      ctx.stroke();
    }
  } else {
    const { ax, ay, bx, by } = getSegmentEndpoints(piece);
    const p1 = gridToPixel(ax, ay, tf);
    const p2 = gridToPixel(bx, by, tf);

    if (piece.type === 'mirror') {
      // Backing casing
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = Math.max(6, tf.cell * 0.12);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Polished silver reflective surface
      ctx.strokeStyle = isSelected ? '#ffffff' : '#e2e8f0';
      ctx.shadowColor = '#94a3b8';
      ctx.shadowBlur = isSelected ? 10 : 4;
      ctx.lineWidth = Math.max(2.6, tf.cell * 0.05);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    } else if (piece.type === 'splitter') {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.38)';
      ctx.lineWidth = Math.max(6, tf.cell * 0.11);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.strokeStyle = '#bae6fd';
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = Math.max(2.2, tf.cell * 0.045);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (piece.type === 'filter') {
      const hex = MASK_HEX[piece.channelMask] || '#ffffff';
      ctx.lineCap = 'round';
      ctx.strokeStyle = hex;
      ctx.shadowColor = hex;
      ctx.shadowBlur = 10;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(6, tf.cell * 0.12);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    // Center pivot knob
    ctx.shadowBlur = 0;
    ctx.fillStyle = isSelected ? '#38bdf8' : '#0f172a';
    ctx.strokeStyle = isSelected ? '#ffffff' : '#64748b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(center.x, center.y, Math.max(3.5, tf.cell * 0.065), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function renderAngleTelemetry(ctx, hitAngles, tf) {
  ctx.save();
  ctx.font = `600 ${Math.max(9, Math.round(tf.cell * 0.155))}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

  const normalLen = tf.cell * 0.48;
  const arcRadius = tf.cell * 0.25;

  for (const ha of hitAngles) {
    const p = gridToPixel(ha.x, ha.y, tf);

    // Surface normal dashed vector
    ctx.strokeStyle = '#ffb800';
    ctx.lineWidth = 1.25;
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

    // Draw shortest arcs from normal to incoming and reflected rays
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.78)';
    ctx.lineWidth = 1.2;
    drawShortestArc(ctx, p.x, p.y, arcRadius, nAng, inAng);
    ctx.strokeStyle = 'rgba(46, 213, 115, 0.78)';
    drawShortestArc(ctx, p.x, p.y, arcRadius, nAng, outAng);

    if (deg > 0) {
      const tx = p.x + ha.nx * (normalLen + 10);
      const ty = p.y + ha.ny * (normalLen + 10);
      ctx.fillStyle = '#ffb800';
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

function mixTowardWhite(hex, factor) {
  const num = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((num >> 16) & 255) + (255 - ((num >> 16) & 255)) * factor));
  const g = Math.min(255, Math.round(((num >> 8) & 255) + (255 - ((num >> 8) & 255)) * factor));
  const b = Math.min(255, Math.round((num & 255) + (255 - (num & 255)) * factor));
  return `rgb(${r},${g},${b})`;
}

export { PIECE_HALF };
