// The Veyra star system: star, planets on orbits, an asteroid belt, the home
// station and the Echo anomaly. Positions are pure functions of mission time,
// so the map is deterministic and the minimap always agrees with the sky.

import { PLANETS, STATION, ANOMALY, WORLD_R } from './config.js';
import { mulberry32, range } from './random.js';

export function createWorld(seed = 7) {
  const rng = mulberry32(seed);

  const planets = PLANETS.map((def, i) => ({
    ...def,
    angle: range(rng, 0, Math.PI * 2),
    scanned: false,
    // surface detail the renderer paints: crater / cloud spots, fixed per planet
    spots: Array.from({ length: 9 }, () => ({
      a: range(rng, 0, Math.PI * 2),
      r: range(rng, 0.15, 0.75),
      s: range(rng, 0.06, 0.16),
    })),
    phase: i * 0.7,
  }));

  // Asteroid belt between Karg and Glacies: a ring of drifting rocks.
  const belt = Array.from({ length: 170 }, () => ({
    angle: range(rng, 0, Math.PI * 2),
    orbit: range(rng, 1620, 1700),
    size: range(rng, 2, 7),
    speed: range(rng, 0.006, 0.011),
    shade: range(rng, 0.35, 0.8),
  }));

  // Background starfield in three parallax layers.
  const stars = [0.25, 0.5, 1].flatMap((depth, layer) =>
    Array.from({ length: [90, 70, 45][layer] }, () => ({
      x: range(rng, -WORLD_R, WORLD_R),
      y: range(rng, -WORLD_R, WORLD_R),
      size: range(rng, 0.6, 1.8) * (0.5 + depth),
      twinkle: range(rng, 0, Math.PI * 2),
      depth,
    })),
  );

  // Soft nebula blobs, fixed in the sky.
  const nebulae = Array.from({ length: 7 }, (_, i) => ({
    x: range(rng, -WORLD_R * 0.8, WORLD_R * 0.8),
    y: range(rng, -WORLD_R * 0.8, WORLD_R * 0.8),
    r: range(rng, 420, 900),
    hue: ['nebulaA', 'nebulaB', 'nebulaC'][i % 3],
  }));

  const station = { ...STATION, id: 'station', angle: range(rng, 0, Math.PI * 2) };
  const anomaly = { ...ANOMALY, id: 'anomaly', angle: range(rng, 0, Math.PI * 2), pulse: 0 };

  return { seed, planets, belt, stars, nebulae, station, anomaly };
}

// Position of a body on its orbit at mission time `t` (seconds).
export function bodyPos(body, t) {
  const a = body.angle + body.speed * t;
  return { x: Math.cos(a) * body.orbit, y: Math.sin(a) * body.orbit };
}

export function planetAt(world, t, id) {
  const def = world.planets.find((p) => p.id === id);
  return { ...def, ...bodyPos(def, t) };
}

export function stationAt(world, t) {
  return { ...world.station, ...bodyPos(world.station, t) };
}

export function anomalyAt(world, t) {
  return { ...world.anomaly, ...bodyPos(world.anomaly, t) };
}

// Every scannable / visitable body with its live position, for the HUD,
// the scan logic and the minimap.
export function allBodies(world, t) {
  const list = world.planets.map((p) => ({ ...p, ...bodyPos(p, t), type: 'planet' }));
  list.push({ ...stationAt(world, t), type: 'station', resource: null });
  list.push({ ...anomalyAt(world, t), type: 'anomaly', resource: null });
  return list;
}
