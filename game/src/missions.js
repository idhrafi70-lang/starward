// The mission chain and the solar-flare hazard: objectives that change what
// the next move should be, and a clock that punishes dawdling in open space.

import { MISSIONS, FLARES, PHYSICS } from './config.js';
import { logEntry } from './scan.js';
import { dist } from './random.js';
import { stationAt } from './world.js';

export function createMissionState() {
  return {
    stage: 0, // index into MISSIONS
    stageDoneAt: null,
    won: false,
    lost: false,
    loseReason: '',
    flare: { nextAt: FLARES.periodSec, warning: false, hitAt: 0, active: false },
  };
}

export function currentMission(state) {
  return MISSIONS[state.mission.stage];
}

export function missionProgress(state) {
  const m = currentMission(state);
  return m ? m.goal(state) : '';
}

// Advance stages when their conditions are met. Called every frame.
export function updateMissions(state) {
  const ms = state.mission;
  if (ms.won || ms.lost) return;
  if (ms.stage === 0 && state.scannedCount >= 3) {
    ms.stage = 1;
    ms.stageDoneAt = state.time;
    logEntry(state.log, state.time, 'STAGE 1 complete — the charts are filling in. New orders: stock the hold.', 'mission');
    state.sfx?.('stage');
  } else if (ms.stage === 1 && state.ship.cargo.ore >= 30 && state.ship.cargo.ice >= 20) {
    ms.stage = 2;
    ms.stageDoneAt = state.time;
    logEntry(state.log, state.time, 'STAGE 2 complete — hold stocked. New orders: find THE ECHO and bring its secret home.', 'mission');
    state.sfx?.('stage');
  } else if (ms.stage === 2 && state.artifact) {
    // Win only on docking home with the artifact aboard.
    const st = stationAt(state.world, state.time);
    if (dist(state.ship.x, state.ship.y, st.x, st.y) < PHYSICS.dockRange + 40) {
      ms.won = true;
      state.score += 500;
      logEntry(state.log, state.time, 'Expedition complete — the Echo artifact is home. The Veyra system is yours, Captain.', 'mission');
      state.sfx?.('win');
    }
  }
}

// Solar flares: a warning, then damage unless the ship shelters near the
// station. Returns 'warn' | 'hit' | null for sound / banner hooks.
export function updateFlare(state, dt) {
  const ms = state.mission;
  if (ms.won || ms.lost) return null;
  const f = ms.flare;
  if (!f.warning && state.time >= f.nextAt - FLARES.warningSec) {
    f.warning = true;
    f.hitAt = f.nextAt;
    logEntry(state.log, state.time, '⚠ SOLAR FLARE INBOUND — shelter near HELIOS GATE or brace for impact.', 'warn');
    return 'warn';
  }
  if (f.warning && state.time >= f.hitAt) {
    f.warning = false;
    f.nextAt = state.time + FLARES.periodSec;
    const st = stationAt(state.world, state.time);
    const d = dist(state.ship.x, state.ship.y, st.x, st.y);
    if (d > FLARES.safeRadius) {
      state.ship.hull -= FLARES.damage;
      logEntry(state.log, state.time, `Solar flare hit the hull in open space — ${FLARES.damage} hull lost.`, 'warn');
      if (state.ship.hull <= 0) {
        state.ship.hull = 0;
        ms.lost = true;
        ms.loseReason = 'The Kestrel broke apart in a solar flare, far from shelter.';
      }
      return 'hit';
    }
    logEntry(state.log, state.time, 'Solar flare washed over HELIOS GATE shields — no damage.', 'info');
    return 'shielded';
  }
  return null;
}
