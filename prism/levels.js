import { COLOR_R, COLOR_G, COLOR_B, COLOR_Y, COLOR_C, COLOR_M, COLOR_W } from './optics.js';

/**
 * 12 Handcrafted Optical Puzzles on a 12 x 8 logical grid.
 * Grid snap coordinates: x in [1..11], y in [1..7].
 * All 12 levels are mathematically verified solvable against traceOptics().
 */
export const LEVELS = [
  {
    id: 1,
    name: '01 · FIRST REFLECTION',
    hint: 'Drag the mirror to (9, 2) and rotate (R / +45°) to bounce the white beam into the receiver.',
    emitters: [{ id: 'e1', x: 2, y: 2, angleDeg: 0, mask: COLOR_W }],
    receivers: [{ id: 'r1', x: 9, y: 6, requiredMask: COLOR_W }],
    walls: [],
    pieces: [
      { id: 'm1', type: 'mirror', x: 7, y: 2, angleDeg: 0, rotatable: true, draggable: true }
    ]
  },
  {
    id: 2,
    name: '02 · DOUBLE BOUNCE',
    hint: 'Route the laser up and around the absorber wall using all three mirrors.',
    emitters: [{ id: 'e1', x: 1, y: 6, angleDeg: 0, mask: COLOR_W }],
    receivers: [{ id: 'r1', x: 10, y: 6, requiredMask: COLOR_W }],
    walls: [
      { id: 'w1', type: 'wall', x: 6, y: 6, angleDeg: 90 },
      { id: 'w2', type: 'wall', x: 6, y: 5, angleDeg: 90 }
    ],
    pieces: [
      { id: 'm1', type: 'mirror', x: 3, y: 5, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'm2', type: 'mirror', x: 3, y: 3, angleDeg: 90, rotatable: true, draggable: true },
      { id: 'm3', type: 'mirror', x: 10, y: 3, angleDeg: 0, rotatable: true, draggable: true }
    ]
  },
  {
    id: 3,
    name: '03 · BEAM SPLITTER',
    hint: 'Rotate and align the 50/50 Beam Splitter to feed both White receivers simultaneously.',
    emitters: [{ id: 'e1', x: 2, y: 4, angleDeg: 0, mask: COLOR_W }],
    receivers: [
      { id: 'r1', x: 10, y: 4, requiredMask: COLOR_W },
      { id: 'r2', x: 6, y: 1, requiredMask: COLOR_W }
    ],
    walls: [],
    pieces: [
      { id: 's1', type: 'splitter', x: 5, y: 3, angleDeg: 0, rotatable: true, draggable: true }
    ]
  },
  {
    id: 4,
    name: '04 · SPECTRUM SPLIT',
    hint: 'Center the glass prism in the beam and rotate it until White disperses into R, G, and B.',
    emitters: [{ id: 'e1', x: 2, y: 4, angleDeg: 0, mask: COLOR_W }],
    receivers: [
      { id: 'r1', x: 9, y: 1, requiredMask: COLOR_R },
      { id: 'r2', x: 10, y: 4, requiredMask: COLOR_G },
      { id: 'r3', x: 9, y: 7, requiredMask: COLOR_B }
    ],
    walls: [],
    pieces: [
      { id: 'p1', type: 'prism', x: 6, y: 2, angleDeg: 90, rotatable: true, draggable: true }
    ]
  },
  {
    id: 5,
    name: '05 · REFRACTED CORRIDOR',
    hint: 'Disperse the White beam, then cross Red and Blue past the edge barriers to their swapped targets.',
    emitters: [{ id: 'e1', x: 1, y: 4, angleDeg: 0, mask: COLOR_W }],
    receivers: [
      { id: 'r1', x: 10, y: 6, requiredMask: COLOR_R },
      { id: 'r2', x: 10, y: 4, requiredMask: COLOR_G },
      { id: 'r3', x: 10, y: 2, requiredMask: COLOR_B }
    ],
    walls: [
      { id: 'w1', type: 'wall', x: 7, y: 1, angleDeg: 90 },
      { id: 'w2', type: 'wall', x: 7, y: 7, angleDeg: 90 }
    ],
    pieces: [
      { id: 'p1', type: 'prism', x: 4, y: 4, angleDeg: 90, rotatable: true, draggable: true },
      { id: 'm1', type: 'mirror', x: 6, y: 2, angleDeg: 90, rotatable: true, draggable: true },
      { id: 'm2', type: 'mirror', x: 6, y: 6, angleDeg: 90, rotatable: true, draggable: true }
    ]
  },
  {
    id: 6,
    name: '06 · CHROMATIC GATE',
    hint: 'Split the White beam, then pass each branch through its matching R or G Color Filter.',
    emitters: [{ id: 'e1', x: 2, y: 4, angleDeg: 0, mask: COLOR_W }],
    receivers: [
      { id: 'r1', x: 10, y: 4, requiredMask: COLOR_G },
      { id: 'r2', x: 6, y: 1, requiredMask: COLOR_R }
    ],
    walls: [],
    pieces: [
      { id: 's1', type: 'splitter', x: 5, y: 4, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'f1', type: 'filter', channelMask: COLOR_G, x: 8, y: 3, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'f2', type: 'filter', channelMask: COLOR_R, x: 7, y: 2, angleDeg: 90, rotatable: true, draggable: true }
    ]
  },
  {
    id: 7,
    name: '07 · SOLAR SYNTHESIS',
    hint: 'Additive RGB: reflect Red back onto Green at the receiver to synthesize Yellow (R + G).',
    emitters: [{ id: 'e1', x: 1, y: 4, angleDeg: 0, mask: COLOR_W }],
    receivers: [{ id: 'r1', x: 9, y: 4, requiredMask: COLOR_Y }],
    walls: [{ id: 'w1', type: 'wall', x: 5, y: 6, angleDeg: 0 }],
    pieces: [
      { id: 'p1', type: 'prism', x: 3, y: 4, angleDeg: 90, rotatable: true, draggable: true },
      { id: 'm1', type: 'mirror', x: 7, y: 1, angleDeg: 45, rotatable: true, draggable: true }
    ]
  },
  {
    id: 8,
    name: '08 · VIOLET CONVERGENCE',
    hint: 'Bend Red and Blue into the lower target for Magenta (R + B) while feeding the central Green.',
    emitters: [{ id: 'e1', x: 1, y: 4, angleDeg: 0, mask: COLOR_W }],
    receivers: [
      { id: 'r1', x: 10, y: 4, requiredMask: COLOR_G },
      { id: 'r2', x: 7, y: 5, requiredMask: COLOR_M }
    ],
    walls: [],
    pieces: [
      { id: 'p1', type: 'prism', x: 2, y: 4, angleDeg: 90, rotatable: true, draggable: true },
      { id: 'm1', type: 'mirror', x: 4, y: 1, angleDeg: 90, rotatable: true, draggable: true },
      { id: 'm2', type: 'mirror', x: 5, y: 6, angleDeg: 90, rotatable: true, draggable: true }
    ]
  },
  {
    id: 9,
    name: '09 · CYAN & MAGENTA',
    hint: 'Split Blue so one half joins Green for Cyan (G + B) and the other meets Red for Magenta (R + B).',
    emitters: [{ id: 'e1', x: 2, y: 4, angleDeg: 0, mask: COLOR_W }],
    receivers: [
      { id: 'r1', x: 7, y: 4, requiredMask: COLOR_C },
      { id: 'r2', x: 9, y: 4, requiredMask: COLOR_M }
    ],
    walls: [],
    pieces: [
      { id: 'p1', type: 'prism', x: 3, y: 4, angleDeg: 90, rotatable: true, draggable: true },
      { id: 's1', type: 'splitter', x: 5, y: 5, angleDeg: 90, rotatable: true, draggable: true },
      { id: 'm1', type: 'mirror', x: 7, y: 7, angleDeg: 90, rotatable: true, draggable: true },
      { id: 'm2', type: 'mirror', x: 6, y: 2, angleDeg: 90, rotatable: true, draggable: true }
    ]
  },
  {
    id: 10,
    name: '10 · DUAL FOUNDRY',
    hint: 'Split both Red and Green sources inward to power Red, Green, and central Yellow (R + G).',
    emitters: [
      { id: 'e1', x: 1, y: 2, angleDeg: 0, mask: COLOR_R },
      { id: 'e2', x: 1, y: 6, angleDeg: 0, mask: COLOR_G }
    ],
    receivers: [
      { id: 'r1', x: 11, y: 2, requiredMask: COLOR_R },
      { id: 'r2', x: 11, y: 6, requiredMask: COLOR_G },
      { id: 'r3', x: 6, y: 4, requiredMask: COLOR_Y }
    ],
    walls: [],
    pieces: [
      { id: 's1', type: 'splitter', x: 5, y: 2, angleDeg: 0, rotatable: true, draggable: true },
      { id: 's2', type: 'splitter', x: 7, y: 6, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'm1', type: 'mirror', x: 4, y: 4, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'm2', type: 'mirror', x: 8, y: 4, angleDeg: 0, rotatable: true, draggable: true }
    ]
  },
  {
    id: 11,
    name: '11 · SPECTRAL LATTICE',
    hint: 'Isolate R & G from the White source using Color Filters and blend with Blue for Cyan and Magenta.',
    emitters: [
      { id: 'e1', x: 1, y: 4, angleDeg: 0, mask: COLOR_W },
      { id: 'e2', x: 10, y: 7, angleDeg: 270, mask: COLOR_B }
    ],
    receivers: [
      { id: 'r1', x: 10, y: 4, requiredMask: COLOR_C },
      { id: 'r2', x: 6, y: 1, requiredMask: COLOR_R },
      { id: 'r3', x: 8, y: 2, requiredMask: COLOR_M }
    ],
    walls: [
      { id: 'w1', type: 'wall', x: 4, y: 2, angleDeg: 0 }
    ],
    pieces: [
      { id: 's1', type: 'splitter', x: 5, y: 4, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'f1', type: 'filter', channelMask: COLOR_G, x: 7, y: 3, angleDeg: 0, rotatable: true, draggable: true },
      { id: 's2', type: 'splitter', x: 9, y: 6, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'm1', type: 'mirror', x: 8, y: 5, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'f2', type: 'filter', channelMask: COLOR_R, x: 5, y: 3, angleDeg: 90, rotatable: true, draggable: true },
      { id: 's3', type: 'splitter', x: 5, y: 2, angleDeg: 0, rotatable: true, draggable: true }
    ]
  },
  {
    id: 12,
    name: '12 · GRAND CONVERGENCE',
    hint: 'Mastery test: reconstruct White from R + G + B while simultaneously feeding Yellow and Cyan!',
    emitters: [
      { id: 'e1', x: 1, y: 4, angleDeg: 0, mask: COLOR_W }
    ],
    receivers: [
      { id: 'r1', x: 7, y: 1, requiredMask: COLOR_Y },
      { id: 'r2', x: 9, y: 7, requiredMask: COLOR_C },
      { id: 'r3', x: 8, y: 4, requiredMask: COLOR_W }
    ],
    walls: [
      { id: 'w1', type: 'wall', x: 10, y: 4, angleDeg: 90 }
    ],
    pieces: [
      { id: 'p1', type: 'prism', x: 2, y: 4, angleDeg: 90, rotatable: true, draggable: true },
      { id: 's1', type: 'splitter', x: 4, y: 5, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'm3', type: 'mirror', x: 3, y: 1, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'm1', type: 'mirror', x: 5, y: 2, angleDeg: 90, rotatable: true, draggable: true },
      { id: 's2', type: 'splitter', x: 7, y: 2, angleDeg: 45, rotatable: true, draggable: true },
      { id: 's3', type: 'splitter', x: 6, y: 5, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'm4', type: 'mirror', x: 5, y: 7, angleDeg: 0, rotatable: true, draggable: true },
      { id: 'm2', type: 'mirror', x: 4, y: 7, angleDeg: 90, rotatable: true, draggable: true },
      { id: 's4', type: 'splitter', x: 8, y: 6, angleDeg: 90, rotatable: true, draggable: true }
    ]
  }
];
