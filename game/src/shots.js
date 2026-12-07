// Deterministic screenshot scenes: ?shot=title|play|scan|end&seed=1 builds one
// fixed moment of the game so the maker's screenshots are real renders of
// the game's own code, repeatable to the frame.

import { planetAt, stationAt, anomalyAt } from './world.js';
import { logEntry } from './scan.js';
import { PHYSICS } from './config.js';

function placeShipNear(state, x, y, angle) {
  const ship = state.ship;
  ship.x = x;
  ship.y = y;
  ship.angle = angle;
  ship.vx = 40;
  ship.vy = -18;
  state.cam.x = x;
  state.cam.y = y;
  // A short exhaust trail so the ship reads as flying, not parked.
  ship.trail = Array.from({ length: 14 }, (_, i) => ({
    x: x - Math.cos(angle) * (22 + i * 7),
    y: y - Math.sin(angle) * (22 + i * 7),
    vx: 0, vy: 0,
    life: 0.7 - i * 0.04,
    maxLife: 0.8,
  }));
  ship.thrusting = true;
}

function seedLog(state, lines) {
  // lines are [timeSeconds, text, kind]; logEntry unshifts, so feed oldest last.
  for (let i = lines.length - 1; i >= 0; i--) {
    logEntry(state.log, lines[i][0], lines[i][1], lines[i][2]);
  }
}

export function applyShot(state, name) {
  const { world, ship } = state;
  if (name === 'title') {
    state.screen = 'title';
    state.time = 42;
    state.cam.x = Math.cos(42 * 0.02) * 500;
    state.cam.y = Math.sin(42 * 0.02) * 500;
    return true;
  }

  if (name === 'play') {
    state.screen = 'playing';
    state.time = 742; // T+00:12:22
    state.mission.stage = 1;
    state.score = 1240;
    ship.fuel = 62;
    ship.hull = 88;
    ship.cargo = { ore: 18, ice: 12, data: 6 };
    ship.cargoUsed = 36;
    for (const id of ['cinder', 'thale', 'verdant']) {
      world.planets.find((p) => p.id === id).scanned = true;
    }
    state.scannedCount = 3;
    const nimbus = planetAt(world, state.time, 'nimbus');
    placeShipNear(state, nimbus.x - 260, nimbus.y + 190, -0.6);
    state.scanFx = { x: nimbus.x, y: nimbus.y, range: PHYSICS.scanRange, life: 0.45, maxLife: 0.9 };
    state.mineFx = { x: nimbus.x, y: nimbus.y, resource: 'data', total: 6 };
    seedLog(state, [
      [742, 'Mining NIMBUS — DATA signals flowing into the hold.', 'harvest'],
      [690, 'Surveyed VERDANT — Jungle World. DATA signals detected. Bioluminescent forests hum with signals no one has decoded.', 'discovery'],
      [540, 'STAGE 1 complete — the charts are filling in. New orders: stock the hold.', 'mission'],
      [420, 'Surveyed THALE — Ocean World. ICE fields detected. One endless sea under thin cloud.', 'discovery'],
      [210, 'Surveyed CINDER — Scorched Rock. ORE veins detected. A cracked furnace-world.', 'discovery'],
      [0, 'Expedition launched from HELIOS GATE. Seven worlds wait in the Veyra system.', 'mission'],
    ]);
    state.prompt = 'Hold E — MINE NIMBUS · DATA 6 aboard';
    state.nearTarget = { body: { ...nimbus, type: 'planet' }, edge: 180 };
    return true;
  }

  if (name === 'scan') {
    state.screen = 'playing';
    state.time = 1530; // T+00:25:30
    state.mission.stage = 2;
    state.score = 2610;
    state.artifact = true;
    ship.fuel = 41;
    ship.hull = 76;
    ship.cargo = { ore: 34, ice: 22, data: 11 };
    ship.cargoUsed = 67;
    for (const id of ['cinder', 'thale', 'verdant', 'karg', 'glacies']) {
      world.planets.find((p) => p.id === id).scanned = true;
    }
    state.scannedCount = 5;
    const echo = anomalyAt(world, state.time);
    placeShipNear(state, echo.x - 190, echo.y + 120, -0.9);
    state.scanFx = { x: echo.x, y: echo.y, range: PHYSICS.scanRange, life: 0.35, maxLife: 0.9 };
    state.toast = 'ECHO ARTIFACT recovered · +1000';
    state.toastUntil = state.time + 3;
    seedLog(state, [
      [1530, "THE ECHO scanned — an artifact, warm as a heartbeat, humming your ship's name. Recovered.", 'artifact'],
      [1480, 'STAGE 2 complete — hold stocked. New orders: find THE ECHO and bring its secret home.', 'mission'],
      [1210, 'Mining GLACIES — ICE flowing into the hold.', 'harvest'],
      [980, 'Surveyed KARG — Desert World. ORE veins detected. Dune seas hide the wrecks of a mining fleet.', 'discovery'],
      [700, 'Solar flare hit the hull in open space — 18 hull lost.', 'warn'],
      [0, 'Expedition launched from HELIOS GATE. Seven worlds wait in the Veyra system.', 'mission'],
    ]);
    state.prompt = 'Artifact secured — return to HELIOS GATE';
    return true;
  }

  if (name === 'end') {
    state.screen = 'won';
    state.time = 1840; // T+00:30:40
    state.mission.stage = 2;
    state.mission.won = true;
    state.score = 2840;
    state.artifact = true;
    state.scannedCount = 6;
    state.harvested = 61;
    ship.fuel = 100;
    ship.hull = 100;
    const st = stationAt(world, state.time);
    placeShipNear(state, st.x + 150, st.y + 60, -1.2);
    seedLog(state, [
      [1840, 'Expedition complete — the Echo artifact is home. The Veyra system is yours, Captain.', 'mission'],
      [1790, 'Docked at HELIOS GATE — tanks full, hull patched. +250', 'info'],
      [1530, "THE ECHO scanned — an artifact, warm as a heartbeat, humming your ship's name. Recovered.", 'artifact'],
      [980, 'Surveyed KARG — Desert World. ORE veins detected.', 'discovery'],
      [210, 'Surveyed CINDER — Scorched Rock. ORE veins detected.', 'discovery'],
      [0, 'Expedition launched from HELIOS GATE. Seven worlds wait in the Veyra system.', 'mission'],
    ]);
    return true;
  }

  return false;
}
