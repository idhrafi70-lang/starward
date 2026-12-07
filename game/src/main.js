// STARWARD — Expedition of the Kestrel: game loop, screen states, camera and
// the per-frame wiring between input, ship, scan, missions and rendering.

import { VIEW_W, VIEW_H, PHYSICS } from './config.js';
import { createWorld, allBodies, stationAt } from './world.js';
import { createShip, stepShip, cargoRoom } from './ship.js';
import { createInput, attachInput, held, wasPressed, endFrame } from './input.js';
import { createLog, logEntry, nearestBody, scanBody, harvestTick, dockAtStation, convertIce } from './scan.js';
import { createMissionState, updateMissions, updateFlare } from './missions.js';
import { render } from './render.js';
import { playSfx, unlockAudio, toggleMute } from './audio.js';
import { dist } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

export function createGame(seed = 7) {
  const world = createWorld(seed);
  const st = stationAt(world, 0);
  const ship = createShip(st.x + 160, st.y + 40);
  const state = {
    world,
    ship,
    log: createLog(),
    mission: createMissionState(),
    input: createInput(),
    time: 0,
    screen: 'title', // title | playing | won | lost
    score: 0,
    scannedCount: 0,
    harvested: 0,
    artifact: false,
    harvestNote: false,
    harvestNoteAt: -99,
    prompt: null,
    toast: null,
    toastUntil: 0,
    nearTarget: null,
    scanFx: null,
    mineFx: null, // live mining beam: {x, y, resource, total} while E is held
    scanCooldown: 0,
    cam: { x: ship.x, y: ship.y, zoom: 0.85 },
    sfx: (name) => playSfx(name),
  };
  return state;
}

function startExpedition(state) {
  state.screen = 'playing';
  state.time = 0;
  logEntry(state.log, 0, 'Expedition launched from HELIOS GATE. Seven worlds wait in the Veyra system.', 'mission');
  logEntry(state.log, 0, 'STAGE 1 — survey any 3 planets: fly close and press E.', 'mission');
  playSfx('stage');
}

function resetGame(state) {
  const fresh = createGame(state.world.seed);
  Object.assign(state, fresh);
  attachInput(state.input, canvas);
}

function showToast(state, text) {
  state.toast = text;
  state.toastUntil = state.time + 3.2;
}

// What the bottom-center prompt should say right now.
function computePrompt(state) {
  const { ship, time } = state;
  const bodies = allBodies(state.world, time);
  const near = nearestBody(bodies, ship, Math.max(PHYSICS.scanRange, PHYSICS.dockRange));
  state.nearTarget = near && near.edge < PHYSICS.scanRange ? near : null;
  if (!near) return null;
  const { body, edge } = near;
  if (body.type === 'station' && edge < PHYSICS.dockRange) {
    return 'Press R — DOCK at HELIOS GATE (refuel + repair)';
  }
  if (body.type === 'planet') {
    if (!body.scanned && edge < PHYSICS.scanRange) return `Press E — SCAN ${body.name} (${body.kind})`;
    if (edge < PHYSICS.harvestRange) {
      if (cargoRoom(ship) <= 0) return 'Hold is FULL — return to HELIOS GATE or convert ice (C)';
      return `Hold E — MINE ${body.name} · ${body.resource.toUpperCase()} ${Math.floor(ship.cargo[body.resource])} aboard`;
    }
    if (!body.scanned) return `${body.name} in scan range — move closer`;
    return null;
  }
  if (body.type === 'anomaly' && edge < PHYSICS.scanRange) {
    return state.artifact ? 'THE ECHO is quiet now — its secret is aboard.' : 'Press E — SCAN THE ECHO';
  }
  return null;
}

function updatePlaying(state, dt) {
  const { ship, input } = state;
  state.time += dt;
  state.scanCooldown = Math.max(0, state.scanCooldown - dt);

  // Mouse: click sets an autopilot waypoint (screen -> world). Clicking near
  // a body locks the autopilot onto that moving body instead of a fixed point.
  if (input.mouse.clicked) {
    const wx = (input.mouse.clickX - VIEW_W / 2) / state.cam.zoom + state.cam.x;
    const wy = (input.mouse.clickY - VIEW_H / 2) / state.cam.zoom + state.cam.y;
    const bodies = allBodies(state.world, state.time);
    const hit = bodies.find((b) => dist(wx, wy, b.x, b.y) < b.radius + 70);
    if (hit) {
      ship.target = { type: hit.type, id: hit.id };
      ship.waypoint = { x: hit.x, y: hit.y };
      showToast(state, `Autopilot locked: ${hit.name}`);
    } else {
      ship.target = null;
      ship.waypoint = { x: wx, y: wy };
    }
    ship.autopilot = true;
    playSfx('click');
  }

  // A locked target moves: refresh the waypoint from the body's live position.
  if (ship.autopilot && ship.target) {
    const bodies = allBodies(state.world, state.time);
    const b = bodies.find((bb) => bb.type === ship.target.type && bb.id === ship.target.id);
    if (b) ship.waypoint = { x: b.x, y: b.y };
  }

  const keys = {
    thrust: held(input, 'w', 'arrowup'),
    left: held(input, 'a', 'arrowleft'),
    right: held(input, 'd', 'arrowright'),
    brake: held(input, 's', 'arrowdown'),
  };
  if (keys.thrust || keys.left || keys.right) {
    ship.waypoint = null;
    ship.autopilot = false;
  }
  stepShip(ship, keys, dt, () => {
    logEntry(state.log, state.time, 'Fuel tanks dry — drifting. Convert ice (C) or limp to HELIOS GATE.', 'warn');
    playSfx('warn');
  });
  if (ship.thrusting) playSfx('thrust');

  // Interact: scan (tap E) and mine (hold E).
  const bodies = allBodies(state.world, state.time);
  const nearScan = nearestBody(bodies, ship, PHYSICS.scanRange);
  const nearMine = nearestBody(bodies, ship, PHYSICS.harvestRange);
  if (wasPressed(input, 'e')) {
    if (nearScan && state.scanCooldown <= 0) {
      state.scanCooldown = 0.6;
      state.scanFx = { x: nearScan.body.x, y: nearScan.body.y, range: PHYSICS.scanRange, life: 0.9, maxLife: 0.9 };
      const res = scanBody(state, nearScan.body);
      if (res.ok) {
        showToast(state, res.note);
        playSfx(res.kind === 'artifact' ? 'discovery' : 'scan');
      } else {
        showToast(state, res.note);
        playSfx('error');
      }
    }
  }
  if (held(input, 'e') && nearMine && nearMine.body.type === 'planet') {
    const got = harvestTick(state, nearMine.body, dt);
    if (got > 0) {
      state.mineFx = {
        x: nearMine.body.x, y: nearMine.body.y,
        resource: nearMine.body.resource,
        total: (state.mineFx && state.mineFx.resource === nearMine.body.resource ? state.mineFx.total : 0) + got,
      };
      if (Math.random() < dt * 6) playSfx('harvest');
    } else {
      state.mineFx = null;
    }
  } else {
    state.mineFx = null;
  }

  // Dock / refuel.
  if (wasPressed(input, 'r')) {
    const st = stationAt(state.world, state.time);
    if (dist(ship.x, ship.y, st.x, st.y) < PHYSICS.dockRange + st.radius) {
      dockAtStation(state);
      playSfx('dock');
      showToast(state, 'Docked — tanks full, hull patched.');
    } else {
      showToast(state, 'Too far from HELIOS GATE to dock.');
      playSfx('error');
    }
  }

  // Ice -> fuel conversion.
  if (wasPressed(input, 'c')) {
    if (convertIce(ship)) {
      logEntry(state.log, state.time, 'Converted 5 ICE into 15 fuel. The hold keeps you flying.', 'info');
      playSfx('dock');
    } else {
      showToast(state, 'Need 5 ICE in the hold (and room in the tanks).');
      playSfx('error');
    }
  }

  if (wasPressed(input, 'm')) {
    const muted = toggleMute();
    showToast(state, muted ? 'Sound muted (M to unmute).' : 'Sound on.');
  }

  // Flare hazard, then mission progression (which may end the game).
  const flareEvent = updateFlare(state, dt);
  if (flareEvent === 'warn') playSfx('warn');
  if (flareEvent === 'hit') playSfx('hit');
  updateMissions(state);
  if (state.mission.won) state.screen = 'won';
  if (state.mission.lost) state.screen = 'lost';

  state.prompt = computePrompt(state);

  // Camera follows the ship with a soft lag.
  const cam = state.cam;
  cam.x += (ship.x - cam.x) * Math.min(1, dt * 3.2);
  cam.y += (ship.y - cam.y) * Math.min(1, dt * 3.2);

  // Scan ring ages.
  if (state.scanFx) {
    state.scanFx.life -= dt;
    if (state.scanFx.life <= 0) state.scanFx = null;
  }
}

function frame(state, dt) {
  const { input } = state;
  unlockAudio();

  if (state.screen === 'title') {
    state.time += dt;
    if (wasPressed(input, 'enter', ' ') || input.mouse.clicked) startExpedition(state);
  } else if (state.screen === 'playing') {
    updatePlaying(state, dt);
  } else if (wasPressed(input, 'r', 'enter')) {
    resetGame(state);
  }

  // Keep the title backdrop alive: the camera drifts slowly around the sun.
  if (state.screen === 'title') {
    state.cam.x = Math.cos(state.time * 0.02) * 500;
    state.cam.y = Math.sin(state.time * 0.02) * 500;
  }

  render(ctx, state, state.cam);
  endFrame(input);
}

export function runGame(state) {
  attachInput(state.input, canvas);
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    frame(state, dt);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

// Exposed for the deterministic screenshot setups in shots.js.
export { frame, startExpedition };
