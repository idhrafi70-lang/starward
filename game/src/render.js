// All canvas drawing: the starfield, the sun, planets with rings and surface
// detail, the Kestrel silhouette, the HUD, the expedition log, the minimap and
// the title / victory / defeat screens.

import { VIEW_W, VIEW_H, PALETTE, PHYSICS, FLARES } from './config.js';
import { allBodies, bodyPos } from './world.js';
import { formatClock, clamp } from './random.js';
import { currentMission, missionProgress } from './missions.js';
import { currentObjective, formatDistance } from './objectives.js';
import { shipSpeed } from './ship.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = PALETTE.hudPanel;
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, bg = 'rgba(255,255,255,0.12)') {
  ctx.fillStyle = bg;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0.003) {
    ctx.fillStyle = color;
    roundRect(ctx, x, y, w * clamp(frac, 0, 1), h, h / 2);
    ctx.fill();
  }
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '600', font = 'system-ui, sans-serif') {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

// ---------- world ----------

function drawBackground(ctx, cam, world, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, PALETTE.spaceTop);
  g.addColorStop(1, PALETTE.spaceBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Nebulae, parallaxed hard so they feel far away.
  for (const n of world.nebulae) {
    const sx = (n.x - cam.x * 0.12) * cam.zoom + VIEW_W / 2;
    const sy = (n.y - cam.y * 0.12) * cam.zoom + VIEW_H / 2;
    const r = n.r * cam.zoom;
    const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, r);
    grad.addColorStop(0, PALETTE[n.hue]);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
  }

  // Starfield with twinkle.
  for (const s of world.stars) {
    const sx = (s.x - cam.x * s.depth) * cam.zoom + VIEW_W / 2;
    const sy = (s.y - cam.y * s.depth) * cam.zoom + VIEW_H / 2;
    if (sx < -4 || sx > VIEW_W + 4 || sy < -4 || sy > VIEW_H + 4) continue;
    const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + s.twinkle);
    ctx.globalAlpha = tw;
    ctx.fillStyle = '#dfeaff';
    ctx.fillRect(sx, sy, s.size, s.size);
  }
  ctx.globalAlpha = 1;
}

function toScreen(cam, x, y) {
  return { x: (x - cam.x) * cam.zoom + VIEW_W / 2, y: (y - cam.y) * cam.zoom + VIEW_H / 2 };
}

function drawSun(ctx, cam, time) {
  const p = toScreen(cam, 0, 0);
  const r = 150 * cam.zoom;
  const pulse = 1 + 0.02 * Math.sin(time * 0.8);
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.6);
  glow.addColorStop(0, PALETTE.starGlow);
  glow.addColorStop(0.45, 'rgba(255, 180, 80, 0.18)');
  glow.addColorStop(1, 'rgba(255, 180, 80, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - r * 2.6, p.y - r * 2.6, r * 5.2, r * 5.2);
  const core = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * pulse);
  core.addColorStop(0, '#fffbe8');
  core.addColorStop(0.6, '#ffd76a');
  core.addColorStop(1, '#ff9a3c');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * pulse, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'SOLACE', p.x, p.y + r + 22, 13, PALETTE.hudDim, 'center', '700');
}

function drawOrbit(ctx, cam, radius) {
  const p = toScreen(cam, 0, 0);
  ctx.strokeStyle = PALETTE.orbitLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(p.x, p.y, radius * cam.zoom, 0, Math.PI * 2);
  ctx.stroke();
}

function drawPlanet(ctx, cam, planet, time) {
  const p = toScreen(cam, planet.x, planet.y);
  const r = planet.radius * cam.zoom;
  if (p.x < -r - 80 || p.x > VIEW_W + r + 80 || p.y < -r - 80 || p.y > VIEW_H + r + 80) return;

  // Rings for Nimbus.
  if (planet.ringed) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(-0.42);
    ctx.strokeStyle = 'rgba(255, 220, 160, 0.55)';
    ctx.lineWidth = Math.max(2, 7 * cam.zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.9, r * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 220, 160, 0.28)';
    ctx.lineWidth = Math.max(1, 3 * cam.zoom);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 2.25, r * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const light = Math.atan2(-planet.y, -planet.x); // lit from the sun
  const grad = ctx.createRadialGradient(
    p.x + Math.cos(light) * r * 0.35, p.y + Math.sin(light) * r * 0.35, r * 0.1,
    p.x, p.y, r,
  );
  grad.addColorStop(0, planet.color);
  grad.addColorStop(0.75, planet.color);
  grad.addColorStop(1, planet.dark);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();

  // Surface spots (craters / cloud swirls).
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (const s of planet.spots) {
    const sx = p.x + Math.cos(s.a + planet.phase) * s.r * r;
    const sy = p.y + Math.sin(s.a + planet.phase) * s.r * r * 0.85;
    ctx.beginPath();
    ctx.arc(sx, sy, Math.max(1.5, s.s * r), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = planet.accent;
  ctx.globalAlpha = 0.25;
  ctx.beginPath();
  ctx.arc(p.x - r * 0.25, p.y - r * 0.3, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Atmosphere rim.
  ctx.strokeStyle = planet.accent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Scanned marker.
  if (planet.scanned) {
    ctx.fillStyle = PALETTE.hudGood;
    ctx.beginPath();
    ctx.arc(p.x + r * 0.75, p.y - r * 0.75, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, '✓', p.x + r * 0.75, p.y - r * 0.75 + 4, 9, '#06210f', 'center', '800');
  }

  text(ctx, planet.name, p.x, p.y + r + 18, 13, PALETTE.hudText, 'center', '700');
  text(ctx, planet.kind, p.x, p.y + r + 33, 10, PALETTE.hudDim, 'center', '500');
}

function drawBelt(ctx, cam, world, time) {
  for (const rock of world.belt) {
    const a = rock.angle + rock.speed * time;
    const p = toScreen(cam, Math.cos(a) * rock.orbit, Math.sin(a) * rock.orbit);
    if (p.x < -8 || p.x > VIEW_W + 8 || p.y < -8 || p.y > VIEW_H + 8) continue;
    ctx.fillStyle = `rgba(180, 170, 150, ${rock.shade})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(1, rock.size * cam.zoom), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawStation(ctx, cam, st, time) {
  const p = toScreen(cam, st.x, st.y);
  const r = st.radius * cam.zoom;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(time * 0.15);
  ctx.strokeStyle = '#9fd8ff';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(r * 0.55, 0);
    ctx.lineTo(r, 0);
    ctx.stroke();
  }
  ctx.restore();
  const blink = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = `rgba(255, 209, 102, ${0.5 + blink * 0.5})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'HELIOS GATE', p.x, p.y + r + 18, 12, PALETTE.hudText, 'center', '700');
  text(ctx, 'home · dock (R)', p.x, p.y + r + 32, 10, PALETTE.hudDim, 'center', '500');
}

function drawAnomaly(ctx, cam, an, time) {
  const p = toScreen(cam, an.x, an.y);
  const r = an.radius * cam.zoom;
  const pulse = 1 + 0.25 * Math.sin(time * 2.2);
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 4 * pulse);
  glow.addColorStop(0, 'rgba(190, 140, 255, 0.55)');
  glow.addColorStop(1, 'rgba(190, 140, 255, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(p.x - r * 4, p.y - r * 4, r * 8, r * 8);
  ctx.strokeStyle = '#d9b8ff';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, r * (0.7 + i * 0.45) * pulse, time * 0.6 + i, time * 0.6 + i + Math.PI * 1.4);
    ctx.stroke();
  }
  ctx.fillStyle = '#efe6ff';
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.35, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, 'THE ECHO', p.x, p.y + r + 18, 12, '#d9b8ff', 'center', '700');
  text(ctx, 'unknown signal', p.x, p.y + r + 32, 10, PALETTE.hudDim, 'center', '500');
}

function drawShip(ctx, cam, ship, time) {
  const p = toScreen(cam, ship.x, ship.y);
  // Exhaust trail.
  for (const pt of ship.trail) {
    const sp = toScreen(cam, pt.x, pt.y);
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.fillStyle = `rgba(255, ${Math.floor(140 + 80 * a)}, 40, ${a * 0.8})`;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.5 + 3 * a, 0, Math.PI * 2);
    ctx.fill();
  }
  // Flame while burning.
  if (ship.thrusting) {
    const flick = 14 + Math.random() * 10;
    const bx = p.x - Math.cos(ship.angle) * 20;
    const by = p.y - Math.sin(ship.angle) * 20;
    const grad = ctx.createRadialGradient(bx, by, 0, bx, by, flick * 1.6);
    grad.addColorStop(0, 'rgba(255, 240, 160, 0.95)');
    grad.addColorStop(0.5, 'rgba(255, 140, 40, 0.7)');
    grad.addColorStop(1, 'rgba(255, 80, 20, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, flick * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // The Kestrel silhouette: a dart with swept wings, a glass canopy, orange trim.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(ship.angle + Math.PI / 2);
  ctx.fillStyle = PALETTE.shipHull;
  ctx.strokeStyle = '#5a6b7d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(7, 4);
  ctx.lineTo(20, 14);
  ctx.lineTo(9, 12);
  ctx.lineTo(5, 18);
  ctx.lineTo(-5, 18);
  ctx.lineTo(-9, 12);
  ctx.lineTo(-20, 14);
  ctx.lineTo(-7, 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.shipAccent;
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.lineTo(3.5, -6);
  ctx.lineTo(-3.5, -6);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.shipGlass;
  ctx.beginPath();
  ctx.ellipse(0, -8, 3.2, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Waypoint marker.
  if (ship.waypoint) {
    const w = toScreen(cam, ship.waypoint.x, ship.waypoint.y);
    ctx.strokeStyle = PALETTE.hudAccent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(w.x, w.y, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.moveTo(w.x - 18, w.y);
    ctx.lineTo(w.x + 18, w.y);
    ctx.moveTo(w.x, w.y - 18);
    ctx.lineTo(w.x, w.y + 18);
    ctx.stroke();
    text(ctx, 'NAV', w.x, w.y - 20, 10, PALETTE.hudAccent, 'center', '700');
  }
}

function drawScanRing(ctx, cam, scan) {
  if (!scan) return;
  const p = toScreen(cam, scan.x, scan.y);
  const prog = 1 - scan.life / scan.maxLife;
  const r = (60 + prog * scan.range) * cam.zoom;
  ctx.strokeStyle = `rgba(127, 212, 255, ${0.9 * (1 - prog)})`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(127, 212, 255, ${0.5 * (1 - prog)})`;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 0.6, 0, Math.PI * 2);
  ctx.stroke();
}

function drawRangeHint(ctx, cam, ship, target) {
  if (!target) return;
  const p = toScreen(cam, target.body.x, target.body.y);
  const r = (target.body.radius + 26) * cam.zoom;
  ctx.strokeStyle = target.body.type === 'anomaly' ? '#d9b8ff' : PALETTE.hudGood;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
}

// The objective compass: a gold marker that always points at the place the
// current mission wants next — a pulsing diamond when it is on screen, an
// edge arrow with a distance when it is not.
function drawObjectiveMarker(ctx, cam, state) {
  if (state.screen !== 'playing') return;
  const obj = currentObjective(state);
  if (!obj) return;
  const p = toScreen(cam, obj.body.x, obj.body.y);
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 3);
  const tag = `◈ ${obj.label} · ${formatDistance(obj.distance)}`;
  const onScreen = p.x > 90 && p.x < VIEW_W - 90 && p.y > 130 && p.y < VIEW_H - 100;
  ctx.save();
  ctx.globalAlpha = pulse;
  if (onScreen) {
    const my = p.y - obj.body.radius * cam.zoom - 30;
    ctx.strokeStyle = PALETTE.hudAccent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x, my - 9);
    ctx.lineTo(p.x + 8, my);
    ctx.lineTo(p.x, my + 9);
    ctx.lineTo(p.x - 8, my);
    ctx.closePath();
    ctx.stroke();
    text(ctx, tag, clamp(p.x, 140, VIEW_W - 140), my - 16, 11, PALETTE.hudAccent, 'center', '800');
  } else {
    // Clamp the direction to the screen edge and point outward at the target.
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    const dx = p.x - cx;
    const dy = p.y - cy;
    const m = { left: 74, right: VIEW_W - 74, top: 118, bottom: VIEW_H - 98 };
    let t = Infinity;
    if (dx > 0) t = Math.min(t, (m.right - cx) / dx);
    if (dx < 0) t = Math.min(t, (m.left - cx) / dx);
    if (dy > 0) t = Math.min(t, (m.bottom - cy) / dy);
    if (dy < 0) t = Math.min(t, (m.top - cy) / dy);
    const ex = cx + dx * t;
    const ey = cy + dy * t;
    const ang = Math.atan2(dy, dx);
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = PALETTE.hudAccent;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-9, -10);
    ctx.lineTo(-9, 10);
    ctx.closePath();
    ctx.fill();
    ctx.rotate(-ang);
    ctx.translate(-ex, -ey);
    // Label on the clear side of the arrow: above it on the top edge (so it
    // never sits on the discovery toast), below it everywhere else.
    const labelY = ey <= m.top + 1 ? ey - 26 : ey + 28;
    text(ctx, tag, clamp(ex, 140, VIEW_W - 140), labelY, 11, PALETTE.hudAccent, 'center', '800');
  }
  ctx.restore();
}

// The mining beam: while the hold is filling, a gold tether runs from the
// Kestrel to the planet and the running total rides beside the ship.
function drawMineBeam(ctx, cam, state) {
  const fx = state.mineFx;
  if (!fx || state.screen !== 'playing') return;
  const from = toScreen(cam, state.ship.x, state.ship.y);
  const to = toScreen(cam, fx.x, fx.y);
  const flick = 0.55 + 0.25 * Math.sin(state.time * 14);
  ctx.save();
  ctx.strokeStyle = `rgba(255, 209, 102, ${flick})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255, 209, 102, 0.9)';
  ctx.beginPath();
  ctx.arc(to.x, to.y, 4, 0, Math.PI * 2);
  ctx.fill();
  text(ctx, `+${Math.floor(fx.total)} ${fx.resource.toUpperCase()}`, from.x + 26, from.y - 18, 13, PALETTE.hudAccent, 'left', '800');
  ctx.restore();
}

// ---------- HUD ----------

function drawHud(ctx, state) {
  const { ship, time, score } = state;
  // Top-left: ship status.
  panel(ctx, 16, 14, 300, 118);
  text(ctx, 'KESTREL · DEEP-SPACE SURVEYOR', 30, 36, 12, PALETTE.hudText, 'left', '800');
  text(ctx, 'FUEL', 30, 62, 11, PALETTE.hudDim, 'left', '700');
  bar(ctx, 78, 52, 200, 12, ship.fuel / PHYSICS.fuelMax, ship.fuel < 25 ? PALETTE.hudBad : '#ffb347');
  text(ctx, `${Math.round(ship.fuel)}`, 286, 63, 11, PALETTE.hudText, 'right', '700');
  text(ctx, 'HULL', 30, 86, 11, PALETTE.hudDim, 'left', '700');
  bar(ctx, 78, 76, 200, 12, ship.hull / PHYSICS.hullMax, ship.hull < 35 ? PALETTE.hudBad : PALETTE.hudGood);
  text(ctx, `${Math.round(ship.hull)}`, 286, 87, 11, PALETTE.hudText, 'right', '700');
  text(ctx, `SPEED ${Math.round(shipSpeed(ship))} u/s`, 30, 112, 11, PALETTE.hudDim, 'left', '600');
  text(ctx, formatClock(time), 286, 112, 11, PALETTE.hudDim, 'right', '600');

  // Top-center: mission.
  const m = currentMission(state);
  panel(ctx, VIEW_W / 2 - 260, 14, 520, 64);
  text(ctx, m.title, VIEW_W / 2, 38, 13, PALETTE.hudAccent, 'center', '800');
  text(ctx, m.brief, VIEW_W / 2, 58, 11, PALETTE.hudText, 'center', '500');
  text(ctx, missionProgress(state), VIEW_W / 2, 74, 11, PALETTE.hudGood, 'center', '700');

  // Top-right: cargo + score.
  panel(ctx, VIEW_W - 316, 14, 300, 118);
  text(ctx, `SCORE ${Math.round(score)}`, VIEW_W - 30, 36, 12, PALETTE.hudText, 'right', '800');
  const cargo = [
    ['ORE', ship.cargo.ore, '#ffb347'],
    ['ICE', ship.cargo.ice, '#7fd4ff'],
    ['DATA', ship.cargo.data, '#b8ff9e'],
  ];
  cargo.forEach(([label, val, color], i) => {
    const y = 56 + i * 20;
    text(ctx, label, VIEW_W - 286, y + 4, 11, PALETTE.hudDim, 'left', '700');
    bar(ctx, VIEW_W - 238, y - 6, 160, 10, val / 60, color);
    text(ctx, `${Math.floor(val)}`, VIEW_W - 30, y + 4, 11, PALETTE.hudText, 'right', '700');
  });
  text(ctx, `HOLD ${Math.floor(ship.cargoUsed)}/${PHYSICS.cargoMax} · C: ice→fuel`, VIEW_W - 30, 122, 10, PALETTE.hudDim, 'right', '600');

  // Flare warning banner.
  if (state.mission.flare.warning) {
    const left = Math.max(0, state.mission.flare.hitAt - time);
    panel(ctx, VIEW_W / 2 - 190, 88, 380, 34);
    text(ctx, `⚠ SOLAR FLARE IN ${Math.ceil(left)}s — SHELTER AT HELIOS GATE`, VIEW_W / 2, 110, 12, PALETTE.hudBad, 'center', '800');
  }

  // Context prompt, bottom-center.
  if (state.prompt) {
    panel(ctx, VIEW_W / 2 - 240, VIEW_H - 52, 480, 34);
    text(ctx, state.prompt, VIEW_W / 2, VIEW_H - 30, 13, PALETTE.hudAccent, 'center', '700');
  }

  // Discovery toast.
  if (state.toast && state.toastUntil > time) {
    const a = clamp((state.toastUntil - time) / 0.6, 0, 1);
    ctx.globalAlpha = a;
    panel(ctx, VIEW_W / 2 - 260, 132, 520, 40);
    text(ctx, state.toast, VIEW_W / 2, 158, 14, PALETTE.hudGood, 'center', '800');
    ctx.globalAlpha = 1;
  }

  // Controls hint, bottom-left.
  text(ctx, 'W thrust · A/D steer · S brake · E scan / mine · R dock · C ice→fuel · click: autopilot · M mute', 16, VIEW_H - 14, 11, PALETTE.hudDim, 'left', '500');
}

function drawLog(ctx, state) {
  const { log } = state;
  const x = VIEW_W - 316;
  const y = 146;
  panel(ctx, x, y, 300, 252);
  text(ctx, 'EXPEDITION LOG', x + 14, y + 22, 12, PALETTE.hudAccent, 'left', '800');
  ctx.strokeStyle = PALETTE.hudBorder;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 30);
  ctx.lineTo(x + 286, y + 30);
  ctx.stroke();
  if (log.entries.length === 0) {
    text(ctx, 'No discoveries yet.', x + 14, y + 56, 11, PALETTE.hudDim, 'left', '500');
    text(ctx, 'Fly to a planet and scan it.', x + 14, y + 74, 11, PALETTE.hudDim, 'left', '500');
  }
  let cy = y + 52;
  for (const e of log.entries.slice(0, 4)) {
    if (cy > y + 228) break;
    const color = e.kind === 'warn' ? PALETTE.hudBad : e.kind === 'discovery' || e.kind === 'artifact' ? PALETTE.hudGood : e.kind === 'mission' ? PALETTE.hudAccent : PALETTE.hudText;
    text(ctx, e.time, x + 14, cy, 10, PALETTE.hudDim, 'left', '700');
    const lines = wrapText(ctx, e.text, x + 14, cy + 14, 272, 12, color);
    cy += 14 + lines * 13 + 12;
  }
}

function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.fillStyle = color;
  ctx.font = `500 ${size}px system-ui, sans-serif`;
  ctx.textAlign = 'left';
  const words = s.split(' ');
  let line = '';
  let ly = y;
  let lines = 0;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, ly);
      line = w;
      ly += 13;
      lines++;
    } else {
      line = test;
    }
  }
  if (line) {
    ctx.fillText(line, x, ly);
    lines++;
  }
  return lines;
}

function drawMinimap(ctx, state) {
  const size = 168;
  const x = 16;
  const y = VIEW_H - size - 34;
  const scale = size / 2 / 3200;
  panel(ctx, x, y, size, size);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, size, size);
  ctx.clip();
  const cx = x + size / 2;
  const cy = y + size / 2;
  // Orbits.
  ctx.strokeStyle = 'rgba(140,180,230,0.18)';
  for (const p of state.world.planets) {
    ctx.beginPath();
    ctx.arc(cx, cy, p.orbit * scale, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Sun.
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  // Bodies.
  for (const b of allBodies(state.world, state.time)) {
    const bx = cx + b.x * scale;
    const by = cy + b.y * scale;
    ctx.fillStyle = b.type === 'planet' ? b.color : b.type === 'station' ? '#9fd8ff' : '#d9b8ff';
    ctx.beginPath();
    ctx.arc(bx, by, b.type === 'planet' ? 3.5 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    if (b.type === 'planet' && b.scanned) {
      ctx.strokeStyle = PALETTE.hudGood;
      ctx.beginPath();
      ctx.arc(bx, by, 6, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  // Ship.
  const sx = cx + state.ship.x * scale;
  const sy = cy + state.ship.y * scale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(sx, sy, 6, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  text(ctx, 'VEYRA SYSTEM', x + 8, y + 14, 10, PALETTE.hudDim, 'left', '700');
}

// ---------- screens ----------

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(3, 6, 16, 0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'S T A R W A R D', VIEW_W / 2, 210, 64, '#eaf4ff', 'center', '800');
  text(ctx, 'EXPEDITION OF THE KESTREL', VIEW_W / 2, 248, 20, PALETTE.hudAccent, 'center', '700');
  text(ctx, 'A deep-space survey of the Veyra system. Seven worlds, one ship,', VIEW_W / 2, 300, 15, PALETTE.hudText, 'center', '500');
  text(ctx, 'a hold to fill — and a signal at the edge of the charts that knows your name.', VIEW_W / 2, 322, 15, PALETTE.hudText, 'center', '500');
  panel(ctx, VIEW_W / 2 - 260, 360, 520, 118);
  text(ctx, 'HOW TO FLY', VIEW_W / 2, 386, 13, PALETTE.hudAccent, 'center', '800');
  text(ctx, 'W thrust · A / D steer · S brake · click a point to autopilot there', VIEW_W / 2, 412, 13, PALETTE.hudText, 'center', '500');
  text(ctx, 'E scan & mine near a planet · R dock at HELIOS GATE · C turn ice into fuel', VIEW_W / 2, 434, 13, PALETTE.hudText, 'center', '500');
  text(ctx, 'Survey 3 worlds, stock the hold, then answer THE ECHO.', VIEW_W / 2, 456, 13, PALETTE.hudText, 'center', '500');
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS ENTER OR CLICK TO LAUNCH', VIEW_W / 2, 540, 16, '#ffffff', 'center', '800');
  ctx.globalAlpha = 1;
  text(ctx, 'Keyboard + mouse · desktop browser · no network needed', VIEW_W / 2, VIEW_H - 24, 11, PALETTE.hudDim, 'center', '500');
}

function drawEnd(ctx, state, won) {
  ctx.fillStyle = won ? 'rgba(4, 20, 10, 0.72)' : 'rgba(24, 4, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (won) {
    text(ctx, 'EXPEDITION COMPLETE', VIEW_W / 2, 200, 44, PALETTE.hudGood, 'center', '800');
    text(ctx, 'The Echo artifact is home. The Veyra system is charted — and it charted you back.', VIEW_W / 2, 244, 15, PALETTE.hudText, 'center', '500');
  } else {
    text(ctx, 'THE KESTREL IS LOST', VIEW_W / 2, 200, 44, PALETTE.hudBad, 'center', '800');
    text(ctx, state.mission.loseReason, VIEW_W / 2, 244, 15, PALETTE.hudText, 'center', '500');
  }
  panel(ctx, VIEW_W / 2 - 220, 290, 440, 190);
  const rows = [
    ['FINAL SCORE', `${Math.round(state.score)}`],
    ['PLANETS SURVEYED', `${state.scannedCount} / 7`],
    ['CARGO RECOVERED', `${Math.floor(state.harvested)} units`],
    ['MISSION TIME', formatClock(state.time)],
    ['ARTIFACT', state.artifact ? 'RECOVERED ✓' : 'not found'],
  ];
  rows.forEach(([k, v], i) => {
    const y = 322 + i * 30;
    text(ctx, k, VIEW_W / 2 - 196, y, 13, PALETTE.hudDim, 'left', '700');
    text(ctx, v, VIEW_W / 2 + 196, y, 13, PALETTE.hudText, 'right', '700');
  });
  const blink = 0.6 + 0.4 * Math.sin(state.time * 3);
  ctx.globalAlpha = blink;
  text(ctx, 'PRESS R TO FLY AGAIN', VIEW_W / 2, 540, 15, '#ffffff', 'center', '800');
  ctx.globalAlpha = 1;
}

// ---------- main entry ----------

export function render(ctx, state, cam) {
  const { world, time } = state;
  drawBackground(ctx, cam, world, time);
  // Orbit rings.
  for (const p of world.planets) drawOrbit(ctx, cam, p.orbit);
  drawOrbit(ctx, cam, world.station.orbit);
  drawOrbit(ctx, cam, world.anomaly.orbit);
  drawSun(ctx, cam, time);
  drawBelt(ctx, cam, world, time);
  const bodies = allBodies(world, time);
  for (const b of bodies) {
    if (b.type === 'planet') drawPlanet(ctx, cam, b, time);
    else if (b.type === 'station') drawStation(ctx, cam, b, time);
    else drawAnomaly(ctx, cam, b, time);
  }
  drawRangeHint(ctx, cam, state.ship, state.nearTarget);
  drawObjectiveMarker(ctx, cam, state);
  drawShip(ctx, cam, state.ship, time);
  drawScanRing(ctx, cam, state.scanFx);
  drawMineBeam(ctx, cam, state);

  if (state.screen === 'title') {
    drawTitle(ctx, state);
    return;
  }
  drawHud(ctx, state);
  drawLog(ctx, state);
  drawMinimap(ctx, state);
  if (state.screen === 'won') drawEnd(ctx, state, true);
  if (state.screen === 'lost') drawEnd(ctx, state, false);
}
