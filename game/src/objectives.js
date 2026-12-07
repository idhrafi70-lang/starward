// The objective compass: the one place the current mission wants the Kestrel
// to go next, and how far away it is. One job: turn mission state into a
// target the renderer can point at, on screen or off it.

import { allBodies } from './world.js';
import { dist } from './random.js';

// The body the current stage wants, with a short label for the marker.
// Returns null once the expedition is over.
export function currentObjective(state) {
  if (state.mission.won || state.mission.lost) return null;
  const { ship, time } = state;
  const bodies = allBodies(state.world, time);
  const planets = bodies.filter((b) => b.type === 'planet');
  const byId = (type, id) => bodies.find((b) => b.type === type && b.id === id);
  const nearest = (list) => list
    .sort((a, b) => dist(ship.x, ship.y, a.x, a.y) - dist(ship.x, ship.y, b.x, b.y))[0] || null;

  let target = null;
  let label = '';
  if (state.mission.stage === 0) {
    // Nearest world not yet surveyed.
    target = nearest(planets.filter((p) => !p.scanned));
    label = target ? `SURVEY ${target.name}` : '';
  } else if (state.mission.stage === 1) {
    // Nearest planet holding a resource the hold still needs.
    const need = [];
    if (ship.cargo.ore < 30) need.push('ore');
    if (ship.cargo.ice < 20) need.push('ice');
    target = nearest(planets.filter((p) => need.includes(p.resource)));
    label = target ? `MINE ${target.resource.toUpperCase()} — ${target.name}` : '';
  } else {
    // Stage 2: the anomaly, then home.
    target = state.artifact ? byId('station', 'station') : byId('anomaly', 'anomaly');
    label = state.artifact ? 'RETURN TO HELIOS GATE' : 'FIND THE ECHO';
  }
  if (!target) return null;
  return { body: target, label, distance: dist(ship.x, ship.y, target.x, target.y) };
}

export function formatDistance(d) {
  return `${Math.round(d).toLocaleString('en-US')} u`;
}
