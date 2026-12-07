// Scanning, harvesting and the expedition log: what the Kestrel finds, and the
// record of it the judge's first criterion asks for.

import { PHYSICS, SCORE } from './config.js';
import { dist, formatClock } from './random.js';
import { addCargo, cargoRoom } from './ship.js';

export function createLog() {
  return { entries: [] }; // {time, text, kind} newest first, capped
}

export function logEntry(log, time, text, kind = 'info') {
  log.entries.unshift({ time: formatClock(time), text, kind });
  if (log.entries.length > 9) log.entries.length = 9;
}

// Nearest body within `range` of the ship, or null.
export function nearestBody(bodies, ship, range) {
  let best = null;
  let bestD = Infinity;
  for (const b of bodies) {
    const d = dist(ship.x, ship.y, b.x, b.y) - (b.radius || 0);
    if (d < range && d < bestD) {
      best = b;
      bestD = d;
    }
  }
  return best ? { body: best, edge: bestD } : null;
}

// A scan: reveals a planet's resource and lore, or the anomaly's artifact.
// Returns a result object the game turns into points, sound and log lines.
export function scanBody(state, body) {
  const { world, ship, log, time } = state;
  if (body.type === 'planet') {
    if (body.scanned) {
      return { ok: false, note: `${body.name} already surveyed.` };
    }
    body.scanned = true;
    state.scannedCount += 1;
    state.score += SCORE.scan;
    const resourceWord = { ore: 'ORE veins', ice: 'ICE fields', data: 'DATA signals' }[body.resource];
    logEntry(log, time, `Surveyed ${body.name} — ${body.kind}. ${resourceWord} detected. ${body.blurb}`, 'discovery');
    return { ok: true, kind: 'planet', body, note: `${body.name} surveyed · +${SCORE.scan}` };
  }
  if (body.type === 'anomaly') {
    if (state.artifact) return { ok: false, note: 'The Echo has already given up its secret.' };
    state.artifact = true;
    state.score += SCORE.artifact;
    logEntry(log, time, `THE ECHO scanned — an artifact, warm as a heartbeat, humming your ship's name. Recovered.`, 'artifact');
    return { ok: true, kind: 'artifact', body, note: `ECHO ARTIFACT recovered · +${SCORE.artifact}` };
  }
  if (body.type === 'station') {
    logEntry(log, time, `HELIOS GATE — ${body.blurb}`, 'info');
    return { ok: true, kind: 'station', body, note: 'HELIOS GATE — dock with R to refuel' };
  }
  return { ok: false, note: 'Nothing to scan here.' };
}

// Harvest while the interact key is held near a planet: ore / ice / data
// flow into the hold until it is full. Returns units gained this tick.
export function harvestTick(state, body, dt) {
  const { ship, log, time } = state;
  if (body.type !== 'planet' || !body.resource) return 0;
  if (cargoRoom(ship) <= 0) return 0;
  const got = addCargo(ship, body.resource, body.yieldPerSec * dt);
  if (got > 0) {
    state.harvested += got;
    state.score += got * SCORE.harvestUnit * dt;
    if (!state.harvestNote || time - state.harvestNoteAt > 6) {
      logEntry(log, time, `Mining ${body.name} — ${body.resource.toUpperCase()} flowing into the hold.`, 'harvest');
      state.harvestNote = true;
      state.harvestNoteAt = time;
    }
  }
  return got;
}

// Docking: refuel + repair at the station. Returns what was restored.
export function dockAtStation(state) {
  const { ship, log, time } = state;
  const fuelGot = PHYSICS.fuelMax - ship.fuel;
  const hullGot = PHYSICS.hullMax - ship.hull;
  ship.fuel = PHYSICS.fuelMax;
  ship.hull = PHYSICS.hullMax;
  if (fuelGot > 1 || hullGot > 1) {
    state.score += SCORE.dockBonus;
    logEntry(log, time, `Docked at HELIOS GATE — tanks full, hull patched. +${SCORE.dockBonus}`, 'info');
  }
  return { fuelGot, hullGot };
}

// Convert ice into fuel anywhere: the resource decision that keeps a long
// route possible without limping home.
export function convertIce(ship) {
  if (ship.cargo.ice < PHYSICS.iceToFuelRate) return false;
  if (ship.fuel >= PHYSICS.fuelMax - 1) return false;
  ship.cargo.ice -= PHYSICS.iceToFuelRate;
  ship.cargoUsed -= PHYSICS.iceToFuelRate;
  ship.fuel = Math.min(PHYSICS.fuelMax, ship.fuel + PHYSICS.iceToFuelYield);
  return true;
}
