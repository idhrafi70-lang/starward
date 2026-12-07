// STARWARD — Expedition of the Kestrel: shared constants, palette and content tables.
// One job: every number and name the rest of the game agrees on lives here.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_R = 3200; // playable system radius in world units

export const PHYSICS = {
  thrustAccel: 260, // world units / s^2 while the main engine burns
  turnRate: 3.4, // radians / s
  brakeAccel: 180, // retro-thruster strength
  maxSpeed: 520,
  drag: 0.12, // gentle space drag so drift stays controllable
  fuelBurn: 3.2, // fuel per second of full thrust
  fuelMax: 100,
  hullMax: 100,
  cargoMax: 120,
  scanRange: 340, // how close a body must be to scan it
  harvestRange: 260, // how close a body must be to harvest it
  dockRange: 220, // how close the station must be to dock
  iceToFuelRate: 5, // 5 ice -> 15 fuel
  iceToFuelYield: 15,
};

export const PALETTE = {
  spaceTop: '#050914',
  spaceBottom: '#0b1030',
  nebulaA: 'rgba(88, 60, 180, 0.20)',
  nebulaB: 'rgba(20, 120, 140, 0.16)',
  nebulaC: 'rgba(190, 70, 110, 0.13)',
  hudPanel: 'rgba(6, 14, 30, 0.82)',
  hudBorder: 'rgba(120, 200, 255, 0.35)',
  hudText: '#cfe9ff',
  hudDim: '#7fa8c9',
  hudAccent: '#ffd166',
  hudGood: '#7dffb0',
  hudBad: '#ff6b6b',
  shipHull: '#e8eef4',
  shipAccent: '#ff9f1c',
  shipGlass: '#9fd8ff',
  starCore: '#fff3c4',
  starGlow: 'rgba(255, 214, 120, 0.55)',
  orbitLine: 'rgba(140, 180, 230, 0.16)',
};

// The Veyra system. Each planet is a place worth reaching: a resource, a
// flavour line for the log, and a colour the renderer can paint it with.
export const PLANETS = [
  {
    id: 'cinder', name: 'CINDER', kind: 'Scorched Rock', orbit: 620, radius: 46,
    color: '#c65b33', dark: '#5e2413', accent: '#ffb347', speed: 0.021,
    resource: 'ore', yieldPerSec: 6, blurb: 'A cracked furnace-world. Iron veins glow in its canyons.',
  },
  {
    id: 'thale', name: 'THALE', kind: 'Ocean World', orbit: 900, radius: 58,
    color: '#2e86c1', dark: '#123a5e', accent: '#7fd4ff', speed: 0.016,
    resource: 'ice', yieldPerSec: 6, blurb: 'One endless sea under thin cloud. Its floes are pure water-ice.',
  },
  {
    id: 'verdant', name: 'VERDANT', kind: 'Jungle World', orbit: 1180, radius: 64,
    color: '#3fae6a', dark: '#14532a', accent: '#b8ff9e', speed: 0.013,
    resource: 'data', yieldPerSec: 4, blurb: 'Bioluminescent forests hum with signals no one has decoded.',
  },
  {
    id: 'karg', name: 'KARG', kind: 'Desert World', orbit: 1480, radius: 52,
    color: '#d9a441', dark: '#6b4a12', accent: '#ffe08a', speed: 0.011,
    resource: 'ore', yieldPerSec: 7, blurb: 'Dune seas hide the wrecks of a mining fleet that never came home.',
  },
  {
    id: 'glacies', name: 'GLACIES', kind: 'Frozen World', orbit: 1800, radius: 56,
    color: '#bcd8ea', dark: '#4a6b84', accent: '#ffffff', speed: 0.009,
    resource: 'ice', yieldPerSec: 7, blurb: 'A white marble in the dark. Ice cores here burn clean as fuel.',
  },
  {
    id: 'nimbus', name: 'NIMBUS', kind: 'Ringed Gas Giant', orbit: 2200, radius: 96,
    color: '#c98f5f', dark: '#7a4a26', accent: '#ffd9a0', speed: 0.007, ringed: true,
    resource: 'data', yieldPerSec: 5, blurb: 'Storm bands the size of moons. Its rings sing on the radio.',
  },
  {
    id: 'umbra', name: 'UMBRA', kind: 'Dark World', orbit: 2620, radius: 48,
    color: '#5b5f8a', dark: '#23233d', accent: '#b9b8ff', speed: 0.005,
    resource: 'ore', yieldPerSec: 5, blurb: 'It never sees its sun. Something on its far side is still warm.',
  },
];

export const STATION = {
  name: 'HELIOS GATE', orbit: 380, radius: 30, speed: 0.03,
  blurb: 'Home station. Dock here (R) to refuel and repair. Your expedition starts and ends here.',
};

export const ANOMALY = {
  name: 'THE ECHO', orbit: 2950, radius: 26, speed: 0.004,
  blurb: 'A signal older than the Veyra charts, repeating your own ship name back at you.',
};

// Mission chain: each stage is one clear objective the HUD and the log track.
export const MISSIONS = [
  {
    id: 'survey', title: 'STAGE 1 — FIRST LIGHT',
    brief: 'Survey any 3 planets: fly within scan range and press E.',
    goal: (s) => `Surveyed ${s.scannedCount}/3 planets`,
  },
  {
    id: 'stock', title: 'STAGE 2 — STOCK THE HOLD',
    brief: 'Harvest 30 ORE and 20 ICE. Hold E near a planet to mine it.',
    goal: (s) => `Ore ${Math.min(s.ship.cargo.ore, 30)}/30 · Ice ${Math.min(s.ship.cargo.ice, 20)}/20`,
  },
  {
    id: 'echo', title: 'STAGE 3 — THE ECHO',
    brief: 'Scan THE ECHO anomaly, recover its artifact, then dock at HELIOS GATE.',
    goal: (s) => (s.artifact ? 'Artifact secured — return to HELIOS GATE' : 'Find and scan THE ECHO'),
  },
];

export const FLARES = {
  warningSec: 8, // warning before the flare hits
  periodSec: 95, // roughly one flare per period
  damage: 18, // hull lost if caught in open space
  safeRadius: 520, // inside this distance from the station you are shielded
};

export const SCORE = {
  scan: 150,
  harvestUnit: 4,
  artifact: 1000,
  dockBonus: 250,
};
