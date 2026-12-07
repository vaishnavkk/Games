import { ELEM, ELEM_META } from './sim.js';

/**
 * High-Res Smooth Fluid & Crisp Vector Renderer for CRUCIBLE.
 * - Composites solids (Sand, Wood, Masonry) cleanly with bilinear upscaling.
 * - Softens liquids (Water, Oil, Acid) and gases/energy (Steam, Fire) via a 1-pass
 *   alpha-feathered kernel plus soft radial falloff wisps and top-surface liquid sheen.
 * - Draws chamber walls & funnels as cached DPR-crisp vector geometry (#252a34)
 *   with 1px top-edge highlights and smooth target sensor fill gauges.
 */

const BASE_RGB = {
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
    this.len = width * height;

    // Layer 1: Solids / Powders (Sand, Cedar Wood, Cracked Stone)
    this.solidCanvas = document.createElement('canvas');
    this.solidCanvas.width = width;
    this.solidCanvas.height = height;
    this.solidCtx = this.solidCanvas.getContext('2d', { alpha: true });
    this.solidImage = this.solidCtx.createImageData(width, height);
    this.solidBytes = this.solidImage.data;

    // Layer 2: Fluids & Gases (Water, Oil, Acid, Fire, Steam) with 1-pass organic soften
    this.fluidCanvas = document.createElement('canvas');
    this.fluidCanvas.width = width;
    this.fluidCanvas.height = height;
    this.fluidCtx = this.fluidCanvas.getContext('2d', { alpha: true });
    this.fluidRaw = new Uint8ClampedArray(this.len * 4);
    this.fluidImage = this.fluidCtx.createImageData(width, height);
    this.fluidBytes = this.fluidImage.data;

    // Layer 3: Cached DPR crisp vector chamber architecture
    this.wallCanvas = document.createElement('canvas');
    this.wallCtx = this.wallCanvas.getContext('2d', { alpha: true });
    this.cachedWallHash = -1;
    this.cachedWallKey = '';

    // Smooth animated display fill per sensor
    this.sensorDisplayRatio = new Map();
    this.timePhase = 0;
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

  computeWallHash(typeArr) {
    let hash = 2166136261;
    for (let i = 0; i < this.len; i++) {
      if (typeArr[i] === ELEM.WALL) {
        hash ^= (i + 1) & 0xffff;
        hash = Math.imul(hash, 16777619);
      }
    }
    return hash >>> 0;
  }

  rebuildWallCache(typeArr, cssWidth, cssHeight, dpr, tf) {
    const pixelW = Math.max(1, Math.round(cssWidth * dpr));
    const pixelH = Math.max(1, Math.round(cssHeight * dpr));
    if (this.wallCanvas.width !== pixelW || this.wallCanvas.height !== pixelH) {
      this.wallCanvas.width = pixelW;
      this.wallCanvas.height = pixelH;
    }

    const wctx = this.wallCtx;
    wctx.save();
    wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wctx.clearRect(0, 0, cssWidth, cssHeight);

    const s = tf.scale;
    const ox = tf.offsetX;
    const oy = tf.offsetY;
    const w = this.w;
    const h = this.h;

    // 1. Crisp matte slate horizontal spans (#252a34)
    wctx.fillStyle = '#252a34';
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      let x = 0;
      while (x < w) {
        if (typeArr[rowOffset + x] !== ELEM.WALL) {
          x++;
          continue;
        }
        const startX = x;
        while (x < w && typeArr[rowOffset + x] === ELEM.WALL) x++;
        const rx = ox + startX * s;
        const ry = oy + y * s;
        const rw = (x - startX) * s;
        // Tiny sub-pixel overlap prevents hairline gaps across rows at non-integer DPR scales
        wctx.fillRect(rx - 0.15, ry - 0.15, rw + 0.3, s + 0.35);
      }
    }

    // 2. Smooth 45-deg bevel triangles on stepped diagonal chutes/ramps
    wctx.beginPath();
    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        if (typeArr[row + x] === ELEM.WALL) continue;
        const nUp = typeArr[row - w + x] === ELEM.WALL;
        const nDown = typeArr[row + w + x] === ELEM.WALL;
        const nLeft = typeArr[row + x - 1] === ELEM.WALL;
        const nRight = typeArr[row + x + 1] === ELEM.WALL;

        const px = ox + x * s;
        const py = oy + y * s;
        const bev = s * 0.55;

        if (nDown && nLeft && !nUp && !nRight) {
          wctx.moveTo(px, py + s);
          wctx.lineTo(px, py + s - bev);
          wctx.lineTo(px + bev, py + s);
          wctx.closePath();
        } else if (nDown && nRight && !nUp && !nLeft) {
          wctx.moveTo(px + s, py + s);
          wctx.lineTo(px + s - bev, py + s);
          wctx.lineTo(px + s, py + s - bev);
          wctx.closePath();
        } else if (nUp && nLeft && !nDown && !nRight) {
          wctx.moveTo(px, py);
          wctx.lineTo(px + bev, py);
          wctx.lineTo(px, py + bev);
          wctx.closePath();
        } else if (nUp && nRight && !nDown && !nLeft) {
          wctx.moveTo(px + s, py);
          wctx.lineTo(px + s - bev, py);
          wctx.lineTo(px + s, py + bev);
          wctx.closePath();
        }
      }
    }
    wctx.fill();

    // 3. Subtle 1px machined top-edge highlight on exposed upper wall surfaces
    wctx.fillStyle = 'rgba(235, 232, 224, 0.12)';
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      let x = 0;
      while (x < w) {
        const idx = rowOffset + x;
        const exposedTop = typeArr[idx] === ELEM.WALL && (y === 0 || typeArr[idx - w] !== ELEM.WALL);
        if (!exposedTop) {
          x++;
          continue;
        }
        const startX = x;
        while (
          x < w &&
          typeArr[rowOffset + x] === ELEM.WALL &&
          (y === 0 || typeArr[rowOffset + x - w] !== ELEM.WALL)
        ) {
          x++;
        }
        wctx.fillRect(ox + startX * s, oy + y * s, (x - startX) * s, 1);
      }
    }

    // 4. Subtle bottom-edge contact shadow for depth
    wctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    for (let y = 0; y < h; y++) {
      const rowOffset = y * w;
      let x = 0;
      while (x < w) {
        const idx = rowOffset + x;
        const exposedBottom =
          typeArr[idx] === ELEM.WALL && (y === h - 1 || typeArr[idx + w] !== ELEM.WALL);
        if (!exposedBottom) {
          x++;
          continue;
        }
        const startX = x;
        while (
          x < w &&
          typeArr[rowOffset + x] === ELEM.WALL &&
          (y === h - 1 || typeArr[rowOffset + x + w] !== ELEM.WALL)
        ) {
          x++;
        }
        wctx.fillRect(ox + startX * s, oy + (y + 1) * s - 1, (x - startX) * s, 1);
      }
    }

    wctx.restore();
  }

  render(ctx, sim, state) {
    const {
      cssWidth,
      cssHeight,
      dpr,
      sensorMetrics,
      hoverCell,
      hoverBlocked,
      brushRadius,
      activeTool,
      paused
    } = state;
    const tf = this.getBoardTransform(cssWidth, cssHeight);
    if (sim.tick <= 1) this.sensorDisplayRatio.clear();
    if (!paused) this.timePhase += 0.06;

    const typeArr = sim.type;
    const lifeArr = sim.life;
    const toneArr = sim.tone;
    const w = this.w;
    const h = this.h;
    const len = this.len;

    const solid = this.solidBytes;
    const fRaw = this.fluidRaw;
    const fOut = this.fluidBytes;

    // Collect sparse radial glow emitters for organic Fire / Steam atmosphere
    const radialWisps = [];

    // 1. Populate Solids layer and Raw Fluid/Gas layer cleanly
    for (let i = 0; i < len; i++) {
      const o = i * 4;
      const el = typeArr[i];

      // Clear both channels cleanly when empty or static vector wall
      if (el === ELEM.EMPTY || el === ELEM.WALL) {
        solid[o + 3] = 0;
        fRaw[o + 3] = 0;
        continue;
      }

      // Solids / Granular powders (Sand, Wood, Cracked Masonry)
      if (el === ELEM.SAND || el === ELEM.WOOD || el === ELEM.CRACKED) {
        fRaw[o + 3] = 0;
        const base = BASE_RGB[el];
        let r = base[0];
        let g = base[1];
        let b = base[2];

        if (el === ELEM.SAND) {
          // Subtle tactile grain variation without visual noise
          const delta = Math.round((((toneArr[i] & 31) / 31) * 2 - 1) * 9);
          r += delta;
          g += delta;
          b += Math.round(delta * 0.85);
        } else if (el === ELEM.WOOD) {
          if (lifeArr[i] > 0) {
            // Burning cedar wood transitions smoothly into glowing ember tones
            const glow = Math.min(1, lifeArr[i] / 28);
            r = Math.round(180 + glow * 43);
            g = Math.round(92 + glow * 76);
            b = Math.round(70 + glow * 32);
          } else {
            const delta = ((Math.floor(i / w) & 1) === 0 ? 3 : -3) + ((toneArr[i] & 3) - 1);
            r += delta;
            g += delta;
            b += delta;
          }
        } else if (el === ELEM.CRACKED) {
          const delta = i % 7 === 0 || (toneArr[i] & 7) === 0 ? -8 : 3;
          r += delta;
          g += delta;
          b += delta;
        }

        solid[o] = r < 0 ? 0 : r > 255 ? 255 : r;
        solid[o + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
        solid[o + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
        solid[o + 3] = 255;
        continue;
      }

      // Fluids & Gases (Water, Oil, Acid, Fire, Steam)
      solid[o + 3] = 0;

      if (el === ELEM.FIRE) {
        // Warm ember (#dfb074) -> muted terracotta (#d96b6b) with soft alpha falloff
        const f = Math.min(1, lifeArr[i] / 85);
        fRaw[o] = Math.round(217 + (223 - 217) * f);
        fRaw[o + 1] = Math.round(107 + (176 - 107) * f);
        fRaw[o + 2] = Math.round(107 + (116 - 107) * f);
        fRaw[o + 3] = Math.round(145 + 105 * f);
        if ((i & 7) === (sim.tick & 7)) {
          radialWisps.push(i % w, Math.floor(i / w), 1, f);
        }
        continue;
      }

      if (el === ELEM.STEAM) {
        // Soft translucent mist (#aeb6bf) fading gracefully as it cools
        const f = Math.min(1, lifeArr[i] / 240);
        fRaw[o] = 174;
        fRaw[o + 1] = 182;
        fRaw[o + 2] = 191;
        fRaw[o + 3] = Math.round(55 + 135 * f);
        if ((i % 13) === (sim.tick & 7)) {
          radialWisps.push(i % w, Math.floor(i / w), 2, f);
        }
        continue;
      }

      const base = BASE_RGB[el];
      let delta = (toneArr[i] & 3) - 1;

      // Subtle lighter surface sheen on exposed upper Water & Acid meniscus pixels
      if (el === ELEM.WATER || el === ELEM.ACID) {
        const y = Math.floor(i / w);
        const above = y === 0 ? ELEM.EMPTY : typeArr[i - w];
        if (above === ELEM.EMPTY || above === ELEM.STEAM || above === ELEM.FIRE) {
          delta += 22;
        }
      }

      const r = base[0] + delta;
      const g = base[1] + delta;
      const b = base[2] + delta;
      fRaw[o] = r < 0 ? 0 : r > 255 ? 255 : r;
      fRaw[o + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      fRaw[o + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      fRaw[o + 3] = el === ELEM.WATER ? 236 : el === ELEM.ACID ? 242 : 244;
    }

    // 2. 1-pass organic softening kernel on fluid/gas RGBA buffer (smooths harsh edges & ripples)
    const stride = w * 4;
    for (let y = 0; y < h; y++) {
      const yUp = y > 0 ? -stride : 0;
      const yDown = y < h - 1 ? stride : 0;
      const rowOff = y * stride;

      for (let x = 0; x < w; x++) {
        const o = rowOff + x * 4;
        const cA = fRaw[o + 3];
        const lA = x > 0 ? fRaw[o - 1] : 0;
        const rA = x < w - 1 ? fRaw[o + 7] : 0;
        const uA = y > 0 ? fRaw[o + yUp + 3] : 0;
        const dA = y < h - 1 ? fRaw[o + yDown + 3] : 0;

        const wSum = cA * 4 + lA + rA + uA + dA;
        if (wSum === 0) {
          fOut[o + 3] = 0;
          continue;
        }

        const cW = cA * 4;
        const lW = x > 0 ? lA : 0;
        const rW = x < w - 1 ? rA : 0;
        const uW = y > 0 ? uA : 0;
        const dW = y < h - 1 ? dA : 0;

        fOut[o] = Math.round(
          (fRaw[o] * cW +
            (x > 0 ? fRaw[o - 4] * lW : 0) +
            (x < w - 1 ? fRaw[o + 4] * rW : 0) +
            (y > 0 ? fRaw[o + yUp] * uW : 0) +
            (y < h - 1 ? fRaw[o + yDown] * dW : 0)) /
            wSum
        );
        fOut[o + 1] = Math.round(
          (fRaw[o + 1] * cW +
            (x > 0 ? fRaw[o - 3] * lW : 0) +
            (x < w - 1 ? fRaw[o + 5] * rW : 0) +
            (y > 0 ? fRaw[o + yUp + 1] * uW : 0) +
            (y < h - 1 ? fRaw[o + yDown + 1] * dW : 0)) /
            wSum
        );
        fOut[o + 2] = Math.round(
          (fRaw[o + 2] * cW +
            (x > 0 ? fRaw[o - 2] * lW : 0) +
            (x < w - 1 ? fRaw[o + 6] * rW : 0) +
            (y > 0 ? fRaw[o + yUp + 2] * uW : 0) +
            (y < h - 1 ? fRaw[o + yDown + 2] * dW : 0)) /
            wSum
        );
        // Gentle edge feathering for translucent cohesive pools & gases
        fOut[o + 3] = Math.min(255, Math.round(wSum / 8));
      }
    }

    this.solidCtx.putImageData(this.solidImage, 0, 0);
    this.fluidCtx.putImageData(this.fluidImage, 0, 0);

    // 3. Draw onto DPR-scaled main canvas with high-quality bilinear interpolation
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#14161b';
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Solids & Sand
    ctx.drawImage(this.solidCanvas, tf.offsetX, tf.offsetY, tf.boardW, tf.boardH);

    // Softened Liquids & Gases
    ctx.drawImage(this.fluidCanvas, tf.offsetX, tf.offsetY, tf.boardW, tf.boardH);

    // Subtle soft radial alpha falloff around active Fire & Steam plumes
    const maxWisps = Math.min(radialWisps.length, 48 * 4);
    for (let k = 0; k < maxWisps; k += 4) {
      const gx = tf.offsetX + (radialWisps[k] + 0.5) * tf.scale;
      const gy = tf.offsetY + (radialWisps[k + 1] + 0.5) * tf.scale;
      const kind = radialWisps[k + 2];
      const f = radialWisps[k + 3];
      const rad = (kind === 1 ? 3.2 : 4.2) * tf.scale;

      const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, rad);
      if (kind === 1) {
        grad.addColorStop(0, `rgba(223, 176, 116, ${(0.14 * f).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(217, 107, 107, ${(0.07 * f).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(217, 107, 107, 0)');
      } else {
        grad.addColorStop(0, `rgba(174, 182, 191, ${(0.08 * f).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(174, 182, 191, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Crisp Anti-Aliased Vector Chamber Hardware Layer (WALLs cached at full DPR)
    const wallHash = this.computeWallHash(typeArr);
    const wallKey = `${cssWidth}x${cssHeight}@${dpr}`;
    if (wallHash !== this.cachedWallHash || wallKey !== this.cachedWallKey) {
      this.rebuildWallCache(typeArr, cssWidth, cssHeight, dpr, tf);
      this.cachedWallHash = wallHash;
      this.cachedWallKey = wallKey;
    }
    ctx.drawImage(this.wallCanvas, 0, 0, cssWidth, cssHeight);

    // Subtle matte hairline perimeter frame
    ctx.strokeStyle = 'rgba(235, 232, 224, 0.09)';
    ctx.lineWidth = 1;
    ctx.strokeRect(
      Math.round(tf.offsetX) + 0.5,
      Math.round(tf.offsetY) + 0.5,
      Math.round(tf.boardW),
      Math.round(tf.boardH)
    );

    // 5. Crisp Vector Target Sensors with Smooth Animated Fill Rings & Progress Bars
    if (sensorMetrics && sensorMetrics.length > 0) {
      const fontSize = Math.max(10, Math.round(tf.scale * 3.0));
      ctx.font = `600 ${fontSize}px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;

      for (const sm of sensorMetrics) {
        const { sensor, ratio, satisfied, hasContaminant, contaminantName, lockPulse } = sm;
        const targetRatio = Math.max(0, Math.min(1, ratio || 0));
        const prevDisp = this.sensorDisplayRatio.get(sensor.id) ?? targetRatio;
        const smoothRatio = prevDisp + (targetRatio - prevDisp) * 0.22;
        this.sensorDisplayRatio.set(sensor.id, Math.abs(targetRatio - smoothRatio) < 0.002 ? targetRatio : smoothRatio);

        const sx = tf.offsetX + sensor.x * tf.scale;
        const sy = tf.offsetY + sensor.y * tf.scale;
        const sw = sensor.w * tf.scale;
        const sh = sensor.h * tf.scale;
        const elMeta = ELEM_META[sensor.targetType] || ELEM_META[ELEM.WATER];
        const warn = !satisfied && Boolean(hasContaminant);
        const accent = satisfied ? '#7dc4a0' : warn ? '#dfb074' : elMeta.color;

        ctx.save();

        // Subtle one-shot confirmation pulse when locking at 100%
        if (lockPulse && lockPulse > 0) {
          const p = 1 - lockPulse;
          const exp = p * 7;
          ctx.save();
          ctx.strokeStyle = '#7dc4a0';
          ctx.globalAlpha = lockPulse * 0.65;
          ctx.lineWidth = 1.5;
          this.roundRect(ctx, sx - exp, sy - exp, sw + exp * 2, sh + exp * 2, 4 + exp * 0.4);
          ctx.stroke();
          ctx.restore();
        }

        // Chamber frame & smooth vertical fill sheen inside sensor region
        ctx.fillStyle = satisfied
          ? 'rgba(125, 196, 160, 0.08)'
          : warn
          ? 'rgba(223, 176, 116, 0.07)'
          : 'rgba(235, 232, 224, 0.025)';
        this.roundRect(ctx, sx, sy, sw, sh, 4);
        ctx.fill();

        if (smoothRatio > 0.01) {
          ctx.save();
          this.roundRect(ctx, sx, sy, sw, sh, 4);
          ctx.clip();
          const fillH = sh * smoothRatio;
          ctx.fillStyle = satisfied ? 'rgba(125, 196, 160, 0.16)' : 'rgba(235, 232, 224, 0.06)';
          ctx.fillRect(sx, sy + sh - fillH, sw, fillH);
          ctx.restore();
        }

        ctx.strokeStyle = accent;
        ctx.globalAlpha = satisfied ? 0.92 : warn ? 0.85 : 0.58;
        ctx.lineWidth = satisfied ? 1.5 : 1.1;
        if (!satisfied) ctx.setLineDash([4, 3]);
        this.roundRect(ctx, sx, sy, sw, sh, 4);
        ctx.stroke();
        ctx.setLineDash([]);

        // Readout badge + mini ring gauge + progress bar
        const pct = Math.min(100, Math.round(targetRatio * 100));
        const labelText = warn && contaminantName ? `${elMeta.name} ${pct}% · !${contaminantName}` : `${elMeta.name} ${pct}%`;
        const lx = sx + sw * 0.5;
        const ly = sy + sh * 0.5;
        const ringR = Math.max(4, tf.scale * 1.15);
        const tw = ctx.measureText(labelText).width;
        const padX = Math.max(6, tf.scale * 1.3);
        const badgeW = tw + ringR * 2 + padX * 2.3;
        const badgeH = Math.max(15, fontSize + 7);
        const bx = lx - badgeW * 0.5;
        const by = ly - badgeH * 0.5;

        ctx.globalAlpha = 0.88;
        ctx.fillStyle = '#14161b';
        this.roundRect(ctx, bx, by, badgeW, badgeH, 3);
        ctx.fill();

        ctx.globalAlpha = 0.45;
        ctx.strokeStyle = satisfied
          ? 'rgba(125, 196, 160, 0.55)'
          : warn
          ? 'rgba(223, 176, 116, 0.65)'
          : 'rgba(235, 232, 224, 0.16)';
        ctx.lineWidth = 1;
        this.roundRect(ctx, bx, by, badgeW, badgeH, 3);
        ctx.stroke();

        // Circular animated ring indicator
        const rcx = bx + padX + ringR;
        const rcy = ly - 0.5;
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = '#8e939e';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(rcx, rcy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        if (smoothRatio > 0.005) {
          ctx.globalAlpha = 0.96;
          ctx.strokeStyle = accent;
          ctx.lineWidth = 1.8;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(rcx, rcy, ringR, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * smoothRatio);
          ctx.stroke();
        }

        // Crisp monospace percentage text
        ctx.globalAlpha = 0.96;
        ctx.fillStyle = satisfied ? '#7dc4a0' : warn ? '#dfb074' : '#e8e6df';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, rcx + ringR + padX * 0.55, ly - 0.5);

        // Smooth bottom progress bar inside the sensor frame
        const barPad = Math.max(4, tf.scale * 1.2);
        const barW = Math.max(8, sw - barPad * 2);
        const barH = 2.5;
        const barX = sx + barPad;
        const barY = sy + sh - barH - 3;

        ctx.globalAlpha = 0.24;
        ctx.fillStyle = '#8e939e';
        this.roundRect(ctx, barX, barY, barW, barH, 1.25);
        ctx.fill();

        if (smoothRatio > 0.005) {
          ctx.globalAlpha = 0.92;
          ctx.fillStyle = accent;
          this.roundRect(ctx, barX, barY, Math.max(2.5, barW * smoothRatio), barH, 1.25);
          ctx.fill();
        }

        ctx.restore();
      }
    }

    // 6. Crisp circular brush cursor preview ring
    if (hoverCell) {
      const bx = tf.offsetX + hoverCell.x * tf.scale;
      const by = tf.offsetY + hoverCell.y * tf.scale;
      const br = Math.max(4, (brushRadius + 0.5) * tf.scale);
      const toolMeta = ELEM_META[activeTool] || ELEM_META[ELEM.SAND];
      const cursorColor = hoverBlocked ? '#dfb074' : activeTool === ELEM.EMPTY ? '#d96b6b' : toolMeta.color;

      ctx.save();
      ctx.fillStyle = cursorColor;
      ctx.globalAlpha = hoverBlocked ? 0.06 : 0.09;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = cursorColor;
      ctx.globalAlpha = hoverBlocked ? 0.55 : 0.8;
      ctx.lineWidth = 1.25;
      if (hoverBlocked) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Tiny crisp center pip
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = cursorColor;
      ctx.beginPath();
      ctx.arc(bx, by, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Quiet pause overlay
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

  roundRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w * 0.5, h * 0.5);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }
}
