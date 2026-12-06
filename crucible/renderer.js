import { ELEM, ELEM_META } from './sim.js';

/**
 * Direct Uint32Array ImageData renderer with crisp integer-friendly pixel scaling
 * and calm matte overlays for Target Sensors & Hover Brush.
 */

// Pack RGB byte triplets cleanly into little-endian ABGR 32-bit pixels (0xAABBGGRR)
function packRgb(r, g, b, a = 255) {
  return ((a & 255) << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
}

const BG_COLOR_PIXEL = packRgb(20, 22, 27); // #14161b matte charcoal

const BASE_RGB = {
  [ELEM.EMPTY]: [20, 22, 27],     // #14161b
  [ELEM.WALL]: [43, 48, 58],      // #2b303a matte slate
  [ELEM.CRACKED]: [72, 77, 87],   // #484d57 fractured masonry
  [ELEM.WOOD]: [122, 92, 67],     // #7a5c43 warm muted cedar
  [ELEM.SAND]: [214, 184, 141],   // #d6b88d desert sand
  [ELEM.WATER]: [91, 143, 185],   // #5b8fb9 muted steel blue
  [ELEM.OIL]: [59, 61, 43],       // #3b3d2b dark olive-charcoal
  [ELEM.FIRE]: [217, 107, 107],   // #d96b6b soft terracotta
  [ELEM.STEAM]: [174, 182, 191],  // #aeb6bf pale mist
  [ELEM.ACID]: [125, 196, 160]    // #7dc4a0 muted sage-lime
};

export class CrucibleRenderer {
  constructor(width, height) {
    this.w = width;
    this.h = height;
    this.offscreen = document.createElement('canvas');
    this.offscreen.width = width;
    this.offscreen.height = height;
    this.offCtx = this.offscreen.getContext('2d', { alpha: false });
    this.imageData = this.offCtx.createImageData(width, height);
    this.pixels = new Uint32Array(this.imageData.data.buffer);
  }

  getBoardTransform(cssWidth, cssHeight) {
    const padX = Math.max(8, Math.min(24, cssWidth * 0.025));
    const padY = Math.max(8, Math.min(24, cssHeight * 0.025));
    const availW = Math.max(120, cssWidth - padX * 2);
    const availH = Math.max(90, cssHeight - padY * 2);
    const scale = Math.min(availW / this.w, availH / this.h);
    const boardW = this.w * scale;
    const boardH = this.h * scale;
    const offsetX = (cssWidth - boardW) * 0.5;
    const offsetY = (cssHeight - boardH) * 0.5;
    return { scale, boardW, boardH, offsetX, offsetY };
  }

  clientToGrid(px, py, tf) {
    return {
      x: (px - tf.offsetX) / tf.scale,
      y: (py - tf.offsetY) / tf.scale
    };
  }

  render(ctx, sim, state) {
    const { cssWidth, cssHeight, dpr, sensorMetrics, hoverCell, brushRadius, activeTool, paused } = state;
    const tf = this.getBoardTransform(cssWidth, cssHeight);

    // 1. Direct Uint32Array pixel write for 30,000 cells
    const typeArr = sim.type;
    const lifeArr = sim.life;
    const toneArr = sim.tone;
    const pxArr = this.pixels;
    const len = this.w * this.h;

    for (let i = 0; i < len; i++) {
      const el = typeArr[i];
      if (el === ELEM.EMPTY) {
        pxArr[i] = BG_COLOR_PIXEL;
        continue;
      }

      if (el === ELEM.FIRE) {
        // Soft terracotta (#d96b6b) -> warm ember amber (#dfb074)
        const f = Math.min(1, lifeArr[i] / 90);
        const r = Math.round(217 + (223 - 217) * f);
        const g = Math.round(107 + (176 - 107) * f);
        const b = Math.round(107 + (116 - 107) * f);
        pxArr[i] = packRgb(r, g, b);
        continue;
      }

      const base = BASE_RGB[el] || BASE_RGB[ELEM.WALL];
      let delta = 0;

      if (el === ELEM.SAND) {
        // Subtle ±4% per-particle luminance variation
        delta = Math.round((((toneArr[i] & 31) / 31) * 2 - 1) * 10);
      } else if (el === ELEM.CRACKED) {
        // Subtle masonry fissure texture
        delta = ((i % 7 === 0 || ((toneArr[i] & 7) === 0)) ? -9 : 3);
      } else if (el === ELEM.WOOD) {
        delta = ((Math.floor(i / this.w) & 1) === 0 ? 4 : -4) + ((toneArr[i] & 3) - 1);
      } else if (el === ELEM.STEAM) {
        // Slightly dimmer mist as it ages while staying translucent look over #14161b
        const k = 0.55 + 0.45 * (Math.min(240, lifeArr[i]) / 240);
        pxArr[i] = packRgb(
          Math.round(20 + (base[0] - 20) * k),
          Math.round(22 + (base[1] - 22) * k),
          Math.round(27 + (base[2] - 27) * k)
        );
        continue;
      } else if (el === ELEM.WATER || el === ELEM.ACID || el === ELEM.OIL) {
        delta = ((toneArr[i] & 7) - 3);
      }

      const r = Math.max(0, Math.min(255, base[0] + delta));
      const g = Math.max(0, Math.min(255, base[1] + delta));
      const b = Math.max(0, Math.min(255, base[2] + delta));
      pxArr[i] = packRgb(r, g, b);
    }

    this.offCtx.putImageData(this.imageData, 0, 0);

    // 2. Blit pixelated simulation grid onto main Canvas
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#14161b';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.offscreen, tf.offsetX, tf.offsetY, tf.boardW, tf.boardH);

    // Subtle hairline grid frame
    ctx.strokeStyle = 'rgba(235, 232, 224, 0.09)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.round(tf.offsetX) + 0.5,
      Math.round(tf.offsetY) + 0.5,
      Math.round(tf.boardW),
      Math.round(tf.boardH)
    );

    // 3. Draw Target Sensors cleanly in vector overlay
    if (sensorMetrics && sensorMetrics.length > 0) {
      ctx.font = `500 ${Math.max(10, Math.round(tf.scale * 3.1))}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
      for (const sm of sensorMetrics) {
        const { sensor, ratio, satisfied } = sm;
        const sx = tf.offsetX + sensor.x * tf.scale;
        const sy = tf.offsetY + sensor.y * tf.scale;
        const sw = sensor.w * tf.scale;
        const sh = sensor.h * tf.scale;
        const elMeta = ELEM_META[sensor.targetType] || ELEM_META[ELEM.WATER];

        ctx.save();
        ctx.fillStyle = satisfied ? 'rgba(125, 196, 160, 0.08)' : 'rgba(235, 232, 224, 0.03)';
        ctx.fillRect(sx, sy, sw, sh);

        ctx.strokeStyle = satisfied ? '#7dc4a0' : elMeta.color;
        ctx.globalAlpha = satisfied ? 0.95 : 0.65;
        ctx.lineWidth = satisfied ? 1.5 : 1.1;
        ctx.setLineDash([4, 3]);
        ctx.strokeRect(sx, sy, sw, sh);
        ctx.setLineDash([]);

        const pct = Math.min(100, Math.round((ratio || 0) * 100));
        const labelText = `${elMeta.name} ${pct}%`;
        const lx = sx + sw * 0.5;
        const ly = sy + sh * 0.5;
        const tw = ctx.measureText(labelText).width;
        const padX = Math.max(4, tf.scale * 1.1);
        const pillH = Math.max(12, tf.scale * 4.2);

        ctx.globalAlpha = 0.84;
        ctx.fillStyle = '#14161b';
        ctx.fillRect(lx - tw * 0.5 - padX, ly - pillH * 0.5, tw + padX * 2, pillH);

        ctx.globalAlpha = 0.96;
        ctx.fillStyle = satisfied ? '#7dc4a0' : '#e8e6df';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, lx, ly);
        ctx.restore();
      }
    }

    // 4. Subtle brush preview ring
    if (hoverCell) {
      const bx = tf.offsetX + hoverCell.x * tf.scale;
      const by = tf.offsetY + hoverCell.y * tf.scale;
      const br = Math.max(4, (brushRadius + 0.5) * tf.scale);
      const toolMeta = ELEM_META[activeTool] || ELEM_META[ELEM.SAND];
      ctx.save();
      ctx.strokeStyle = activeTool === ELEM.EMPTY ? '#d96b6b' : toolMeta.color;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Quiet pause watermark if paused
    if (paused) {
      ctx.save();
      ctx.fillStyle = 'rgba(20, 22, 27, 0.48)';
      ctx.fillRect(tf.offsetX, tf.offsetY, tf.boardW, tf.boardH);
      ctx.fillStyle = '#e8e6df';
      ctx.font = `600 13px "JetBrains Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAUSED [SPACE]', tf.offsetX + tf.boardW * 0.5, tf.offsetY + tf.boardH * 0.5);
      ctx.restore();
    }

    ctx.restore();
  }
}
