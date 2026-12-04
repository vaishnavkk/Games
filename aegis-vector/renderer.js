import { CORE_RADIUS, INTERCEPTOR_SPEED } from './engine.js';
import { solveLeadIntercept } from './ai.js';

/**
 * Canvas2D Tactical Radar Renderer for AEGIS VECTOR.
 */
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  let width = 600;
  let height = 600;
  let dpr = 1;
  let cx = 300;
  let cy = 300;
  let radarR = 260;
  let staticGridCanvas = null;

  function toPx(nx, ny) {
    return {
      x: cx + nx * radarR,
      y: cy + ny * radarR
    };
  }

  function toNorm(px, py) {
    return {
      x: (px - cx) / radarR,
      y: (py - cy) / radarR
    };
  }

  function buildStaticGrid() {
    staticGridCanvas = document.createElement('canvas');
    staticGridCanvas.width = canvas.width;
    staticGridCanvas.height = canvas.height;
    const g = staticGridCanvas.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Outer radar disc
    g.fillStyle = '#071118';
    g.beginPath();
    g.arc(cx, cy, radarR, 0, Math.PI * 2);
    g.fill();

    // Range rings (33%, 66%, 100%)
    g.strokeStyle = 'rgba(0, 255, 157, 0.16)';
    g.lineWidth = 1;
    for (const frac of [0.33, 0.66, 1.0]) {
      g.beginPath();
      g.arc(cx, cy, radarR * frac, 0, Math.PI * 2);
      g.stroke();
    }

    // Radial spokes every 30 deg
    g.strokeStyle = 'rgba(0, 255, 157, 0.09)';
    for (let deg = 0; deg < 360; deg += 30) {
      const a = (deg * Math.PI) / 180;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * radarR * CORE_RADIUS, cy + Math.sin(a) * radarR * CORE_RADIUS);
      g.lineTo(cx + Math.cos(a) * radarR, cy + Math.sin(a) * radarR);
      g.stroke();
    }

    // Outer perimeter bezel + degree ticks
    g.strokeStyle = 'rgba(0, 255, 157, 0.45)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, radarR, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(0, 255, 157, 0.35)';
    g.lineWidth = 1;
    g.beginPath();
    for (let deg = 0; deg < 360; deg += 10) {
      const a = (deg * Math.PI) / 180;
      const inner = deg % 30 === 0 ? radarR - 9 : radarR - 5;
      g.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
      g.lineTo(cx + Math.cos(a) * radarR, cy + Math.sin(a) * radarR);
    }
    g.stroke();

    // Inner Protected Airbase Core Zone
    g.fillStyle = 'rgba(255, 59, 92, 0.14)';
    g.strokeStyle = '#ff3b5c';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(cx, cy, radarR * CORE_RADIUS, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    // Central Airbase marker
    g.fillStyle = '#00ff9d';
    g.beginPath();
    g.arc(cx, cy, 4.5, 0, Math.PI * 2);
    g.fill();
  }

  function resize(cssW, cssH) {
    width = Math.max(220, Math.floor(cssW));
    height = Math.max(220, Math.floor(cssH));
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx = width / 2;
    cy = height / 2;
    radarR = Math.max(80, Math.min(width, height) * 0.46);
    buildStaticGrid();
  }

  function render(state, dragPreview = null) {
    ctx.clearRect(0, 0, width, height);

    ctx.save();
    if (state.shakeTimer > 0) {
      const m = state.shakeMag * (state.shakeTimer / 0.35);
      ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
    }

    if (staticGridCanvas) {
      ctx.drawImage(staticGridCanvas, 0, 0, width, height);
    }

    // Clip dynamic radar elements inside perimeter
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radarR, 0, Math.PI * 2);
    ctx.clip();

    // Rotating phosphor sweep wedge
    const wedgeSpan = 0.55;
    const steps = 10;
    for (let i = 0; i < steps; i++) {
      const a0 = state.sweepAngle - (wedgeSpan * i) / steps;
      const a1 = state.sweepAngle - (wedgeSpan * (i + 1)) / steps;
      ctx.fillStyle = '#00ff9d';
      ctx.globalAlpha = 0.018 * (steps - i);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radarR, a1, a0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = '#00ff9d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(state.sweepAngle) * radarR, cy + Math.sin(state.sweepAngle) * radarR);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Explosions
    for (const ex of state.explosions) {
      const p = toPx(ex.x, ex.y);
      const frac = 1 - ex.life / ex.maxLife;
      ctx.globalAlpha = Math.max(0, ex.life / ex.maxLife);
      ctx.strokeStyle = ex.color;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, ex.maxR * radarR * frac, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Telemetry Overlay: Lead-Pursuit Vectors & CPA Warnings
    if (state.telemetry) {
      // CPA warnings between airborne interceptors & neutral aircraft
      for (const w of state.cpaWarnings) {
        const p1 = toPx(w.ix, w.iy);
        const p2 = toPx(w.nx, w.ny);
        ctx.strokeStyle = '#ffb800';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#ffb800';
        ctx.font = '700 10px ui-monospace, monospace';
        ctx.fillText('CPA WARN', (p1.x + p2.x) / 2 + 6, (p1.y + p2.y) / 2 - 4);
      }

      // Lead-pursuit vectors for airborne interceptors with targets
      for (const unit of state.squadron) {
        if (unit.status !== 'AIRBORNE' || !unit.targetId) continue;
        const target = state.contacts.find(c => c.id === unit.targetId);
        if (!target) continue;
        const lead = solveLeadIntercept(unit.x, unit.y, INTERCEPTOR_SPEED, target.x, target.y, target.vx, target.vy);
        const up = toPx(unit.x, unit.y);
        const lp = toPx(lead.x, lead.y);
        const tp = toPx(target.x, target.y);

        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(up.x, up.y);
        ctx.lineTo(lp.x, lp.y);
        ctx.lineTo(tp.x, tp.y);
        ctx.stroke();
        ctx.setLineDash([]);

        // Intercept crosshair
        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(lp.x, lp.y, 5, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Contacts (fading trails + silhouettes + telemetry threat score)
    for (const c of state.contacts) {
      const color = c.isNeutral ? '#ffb800' : '#ff3b5c';
      const alpha = c.stealth ? c.detectedAlpha : 1;

      // Trail history dots
      for (let t = 0; t < c.trail.length; t++) {
        const pt = toPx(c.trail[t].x, c.trail[t].y);
        ctx.globalAlpha = alpha * (1 - t / c.trail.length) * 0.45;
        ctx.fillStyle = color;
        ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
      }

      const p = toPx(c.x, c.y);
      const ang = Math.atan2(c.vy, c.vx);
      const sz = Math.max(5.5, c.radius * radarR);

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.fillStyle = c.isNeutral ? 'rgba(255, 184, 0, 0.22)' : 'rgba(255, 59, 92, 0.24)';
      ctx.lineWidth = 1.8;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(ang);
      ctx.beginPath();
      if (c.isNeutral) {
        ctx.arc(0, 0, sz * 0.8, 0, Math.PI * 2);
      } else if (c.typeKey === 'bomber') {
        ctx.moveTo(sz, 0);
        ctx.lineTo(0, -sz * 0.85);
        ctx.lineTo(-sz, 0);
        ctx.lineTo(0, sz * 0.85);
        ctx.closePath();
      } else if (c.typeKey === 'stealth') {
        ctx.moveTo(sz * 1.15, 0);
        ctx.lineTo(-sz * 0.9, -sz * 0.75);
        ctx.lineTo(-sz * 0.4, 0);
        ctx.lineTo(-sz * 0.9, sz * 0.75);
        ctx.closePath();
      } else {
        ctx.moveTo(sz * 1.1, 0);
        ctx.lineTo(-sz * 0.8, -sz * 0.65);
        ctx.lineTo(-sz * 0.8, sz * 0.65);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Selection ring
      if (state.selectedContactId === c.id) {
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, sz + 6, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Label + Telemetry Threat Priority Score
      ctx.globalAlpha = Math.max(0.45, alpha);
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.fillStyle = color;
      const tag = state.telemetry && !c.isNeutral ? `${c.id} [T:${c.threat}]` : c.id;
      ctx.fillText(tag, p.x + sz + 6, p.y + 3);
      ctx.globalAlpha = 1;
    }

    // Airborne Interceptors
    for (const unit of state.squadron) {
      if (unit.status !== 'AIRBORNE') continue;

      // Trail
      for (let t = 0; t < unit.trail.length; t++) {
        const pt = toPx(unit.trail[t].x, unit.trail[t].y);
        ctx.globalAlpha = (1 - t / unit.trail.length) * 0.45;
        ctx.fillStyle = '#00ff9d';
        ctx.fillRect(pt.x - 1.5, pt.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;

      const up = toPx(unit.x, unit.y);
      if (unit.waypoint) {
        const wp = toPx(unit.waypoint.x, unit.waypoint.y);
        ctx.strokeStyle = 'rgba(0, 255, 157, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(up.x, up.y);
        ctx.lineTo(wp.x, wp.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Fuel ring around interceptor
      const fuelFrac = Math.max(0, unit.fuel / unit.maxFuel);
      ctx.strokeStyle = fuelFrac > 0.3 ? 'rgba(0, 255, 157, 0.65)' : '#ffb800';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(up.x, up.y, 11, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fuelFrac);
      ctx.stroke();

      // Interceptor chevron
      const ang = Math.atan2(unit.vy, unit.vx);
      ctx.save();
      ctx.translate(up.x, up.y);
      ctx.rotate(ang);
      ctx.fillStyle = '#00ff9d';
      ctx.beginPath();
      ctx.moveTo(7, 0);
      ctx.lineTo(-5, -4.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-5, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.font = '700 9px ui-monospace, monospace';
      ctx.fillStyle = '#00ff9d';
      ctx.fillText(unit.id, up.x + 13, up.y + 3);
    }

    // Waypoint drag preview line
    if (dragPreview) {
      const p1 = toPx(dragPreview.fromX, dragPreview.fromY);
      const p2 = toPx(dragPreview.toX, dragPreview.toY);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
    ctx.restore();
  }

  return { resize, render, toPx, toNorm };
}
