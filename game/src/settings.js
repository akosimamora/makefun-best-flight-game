// Sky Courier — the numbers every other file agrees on.
// One sortie is a one-way courier run: take off from Kestrel Field on the left,
// fly the rings across the Kestrel Isles, and land at Paloma Field on the right.
// Distances are metres, speeds metres per second, angles radians, time seconds.

export const STEP = 1 / 60;

export const WORLD = {
  width: 6000, // metres of island chain, left runway to right runway
  seaLevel: 0, // the waterline; terrain height is measured up from here
  viewHeight: 430, // metres of sky the camera shows at once
};

export const RUNWAYS = {
  // Both strips sit on flat-topped islands; the plane starts parked on the left one.
  west: { from: 180, to: 620, top: 24 },
  east: { from: 5280, to: 5720, top: 26 },
};

export const PLANE = {
  startX: 380,
  maxThrottle: 1,
  thrust: 14, // acceleration at full throttle, along the nose
  drag: 0.0025, // quadratic drag coefficient
  gravity: 9.8,
  stallSpeed: 28, // below this the wings stop holding the plane up
  maxPitchRate: 1.1, // radians per second of elevator authority at speed
  pitchLimit: 0.62, // the nose never points further up or down than this
  cruiseSpeed: 58, // the speed the autopilot aims for
  tank: 100, // fuel units; full throttle burns about 0.55 a second
  burn: 0.55,
  safeTouchdownSink: 6, // vertical speed the gear can take, m/s
  safeTouchdownSpeed: 55, // ground speed the gear can take, m/s
  safeTouchdownPitch: 0.28, // nose attitude the gear can take, radians
};

export const RINGS = {
  radius: 34, // metres; passing within this of a ring's centre collects it
  score: 100,
};

export const LANDING = {
  score: 200,
  timeBonusMax: 300, // shrinks as the sortie runs long
  parTime: 150, // seconds: a par sortie earns the whole time bonus
  fuelBonusPerUnit: 2,
};

// The three sorties. Wind is a sideways push in m/s; gusts swing it either way.
export const MISSIONS = [
  {
    id: 'hop',
    name: 'Island Hop',
    blurb: 'A calm daylight run: five rings, then land at Paloma Field.',
    difficulty: 'Easy',
    palette: 'day',
    wind: 2,
    gust: 1.5,
    fuel: 100,
    rings: [
      { x: 980, y: 150 },
      { x: 1750, y: 230 },
      { x: 2520, y: 110 },
      { x: 3350, y: 260 },
      { x: 4150, y: 170 },
    ],
  },
  {
    id: 'storm',
    name: 'Storm Run',
    blurb: 'Dusk, gusting crosswind, six rings — mind the fuel gauge.',
    difficulty: 'Hard',
    palette: 'dusk',
    wind: -4,
    gust: 12,
    fuel: 90,
    rings: [
      { x: 900, y: 200 },
      { x: 1620, y: 120 },
      { x: 2380, y: 250 },
      { x: 3100, y: 140 },
      { x: 3850, y: 270 },
      { x: 4620, y: 180 },
    ],
  },
  {
    id: 'night',
    name: 'Night Mail',
    blurb: 'The mail must go through: five glowing rings, one lit runway.',
    difficulty: 'Medium',
    palette: 'night',
    wind: 4,
    gust: 3,
    fuel: 100,
    rings: [
      { x: 1020, y: 180 },
      { x: 1810, y: 260 },
      { x: 2590, y: 130 },
      { x: 3400, y: 220 },
      { x: 4230, y: 160 },
    ],
  },
];

// Sky, sea and light per palette. Each entry paints the same scene in a new mood.
export const PALETTES = {
  day: {
    skyTop: '#2f6fb4', skyMid: '#7fb2dd', skyLow: '#cfe6f2',
    sun: '#ffd94d', sunGlow: 'rgba(255, 217, 77, 0.35)',
    sea: '#2a6d8f', seaDeep: '#1d4f6b', wave: 'rgba(255,255,255,0.35)',
    far: '#8fb3cc', near: '#5d8aa8',
    grass: '#5da24a', grassDry: '#8aa84f', rock: '#7a6a58', sand: '#d9c48f',
    cloud: 'rgba(255,255,255,0.72)',
    ring: '#ffb400', ringNext: '#ffd94d', ringDone: '#3ddc84',
    runway: '#3c4148', runwayMark: '#f2f2e8', light: '#ffdf6b',
  },
  dusk: {
    skyTop: '#3a2d5e', skyMid: '#c65f4e', skyLow: '#f2a35e',
    sun: '#ff8c42', sunGlow: 'rgba(255, 140, 66, 0.4)',
    sea: '#4a3a63', seaDeep: '#332847', wave: 'rgba(255,200,160,0.3)',
    far: '#7a5a7a', near: '#54405f',
    grass: '#4d7a44', grassDry: '#7a7440', rock: '#5f4f45', sand: '#c2a878',
    cloud: 'rgba(255, 190, 150, 0.68)',
    ring: '#ffb400', ringNext: '#ffd94d', ringDone: '#3ddc84',
    runway: '#33363d', runwayMark: '#e8e4d4', light: '#ffdf6b',
  },
  night: {
    skyTop: '#060a1c', skyMid: '#0e1a38', skyLow: '#1d2f52',
    sun: '#e8eefc', sunGlow: 'rgba(220, 230, 255, 0.25)',
    sea: '#0b1c30', seaDeep: '#071224', wave: 'rgba(180,210,255,0.22)',
    far: '#26365a', near: '#1a2742',
    grass: '#2c4a33', grassDry: '#46543a', rock: '#3a3230', sand: '#8a7a58',
    cloud: 'rgba(150, 170, 220, 0.35)',
    ring: '#ffb400', ringNext: '#ffe066', ringDone: '#3ddc84',
    runway: '#23262e', runwayMark: '#d8d4c2', light: '#7dffb0',
  },
};

export const BEST_KEY = 'skycourier.best.v1';
