// Solar Sprint — configuration: tracks, cars and tuning constants.
// Everything the game needs to build a race lives here; no file outside
// game/ is read at run time.

const VIEW_W = 1280;
const VIEW_H = 720;
const TICK = 1 / 60;
const RACE_LAPS = 3;

// World units are metres-ish: a car is ~46 long, top speed ~260 u/s.
const PHYS = {
  drag: 0.22, // 1/s, air drag on the forward speed
  brake: 340, // u/s^2
  reverseTop: 70,
  offTrackDrag: 1.15, // extra drag on grass / gravel
  offTrackTop: 118, // speed cap off the asphalt
  driftGrip: 0.32, // grip multiplier while the handbrake is held
  driftSteer: 1.45, // extra steering while drifting
  boostAccel: 320, // extra u/s^2 on a boost pad
  boostTop: 315, // top speed while boosted
  collideRestitution: 0.35,
};

// Three cars that play differently: pick by silhouette, stats and colour.
const CARS = [
  {
    id: 'comet',
    name: 'Comet',
    blurb: 'Balanced all-rounder',
    color: '#ff4757',
    dark: '#c0392b',
    accent: '#ffd32a',
    shape: 'dart',
    topSpeed: 238,
    accel: 152,
    grip: 0.92,
    steer: 2.65,
  },
  {
    id: 'vortex',
    name: 'Vortex',
    blurb: 'Top speed, loose tail',
    color: '#1e90ff',
    dark: '#0c5aa8',
    accent: '#7ed6df',
    shape: 'wedge',
    topSpeed: 264,
    accel: 130,
    grip: 0.78,
    steer: 2.95,
  },
  {
    id: 'titan',
    name: 'Titan',
    blurb: 'Grip and punch off the line',
    color: '#2ed573',
    dark: '#1a8f4c',
    accent: '#eccc68',
    shape: 'boxy',
    topSpeed: 222,
    accel: 172,
    grip: 1.0,
    steer: 2.45,
  },
];

// AI-only fourth paint job so every car on the grid is told apart at a glance.
const AI_PAINTS = [
  { color: '#ffa502', dark: '#b97a06', accent: '#ff6b81', shape: 'dart' },
  { color: '#a55eea', dark: '#6c2fb8', accent: '#f368e0', shape: 'wedge' },
  { color: '#00d2d3', dark: '#00898a', accent: '#ff9f43', shape: 'boxy' },
];

// Two tracks, each a closed loop of control points the spline smooths.
// Track 1 flows: an S-curve, a hairpin, one long straight with boost pads.
// Track 2 is tighter and more technical: three hairpins, a narrow road.
const TRACKS = [
  {
    id: 'ember-loop',
    name: 'Ember Loop',
    blurb: 'Fast, flowing — brake late into the hairpin',
    width: 180,
    seed: 101,
    grass: ['#2e7d32', '#2a7230'],
    points: [
      [420, 760], [760, 420], [1350, 330], [1980, 380], [2500, 560],
      [2850, 950], [2720, 1380], [2250, 1620], [1750, 1780], [1250, 1620],
      [900, 1750], [520, 1500], [330, 1100],
    ],
    boosts: [0.24, 0.58, 0.84],
    decor: { trees: 46, tires: 10, stands: 2 },
  },
  {
    id: 'comet-hairpin',
    name: 'Comet Hairpin',
    blurb: 'Tight and technical — three hairpins, no mercy',
    width: 150,
    seed: 202,
    grass: ['#33691e', '#2f611c'],
    points: [
      [500, 620], [950, 380], [1600, 320], [2200, 420], [2650, 750],
      [2800, 1150], [2400, 1450], [1900, 1280], [1750, 1650], [1200, 1700],
      [700, 1500], [420, 1150],
    ],
    boosts: [0.31, 0.66],
    decor: { trees: 40, tires: 14, stands: 1 },
  },
];

// Race field: the player plus three AI rivals with distinct skill.
const RIVALS = [
  { name: 'NOVA', skill: 0.985, paint: 0 },
  { name: 'ORBIT', skill: 0.965, paint: 1 },
  { name: 'PULSAR', skill: 0.945, paint: 2 },
];

const DRIVER_NAMES = ['YOU', 'NOVA', 'ORBIT', 'PULSAR'];
