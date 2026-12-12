export const WORLD_W = 1000;
export const WORLD_H = 600;

export const LEVELS = [
  {
    id: 1,
    name: '01 // SIMPLE SPAN',
    brief: 'Span 8m gorge. Connect deck & triangulate with struts.',
    budget: 1450,
    cartMass: 5.0,
    cartStart: { x: 140, y: 306 },
    goal: { x: 740, y: 320, holdTime: 0 },
    anchors: [
      { x: 320, y: 320 },
      { x: 280, y: 400 },
      { x: 640, y: 320 },
      { x: 680, y: 400 }
    ],
    groundSegments: [
      { x1: 0, y1: 320, x2: 320, y2: 320 },
      { x1: 640, y1: 320, x2: 1000, y2: 320 }
    ],
    banks: [
      [[0, 320], [320, 320], [280, 400], [260, 600], [0, 600]],
      [[640, 320], [1000, 320], [1000, 600], [700, 600], [680, 400]]
    ]
  },
  {
    id: 2,
    name: '02 // CANYON ARCH',
    brief: '12m span. Transfer deck weight into lower cliff ledges.',
    budget: 2300,
    cartMass: 7.0,
    cartStart: { x: 110, y: 306 },
    goal: { x: 800, y: 320, holdTime: 0 },
    anchors: [
      { x: 240, y: 320 },
      { x: 280, y: 440 },
      { x: 720, y: 320 },
      { x: 680, y: 440 }
    ],
    groundSegments: [
      { x1: 0, y1: 320, x2: 240, y2: 320 },
      { x1: 720, y1: 320, x2: 1000, y2: 320 }
    ],
    banks: [
      [[0, 320], [240, 320], [240, 400], [280, 440], [240, 600], [0, 600]],
      [[720, 320], [1000, 320], [1000, 600], [720, 600], [680, 440], [720, 400]]
    ]
  },
  {
    id: 3,
    name: '03 // SUSPENSION',
    brief: '14m chasm. Hang deck from upper pylons using tension cables.',
    budget: 2500,
    cartMass: 6.5,
    cartStart: { x: 90, y: 346 },
    goal: { x: 840, y: 360, holdTime: 0 },
    anchors: [
      { x: 200, y: 360 },
      { x: 200, y: 160 },
      { x: 760, y: 360 },
      { x: 760, y: 160 }
    ],
    groundSegments: [
      { x1: 0, y1: 360, x2: 200, y2: 360 },
      { x1: 760, y1: 360, x2: 1000, y2: 360 }
    ],
    banks: [
      [[0, 360], [200, 360], [180, 600], [0, 600]],
      [[760, 360], [1000, 360], [1000, 600], [780, 600]],
      [[175, 160], [200, 160], [200, 360], [175, 360]],
      [[760, 160], [785, 160], [785, 360], [760, 360]]
    ]
  },
  {
    id: 4,
    name: '04 // CANTILEVER',
    brief: 'No far abutment. Drive onto overhang & hold 2.5s at sensor.',
    budget: 2000,
    cartMass: 4.5,
    cartStart: { x: 140, y: 306 },
    goal: { x: 560, y: 320, holdTime: 2.5 },
    anchors: [
      { x: 360, y: 320 },
      { x: 360, y: 200 },
      { x: 360, y: 440 },
      { x: 240, y: 200 }
    ],
    groundSegments: [
      { x1: 0, y1: 320, x2: 360, y2: 320 }
    ],
    banks: [
      [[0, 320], [360, 320], [360, 600], [0, 600]],
      [[240, 200], [360, 200], [360, 230], [240, 230]]
    ]
  },
  {
    id: 5,
    name: '05 // HEAVY HAUL',
    brief: '11.0 T transport over 11m. Deep trusses reduce chord stress.',
    budget: 2700,
    cartMass: 11.0,
    cartStart: { x: 110, y: 306 },
    goal: { x: 760, y: 320, holdTime: 0 },
    anchors: [
      { x: 240, y: 320 },
      { x: 240, y: 400 },
      { x: 680, y: 320 },
      { x: 680, y: 400 }
    ],
    groundSegments: [
      { x1: 0, y1: 320, x2: 240, y2: 320 },
      { x1: 680, y1: 320, x2: 1000, y2: 320 }
    ],
    banks: [
      [[0, 320], [240, 320], [240, 400], [210, 600], [0, 600]],
      [[680, 320], [1000, 320], [1000, 600], [710, 600], [680, 400]]
    ]
  },
  {
    id: 6,
    name: '06 // STEPPED VIADUCT',
    brief: 'Climb 2m across gorge using the central rock pier.',
    budget: 2600,
    cartMass: 6.5,
    cartStart: { x: 110, y: 346 },
    goal: { x: 800, y: 280, holdTime: 0 },
    anchors: [
      { x: 240, y: 360 },
      { x: 480, y: 480 },
      { x: 720, y: 280 }
    ],
    groundSegments: [
      { x1: 0, y1: 360, x2: 240, y2: 360 },
      { x1: 720, y1: 280, x2: 1000, y2: 280 }
    ],
    banks: [
      [[0, 360], [240, 360], [220, 600], [0, 600]],
      [[455, 480], [505, 480], [530, 600], [430, 600]],
      [[720, 280], [1000, 280], [1000, 600], [740, 600]]
    ]
  },
  {
    id: 7,
    name: '07 // WIND SHEAR',
    brief: 'Oscillating crosswinds reverse tension & compression.',
    budget: 2700,
    cartMass: 6.5,
    cartStart: { x: 110, y: 306 },
    goal: { x: 800, y: 320, holdTime: 0 },
    wind: { amp: 95, freq: 1.8 },
    anchors: [
      { x: 240, y: 320 },
      { x: 240, y: 200 },
      { x: 720, y: 320 },
      { x: 720, y: 200 }
    ],
    groundSegments: [
      { x1: 0, y1: 320, x2: 240, y2: 320 },
      { x1: 720, y1: 320, x2: 1000, y2: 320 }
    ],
    banks: [
      [[0, 320], [240, 320], [220, 600], [0, 600]],
      [[720, 320], [1000, 320], [1000, 600], [740, 600]],
      [[215, 200], [240, 200], [240, 320], [215, 320]],
      [[720, 200], [745, 200], [745, 320], [720, 320]]
    ]
  },
  {
    id: 8,
    name: '08 // FREE STUDIO',
    brief: 'Open drafting table. Tune cart weight & wind shear freely.',
    budget: 99999,
    sandbox: true,
    cartMass: 8.0,
    cartStart: { x: 90, y: 306 },
    goal: { x: 860, y: 320, holdTime: 0 },
    anchors: [
      { x: 200, y: 320 },
      { x: 200, y: 160 },
      { x: 200, y: 440 },
      { x: 520, y: 480 },
      { x: 800, y: 320 },
      { x: 800, y: 160 },
      { x: 800, y: 440 }
    ],
    groundSegments: [
      { x1: 0, y1: 320, x2: 200, y2: 320 },
      { x1: 800, y1: 320, x2: 1000, y2: 320 }
    ],
    banks: [
      [[0, 320], [200, 320], [200, 440], [180, 600], [0, 600]],
      [[495, 480], [545, 480], [565, 600], [475, 600]],
      [[800, 320], [1000, 320], [1000, 600], [820, 600], [800, 440]]
    ]
  }
];
