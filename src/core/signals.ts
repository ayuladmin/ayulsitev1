import { awakening } from './awakening';
import { clamp, damp, gauss, hash, lerp, seg, smooth } from './math';

/**
 * Everything that moves reads from here. No component owns a clock: the page,
 * the shaders and the sound all follow the same handful of numbers.
 */
export const signals = {
  time: 0,
  dt: 0,

  /** opening sequence clock in seconds, and how far each part of it has come */
  intro: 0,
  light: 0,
  artifact: 0,

  /** awakening progress and its five phases, each 0..1 */
  p: 0,
  contact: 0,
  discovery: 0,
  fracture: 0,
  awaken: 0,
  reveal: 0,

  /** 0..1 chest and shoulder expansion */
  breath: 0,
  shoulders: 0,
  /** metallic tremor on contact */
  tremor: 0,
  /** position of the reflection running down the fracture, -1 when resting */
  glint: -1,
  /** silver ripple crossing the shoulders, -1 when resting */
  ripple: -1,
  /** height in metres of the highlight climbing the glass edges */
  sweep: -1,
  /** slow camera drift, -1..1 */
  driftX: 0,
  driftY: 0,
  push: 0,
};

let breathPhase = 0.15;
let breathIndex = 0;
let glintWait = 2.4;
let glintLength = 1;
let rippleWait = 4;
let sweepWait = 1.6;

const breathCurve = (t: number) => {
  if (t < 0.4) return smooth(t / 0.4);
  if (t < 0.46) return 1;
  if (t < 0.9) return 1 - smooth((t - 0.46) / 0.44);
  return 0;
};

export function updateSignals(dt: number, opts: { land: boolean; ready: boolean; pace: number }) {
  const s = signals;
  s.dt = dt;
  s.time += dt;

  // ---- opening: starts with the landscape, and waits just before the sculpture until it is in
  const cap = !opts.land ? 0 : opts.ready ? 99 : 0.62;
  s.intro = Math.min(cap, s.intro + dt * opts.pace);
  s.light = seg(s.intro, 0, 1.15);
  s.artifact = seg(s.intro, 0.7, 1.95);

  // ---- awakening
  awakening.update(dt);
  const p = (s.p = awakening.p);
  s.contact = seg(p, 0, 0.15);
  s.discovery = seg(p, 0.13, 0.42);
  s.fracture = seg(p, 0.38, 0.72);
  s.awaken = seg(p, 0.68, 0.96);
  s.reveal = seg(p, 0.94, 1);
  const busy = clamp(p * 6);

  // ---- breathing: 5–7 s, never quite the same twice, held while touched
  const period = 5.2 + hash(breathIndex + 3) * 1.7;
  const pace = p >= 0.96 ? 0.85 : 1 - 0.92 * busy;
  breathPhase += (dt / period) * pace;
  if (breathPhase >= 1) {
    breathPhase -= 1;
    breathIndex += 1;
  }
  s.breath = breathCurve(breathPhase);
  s.shoulders = breathCurve((breathPhase + 0.94) % 1);

  // ---- contact tremor
  const hit = Math.exp(-awakening.sinceContact * 2.4);
  const tremor = awakening.engaged ? Math.max(hit, gauss(p - 0.1, 0.12) * 0.55) : hit * 0.25;
  s.tremor += (tremor - s.tremor) * damp(16, dt);

  // ---- a reflection runs down the fracture every 4–7 s
  if (s.glint < 0) {
    glintWait -= dt;
    if (glintWait <= 0 && s.intro > 2.4) {
      s.glint = 0;
      glintLength = 0.8 + hash(s.time) * 0.5;
    }
  } else {
    s.glint += dt / glintLength;
    if (s.glint > 1.25) {
      s.glint = -1;
      glintWait = 4 + hash(s.time + 1) * 3 - glintLength;
    }
  }
  if (s.ripple < 0) {
    rippleWait -= dt;
    if (rippleWait <= 0) s.ripple = 0;
  } else {
    s.ripple += dt / 1.9;
    if (s.ripple > 1) {
      s.ripple = -1;
      rippleWait = 5 + hash(s.time + 2) * 3;
    }
  }

  // ---- highlight climbing the edges: once in the opening, then every few seconds; the sheets lift as it passes
  if (s.intro < 2.2) s.sweep = lerp(-0.25, 2.35, seg(s.intro, 0.75, 2.05));
  else {
    sweepWait -= dt;
    const T = 3.2;
    if (sweepWait < -T) sweepWait = 1.8 + hash(s.time + 4) * 2;
    s.sweep = sweepWait < 0 ? lerp(-0.3, 2.4, -sweepWait / T) : -1;
  }

  // ---- camera
  const t = s.time;
  s.driftX = Math.sin((t * Math.PI * 2) / 21) * 0.75 + Math.sin((t * Math.PI * 2) / 37 + 1.3) * 0.25;
  s.driftY = Math.sin((t * Math.PI * 2) / 24.5 + 0.8);
  s.push = 0.01 * s.contact + 0.014 * s.discovery + 0.014 * s.fracture + 0.018 * s.awaken;
}
