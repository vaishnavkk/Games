import { COLOR_R, COLOR_G, COLOR_B, COLOR_Y, COLOR_C, COLOR_M, COLOR_W } from './optics.js';

export const TIERS = [
  {
    "id": 1,
    "name": "Tier 1 · Calibration",
    "range": "01–04"
  },
  {
    "id": 2,
    "name": "Tier 2 · Dispersion & Mixing",
    "range": "05–15"
  },
  {
    "id": 3,
    "name": "Tier 3 · Splitters & Filters",
    "range": "16–30"
  },
  {
    "id": 4,
    "name": "Tier 4 · Precision Circuits",
    "range": "31–45"
  },
  {
    "id": 5,
    "name": "Tier 5 · Master Optics",
    "range": "46–50"
  }
];

/**
 * 50 Handcrafted Optical Puzzles across 5 progressive tiers on a 12 x 8 logical grid.
 * Every level includes a verified solution array (used for automated solvability testing only).
 */
export const LEVELS = [
  {
    "id": 1,
    "tier": 1,
    "name": "01 · FIRST REFLECTION",
    "hint": "Drag the mirror to (9, 2) and rotate (R / +45°) to bounce the white beam into the receiver.",
    "emitters": [
      {
        "id": "e1",
        "x": 2,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 9,
        "y": 6,
        "requiredMask": COLOR_W
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "m1",
        "type": "mirror",
        "x": 7,
        "y": 2,
        "angleDeg": 0,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "m1",
        "x": 9,
        "y": 2,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 2,
    "tier": 1,
    "name": "02 · DOUBLE BOUNCE",
    "hint": "Route the laser up and around the absorber wall using all three mirrors.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 6,
        "requiredMask": COLOR_W
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 6,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 6,
        "y": 5,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "m1",
        "type": "mirror",
        "x": 3,
        "y": 5,
        "angleDeg": 0,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 3,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 10,
        "y": 3,
        "angleDeg": 0,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "m1",
        "x": 3,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "m2",
        "x": 3,
        "y": 2,
        "angleDeg": 135
      },
      {
        "id": "m3",
        "x": 10,
        "y": 2,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 3,
    "tier": 1,
    "name": "03 · BEAM SPLITTER",
    "hint": "Rotate and align the 50/50 Beam Splitter to feed both White receivers simultaneously.",
    "emitters": [
      {
        "id": "e1",
        "x": 2,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_W
      },
      {
        "id": "r2",
        "x": 6,
        "y": 1,
        "requiredMask": COLOR_W
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 5,
        "y": 3,
        "angleDeg": 0,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 6,
        "y": 4,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 4,
    "tier": 1,
    "name": "04 · SPECTRUM SPLIT",
    "hint": "Center the glass prism in the beam and rotate it until White disperses into R, G, and B.",
    "emitters": [
      {
        "id": "e1",
        "x": 2,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 9,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 9,
        "y": 7,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 6,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 6,
        "y": 4,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 5,
    "tier": 2,
    "name": "05 · REFRACTED CORRIDOR",
    "hint": "Disperse White light and cross Red and Blue past the vertical barriers to their swapped targets.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 6,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 7,
        "y": 1,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 7,
        "y": 7,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 4,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 6,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 4,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 6,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 6,
        "y": 6,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 6,
    "tier": 2,
    "name": "06 · VERTICAL SPECTRUM",
    "hint": "Point the prism downward and deflect Red around the floor barrier.",
    "emitters": [
      {
        "id": "e1",
        "x": 6,
        "y": 1,
        "angleDeg": 90,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 3,
        "y": 6,
        "requiredMask": COLOR_B
      },
      {
        "id": "r2",
        "x": 6,
        "y": 7,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 10,
        "y": 3,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 9,
        "y": 6,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 6,
        "y": 4,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 8,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 6,
        "y": 3,
        "angleDeg": 90
      },
      {
        "id": "m1",
        "x": 8,
        "y": 5,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 7,
    "tier": 2,
    "name": "07 · SOLAR SYNTHESIS",
    "hint": "Additive RGB: reflect Red down onto Green to synthesize Yellow (R + G).",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 9,
        "y": 4,
        "requiredMask": COLOR_Y
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 5,
        "y": 6,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 3,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 6,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 3,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 6,
        "y": 1,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 8,
    "tier": 2,
    "name": "08 · VIOLET CONVERGENCE",
    "hint": "Redirect Red and Blue to converge off-axis for Magenta (R + B) while feeding Green.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_G
      },
      {
        "id": "r2",
        "x": 7,
        "y": 5,
        "requiredMask": COLOR_M
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 2,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 2,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 5,
        "y": 7,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 9,
    "tier": 2,
    "name": "09 · SEAFOAM SYNTHESIS",
    "hint": "Reflect Blue upward onto Green to create Cyan (G + B) while feeding Red above.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 3,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 9,
        "y": 3,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 5,
        "y": 1,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 8,
        "y": 6,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 3,
        "y": 4,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 3,
        "y": 3,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 6,
        "y": 6,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 10,
    "tier": 2,
    "name": "10 · BAFFLED DETOUR",
    "hint": "Thread a White beam across five mirrors around three absorber walls.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 11,
        "y": 6,
        "requiredMask": COLOR_W
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 4,
        "y": 2,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 7,
        "y": 6,
        "angleDeg": 90
      },
      {
        "id": "w3",
        "type": "wall",
        "x": 9,
        "y": 2,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "m1",
        "type": "mirror",
        "x": 3,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 3,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 6,
        "y": 2,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m5",
        "type": "mirror",
        "x": 11,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "m1",
        "x": 3,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 3,
        "y": 6,
        "angleDeg": 45
      },
      {
        "id": "m3",
        "x": 6,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "m4",
        "x": 6,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "m5",
        "x": 11,
        "y": 1,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 11,
    "tier": 2,
    "name": "11 · UPWARD AMBER",
    "hint": "Shoot White upward through the prism so Red meets Green for Yellow while Blue clears the right lane.",
    "emitters": [
      {
        "id": "e1",
        "x": 5,
        "y": 7,
        "angleDeg": 270,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 5,
        "y": 1,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r2",
        "x": 8,
        "y": 2,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 2,
        "y": 2,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 5,
        "y": 6,
        "angleDeg": 315,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 3,
        "y": 4,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 5,
        "y": 5,
        "angleDeg": 270
      },
      {
        "id": "m1",
        "x": 3,
        "y": 3,
        "angleDeg": 90
      }
    ]
  },
  {
    "id": 12,
    "tier": 2,
    "name": "12 · REVERSE SPECTRUM",
    "hint": "Fire left through the prism, bend Blue down into Cyan (G + B), and deliver Red below.",
    "emitters": [
      {
        "id": "e1",
        "x": 10,
        "y": 5,
        "angleDeg": 180,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 4,
        "y": 5,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 6,
        "y": 7,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 5,
        "y": 2,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 8,
        "y": 6,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 6,
        "y": 4,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 8,
        "y": 5,
        "angleDeg": 180
      },
      {
        "id": "m1",
        "x": 6,
        "y": 3,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 13,
    "tier": 2,
    "name": "13 · PRISM PINBALL",
    "hint": "Fold both Red and Blue inward to form Magenta while steering Green south of the wall.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 7,
        "y": 4,
        "requiredMask": COLOR_M
      },
      {
        "id": "r2",
        "x": 9,
        "y": 7,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 10,
        "y": 2,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 3,
        "y": 3,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 6,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 9,
        "y": 3,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 3,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 4,
        "y": 1,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 6,
        "y": 5,
        "angleDeg": 0
      },
      {
        "id": "m3",
        "x": 9,
        "y": 2,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 14,
    "tier": 2,
    "name": "14 · CHROMATIC TRIO",
    "hint": "Synthesize Yellow at center-right while bouncing Blue across to the upper corner target.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r2",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 8,
        "y": 7,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 4,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 7,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 4,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 7,
        "y": 1,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 6,
        "y": 6,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 15,
    "tier": 2,
    "name": "15 · CROSSED DISPERSION",
    "hint": "Blend Red with Green for Yellow while deflecting Blue upward around the corner wall.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 5,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 9,
        "y": 5,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r2",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 7,
        "y": 7,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 3,
        "y": 6,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 6,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 3,
        "y": 5,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 6,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 5,
        "y": 7,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 16,
    "tier": 3,
    "name": "16 · CHROMATIC GATE",
    "hint": "Split the White beam and pass each branch through its matching Red or Green filter.",
    "emitters": [
      {
        "id": "e1",
        "x": 2,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_G
      },
      {
        "id": "r2",
        "x": 6,
        "y": 1,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 8,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 6,
        "y": 3,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 6,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f1",
        "x": 8,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "f2",
        "x": 6,
        "y": 2,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 17,
    "tier": 3,
    "name": "17 · DUAL FOUNDRY",
    "hint": "Split both Red and Green sources inward to power Red, Green, and central Yellow simultaneously.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_R
      },
      {
        "id": "e2",
        "x": 1,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_G
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 11,
        "y": 2,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 11,
        "y": 6,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 6,
        "y": 4,
        "requiredMask": COLOR_Y
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 6,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 6,
        "y": 7,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 6,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "s2",
        "x": 6,
        "y": 6,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 18,
    "tier": 3,
    "name": "18 · TRIPLE SPLIT FILTER",
    "hint": "Use two splitters and three color filters to sort White light into R, G, and B ports.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 5,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 8,
        "y": 7,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 11,
        "y": 4,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 5,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 8,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 5,
        "y": 3,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 9,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 10,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 5,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "s2",
        "x": 8,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f1",
        "x": 5,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "f2",
        "x": 8,
        "y": 6,
        "angleDeg": 0
      },
      {
        "id": "f3",
        "x": 10,
        "y": 4,
        "angleDeg": 90
      }
    ]
  },
  {
    "id": 19,
    "tier": 3,
    "name": "19 · ORTHOGONAL CROSS",
    "hint": "Cross Red and Blue beams orthogonally to blend Magenta at both perimeter ports.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_R
      },
      {
        "id": "e2",
        "x": 6,
        "y": 1,
        "angleDeg": 90,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_M
      },
      {
        "id": "r2",
        "x": 6,
        "y": 7,
        "requiredMask": COLOR_M
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 4,
        "y": 2,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 6,
        "y": 3,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 5,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 10,
        "y": 3,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "s2",
        "x": 6,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 4,
        "y": 7,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 10,
        "y": 2,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 20,
    "tier": 3,
    "name": "20 · FILTERED INTERSECTION",
    "hint": "Filter White light into Blue and Red branches while merging a vertical Green beam into Cyan.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 3,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 8,
        "y": 7,
        "angleDeg": 270,
        "mask": COLOR_G
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 3,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 4,
        "y": 1,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 6,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 4,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 6,
        "y": 4,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 8,
        "y": 4,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 3,
        "angleDeg": 135
      },
      {
        "id": "f2",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "f1",
        "x": 6,
        "y": 3,
        "angleDeg": 90
      },
      {
        "id": "s2",
        "x": 8,
        "y": 3,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 21,
    "tier": 3,
    "name": "21 · DOUBLE SPLIT CYAN",
    "hint": "Filter White light to Green, split it across two lanes, and weave Blue cleanly to power both Cyan targets.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 3,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 1,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 3,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 10,
        "y": 5,
        "requiredMask": COLOR_C
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 3,
        "y": 4,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 2,
        "y": 4,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 5,
        "y": 4,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 5,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 8,
        "y": 7,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 8,
        "y": 6,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 8,
        "y": 4,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "f1",
        "x": 2,
        "y": 3,
        "angleDeg": 90
      },
      {
        "id": "s1",
        "x": 5,
        "y": 3,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 5,
        "y": 5,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 8,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "s2",
        "x": 8,
        "y": 5,
        "angleDeg": 135
      },
      {
        "id": "s3",
        "x": 8,
        "y": 3,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 22,
    "tier": 3,
    "name": "22 · CYAN & MAGENTA SHIFT",
    "hint": "Disperse White light and split Blue across two destinations without intersecting Green early.",
    "emitters": [
      {
        "id": "e1",
        "x": 2,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 7,
        "y": 4,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 9,
        "y": 4,
        "requiredMask": COLOR_M
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 3,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 5,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 7,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 3,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "s1",
        "x": 5,
        "y": 6,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 6,
        "y": 7,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 6,
        "y": 1,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 23,
    "tier": 3,
    "name": "23 · FILTER BYPASS",
    "hint": "Turn Yellow light into pure Red for the right receiver while branching intact Yellow south.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_Y
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 6,
        "y": 7,
        "requiredMask": COLOR_Y
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 8,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 6,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f1",
        "x": 8,
        "y": 4,
        "angleDeg": 90
      }
    ]
  },
  {
    "id": 24,
    "tier": 3,
    "name": "24 · BIFURCATED WHITE",
    "hint": "Split Cyan downward through a Green filter while folding Red up to reconstruct White.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_C
      },
      {
        "id": "e2",
        "x": 10,
        "y": 6,
        "angleDeg": 180,
        "mask": COLOR_R
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_W
      },
      {
        "id": "r2",
        "x": 4,
        "y": 6,
        "requiredMask": COLOR_R
      },
      {
        "id": "r3",
        "x": 3,
        "y": 7,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 5,
        "y": 4,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 3,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 3,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 7,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 7,
        "y": 3,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 3,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "f1",
        "x": 3,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 7,
        "y": 6,
        "angleDeg": 45
      },
      {
        "id": "s3",
        "x": 7,
        "y": 2,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 25,
    "tier": 3,
    "name": "25 · FILTERED CROSSROADS",
    "hint": "Route Cyan and Yellow emitters through orthogonal filters so neither contaminates the other.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_C
      },
      {
        "id": "e2",
        "x": 6,
        "y": 1,
        "angleDeg": 90,
        "mask": COLOR_Y
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 11,
        "y": 4,
        "requiredMask": COLOR_B
      },
      {
        "id": "r2",
        "x": 6,
        "y": 7,
        "requiredMask": COLOR_R
      },
      {
        "id": "r3",
        "x": 9,
        "y": 2,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 3,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 7,
        "y": 3,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 9,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 7,
        "y": 6,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m1",
        "x": 4,
        "y": 2,
        "angleDeg": 135
      },
      {
        "id": "f3",
        "x": 7,
        "y": 2,
        "angleDeg": 90
      },
      {
        "id": "f1",
        "x": 9,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "f2",
        "x": 6,
        "y": 6,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 26,
    "tier": 3,
    "name": "26 · MAGENTA MATRIX",
    "hint": "Strip Green from White light cleanly and split the Red branch across three destinations.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 8,
        "y": 1,
        "angleDeg": 90,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 11,
        "y": 4,
        "requiredMask": COLOR_M
      },
      {
        "id": "r2",
        "x": 8,
        "y": 7,
        "requiredMask": COLOR_M
      },
      {
        "id": "r3",
        "x": 4,
        "y": 7,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 2,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 3,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 8,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "f1",
        "x": 3,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "s2",
        "x": 8,
        "y": 4,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 27,
    "tier": 3,
    "name": "27 · MIRROR FILTER RELAY",
    "hint": "Route Green and Blue orthogonally into Cyan while separating Red and Blue upward.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 7,
        "y": 7,
        "angleDeg": 270,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 11,
        "y": 4,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 3,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r3",
        "x": 7,
        "y": 1,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 3,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 3,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 5,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 7,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 7,
        "y": 3,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 3,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f2",
        "x": 3,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "f1",
        "x": 5,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "s2",
        "x": 7,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f3",
        "x": 7,
        "y": 2,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 28,
    "tier": 3,
    "name": "28 · STEPPED SPECTRUM",
    "hint": "Filter Yellow and Cyan emitters across staggered corridors without crossing beams prematurely.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_Y
      },
      {
        "id": "e2",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_C
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 6,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_B
      },
      {
        "id": "r3",
        "x": 6,
        "y": 4,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 1,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 5,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 8,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 8,
        "y": 3,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "m1",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f3",
        "x": 5,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "f1",
        "x": 8,
        "y": 6,
        "angleDeg": 90
      },
      {
        "id": "f2",
        "x": 8,
        "y": 2,
        "angleDeg": 90
      }
    ]
  },
  {
    "id": 29,
    "tier": 3,
    "name": "29 · DUAL SPLITTER LATTICE",
    "hint": "Exchange Red and Blue vertically along clean shafts to power both Magenta ports and center Red.",
    "emitters": [
      {
        "id": "e1",
        "x": 2,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_R
      },
      {
        "id": "e2",
        "x": 2,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_M
      },
      {
        "id": "r2",
        "x": 10,
        "y": 6,
        "requiredMask": COLOR_M
      },
      {
        "id": "r3",
        "x": 9,
        "y": 4,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 10,
        "y": 4,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 7,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 7,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 8,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 7,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 5,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s5",
        "type": "splitter",
        "x": 5,
        "y": 3,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 7,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "s2",
        "x": 7,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f1",
        "x": 8,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "s3",
        "x": 7,
        "y": 6,
        "angleDeg": 45
      },
      {
        "id": "s4",
        "x": 5,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "s5",
        "x": 5,
        "y": 2,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 30,
    "tier": 3,
    "name": "30 · THREE-WAY HARMONY",
    "hint": "Isolate Green for the central Cyan merge and split Red downward into Blue for Magenta.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 10,
        "y": 7,
        "angleDeg": 270,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 6,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r3",
        "x": 8,
        "y": 2,
        "requiredMask": COLOR_M
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 7,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 6,
        "y": 4,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 6,
        "y": 3,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 11,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 8,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 6,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f1",
        "x": 7,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "f2",
        "x": 6,
        "y": 3,
        "angleDeg": 0
      },
      {
        "id": "s3",
        "x": 6,
        "y": 2,
        "angleDeg": 135
      },
      {
        "id": "s2",
        "x": 10,
        "y": 6,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 8,
        "y": 6,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 31,
    "tier": 4,
    "name": "31 · SPECTRAL LATTICE",
    "hint": "Zero spare pieces: filter R & G from White and weave Blue upward to synthesize Cyan and Magenta.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 10,
        "y": 7,
        "angleDeg": 270,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 6,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r3",
        "x": 8,
        "y": 2,
        "requiredMask": COLOR_M
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 7,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 11,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 8,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 6,
        "y": 4,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 6,
        "y": 3,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 6,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f1",
        "x": 7,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "s2",
        "x": 10,
        "y": 6,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 8,
        "y": 6,
        "angleDeg": 45
      },
      {
        "id": "f2",
        "x": 6,
        "y": 3,
        "angleDeg": 0
      },
      {
        "id": "s3",
        "x": 6,
        "y": 2,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 32,
    "tier": 4,
    "name": "32 · SPLIT & RECOMBINE",
    "hint": "Separate R, G, and B around the barrier cage to feed Green out top while recombining all three into White.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 9,
        "y": 4,
        "requiredMask": COLOR_W
      },
      {
        "id": "r2",
        "x": 11,
        "y": 1,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 6,
        "y": 3,
        "angleDeg": 0
      },
      {
        "id": "w3",
        "type": "wall",
        "x": 6,
        "y": 5,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 3,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 6,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 7,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 4,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 4,
        "y": 2,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 8,
        "y": 2,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m5",
        "type": "mirror",
        "x": 8,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 3,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 6,
        "y": 1,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 6,
        "y": 7,
        "angleDeg": 0
      },
      {
        "id": "m3",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m4",
        "x": 4,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "s1",
        "x": 8,
        "y": 1,
        "angleDeg": 45
      },
      {
        "id": "m5",
        "x": 8,
        "y": 4,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 33,
    "tier": 4,
    "name": "33 · QUAD RECEIVER BANK",
    "hint": "Cascade splitters along the central axis with exact filters to power four simultaneous targets.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 4,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 6,
        "y": 7,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 8,
        "y": 1,
        "requiredMask": COLOR_B
      },
      {
        "id": "r4",
        "x": 11,
        "y": 4,
        "requiredMask": COLOR_W
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 5,
        "y": 2,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 7,
        "y": 6,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 5,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 8,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 8,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f1",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 6,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f2",
        "x": 6,
        "y": 6,
        "angleDeg": 0
      },
      {
        "id": "s3",
        "x": 8,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f3",
        "x": 8,
        "y": 2,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 34,
    "tier": 4,
    "name": "34 · TWIN COLOR BYPASS",
    "hint": "Route Yellow and Magenta through tight filter channels to unlock all three primary receivers.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_Y
      },
      {
        "id": "e2",
        "x": 1,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_M
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_G
      },
      {
        "id": "r2",
        "x": 10,
        "y": 6,
        "requiredMask": COLOR_B
      },
      {
        "id": "r3",
        "x": 7,
        "y": 4,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 1,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 6,
        "y": 7,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 6,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 8,
        "y": 3,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 8,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 4,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f3",
        "x": 6,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "f1",
        "x": 8,
        "y": 2,
        "angleDeg": 90
      },
      {
        "id": "f2",
        "x": 8,
        "y": 6,
        "angleDeg": 90
      }
    ]
  },
  {
    "id": 35,
    "tier": 4,
    "name": "35 · DOUBLE RECOMBINE",
    "hint": "Bounce Red and Blue past twin shield walls to forge Magenta off-axis while Green runs straight home.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 7,
        "y": 5,
        "requiredMask": COLOR_M
      },
      {
        "id": "r2",
        "x": 11,
        "y": 4,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 3,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 6,
        "y": 5,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 2,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 2,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 5,
        "y": 7,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 36,
    "tier": 4,
    "name": "36 · ARMORED VAULT",
    "hint": "Detour White above the vault wall, split filtered G and R down, and weave Blue into Cyan and Magenta.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 3,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 1,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 1,
        "requiredMask": COLOR_W
      },
      {
        "id": "r2",
        "x": 10,
        "y": 6,
        "requiredMask": COLOR_M
      },
      {
        "id": "r3",
        "x": 6,
        "y": 5,
        "requiredMask": COLOR_C
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 5,
        "y": 3,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 8,
        "y": 4,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "m1",
        "type": "mirror",
        "x": 3,
        "y": 4,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 3,
        "y": 2,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 6,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 6,
        "y": 4,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 9,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 9,
        "y": 4,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 6,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 9,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "m1",
        "x": 3,
        "y": 3,
        "angleDeg": 135
      },
      {
        "id": "m2",
        "x": 3,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "s1",
        "x": 6,
        "y": 1,
        "angleDeg": 45
      },
      {
        "id": "f2",
        "x": 6,
        "y": 3,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 9,
        "y": 1,
        "angleDeg": 45
      },
      {
        "id": "f1",
        "x": 9,
        "y": 3,
        "angleDeg": 0
      },
      {
        "id": "s3",
        "x": 6,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "s4",
        "x": 9,
        "y": 6,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 37,
    "tier": 4,
    "name": "37 · PRISM CASCADE",
    "hint": "Split Green off the main axis into an upper Cyan convergence while Red merges with Green below.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 7,
        "y": 4,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r2",
        "x": 11,
        "y": 2,
        "requiredMask": COLOR_C
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 8,
        "y": 7,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 3,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 5,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 3,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 7,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 3,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 5,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "s1",
        "x": 6,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m2",
        "x": 6,
        "y": 2,
        "angleDeg": 135
      },
      {
        "id": "m3",
        "x": 6,
        "y": 7,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 38,
    "tier": 4,
    "name": "38 · SECONDARY SYMMETRY",
    "hint": "Cross R, G, and B beams cleanly around barriers to form Yellow, Cyan, and Magenta simultaneously.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_R
      },
      {
        "id": "e2",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_G
      },
      {
        "id": "e3",
        "x": 1,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 9,
        "y": 2,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r2",
        "x": 9,
        "y": 4,
        "requiredMask": COLOR_C
      },
      {
        "id": "r3",
        "x": 9,
        "y": 6,
        "requiredMask": COLOR_M
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 3,
        "y": 1,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 6,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 10,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 10,
        "y": 7,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 6,
        "y": 3,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 7,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s5",
        "type": "splitter",
        "x": 7,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 4,
        "y": 5,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 10,
        "y": 5,
        "angleDeg": 45
      },
      {
        "id": "m3",
        "x": 10,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "s2",
        "x": 6,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "s3",
        "x": 6,
        "y": 2,
        "angleDeg": 135
      },
      {
        "id": "s4",
        "x": 7,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "s5",
        "x": 7,
        "y": 4,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 39,
    "tier": 4,
    "name": "39 · CORNER REFLECTORS",
    "hint": "Converge Yellow and Blue from opposite diagonal corners into White at center while holding edge ports.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 1,
        "angleDeg": 0,
        "mask": COLOR_Y
      },
      {
        "id": "e2",
        "x": 11,
        "y": 7,
        "angleDeg": 180,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 6,
        "y": 4,
        "requiredMask": COLOR_W
      },
      {
        "id": "r2",
        "x": 11,
        "y": 1,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r3",
        "x": 1,
        "y": 7,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 6,
        "y": 6,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 8,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 8,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 5,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 4,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 8,
        "y": 1,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 8,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "s2",
        "x": 4,
        "y": 7,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 40,
    "tier": 4,
    "name": "40 · FOUR-CORNER BUS",
    "hint": "Distribute White light through four filtered junctions to ignite R, G, B, and White simultaneously.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 5,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 5,
        "y": 7,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 9,
        "y": 1,
        "requiredMask": COLOR_B
      },
      {
        "id": "r4",
        "x": 9,
        "y": 7,
        "requiredMask": COLOR_W
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 11,
        "y": 4,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 5,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 5,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 7,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 7,
        "y": 7,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 6,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 6,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 9,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 9,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 10,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 11,
        "y": 7,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 5,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f1",
        "x": 5,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 7,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 7,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "f2",
        "x": 6,
        "y": 6,
        "angleDeg": 90
      },
      {
        "id": "m2",
        "x": 5,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "s3",
        "x": 9,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f3",
        "x": 9,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m3",
        "x": 10,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "m4",
        "x": 10,
        "y": 7,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 41,
    "tier": 4,
    "name": "41 · LABYRINTH RECOMBINE",
    "hint": "Split Green over the armored wall while Red and Blue arc above and below to reform White.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 9,
        "y": 4,
        "requiredMask": COLOR_W
      },
      {
        "id": "r2",
        "x": 11,
        "y": 1,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 6,
        "y": 5,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 3,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 6,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 7,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 4,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 4,
        "y": 2,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 8,
        "y": 2,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m5",
        "type": "mirror",
        "x": 8,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 3,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 6,
        "y": 1,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 6,
        "y": 7,
        "angleDeg": 0
      },
      {
        "id": "m3",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m4",
        "x": 4,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "s1",
        "x": 8,
        "y": 1,
        "angleDeg": 45
      },
      {
        "id": "m5",
        "x": 8,
        "y": 4,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 42,
    "tier": 4,
    "name": "42 · FILTERED DIAMOND",
    "hint": "Build a symmetrical filter diamond splitting White and Blue emitters across four targets.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 11,
        "y": 4,
        "angleDeg": 180,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 7,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 6,
        "y": 7,
        "requiredMask": COLOR_C
      },
      {
        "id": "r3",
        "x": 3,
        "y": 1,
        "requiredMask": COLOR_G
      },
      {
        "id": "r4",
        "x": 9,
        "y": 1,
        "requiredMask": COLOR_B
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 4,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 3,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 3,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 4,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 5,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 5,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 5,
        "y": 3,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 5,
        "y": 2,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 9,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 8,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 9,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 3,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f2",
        "x": 3,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 4,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f3",
        "x": 4,
        "y": 6,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 4,
        "y": 7,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 5,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f1",
        "x": 5,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m3",
        "x": 5,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "s3",
        "x": 9,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "s4",
        "x": 8,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m4",
        "x": 8,
        "y": 7,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 43,
    "tier": 4,
    "name": "43 · PHASE SHIFT MATRIX",
    "hint": "Counter-fire Magenta and Cyan emitters, filtering Red & Blue outward while merging both halves at center into White.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_M
      },
      {
        "id": "e2",
        "x": 11,
        "y": 6,
        "angleDeg": 180,
        "mask": COLOR_C
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 2,
        "y": 6,
        "requiredMask": COLOR_B
      },
      {
        "id": "r3",
        "x": 6,
        "y": 4,
        "requiredMask": COLOR_W
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 1,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 6,
        "y": 7,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 7,
        "y": 3,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 8,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 8,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 5,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 4,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f1",
        "x": 7,
        "y": 2,
        "angleDeg": 90
      },
      {
        "id": "s2",
        "x": 8,
        "y": 6,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 8,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f2",
        "x": 5,
        "y": 6,
        "angleDeg": 90
      }
    ]
  },
  {
    "id": 44,
    "tier": 4,
    "name": "44 · ORTHOGONAL QUARTET",
    "hint": "Route Cyan and Yellow signals around an armored center cross into four exact targets.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_Y
      },
      {
        "id": "e2",
        "x": 11,
        "y": 4,
        "angleDeg": 180,
        "mask": COLOR_C
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 5,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 5,
        "y": 7,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 7,
        "y": 1,
        "requiredMask": COLOR_B
      },
      {
        "id": "r4",
        "x": 7,
        "y": 7,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 6,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 6,
        "y": 3,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 2,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 5,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 6,
        "y": 6,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 9,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 10,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f4",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 9,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m5",
        "type": "mirror",
        "x": 8,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 8,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 8,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f1",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 4,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "m2",
        "x": 5,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f2",
        "x": 5,
        "y": 6,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 9,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m4",
        "x": 9,
        "y": 7,
        "angleDeg": 135
      },
      {
        "id": "f4",
        "x": 8,
        "y": 7,
        "angleDeg": 90
      },
      {
        "id": "m5",
        "x": 8,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f3",
        "x": 8,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m3",
        "x": 8,
        "y": 1,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 45,
    "tier": 4,
    "name": "45 · TRIPLE SYNTHESIS",
    "hint": "Divide dispersed R, G, and B channels around barriers to synthesize Yellow, Cyan, and Magenta at once.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 7,
        "y": 1,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r2",
        "x": 9,
        "y": 7,
        "requiredMask": COLOR_C
      },
      {
        "id": "r3",
        "x": 8,
        "y": 4,
        "requiredMask": COLOR_M
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 10,
        "y": 4,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 2,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 4,
        "y": 2,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 5,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 6,
        "y": 3,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m5",
        "type": "mirror",
        "x": 6,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 7,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 7,
        "y": 6,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 2,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m1",
        "x": 4,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "m2",
        "x": 5,
        "y": 1,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 6,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "m5",
        "x": 6,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "m3",
        "x": 6,
        "y": 7,
        "angleDeg": 45
      },
      {
        "id": "m4",
        "x": 5,
        "y": 7,
        "angleDeg": 0
      },
      {
        "id": "s4",
        "x": 7,
        "y": 5,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 46,
    "tier": 5,
    "name": "46 · GRAND CONVERGENCE",
    "hint": "Mastery test: reconstruct White from R + G + B while simultaneously feeding Yellow and Cyan!",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 7,
        "y": 1,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r2",
        "x": 9,
        "y": 7,
        "requiredMask": COLOR_C
      },
      {
        "id": "r3",
        "x": 8,
        "y": 4,
        "requiredMask": COLOR_W
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 10,
        "y": 4,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 2,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 4,
        "y": 2,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 5,
        "y": 2,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 6,
        "y": 3,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 7,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 7,
        "y": 6,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 2,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m3",
        "x": 4,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "m1",
        "x": 5,
        "y": 1,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 6,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "s3",
        "x": 6,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "m4",
        "x": 6,
        "y": 7,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 5,
        "y": 7,
        "angleDeg": 0
      },
      {
        "id": "s4",
        "x": 7,
        "y": 5,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 47,
    "tier": 5,
    "name": "47 · CHROMATIC REACTOR",
    "hint": "Cross twin filtered White beams across the core chamber to sustain both White wings, Magenta, and Red.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 2,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 1,
        "y": 6,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 10,
        "y": 2,
        "requiredMask": COLOR_W
      },
      {
        "id": "r2",
        "x": 10,
        "y": 6,
        "requiredMask": COLOR_W
      },
      {
        "id": "r3",
        "x": 5,
        "y": 4,
        "requiredMask": COLOR_M
      },
      {
        "id": "r4",
        "x": 10,
        "y": 4,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 3,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "w2",
        "type": "wall",
        "x": 8,
        "y": 3,
        "angleDeg": 0
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 5,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 6,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 5,
        "y": 7,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_B,
        "x": 5,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 7,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 7,
        "y": 4,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 7,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 5,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "f1",
        "x": 5,
        "y": 3,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 5,
        "y": 6,
        "angleDeg": 135
      },
      {
        "id": "f2",
        "x": 5,
        "y": 5,
        "angleDeg": 0
      },
      {
        "id": "s3",
        "x": 7,
        "y": 2,
        "angleDeg": 45
      },
      {
        "id": "f3",
        "x": 7,
        "y": 3,
        "angleDeg": 0
      },
      {
        "id": "m1",
        "x": 7,
        "y": 4,
        "angleDeg": 45
      }
    ]
  },
  {
    "id": 48,
    "tier": 5,
    "name": "48 · FOURFOLD SYNTHESIS",
    "hint": "Divide a dispersed spectrum into simultaneous Red, Green, White, and Cyan targets.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 3,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r2",
        "x": 11,
        "y": 1,
        "requiredMask": COLOR_G
      },
      {
        "id": "r3",
        "x": 8,
        "y": 4,
        "requiredMask": COLOR_W
      },
      {
        "id": "r4",
        "x": 7,
        "y": 7,
        "requiredMask": COLOR_C
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 9,
        "y": 4,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 2,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 3,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 5,
        "y": 2,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 5,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 7,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 7,
        "y": 2,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 7,
        "y": 6,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 2,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "s1",
        "x": 4,
        "y": 2,
        "angleDeg": 90
      },
      {
        "id": "m1",
        "x": 5,
        "y": 1,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 5,
        "y": 7,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 4,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "m3",
        "x": 4,
        "y": 7,
        "angleDeg": 45
      },
      {
        "id": "s3",
        "x": 7,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m4",
        "x": 7,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "s4",
        "x": 6,
        "y": 6,
        "angleDeg": 0
      }
    ]
  },
  {
    "id": 49,
    "tier": 5,
    "name": "49 · HARMONIC NEXUS",
    "hint": "Route two emitters through four staggered optical filters to unlock R, G, C, and M simultaneously.",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      },
      {
        "id": "e2",
        "x": 11,
        "y": 2,
        "angleDeg": 180,
        "mask": COLOR_B
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 11,
        "y": 4,
        "requiredMask": COLOR_C
      },
      {
        "id": "r2",
        "x": 4,
        "y": 1,
        "requiredMask": COLOR_R
      },
      {
        "id": "r3",
        "x": 8,
        "y": 7,
        "requiredMask": COLOR_M
      },
      {
        "id": "r4",
        "x": 6,
        "y": 7,
        "requiredMask": COLOR_G
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 5,
        "y": 2,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f1",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 4,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f2",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 7,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 7,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f4",
        "type": "filter",
        "channelMask": COLOR_R,
        "x": 8,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "f3",
        "type": "filter",
        "channelMask": COLOR_G,
        "x": 9,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 10,
        "y": 3,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s5",
        "type": "splitter",
        "x": 10,
        "y": 5,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 8,
        "y": 3,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "f1",
        "x": 4,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 6,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f2",
        "x": 6,
        "y": 6,
        "angleDeg": 0
      },
      {
        "id": "s3",
        "x": 7,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "f4",
        "x": 7,
        "y": 5,
        "angleDeg": 0
      },
      {
        "id": "m2",
        "x": 7,
        "y": 7,
        "angleDeg": 45
      },
      {
        "id": "f3",
        "x": 9,
        "y": 4,
        "angleDeg": 90
      },
      {
        "id": "s4",
        "x": 10,
        "y": 2,
        "angleDeg": 135
      },
      {
        "id": "s5",
        "x": 10,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "m1",
        "x": 8,
        "y": 2,
        "angleDeg": 135
      }
    ]
  },
  {
    "id": 50,
    "tier": 5,
    "name": "50 · OMEGA CONVERGENCE",
    "hint": "Final exam: split White through prism and splitters to ignite Yellow, Cyan, White, and Red at once!",
    "emitters": [
      {
        "id": "e1",
        "x": 1,
        "y": 4,
        "angleDeg": 0,
        "mask": COLOR_W
      }
    ],
    "receivers": [
      {
        "id": "r1",
        "x": 7,
        "y": 1,
        "requiredMask": COLOR_Y
      },
      {
        "id": "r2",
        "x": 9,
        "y": 7,
        "requiredMask": COLOR_C
      },
      {
        "id": "r3",
        "x": 8,
        "y": 4,
        "requiredMask": COLOR_W
      },
      {
        "id": "r4",
        "x": 1,
        "y": 1,
        "requiredMask": COLOR_R
      }
    ],
    "walls": [
      {
        "id": "w1",
        "type": "wall",
        "x": 10,
        "y": 4,
        "angleDeg": 90
      }
    ],
    "pieces": [
      {
        "id": "p1",
        "type": "prism",
        "x": 2,
        "y": 5,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s5",
        "type": "splitter",
        "x": 3,
        "y": 4,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s1",
        "type": "splitter",
        "x": 4,
        "y": 5,
        "angleDeg": 180,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m3",
        "type": "mirror",
        "x": 4,
        "y": 2,
        "angleDeg": 225,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m1",
        "type": "mirror",
        "x": 5,
        "y": 2,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s2",
        "type": "splitter",
        "x": 6,
        "y": 3,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s3",
        "type": "splitter",
        "x": 6,
        "y": 5,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m4",
        "type": "mirror",
        "x": 7,
        "y": 7,
        "angleDeg": 135,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "m2",
        "type": "mirror",
        "x": 6,
        "y": 7,
        "angleDeg": 45,
        "rotatable": true,
        "draggable": true
      },
      {
        "id": "s4",
        "type": "splitter",
        "x": 7,
        "y": 6,
        "angleDeg": 90,
        "rotatable": true,
        "draggable": true
      }
    ],
    "solution": [
      {
        "id": "p1",
        "x": 2,
        "y": 4,
        "angleDeg": 0
      },
      {
        "id": "s5",
        "x": 3,
        "y": 3,
        "angleDeg": 90
      },
      {
        "id": "s1",
        "x": 4,
        "y": 4,
        "angleDeg": 135
      },
      {
        "id": "m3",
        "x": 4,
        "y": 1,
        "angleDeg": 135
      },
      {
        "id": "m1",
        "x": 5,
        "y": 1,
        "angleDeg": 0
      },
      {
        "id": "s2",
        "x": 6,
        "y": 2,
        "angleDeg": 0
      },
      {
        "id": "s3",
        "x": 6,
        "y": 4,
        "angleDeg": 45
      },
      {
        "id": "m4",
        "x": 6,
        "y": 7,
        "angleDeg": 45
      },
      {
        "id": "m2",
        "x": 5,
        "y": 7,
        "angleDeg": 0
      },
      {
        "id": "s4",
        "x": 7,
        "y": 5,
        "angleDeg": 0
      }
    ]
  }
];
