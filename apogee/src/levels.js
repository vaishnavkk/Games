export const WORLD_W = 1000;
export const WORLD_H = 600;

export const LEVELS = [
  {
    id: 1,
    name: '01 // HOHMANN BEND',
    brief: 'Drag to plot launch vector. Use gravity to bend through both beacons.',
    launch: { x: 130, y: 325 },
    defaultAim: { vx: 185, vy: -105 },
    dvBudget: 70,
    bodies: [
      { name: 'SOL-IV', x: 500, y: 305, r: 44, mu: 3.4e6 }
    ],
    beacons: [
      { x: 500, y: 175, radius: 22, label: 'B-01' },
      { x: 835, y: 320, radius: 24, label: 'B-02' }
    ]
  },
  {
    id: 2,
    name: '02 // ORBITAL CAPTURE',
    brief: 'Enter the dashed orbital band, then hold S (RETRO) near periapsis to lock orbit.',
    launch: { x: 120, y: 425 },
    defaultAim: { vx: 210, vy: -95 },
    dvBudget: 180,
    bodies: [
      {
        name: 'KEPLER-B',
        x: 575,
        y: 300,
        r: 44,
        mu: 4.4e6,
        orbitGoal: { minR: 76, maxR: 192, sweepRad: 5.5 }
      }
    ],
    beacons: []
  },
  {
    id: 3,
    name: '03 // GRAVITY ASSIST',
    brief: 'Skim close over the heavy giant to whip downward toward the outer beacon.',
    launch: { x: 115, y: 475 },
    defaultAim: { vx: 170, vy: -155 },
    dvBudget: 90,
    bodies: [
      { name: 'JOVE-I', x: 455, y: 325, r: 50, mu: 5.2e6 },
      { name: 'MINOR', x: 790, y: 175, r: 24, mu: 1.4e6 }
    ],
    beacons: [
      { x: 475, y: 200, radius: 22, label: 'PERI' },
      { x: 835, y: 425, radius: 24, label: 'EXIT' }
    ]
  },
  {
    id: 4,
    name: '04 // AEROBRAKE',
    brief: 'Low Delta-V. Dip into the hatched atmosphere ring to shed speed & lock orbit.',
    launch: { x: 110, y: 300 },
    defaultAim: { vx: 215, vy: -68 },
    dvBudget: 65,
    bodies: [
      {
        name: 'AERO-7',
        x: 590,
        y: 300,
        r: 42,
        mu: 4.5e6,
        atmoR: 116,
        atmoDrag: 0.0034,
        orbitGoal: { minR: 60, maxR: 190, sweepRad: 5.4 }
      }
    ],
    beacons: []
  },
  {
    id: 5,
    name: '05 // LAGRANGE SADDLE',
    brief: 'Thread the L1 gravity saddle visible in the contour map between twin planets.',
    launch: { x: 115, y: 200 },
    defaultAim: { vx: 185, vy: -42 },
    dvBudget: 100,
    bodies: [
      { name: 'CASTOR', x: 480, y: 165, r: 34, mu: 3.0e6 },
      { name: 'POLLUX', x: 480, y: 435, r: 34, mu: 3.0e6 }
    ],
    beacons: [
      { x: 480, y: 300, radius: 22, label: 'L1' },
      { x: 825, y: 415, radius: 24, label: 'EXIT' }
    ]
  },
  {
    id: 6,
    name: '06 // LUNAR INTERCEPT',
    brief: 'Dynamic 3-body transfer. Align your trajectory with the moving moon CPA marker.',
    launch: { x: 115, y: 340 },
    defaultAim: { vx: 195, vy: -105 },
    dvBudget: 120,
    dynamic: true,
    bodies: [
      { name: 'TERRA', x: 540, y: 300, r: 44, mu: 4.4e6 },
      {
        name: 'LUNA',
        orbitParent: 0,
        orbitR: 185,
        orbitSpeed: 0.45,
        orbitPhase: -0.95,
        r: 18,
        mu: 0.65e6
      }
    ],
    beacons: [
      { attachBody: 1, radius: 44, label: 'FLYBY' }
    ]
  },
  {
    id: 7,
    name: '07 // THREE-BODY SLALOM',
    brief: 'Grand tour across three wells. Combine gravity bends & mid-course RCS burns.',
    launch: { x: 95, y: 460 },
    defaultAim: { vx: 160, vy: -155 },
    dvBudget: 150,
    bodies: [
      { name: 'ALPHA', x: 330, y: 355, r: 34, mu: 2.5e6 },
      { name: 'BETA', x: 570, y: 210, r: 36, mu: 3.0e6, atmoR: 76, atmoDrag: 0.0022 },
      { name: 'GAMMA', x: 745, y: 435, r: 32, mu: 2.6e6 }
    ],
    beacons: [
      { x: 335, y: 250, radius: 22, label: '01' },
      { x: 625, y: 325, radius: 22, label: '02' },
      { x: 875, y: 235, radius: 24, label: '03' }
    ]
  },
  {
    id: 8,
    name: '08 // FREE OBSERVATORY',
    brief: 'Open gravity lab. Place bodies, inspect live contours & fire multiple probes.',
    sandbox: true,
    launch: { x: 120, y: 300 },
    defaultAim: { vx: 190, vy: -115 },
    dvBudget: 240,
    bodies: [
      { name: 'B-1', x: 470, y: 265, r: 40, mu: 3.6e6 },
      { name: 'B-2', x: 710, y: 370, r: 30, mu: 2.2e6, atmoR: 70, atmoDrag: 0.0026 }
    ],
    beacons: []
  }
];
