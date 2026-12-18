// Synthesized WebAudio sounds — no sound files, no network.
// A soft pluck for playing a card, an oven ding for serving a shelf,
// a low thud for damage and a little arpeggio for the final bell.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, at, dur, type = 'sine', gain = 0.12) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + at;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  pick() { tone(660, 0, 0.08, 'triangle', 0.06); },
  play() { tone(523, 0, 0.12, 'triangle', 0.1); tone(784, 0.05, 0.14, 'triangle', 0.08); },
  rival() { tone(392, 0, 0.12, 'triangle', 0.08); tone(330, 0.06, 0.14, 'triangle', 0.07); },
  ding() { tone(1568, 0, 0.5, 'sine', 0.1); tone(2093, 0.02, 0.4, 'sine', 0.05); },
  hurt() { tone(140, 0, 0.25, 'sawtooth', 0.07); tone(98, 0.04, 0.3, 'sine', 0.12); },
  heal() { tone(587, 0, 0.15, 'sine', 0.08); tone(880, 0.09, 0.2, 'sine', 0.08); },
  zap() { tone(1180, 0, 0.07, 'square', 0.04); tone(740, 0.05, 0.1, 'square', 0.04); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.35, 'triangle', 0.11)); },
  lose() { [440, 392, 330, 262].forEach((f, i) => tone(f, i * 0.16, 0.35, 'triangle', 0.1)); },
  bell() { tone(1047, 0, 0.6, 'sine', 0.1); tone(784, 0.18, 0.6, 'sine', 0.08); },
};
