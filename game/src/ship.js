// The Kestrel: thrust-and-drift flight, fuel, hull, cargo and the autopilot
// that steers the ship toward a mouse-set waypoint.

import { PHYSICS } from './config.js';
import { clamp, angleDiff } from './random.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2, // nose up
    fuel: PHYSICS.fuelMax,
    hull: PHYSICS.hullMax,
    cargo: { ore: 0, ice: 0, data: 0 },
    cargoUsed: 0,
    thrusting: false,
    braking: false,
    waypoint: null, // {x, y} set by mouse click, or null
    target: null, // {type, id} of a body the autopilot follows, or null
    autopilot: false,
    trail: [], // engine particles, newest last
  };
}

export function cargoRoom(ship) {
  return PHYSICS.cargoMax - ship.cargoUsed;
}

export function addCargo(ship, kind, amount) {
  const room = cargoRoom(ship);
  const got = Math.min(amount, Math.max(0, room));
  ship.cargo[kind] += got;
  ship.cargoUsed += got;
  return got;
}

// One physics step. `input` is {thrust, left, right, brake}; `dt` seconds.
export function stepShip(ship, input, dt, onExhaust) {
  ship.thrusting = false;
  ship.braking = false;

  let thrust = input.thrust;
  let turn = 0;
  if (input.left) turn -= 1;
  if (input.right) turn += 1;

  // Autopilot: turn toward the waypoint and burn when roughly aligned.
  if (ship.autopilot && ship.waypoint) {
    const dx = ship.waypoint.x - ship.x;
    const dy = ship.waypoint.y - ship.y;
    const d = Math.hypot(dx, dy);
    const want = Math.atan2(dy, dx);
    const diff = angleDiff(ship.angle, want);
    if (d < 60) {
      ship.waypoint = null;
      ship.autopilot = false;
    } else {
      turn = clamp(diff * 2.2, -1, 1);
      thrust = Math.abs(diff) < 0.5 && d > 120;
      if (d < 260 && Math.hypot(ship.vx, ship.vy) > 140) {
        // arrive gently: retro-burn instead of overshooting
        thrust = false;
        ship.braking = true;
      }
    }
  }

  ship.angle += turn * PHYSICS.turnRate * dt;

  if (thrust && ship.fuel > 0) {
    ship.fuel = Math.max(0, ship.fuel - PHYSICS.fuelBurn * dt);
    ship.vx += Math.cos(ship.angle) * PHYSICS.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * PHYSICS.thrustAccel * dt;
    ship.thrusting = true;
    spawnExhaust(ship, dt);
    if (ship.fuel <= 0 && onExhaust) onExhaust();
  }
  if (input.brake || ship.braking) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const nx = ship.vx / speed;
      const ny = ship.vy / speed;
      const dec = Math.min(speed, PHYSICS.brakeAccel * dt);
      ship.vx -= nx * dec;
      ship.vy -= ny * dec;
      ship.braking = true;
    }
  }

  // Gentle drag, then clamp speed and integrate.
  ship.vx *= Math.max(0, 1 - PHYSICS.drag * dt);
  ship.vy *= Math.max(0, 1 - PHYSICS.drag * dt);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > PHYSICS.maxSpeed) {
    ship.vx = (ship.vx / speed) * PHYSICS.maxSpeed;
    ship.vy = (ship.vy / speed) * PHYSICS.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // The system edge pushes the ship back in: space is big, not infinite.
  const r = Math.hypot(ship.x, ship.y);
  const edge = 3150;
  if (r > edge) {
    const nx = ship.x / r;
    const ny = ship.y / r;
    ship.x = nx * edge;
    ship.y = ny * edge;
    const outward = ship.vx * nx + ship.vy * ny;
    if (outward > 0) {
      ship.vx -= nx * outward * 1.6;
      ship.vy -= ny * outward * 1.6;
    }
  }

  // Age the exhaust trail.
  for (const p of ship.trail) p.life -= dt;
  ship.trail = ship.trail.filter((p) => p.life > 0);
}

function spawnExhaust(ship, dt) {
  const bx = ship.x - Math.cos(ship.angle) * 22;
  const by = ship.y - Math.sin(ship.angle) * 22;
  const n = dt > 0.02 ? 2 : 1;
  for (let i = 0; i < n; i++) {
    ship.trail.push({
      x: bx + (Math.random() - 0.5) * 6,
      y: by + (Math.random() - 0.5) * 6,
      vx: -Math.cos(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      vy: -Math.sin(ship.angle) * 120 + (Math.random() - 0.5) * 40,
      life: 0.5 + Math.random() * 0.3,
      maxLife: 0.8,
    });
  }
  for (const p of ship.trail) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  if (ship.trail.length > 90) ship.trail.splice(0, ship.trail.length - 90);
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
