import { WORLD_W, WORLD_H } from './levels.js';
import { MAX_DRAG_PX, MAX_LAUNCH_SPEED } from './physics.js';
import { extractContours } from './contours.js';

export class CyanotypeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.viewW = 1000;
    this.viewH = 600;

    this.paperPattern = this._buildCyanotypePattern();
    this.atmoHatch = this._buildHatchPattern('rgba(239, 236, 230, 0.22)', 8);
    this.bodyHatch = this._buildHatchPattern('rgba(239, 236, 230, 0.34)', 7);
    this.cachedContours = [];
    this.contourDirty = true;
  }

  _buildCyanotypePattern() {
    const off = document.createElement('canvas');
    off.width = 200;
    off.height = 200;
    const c = off.getContext('2d');
    c.fillStyle = '#12263A';
    c.fillRect(0, 0, 200, 200);

    const img = c.getImageData(0, 0, 200, 200);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * 11;
      d[i] = Math.min(255, Math.max(0, d[i] + n * 0.7));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + n * 0.9));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + n));
    }
    c.putImageData(img, 0, 0);

    // Subtle hand-coated cyanotype brush streaks
    c.strokeStyle = 'rgba(239, 236, 230, 0.025)';
    c.lineWidth = 1;
    for (let i = 0; i < 28; i++) {
      const y = Math.random() * 200;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(200, y + (Math.random() - 0.5) * 6);
      c.stroke();
    }
    return this.ctx.createPattern(off, 'repeat');
  }

  _buildHatchPattern(color, size) {
    const off = document.createElement('canvas');
    off.width = size;
    off.height = size;
    const c = off.getContext('2d');
    c.strokeStyle = color;
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, size);
    c.lineTo(size, 0);
    c.moveTo(-size / 2, size / 2);
    c.lineTo(size / 2, -size / 2);
    c.moveTo(size / 2, size * 1.5);
    c.lineTo(size * 1.5, size / 2);
    c.stroke();
    return this.ctx.createPattern(off, 'repeat');
  }

  invalidateContours() {
    this.contourDirty = true;
  }

  resize() {
    const rect = this.canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.viewW = rect.width;
    this.viewH = rect.height;
    this.scale = Math.min(rect.width / WORLD_W, rect.height / WORLD_H);
    this.offsetX = (rect.width - WORLD_W * this.scale) * 0.5;
    this.offsetY = (rect.height - WORLD_H * this.scale) * 0.5;
  }

  screenToWorld(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - this.offsetX) / this.scale,
      y: (clientY - rect.top - this.offsetY) / this.scale
    };
  }

  render(world, ui) {
    const ctx = this.ctx;
    ctx.save();

    // 1. Cyanotype blueprint wash background
    ctx.fillStyle = this.paperPattern || '#12263A';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // 2. Celestial coordinate grid & frame border
    this._drawGrid(ctx);

    // 3. Marching Squares gravitational equipotential contours
    if (ui.showContours) {
      if (world.level.dynamic || this.contourDirty) {
        const step = world.level.dynamic ? 20 : 14;
        this.cachedContours = extractContours(world.bodies, step);
        this.contourDirty = false;
      }
      this._drawContours(ctx, this.cachedContours);
    }

    // 4. Orbital paths for moving moons
    this._drawMoonOrbits(ctx, world);

    // 5. Celestial bodies, atmospheres & capture bands
    for (const b of world.bodies) {
      this._drawBody(ctx, b, world.activeProbe);
    }

    // 6. Mission beacons
    for (const bc of world.beacons) {
      this._drawBeacon(ctx, bc);
    }

    // 7. Live RK4 predictive trajectory (visible when ready or in sandbox launch mode)
    if (world.state === 'ready' || (world.level.sandbox && ui.sbMode === 'launch')) {
      const pred = world.predictTrajectory();
      this._drawPrediction(ctx, pred);
      this._drawAimVector(ctx, world.launchPos, world.aimVec);
    }

    // 8. Launch pad marker
    this._drawLaunchPad(ctx, world.launchPos);

    // 9. Active probes & orbital trails
    for (const p of world.probes) {
      this._drawProbe(ctx, p, p === world.activeProbe);
    }

    // 10. Sandbox ghost body preview
    if (world.level.sandbox && ui.sbMode === 'add' && ui.cursor) {
      this._drawSandboxPreview(ctx, ui.cursor, ui.sbMass, ui.sbAtmo);
    }

    // 11. Plate technical legend
    this._drawPlateLegend(ctx, world);

    ctx.restore();
  }

  _drawGrid(ctx) {
    ctx.strokeStyle = 'rgba(239, 236, 230, 0.06)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_W; x += 50) {
      ctx.moveTo(x, 0); ctx.lineTo(x, WORLD_H);
    }
    for (let y = 0; y <= WORLD_H; y += 50) {
      ctx.moveTo(0, y); ctx.lineTo(WORLD_W, y);
    }
    ctx.stroke();

    // Registration crosshairs every 100px
    ctx.strokeStyle = 'rgba(239, 236, 230, 0.2)';
    ctx.lineWidth = 0.8;
    for (let x = 100; x < WORLD_W; x += 100) {
      for (let y = 100; y < WORLD_H; y += 100) {
        ctx.beginPath();
        ctx.moveTo(x - 3.5, y); ctx.lineTo(x + 3.5, y);
        ctx.moveTo(x, y - 3.5); ctx.lineTo(x, y + 3.5);
        ctx.stroke();
      }
    }

    // Inner chart border
    ctx.strokeStyle = 'rgba(239, 236, 230, 0.28)';
    ctx.lineWidth = 1;
    ctx.strokeRect(8, 8, WORLD_W - 16, WORLD_H - 16);

    ctx.fillStyle = 'rgba(239, 236, 230, 0.42)';
    ctx.font = '9px monospace';
    for (let x = 100; x < WORLD_W; x += 100) {
      ctx.fillText(`${x}`, x + 3, 20);
    }
  }

  _drawContours(ctx, layers) {
    ctx.save();
    for (const layer of layers) {
      const segs = layer.segs;
      if (segs.length === 0) continue;
      ctx.strokeStyle = layer.major
        ? 'rgba(239, 236, 230, 0.22)'
        : 'rgba(239, 236, 230, 0.11)';
      ctx.lineWidth = layer.major ? 1.05 : 0.7;
      ctx.beginPath();
      for (let i = 0; i < segs.length; i += 4) {
        ctx.moveTo(segs[i], segs[i + 1]);
        ctx.lineTo(segs[i + 2], segs[i + 3]);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawMoonOrbits(ctx, world) {
    ctx.save();
    ctx.strokeStyle = 'rgba(239, 236, 230, 0.25)';
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    for (const b of world.bodies) {
      if (typeof b.orbitParent === 'number' && world.bodies[b.orbitParent]) {
        const p = world.bodies[b.orbitParent];
        ctx.beginPath();
        ctx.arc(p.x, p.y, b.orbitR, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawBody(ctx, b, activeProbe) {
    ctx.save();

    // Target orbit capture corridor
    if (b.orbitGoal) {
      const { minR, maxR, sweepRad } = b.orbitGoal;
      ctx.strokeStyle = 'rgba(104, 182, 132, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(b.x, b.y, minR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(b.x, b.y, maxR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Progress arc showing orbital sweep completion
      const pct = activeProbe ? Math.min(1, Math.abs(activeProbe.orbitSweep) / sweepRad) : 0;
      if (pct > 0.01) {
        ctx.strokeStyle = '#68B684';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(b.x, b.y, maxR + 6, -Math.PI / 2, -Math.PI / 2 + pct * Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = '#68B684';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      const label = pct > 0.01 ? `ORBIT LOCK ${Math.round(pct * 100)}%` : 'TARGET ORBIT BAND';
      ctx.fillText(label, b.x, b.y - maxR - 12);
    }

    // Atmosphere aerobraking band
    if (b.atmoR) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.atmoR, 0, Math.PI * 2);
      ctx.fillStyle = this.atmoHatch;
      ctx.fill();
      ctx.strokeStyle = 'rgba(224, 159, 62, 0.65)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#E09F3E';
      ctx.font = '9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('ATMO DRAG', b.x, b.y + b.atmoR + 12);
    }

    // Planet body (cyanotype hatched cross-section)
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = '#0D1C2B';
    ctx.fill();
    ctx.fillStyle = this.bodyHatch;
    ctx.fill();
    ctx.strokeStyle = '#EFECE6';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Inner reticle + stencil label
    ctx.strokeStyle = 'rgba(239, 236, 230, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(b.x - 6, b.y); ctx.lineTo(b.x + 6, b.y);
    ctx.moveTo(b.x, b.y - 6); ctx.lineTo(b.x, b.y + 6);
    ctx.stroke();

    if (b.name) {
      ctx.fillStyle = '#EFECE6';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(b.name, b.x, b.y - b.r - 7);
    }
    ctx.restore();
  }

  _drawBeacon(ctx, bc) {
    ctx.save();
    const r = bc.radius || 22;
    const color = bc.collected ? '#68B684' : '#E09F3E';
    ctx.strokeStyle = color;
    ctx.lineWidth = bc.collected ? 2 : 1.5;

    ctx.beginPath();
    ctx.arc(bc.x, bc.y, r, 0, Math.PI * 2);
    ctx.stroke();

    // Architectural diamond target inside
    ctx.beginPath();
    ctx.moveTo(bc.x, bc.y - 7);
    ctx.lineTo(bc.x + 7, bc.y);
    ctx.lineTo(bc.x, bc.y + 7);
    ctx.lineTo(bc.x - 7, bc.y);
    ctx.closePath();
    if (bc.collected) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.stroke();
    }

    ctx.fillStyle = color;
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(bc.collected ? 'OK' : (bc.label || 'TGT'), bc.x, bc.y - r - 6);
    ctx.restore();
  }

  _drawLaunchPad(ctx, pos) {
    ctx.save();
    ctx.strokeStyle = '#EFECE6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 8, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#E09F3E';
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(239, 236, 230, 0.7)';
    ctx.font = '9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('LAUNCH', pos.x, pos.y + 20);
    ctx.restore();
  }

  _drawAimVector(ctx, pos, aim) {
    const speed = Math.hypot(aim.vx, aim.vy);
    const len = (speed / MAX_LAUNCH_SPEED) * MAX_DRAG_PX;
    const ang = Math.atan2(aim.vy, aim.vx);
    const ex = pos.x + Math.cos(ang) * len;
    const ey = pos.y + Math.sin(ang) * len;

    ctx.save();
    ctx.strokeStyle = '#E09F3E';
    ctx.fillStyle = '#E09F3E';
    ctx.lineWidth = 1.8;

    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    // Arrowhead
    ctx.beginPath();
    ctx.moveTo(ex, ey);
    ctx.lineTo(ex - Math.cos(ang - 0.35) * 10, ey - Math.sin(ang - 0.35) * 10);
    ctx.lineTo(ex - Math.cos(ang + 0.35) * 10, ey - Math.sin(ang + 0.35) * 10);
    ctx.closePath();
    ctx.fill();

    // Technical vector readout box
    const deg = Math.round((-ang * 180) / Math.PI);
    const text = `${Math.round(speed)} m/s // ${deg}°`;
    ctx.font = 'bold 10px monospace';
    const tw = ctx.measureText(text).width + 10;
    const bx = ex + 10;
    const by = ey - 16;
    ctx.fillStyle = '#0D1C2B';
    ctx.strokeStyle = '#E09F3E';
    ctx.lineWidth = 1;
    ctx.fillRect(bx, by, tw, 16);
    ctx.strokeRect(bx, by, tw, 16);
    ctx.fillStyle = '#EFECE6';
    ctx.fillText(text, bx + 5, by + 11);
    ctx.restore();
  }

  _drawPrediction(ctx, pred) {
    const pts = pred.points;
    if (pts.length < 2) return;

    ctx.save();
    ctx.strokeStyle = pred.hitBody ? 'rgba(217, 93, 57, 0.75)' : 'rgba(224, 159, 62, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // 1-second epoch tick dots along predicted curve
    ctx.fillStyle = '#EFECE6';
    for (let i = 42; i < pts.length; i += 42) {
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Impact X marker
    if (pred.hitBody) {
      const last = pts[pts.length - 1];
      ctx.strokeStyle = '#D95D39';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(last.x - 6, last.y - 6); ctx.lineTo(last.x + 6, last.y + 6);
      ctx.moveTo(last.x + 6, last.y - 6); ctx.lineTo(last.x - 6, last.y + 6);
      ctx.stroke();
    }

    // Periapsis marker
    if (pred.periapsis && !pred.hitBody) {
      const pe = pred.periapsis;
      ctx.strokeStyle = '#EFECE6';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(pe.x, pe.y, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(239, 236, 230, 0.8)';
      ctx.font = '9px monospace';
      ctx.fillText(`PE ${pe.alt}`, pe.x + 7, pe.y - 4);
    }

    // Dynamic moving-moon Closest Point of Approach (CPA)
    if (pred.moonCPA) {
      const c = pred.moonCPA;
      ctx.strokeStyle = 'rgba(104, 182, 132, 0.75)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(c.moonX, c.moonY, c.moonR, 0, Math.PI * 2);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(c.moonX, c.moonY);
      ctx.lineTo(c.probeX, c.probeY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#68B684';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(`CPA ${c.dist}`, c.moonX + c.moonR + 5, c.moonY - 4);
    }

    ctx.restore();
  }

  _drawProbe(ctx, p, isActive) {
    ctx.save();

    // Persistent trajectory trace
    if (p.trail.length > 1) {
      for (let i = 1; i < p.trail.length; i++) {
        const a = p.trail[i - 1];
        const b = p.trail[i];
        const alpha = (i / p.trail.length) * (isActive ? 0.9 : 0.45);
        ctx.strokeStyle = b.inAtmo
          ? `rgba(217, 93, 57, ${alpha})`
          : `rgba(239, 236, 230, ${alpha})`;
        ctx.lineWidth = b.inAtmo ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    if (!p.alive) {
      ctx.restore();
      return;
    }

    const ang = Math.atan2(p.vy, p.vx);
    ctx.translate(p.x, p.y);
    ctx.rotate(ang);

    // Thruster exhaust plume
    if (p.firingDir) {
      ctx.strokeStyle = p.firingDir === 'retro' ? '#D95D39' : '#E09F3E';
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (p.firingDir === 'pro') {
        ctx.moveTo(-7, 0); ctx.lineTo(-19 - Math.random() * 6, 0);
      } else if (p.firingDir === 'retro') {
        ctx.moveTo(8, 0); ctx.lineTo(19 + Math.random() * 5, 0);
      } else {
        ctx.moveTo(0, -6); ctx.lineTo(0, -14);
        ctx.moveTo(0, 6); ctx.lineTo(0, 14);
      }
      ctx.stroke();
    }

    // Probe geometric capsule
    ctx.fillStyle = isActive ? '#EFECE6' : '#8FA9BF';
    ctx.strokeStyle = '#0D1C2B';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, -4.5);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-6, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  _drawSandboxPreview(ctx, cur, mass, hasAtmo) {
    const r = Math.round(20 + mass * 5.2);
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 159, 62, 0.75)';
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cur.x, cur.y, r, 0, Math.PI * 2);
    ctx.stroke();
    if (hasAtmo) {
      ctx.beginPath();
      ctx.arc(cur.x, cur.y, r + 48, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawPlateLegend(ctx, world) {
    ctx.save();
    ctx.font = '10px monospace';
    ctx.fillStyle = 'rgba(239, 236, 230, 0.55)';
    ctx.fillText('RK4 INTEGRATOR // MARCHING SQUARES GRAVITY WELLS', 18, WORLD_H - 16);
    ctx.textAlign = 'right';
    ctx.fillText(`EPOCH T+${world.simTime.toFixed(1)}s`, WORLD_W - 18, WORLD_H - 16);
    ctx.restore();
  }
}
