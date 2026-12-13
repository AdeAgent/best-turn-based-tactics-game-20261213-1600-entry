// Synthesized WebAudio cues: bell, harpoon, splash, gull cry. No audio files.
let ctx = null, muted = false;
export function toggleMute() { muted = !muted; return muted; }
export const isMuted = () => muted;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}
function tone(freq, dur, type = "sine", gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}
export const sfx = {
  select: () => tone(660, 0.07, "triangle", 0.06),
  move: () => tone(300, 0.12, "sine", 0.05, 420),
  hit: () => { tone(180, 0.16, "square", 0.09, 90); tone(920, 0.2, "sine", 0.05, 620, 0.02); },
  miss: () => tone(520, 0.18, "sine", 0.06, 240),
  bell: () => { tone(1175, 0.7, "sine", 0.11); tone(1760, 0.5, "sine", 0.05, null, 0.02); },
  heal: () => { tone(523, 0.16, "sine", 0.07); tone(784, 0.24, "sine", 0.07, null, 0.12); },
  gull: () => tone(1400, 0.22, "sawtooth", 0.035, 900),
  turn: () => tone(440, 0.09, "triangle", 0.05),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, "triangle", 0.09, null, i * 0.14)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, "triangle", 0.09, null, i * 0.17)),
};
