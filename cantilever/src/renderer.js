import { WORLD_W, WORLD_H } from './levels.js';
import { PX_PER_M, MATERIALS } from './physics.js';

export class BlueprintRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.paperPattern = this._buildPaperPattern();
    this.hatchPattern = this._buildHatchPattern();
  }

  _buildPaperPattern() {
    const off = document.createElement('canvas');
    off.width = 180;
    off.height = 180;
    const c = off.getContext('2d');
    c.fillStyle = '#F2EDE2';
    c.fillRect(0, 0, 180, 180);

    const img = c.getImageData(0, 0, 180, 180);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const grain = (Math.random() - 0.5) * 10;
      d[i] = Math.min(255, Math.max(0, d[i] + grain));
      d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + grain));
      d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + grain - 1));
    }
    c.putImageData(img, 0, 0);

    // Subtle archival paper fibers
    c.strokeStyle = 'rgba(130, 120, 100, 0.07)';
    c.lineWidth = 0.7;
    for (let i = 0; i < 24; i++) {
      const x = Math.random() * 180;
      const y = Math.random() * 180;
      const len = 4 + Math.random() * 10;
      const ang = Math.random() * Math.PI;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      c.stroke();
    }
    return this.ctx.createPattern(off, 'repeat');
  }

  _buildHatchPattern() {
    const off = document.createElement('canvas');
    off.width = 12;
    off.height = 12;
    const c = off.getContext('2d');
    c.fillStyle = '#E5DEC9';
    c.fillRect(0, 0, 12, 12);
    c.strokeStyle = 'rgba(28, 27, 24, 0.22)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, 12);
    c.lineTo(12, 0);
    c.moveTo(-6, 6);
    c.lineTo(6, -6);
    c.moveTo(6, 18);
    c.lineTo(18, 6);
    c.stroke();
    return this.ctx.createPattern(off, 'repeat');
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
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: (sx - this.offsetX) / this.scale,
      y: (sy - this.offsetY) / this.scale
    };
  }

  render(world, level, ui) {
    const ctx = this.ctx;
    ctx.save();

    // 1. Archival vellum background
    ctx.fillStyle = this.paperPattern || '#F2EDE2';
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    // Transform into logical 1000x600 drafting space
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);

    // 2. Drafting grid & border rulers
    this._drawGrid(ctx);

    // 3. Wind indicator if active
    if (world.wind.amp > 0) {
      this._drawWindVectors(ctx, world);
    }

    // 4. Hatched geological banks
    this._drawBanks(ctx, level);

    // 5. Goal / Cantilever sensor flag
    this._drawGoal(ctx, world);

    // 6. Structural members (cables -> struts -> decks)
    const nodeMap = new Map();
    for (const n of world.nodes) nodeMap.set(n.id, n);

    const drawOrder = ['cable', 'strut', 'deck'];
    let hottest = null;
    for (const type of drawOrder) {
      for (const m of world.members) {
        if (m.broken || m.type !== type) continue;
        const a = nodeMap.get(m.aId);
        const b = nodeMap.get(m.bId);
        if (!a || !b) continue;
        const isHovered = ui.hoverMemberId === m.id;
        this._drawMember(ctx, m, a, b, isHovered, world.running);
        if (world.running && (!hottest || m.stressRatio > hottest.m.stressRatio)) {
          hottest = { m, a, b };
        }
      }
    }

    // 7. Fracture debris
    this._drawDebris(ctx, world.debris);

    // 8. Nodes & anchor pin joints
    for (const n of world.nodes) {
      this._drawNode(ctx, n, ui.hoverNodeId === n.id);
    }

    // 9. Rolling test cart
    if (world.cart) {
      this._drawCart(ctx, world.cart, world.cartConfig.mass);
    } else if (!world.running) {
      this._drawGhostCart(ctx, world.cartConfig);
    }

    // 10. Drafting preview while dragging
    if (!world.running && ui.dragStart && ui.dragEnd) {
      this._drawDraftingPreview(ctx, ui);
    } else if (!world.running && ui.cursor && ui.tool !== 'erase') {
      ctx.strokeStyle = 'rgba(28, 27, 24, 0.35)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ui.cursor.x, ui.cursor.y, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 11. Live stress callout on highest stressed beam
    if (world.running && hottest && hottest.m.stressRatio > 0.25) {
      this._drawStressCallout(ctx, hottest.m, hottest.a, hottest.b);
    }

    // 12. Drafting plate legend (bottom-left)
    this._drawLegend(ctx);

    ctx.restore();
  }

  _drawGrid(ctx) {
    // Minor grid (40px = 1m)
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.065)';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    for (let x = 0; x <= WORLD_W; x += PX_PER_M) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
    }
    for (let y = 0; y <= WORLD_H; y += PX_PER_M) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
    }
    ctx.stroke();

    // Drafting crosshair ticks every 2m
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.18)';
    ctx.lineWidth = 0.8;
    for (let x = 80; x < WORLD_W; x += 80) {
      for (let y = 80; y < WORLD_H; y += 80) {
        ctx.beginPath();
        ctx.moveTo(x - 3, y); ctx.lineTo(x + 3, y);
        ctx.moveTo(x, y - 3); ctx.lineTo(x, y + 3);
        ctx.stroke();
      }
    }

    // Top scale ruler
    ctx.fillStyle = 'rgba(28, 27, 24, 0.42)';
    ctx.font = '9px monospace';
    for (let x = 80; x < WORLD_W; x += 80) {
      ctx.fillText(`${x / PX_PER_M}m`, x + 3, 12);
    }
  }

  _drawWindVectors(ctx, world) {
    const f = world.running ? world.wind.currentForce : world.wind.amp * 0.6;
    const dir = f >= 0 ? 1 : -1;
    const mag = Math.min(48, Math.abs(f) * 0.45);
    ctx.save();
    ctx.strokeStyle = 'rgba(35, 78, 112, 0.32)';
    ctx.fillStyle = 'rgba(35, 78, 112, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.font = '10px monospace';
    ctx.fillText(`WIND SHEAR ${Math.round(Math.abs(f))} N`, 22, 34);

    for (let i = 0; i < 4; i++) {
      const x = 140 + i * 220;
      const y = 70 + (i % 2) * 35;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * mag, y);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + dir * mag, y);
      ctx.lineTo(x + dir * (mag - 5), y - 3);
      ctx.lineTo(x + dir * (mag - 5), y + 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  _drawBanks(ctx, level) {
    for (const poly of level.banks) {
      ctx.beginPath();
      poly.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      ctx.fillStyle = this.hatchPattern || '#E4DEC9';
      ctx.fill();
      ctx.strokeStyle = '#1C1B18';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Thickened roadbed cap along static approach segments
    ctx.strokeStyle = '#1C1B18';
    ctx.lineWidth = 3.5;
    for (const seg of level.groundSegments) {
      ctx.beginPath();
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
      ctx.stroke();
    }
  }

  _drawGoal(ctx, world) {
    const { x, y, holdTime } = world.goal;
    ctx.save();
    ctx.strokeStyle = '#2A623D';
    ctx.fillStyle = '#2A623D';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x, y - 48);
    ctx.stroke();

    // Architectural flag pennant
    ctx.beginPath();
    ctx.moveTo(x, y - 48);
    ctx.lineTo(x + 26, y - 40);
    ctx.lineTo(x, y - 32);
    ctx.closePath();
    ctx.fill();

    ctx.font = 'bold 10px monospace';
    if (holdTime > 0) {
      const rem = Math.max(0, holdTime - world.holdTimer).toFixed(1);
      const label = world.holdTimer > 0 ? `HOLD ${rem}s` : `SENSOR ${holdTime}s`;
      ctx.fillText(label, x - 26, y - 55);
      // Sensor zone brackets
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(x - 32, y - 2);
      ctx.lineTo(x + 32, y - 2);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.fillText('FINISH', x + 4, y - 53);
    }
    ctx.restore();
  }

  _stressColor(m, baseColor) {
    const r = Math.min(1, m.stressRatio);
    if (r < 0.08) return baseColor;
    // Compression -> Vermilion (#C84B31), Tension -> Prussian Blue (#234E70)
    const target = m.forceKN < 0 ? [200, 75, 49] : [35, 78, 112];
    const base = baseColor === '#8F6D28' ? [143, 109, 40] : [38, 36, 32];
    const mix = Math.min(1, r * 1.15);
    const rr = Math.round(base[0] + (target[0] - base[0]) * mix);
    const gg = Math.round(base[1] + (target[1] - base[1]) * mix);
    const bb = Math.round(base[2] + (target[2] - base[2]) * mix);
    return `rgb(${rr},${gg},${bb})`;
  }

  _drawMember(ctx, m, a, b, isHovered, running) {
    ctx.save();
    const baseColor = m.type === 'deck' ? '#8F6D28' : '#262420';
    let stroke = running ? this._stressColor(m, baseColor) : baseColor;
    if (isHovered) stroke = '#C84B31';

    if (m.type === 'cable') {
      ctx.strokeStyle = isHovered ? '#C84B31' : (running ? this._stressColor(m, '#234E70') : '#234E70');
      ctx.lineWidth = isHovered ? 2.6 : 1.75;
      const dist = Math.hypot(b.x - a.x, b.y - a.y);

      if (m.slack && dist < m.restLength) {
        // True catenary-style parabolic droop when cable is unloaded/compressed
        const sag = Math.min(42, Math.sqrt(Math.max(0, m.restLength * m.restLength - dist * dist)) * 0.42);
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5 + sag;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my, b.x, b.y);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    } else if (m.type === 'deck') {
      // Roadbed I-beam double line
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 6;
      ctx.lineCap = 'butt';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      ctx.strokeStyle = '#F2EDE2';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    } else {
      // Structural steel/timber strut
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Strain warning hatch when > 75% capacity
      if (running && m.stressRatio > 0.75) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        ctx.strokeStyle = '#F2EDE2';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(mx, my, 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawNode(ctx, n, isHovered) {
    ctx.save();
    if (n.isAnchor) {
      // Architectural pin-support triangle
      ctx.fillStyle = '#1C1B18';
      ctx.beginPath();
      ctx.moveTo(n.x, n.y);
      ctx.lineTo(n.x - 8, n.y + 11);
      ctx.lineTo(n.x + 8, n.y + 11);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F2EDE2';
      ctx.strokeStyle = '#1C1B18';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = isHovered ? '#C84B31' : '#F2EDE2';
      ctx.strokeStyle = '#1C1B18';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(n.x, n.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawCart(ctx, cart, mass) {
    const { rw, fw, rt, ft, wheelRadius, wheelAngle } = cart;
    ctx.save();

    // Technical chassis body
    ctx.fillStyle = '#F2EDE2';
    ctx.strokeStyle = '#1C1B18';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(rw.x, rw.y);
    ctx.lineTo(fw.x, fw.y);
    ctx.lineTo(ft.x, ft.y);
    ctx.lineTo(rt.x, rt.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Diagonal bracing inside cart diagram
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.28)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rw.x, rw.y); ctx.lineTo(ft.x, ft.y);
    ctx.moveTo(fw.x, fw.y); ctx.lineTo(rt.x, rt.y);
    ctx.stroke();

    // Mass stencil centered on chassis
    const cx = (rw.x + fw.x + rt.x + ft.x) * 0.25;
    const cy = (rw.y + fw.y + rt.y + ft.y) * 0.25;
    const ang = Math.atan2(fw.y - rw.y, fw.x - rw.x);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.fillStyle = '#1C1B18';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${mass.toFixed(1)}T`, 0, -1);
    ctx.restore();

    // Spoked wheels
    for (const w of [rw, fw]) {
      ctx.fillStyle = '#F2EDE2';
      ctx.strokeStyle = '#1C1B18';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w.x, w.y, wheelRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.lineWidth = 1.1;
      for (let k = 0; k < 3; k++) {
        const a = wheelAngle + (k * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(w.x - Math.cos(a) * wheelRadius, w.y - Math.sin(a) * wheelRadius);
        ctx.lineTo(w.x + Math.cos(a) * wheelRadius, w.y + Math.sin(a) * wheelRadius);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawGhostCart(ctx, cfg) {
    ctx.save();
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cfg.x - 23, cfg.y - 20, 46, 20);
    ctx.beginPath();
    ctx.arc(cfg.x - 23, cfg.y, 12, 0, Math.PI * 2);
    ctx.moveTo(cfg.x + 35, cfg.y);
    ctx.arc(cfg.x + 23, cfg.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(28, 27, 24, 0.5)';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${cfg.mass.toFixed(1)}T`, cfg.x, cfg.y - 7);
    ctx.restore();
  }

  _drawDraftingPreview(ctx, ui) {
    const a = ui.dragStart;
    const b = ui.dragEnd;
    const dist = Math.hypot(b.x - a.x, b.y - a.y);
    const valid = dist >= 20 && dist <= 136;
    const mat = MATERIALS[ui.tool];
    const cost = Math.round((dist / PX_PER_M) * mat.costPerM);

    ctx.save();
    // Compass max-radius guide ring
    ctx.strokeStyle = 'rgba(28, 27, 24, 0.14)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(a.x, a.y, 136, 0, Math.PI * 2);
    ctx.stroke();

    // Preview line
    ctx.strokeStyle = valid ? '#1C1B18' : '#C84B31';
    ctx.lineWidth = ui.tool === 'deck' ? 5 : ui.tool === 'cable' ? 1.8 : 3.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Architectural length & cost callout
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5 - 12;
    const text = valid ? `${(dist / PX_PER_M).toFixed(1)}m · $${cost}` : 'MAX 3.4m';
    ctx.font = 'bold 10px monospace';
    const tw = ctx.measureText(text).width + 10;
    ctx.fillStyle = '#F2EDE2';
    ctx.strokeStyle = valid ? '#1C1B18' : '#C84B31';
    ctx.lineWidth = 1;
    ctx.fillRect(mx - tw / 2, my - 11, tw, 16);
    ctx.strokeRect(mx - tw / 2, my - 11, tw, 16);
    ctx.fillStyle = valid ? '#1C1B18' : '#C84B31';
    ctx.textAlign = 'center';
    ctx.fillText(text, mx, my);
    ctx.restore();
  }

  _drawStressCallout(ctx, m, a, b) {
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const pct = Math.min(999, Math.round(m.stressRatio * 100));
    const kn = Math.round(Math.abs(m.forceKN));
    const kind = m.forceKN < 0 ? 'COMP' : 'TENS';
    const text = `${pct}% ${kind} // ${kn} kN`;

    ctx.save();
    ctx.strokeStyle = '#1C1B18';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + 14, my - 22);
    ctx.lineTo(mx + 22, my - 22);
    ctx.stroke();

    ctx.font = 'bold 10px monospace';
    const tw = ctx.measureText(text).width + 10;
    ctx.fillStyle = '#F2EDE2';
    ctx.fillRect(mx + 22, my - 30, tw, 16);
    ctx.strokeRect(mx + 22, my - 30, tw, 16);
    ctx.fillStyle = m.forceKN < 0 ? '#C84B31' : '#234E70';
    ctx.fillText(text, mx + 27, my - 19);
    ctx.restore();
  }

  _drawDebris(ctx, debris) {
    ctx.save();
    for (const d of debris) {
      ctx.globalAlpha = Math.max(0, d.life / 1.6);
      ctx.strokeStyle = '#C84B31';
      ctx.lineWidth = d.type === 'deck' ? 4 : 2.5;
      ctx.beginPath();
      ctx.moveTo(d.x - Math.cos(d.angle) * d.len * 0.5, d.y - Math.sin(d.angle) * d.len * 0.5);
      ctx.lineTo(d.x + Math.cos(d.angle) * d.len * 0.5, d.y + Math.sin(d.angle) * d.len * 0.5);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawLegend(ctx) {
    ctx.save();
    ctx.font = '10px monospace';
    ctx.fillStyle = '#666156';
    ctx.fillText('STRESS KEY:', 16, WORLD_H - 14);
    ctx.fillStyle = '#C84B31';
    ctx.fillText('■ COMPRESSION', 92, WORLD_H - 14);
    ctx.fillStyle = '#234E70';
    ctx.fillText('■ TENSION', 192, WORLD_H - 14);
    ctx.restore();
  }
}
