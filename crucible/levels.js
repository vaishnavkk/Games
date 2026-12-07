import { ELEM, GRID_W, GRID_H } from './sim.js';

/**
 * 15 Handcrafted Falling-Sand & Reaction Puzzles on a 200 x 150 grid.
 * Built with generous channels, angled funnels, and smooth sloped aprons
 * so liquids and powders flow naturally under the upgraded physics engine.
 */
export const LEVELS = [
  {
    id: 1,
    name: '01 · FUNNEL BENCH',
    hint: 'Pour Desert Sand into the upper chute so gravity routes it smoothly down into the collector.',
    budgets: { sand: 640 },
    sensors: [{ id: 's1', x: 84, y: 120, w: 32, h: 18, targetType: ELEM.SAND, threshold: 0.65 }],
    build(sim) {
      drawBorder(sim);
      drawThickLine(sim, 26, 38, 89, 84, 4, ELEM.WALL);
      drawThickLine(sim, 174, 38, 111, 84, 4, ELEM.WALL);
      sim.fillRect(78, 108, 4, 34, ELEM.WALL);
      sim.fillRect(118, 108, 4, 34, ELEM.WALL);
      sim.fillRect(78, 138, 44, 4, ELEM.WALL);
    }
  },
  {
    id: 2,
    name: '02 · DISPLACEMENT WELL',
    hint: 'Sand is denser than Water: pour Sand into the flared shaft to displace Water cleanly over the weir.',
    budgets: { sand: 1650 },
    sensors: [
      { id: 's1', x: 56, y: 118, w: 36, h: 18, targetType: ELEM.SAND, threshold: 0.55 },
      { id: 's2', x: 102, y: 118, w: 34, h: 18, targetType: ELEM.WATER, threshold: 0.44 }
    ],
    build(sim) {
      drawBorder(sim);
      drawThickLine(sim, 38, 40, 52, 54, 4, ELEM.WALL);
      sim.fillRect(50, 54, 4, 88, ELEM.WALL);
      sim.fillRect(94, 86, 4, 56, ELEM.WALL);
      sim.fillRect(50, 138, 94, 4, ELEM.WALL);
      sim.fillRect(140, 86, 4, 56, ELEM.WALL);
      drawThickLine(sim, 152, 74, 142, 86, 4, ELEM.WALL);
      sim.fillRect(54, 87, 40, 51, ELEM.WATER);
    }
  },
  {
    id: 3,
    name: '03 · SAND BRIDGE CANAL',
    hint: 'Fill the broken canal gap with Sand, then pour Water smoothly across the sloped channel into the basin.',
    budgets: { sand: 300, water: 1350 },
    sensors: [{ id: 's1', x: 130, y: 118, w: 32, h: 18, targetType: ELEM.WATER, threshold: 0.5 }],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(20, 38, 4, 24, ELEM.WALL);
      drawThickLine(sim, 22, 58, 72, 68, 3, ELEM.WALL);
      sim.fillRect(70, 66, 4, 22, ELEM.WALL);
      sim.fillRect(88, 68, 4, 20, ELEM.WALL);
      sim.fillRect(70, 86, 22, 4, ELEM.WALL);
      drawThickLine(sim, 90, 70, 136, 86, 3, ELEM.WALL);
      // Generous sloped receiver basin under the x=136 spout
      drawThickLine(sim, 118, 94, 126, 102, 4, ELEM.WALL);
      sim.fillRect(124, 102, 4, 38, ELEM.WALL);
      sim.fillRect(166, 86, 4, 54, ELEM.WALL);
      sim.fillRect(124, 137, 46, 4, ELEM.WALL);
    }
  },
  {
    id: 4,
    name: '04 · TIMBER GATE',
    hint: 'Ignite the Cedar Wood barrier from underneath with Fire so trapped Water drains smoothly into the collector.',
    budgets: { fire: 80 },
    sensors: [{ id: 's1', x: 80, y: 116, w: 40, h: 20, targetType: ELEM.WATER, threshold: 0.52 }],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(62, 16, 4, 78, ELEM.WALL);
      sim.fillRect(134, 16, 4, 78, ELEM.WALL);
      sim.fillRect(66, 74, 68, 5, ELEM.WOOD);
      // Angled lower catch walls funneling cleanly into receiver basin
      drawThickLine(sim, 64, 92, 76, 106, 4, ELEM.WALL);
      drawThickLine(sim, 136, 92, 124, 106, 4, ELEM.WALL);
      sim.fillRect(74, 106, 4, 34, ELEM.WALL);
      sim.fillRect(122, 106, 4, 34, ELEM.WALL);
      sim.fillRect(74, 137, 52, 4, ELEM.WALL);
      sim.fillRect(67, 18, 66, 55, ELEM.WATER);
    }
  },
  {
    id: 5,
    name: '05 · DISTILLATION',
    hint: 'Drop Fire onto the Water boiler to guide rising Steam through the angled hood into the ceiling sensor.',
    budgets: { fire: 650 },
    sensors: [{ id: 's1', x: 78, y: 18, w: 44, h: 22, targetType: ELEM.STEAM, threshold: 0.55 }],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(74, 14, 52, 4, ELEM.WALL);
      sim.fillRect(74, 14, 4, 34, ELEM.WALL);
      sim.fillRect(122, 14, 4, 34, ELEM.WALL);
      drawThickLine(sim, 46, 80, 76, 48, 4, ELEM.WALL);
      drawThickLine(sim, 154, 80, 124, 48, 4, ELEM.WALL);
      sim.fillRect(46, 80, 4, 54, ELEM.WALL);
      sim.fillRect(150, 80, 4, 54, ELEM.WALL);
      sim.fillRect(46, 132, 108, 4, ELEM.WALL);
      sim.fillRect(52, 98, 96, 32, ELEM.WATER);
    }
  },
  {
    id: 6,
    name: '06 · CHIMNEY SEAL',
    hint: 'Burn through the wooden chimney hatch first, then boil the basin so Steam fills the ceiling sensor.',
    budgets: { fire: 700 },
    sensors: [{ id: 's1', x: 80, y: 16, w: 40, h: 20, targetType: ELEM.STEAM, threshold: 0.52 }],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(76, 12, 48, 4, ELEM.WALL);
      sim.fillRect(76, 12, 4, 30, ELEM.WALL);
      sim.fillRect(120, 12, 4, 30, ELEM.WALL);
      sim.fillRect(76, 42, 4, 38, ELEM.WALL);
      sim.fillRect(120, 42, 4, 38, ELEM.WALL);
      sim.fillRect(80, 56, 40, 5, ELEM.WOOD);
      drawThickLine(sim, 54, 80, 78, 66, 4, ELEM.WALL);
      drawThickLine(sim, 146, 80, 122, 66, 4, ELEM.WALL);
      sim.fillRect(52, 80, 4, 54, ELEM.WALL);
      sim.fillRect(144, 80, 4, 54, ELEM.WALL);
      sim.fillRect(52, 132, 96, 4, ELEM.WALL);
      sim.fillRect(57, 100, 86, 30, ELEM.WATER);
    }
  },
  {
    id: 7,
    name: '07 · DUAL PHASE REACTOR',
    hint: 'Burn the wood hopper to release Sand downward while boiling the right Water shaft into the Steam dome.',
    budgets: { fire: 680 },
    sensors: [
      { id: 's1', x: 40, y: 114, w: 34, h: 18, targetType: ELEM.SAND, threshold: 0.58 },
      { id: 's2', x: 118, y: 18, w: 38, h: 20, targetType: ELEM.STEAM, threshold: 0.52 }
    ],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(36, 36, 4, 44, ELEM.WALL);
      sim.fillRect(74, 36, 4, 44, ELEM.WALL);
      sim.fillRect(40, 74, 34, 5, ELEM.WOOD);
      sim.fillRect(42, 44, 30, 28, ELEM.SAND);
      drawThickLine(sim, 32, 96, 38, 106, 4, ELEM.WALL);
      drawThickLine(sim, 82, 96, 76, 106, 4, ELEM.WALL);
      sim.fillRect(36, 106, 4, 30, ELEM.WALL);
      sim.fillRect(74, 106, 4, 30, ELEM.WALL);
      sim.fillRect(36, 134, 42, 4, ELEM.WALL);

      sim.fillRect(114, 14, 46, 4, ELEM.WALL);
      sim.fillRect(114, 14, 4, 120, ELEM.WALL);
      sim.fillRect(156, 14, 4, 120, ELEM.WALL);
      sim.fillRect(114, 132, 46, 4, ELEM.WALL);
      sim.fillRect(119, 102, 36, 28, ELEM.WATER);
    }
  },
  {
    id: 8,
    name: '08 · SURFACE IGNITION',
    hint: 'Float Oil across the Water moat so Fire ignites across the surface into the Wood Sand gate.',
    budgets: { oil: 560, fire: 160 },
    sensors: [{ id: 's1', x: 140, y: 114, w: 32, h: 18, targetType: ELEM.SAND, threshold: 0.56 }],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(40, 70, 4, 42, ELEM.WALL);
      sim.fillRect(40, 110, 92, 4, ELEM.WALL);
      sim.fillRect(128, 88, 4, 26, ELEM.WALL);
      sim.fillRect(44, 88, 84, 22, ELEM.WATER);

      sim.fillRect(128, 44, 48, 4, ELEM.WALL);
      sim.fillRect(174, 44, 4, 94, ELEM.WALL);
      sim.fillRect(128, 70, 5, 18, ELEM.WOOD);
      drawThickLine(sim, 130, 96, 138, 106, 4, ELEM.WALL);
      sim.fillRect(136, 106, 4, 32, ELEM.WALL);
      sim.fillRect(136, 134, 42, 4, ELEM.WALL);
      sim.fillRect(132, 84, 40, 4, ELEM.WOOD);
      sim.fillRect(134, 50, 38, 33, ELEM.SAND);
    }
  },
  {
    id: 9,
    name: '09 · MASONRY ETCH',
    hint: 'Pool Acid inside the dry chamber beside the Cracked Stone wall to release Water smoothly down the chute.',
    budgets: { acid: 400 },
    sensors: [{ id: 's1', x: 136, y: 114, w: 32, h: 18, targetType: ELEM.WATER, threshold: 0.52 }],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(28, 22, 4, 52, ELEM.WALL);
      sim.fillRect(28, 70, 70, 4, ELEM.WALL);
      sim.fillRect(82, 22, 3, 32, ELEM.WALL);
      sim.fillRect(82, 54, 2, 16, ELEM.CRACKED);
      sim.fillRect(95, 65, 4, 9, ELEM.WALL);
      sim.fillRect(32, 26, 50, 44, ELEM.WATER);
      drawThickLine(sim, 99, 68, 138, 104, 4, ELEM.WALL);
      sim.fillRect(130, 108, 4, 28, ELEM.WALL);
      sim.fillRect(172, 90, 4, 46, ELEM.WALL);
      sim.fillRect(130, 134, 46, 4, ELEM.WALL);
    }
  },
  {
    id: 10,
    name: '10 · FRACTIONATION WELL',
    hint: 'Pour Oil into the filled Water tank so buoyant Oil floats up and crests the weir into the collector.',
    budgets: { oil: 1350 },
    sensors: [
      { id: 's1', x: 44, y: 112, w: 40, h: 20, targetType: ELEM.WATER, threshold: 0.58 },
      { id: 's2', x: 106, y: 114, w: 34, h: 18, targetType: ELEM.OIL, threshold: 0.5 }
    ],
    build(sim) {
      drawBorder(sim);
      drawThickLine(sim, 26, 46, 40, 62, 4, ELEM.WALL);
      sim.fillRect(38, 62, 4, 76, ELEM.WALL);
      sim.fillRect(38, 134, 110, 4, ELEM.WALL);
      sim.fillRect(144, 60, 4, 78, ELEM.WALL);
      sim.fillRect(96, 86, 4, 50, ELEM.WALL);
      sim.fillRect(42, 87, 54, 47, ELEM.WATER);
    }
  },
  {
    id: 11,
    name: '11 · NEUTRALIZATION LOCK',
    hint: 'Neutralize the Acid pool with Water first, then pour Sand smoothly down the funnel into the sensor.',
    budgets: { water: 620, sand: 700 },
    sensors: [{ id: 's1', x: 82, y: 116, w: 36, h: 18, targetType: ELEM.SAND, threshold: 0.58 }],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(76, 70, 4, 68, ELEM.WALL);
      sim.fillRect(120, 70, 4, 68, ELEM.WALL);
      sim.fillRect(76, 136, 48, 4, ELEM.WALL);
      sim.fillRect(81, 125, 38, 10, ELEM.ACID);
      drawThickLine(sim, 44, 34, 78, 70, 4, ELEM.WALL);
      drawThickLine(sim, 156, 34, 122, 70, 4, ELEM.WALL);
    }
  },
  {
    id: 12,
    name: '12 · HYDRO-THERMAL',
    hint: 'Ignite the Sand hopper gate and boil the shielded chimney basin to stabilize both sensors together.',
    budgets: { fire: 720 },
    sensors: [
      { id: 's1', x: 34, y: 114, w: 36, h: 18, targetType: ELEM.SAND, threshold: 0.58 },
      { id: 's2', x: 120, y: 16, w: 42, h: 20, targetType: ELEM.STEAM, threshold: 0.52 }
    ],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(30, 32, 4, 48, ELEM.WALL);
      sim.fillRect(72, 32, 4, 48, ELEM.WALL);
      sim.fillRect(34, 72, 38, 5, ELEM.WOOD);
      sim.fillRect(36, 40, 34, 30, ELEM.SAND);
      drawThickLine(sim, 26, 94, 32, 104, 4, ELEM.WALL);
      drawThickLine(sim, 78, 94, 74, 104, 4, ELEM.WALL);
      sim.fillRect(30, 104, 4, 32, ELEM.WALL);
      sim.fillRect(72, 104, 4, 32, ELEM.WALL);
      sim.fillRect(30, 134, 46, 4, ELEM.WALL);

      sim.fillRect(116, 12, 50, 4, ELEM.WALL);
      sim.fillRect(116, 12, 4, 124, ELEM.WALL);
      sim.fillRect(162, 12, 4, 124, ELEM.WALL);
      sim.fillRect(116, 134, 50, 4, ELEM.WALL);
      sim.fillRect(121, 104, 40, 28, ELEM.WATER);
    }
  },
  {
    id: 13,
    name: '13 · ETCH & FLOATING WICK',
    hint: 'Etch the Cracked plug with Acid to flood the moat, float Oil across, and ignite the Sand gate.',
    budgets: { acid: 360, oil: 560, fire: 160 },
    sensors: [{ id: 's1', x: 142, y: 114, w: 32, h: 18, targetType: ELEM.SAND, threshold: 0.56 }],
    build(sim) {
      drawBorder(sim);
      sim.fillRect(18, 34, 4, 44, ELEM.WALL);
      sim.fillRect(18, 76, 38, 4, ELEM.WALL);
      sim.fillRect(54, 34, 5, 22, ELEM.WALL);
      sim.fillRect(54, 56, 5, 20, ELEM.CRACKED);
      sim.fillRect(59, 64, 5, 12, ELEM.CRACKED);
      sim.fillRect(66, 34, 4, 42, ELEM.WALL);
      sim.fillRect(22, 40, 32, 36, ELEM.WATER);

      sim.fillRect(46, 78, 4, 36, ELEM.WALL);
      sim.fillRect(46, 112, 86, 4, ELEM.WALL);
      sim.fillRect(128, 92, 4, 24, ELEM.WALL);

      sim.fillRect(128, 46, 48, 4, ELEM.WALL);
      sim.fillRect(174, 46, 4, 92, ELEM.WALL);
      sim.fillRect(128, 72, 5, 20, ELEM.WOOD);
      sim.fillRect(133, 86, 39, 4, ELEM.WOOD);
      drawThickLine(sim, 130, 96, 138, 104, 4, ELEM.WALL);
      sim.fillRect(136, 104, 4, 34, ELEM.WALL);
      sim.fillRect(136, 134, 42, 4, ELEM.WALL);
      sim.fillRect(136, 52, 36, 33, ELEM.SAND);
    }
  },
  {
    id: 14,
    name: '14 · TRIPLE REFINERY',
    hint: 'Sink Sand through the flared flooded shaft to displace Water sideways while boiling the Steam chimney.',
    budgets: { sand: 1650, fire: 680 },
    sensors: [
      { id: 's1', x: 30, y: 116, w: 34, h: 18, targetType: ELEM.SAND, threshold: 0.56 },
      { id: 's2', x: 74, y: 116, w: 32, h: 18, targetType: ELEM.WATER, threshold: 0.48 },
      { id: 's3', x: 132, y: 18, w: 40, h: 20, targetType: ELEM.STEAM, threshold: 0.52 }
    ],
    build(sim) {
      drawBorder(sim);
      drawThickLine(sim, 14, 40, 28, 54, 4, ELEM.WALL);
      sim.fillRect(26, 54, 4, 84, ELEM.WALL);
      sim.fillRect(66, 86, 4, 52, ELEM.WALL);
      sim.fillRect(110, 86, 4, 52, ELEM.WALL);
      sim.fillRect(26, 136, 88, 4, ELEM.WALL);
      sim.fillRect(30, 87, 36, 49, ELEM.WATER);

      sim.fillRect(128, 14, 48, 4, ELEM.WALL);
      sim.fillRect(128, 14, 4, 122, ELEM.WALL);
      sim.fillRect(172, 14, 4, 122, ELEM.WALL);
      sim.fillRect(128, 134, 48, 4, ELEM.WALL);
      sim.fillRect(133, 104, 38, 28, ELEM.WATER);
    }
  },
  {
    id: 15,
    name: '15 · GRAND CRUCIBLE',
    hint: 'Etch Cracked Stone on the left, sink Sand to displace Water, and burn/boil Steam across all three chambers.',
    budgets: { acid: 350, sand: 1560, fire: 740 },
    sensors: [
      { id: 's1', x: 26, y: 116, w: 32, h: 18, targetType: ELEM.SAND, threshold: 0.56 },
      { id: 's2', x: 66, y: 116, w: 30, h: 18, targetType: ELEM.WATER, threshold: 0.44 },
      { id: 's3', x: 132, y: 16, w: 42, h: 20, targetType: ELEM.STEAM, threshold: 0.52 }
    ],
    build(sim) {
      drawBorder(sim);
      drawThickLine(sim, 12, 40, 24, 54, 4, ELEM.WALL);
      sim.fillRect(22, 54, 4, 84, ELEM.WALL);
      sim.fillRect(60, 86, 4, 52, ELEM.WALL);
      sim.fillRect(98, 86, 4, 52, ELEM.WALL);
      sim.fillRect(22, 136, 80, 4, ELEM.WALL);
      sim.fillRect(26, 62, 34, 5, ELEM.CRACKED);
      sim.fillRect(26, 87, 34, 49, ELEM.WATER);

      sim.fillRect(128, 12, 50, 4, ELEM.WALL);
      sim.fillRect(128, 12, 4, 124, ELEM.WALL);
      sim.fillRect(174, 12, 4, 124, ELEM.WALL);
      sim.fillRect(132, 56, 42, 5, ELEM.WOOD);
      sim.fillRect(128, 134, 50, 4, ELEM.WALL);
      sim.fillRect(133, 104, 40, 28, ELEM.WATER);
    }
  }
];

function drawBorder(sim) {
  sim.fillRect(0, 0, GRID_W, 4, ELEM.WALL);
  sim.fillRect(0, GRID_H - 4, GRID_W, 4, ELEM.WALL);
  sim.fillRect(0, 0, 4, GRID_H, ELEM.WALL);
  sim.fillRect(GRID_W - 4, 0, 4, GRID_H, ELEM.WALL);
}

function drawThickLine(sim, x0, y0, x1, y1, radius, elemType) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  const r = Math.max(1, Math.floor(radius));
  const half = Math.floor(r / 2);
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = Math.round(x0 + (x1 - x0) * t);
    const cy = Math.round(y0 + (y1 - y0) * t);
    sim.fillRect(cx - half, cy - half, r, r, elemType);
  }
}
