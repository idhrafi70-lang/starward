// Synthesised sound: every beep, ping and hum is built with WebAudio, so the
// game ships no audio files and loads nothing over the network.

let ctx = null;
let master = null;
let muted = false;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.35;
    master.connect(ctx.destination);
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.35;
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.5, slideTo = null, delay = 0) {
  const c = ensureCtx();
  if (!c || !master || muted) return;
  const t0 = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(g);
  g.connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Named effects the game triggers. `thrust` is called per frame while
// burning and throttles itself so it stays a hum, not a buzz.
let lastThrust = 0;
export function playSfx(name) {
  const now = performance.now();
  switch (name) {
    case 'thrust':
      if (now - lastThrust < 90) return;
      lastThrust = now;
      tone(70 + Math.random() * 20, 0.09, 'sawtooth', 0.10, 55);
      break;
    case 'scan':
      tone(880, 0.16, 'sine', 0.4, 1320);
      tone(1320, 0.22, 'sine', 0.25, 1760, 0.08);
      break;
    case 'discovery':
      tone(523, 0.14, 'triangle', 0.45);
      tone(659, 0.14, 'triangle', 0.45, null, 0.12);
      tone(784, 0.3, 'triangle', 0.5, null, 0.24);
      break;
    case 'harvest':
      tone(420, 0.08, 'square', 0.12, 500);
      break;
    case 'dock':
      tone(392, 0.18, 'triangle', 0.4);
      tone(523, 0.3, 'triangle', 0.4, null, 0.15);
      break;
    case 'stage':
      tone(440, 0.15, 'triangle', 0.4);
      tone(554, 0.15, 'triangle', 0.4, null, 0.12);
      tone(659, 0.35, 'triangle', 0.45, null, 0.24);
      break;
    case 'warn':
      tone(220, 0.22, 'sawtooth', 0.3, 180);
      tone(220, 0.22, 'sawtooth', 0.3, 180, 0.28);
      break;
    case 'hit':
      tone(160, 0.4, 'sawtooth', 0.5, 60);
      break;
    case 'win':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.45, null, i * 0.16));
      break;
    case 'click':
      tone(660, 0.06, 'sine', 0.3);
      break;
    case 'error':
      tone(180, 0.15, 'square', 0.25, 120);
      break;
    default:
      break;
  }
}
