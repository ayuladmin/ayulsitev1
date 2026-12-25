import { DataTexture, DynamicDrawUsage, InstancedBufferAttribute, LinearFilter, RGBAFormat, UnsignedByteType } from 'three';
import { ARTIFACT } from '../../core/artifact';
import { awakening } from '../../core/awakening';
import { clamp, damp, gauss, hash, lerp, seg } from '../../core/math';
import { pointer } from '../../core/pointer';
import { signals } from '../../core/signals';

const N = ARTIFACT.layers;
const COLS = 48;
const SPACING = (ARTIFACT.glassTop - ARTIFACT.glassBottom) / N;
const yOf = (i: number) => ARTIFACT.glassBottom + (i + 0.5) * SPACING;

const smoothstep = (a: number, b: number, v: number) => seg(v, a, b);

/** The resting frost: what the glass chooses to show, and what it keeps back. */
function restingFrost(x: number, y: number, i: number) {
  const b = (cx: number, cy: number, sx: number, sy: number) => gauss(x - cx, sx) * gauss(y - cy, sy);
  let f = 0.045;
  f += 0.9 * b(0.098, 1.645, 0.072, 0.078); // the face stays unknown: one side dark and blank, the other gone
  f += 0.12 * b(-0.02, 1.62, 0.06, 0.04);
  f += 0.14 * b(0.02, 1.565, 0.12, 0.035);
  f += 0.72 * b(-0.125, 1.275, 0.1, 0.09); // chest: half given away
  f += 0.34 * b(0.03, 1.165, 0.17, 0.045); // the middle, softly
  f += 0.46 * b(0.0, 0.83, 0.16, 0.075); // legs alternate between shown and withheld
  f += 0.8 * b(0.03, 0.46, 0.24, 0.14);
  f += 0.16 * b(-0.05, 0.27, 0.2, 0.05);
  // open air is frosted far deeper than the figure, so only the figure can be read
  const body = y > 1.6 ? 0.1 : y > 1.5 ? lerp(0.25, 0.1, (y - 1.5) / 0.1) : y > 0.78 ? 0.285 : 0.175;
  f += 0.95 * smoothstep(body, body + 0.1, Math.abs(x));
  if (y > 1.83) f += 0.95 * smoothstep(1.83, 1.88, y);
  // neighbouring sheets were never frosted quite alike
  f += (hash(i * 1.9 + 4) - 0.5) * 0.09 + Math.sin(i * 0.9) * 0.02;
  f += 0.03 * Math.sin(x * 11 + i * 0.35);
  return clamp(f, 0.012, 1);
}

/**
 * Eighty-four independent sheets. Each is a damped spring with its own weight,
 * coupled to its neighbours, so a touch travels and dies away through the stack.
 */
export class GlassMotion {
  readonly state = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage);
  readonly look = new InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(DynamicDrawUsage);
  readonly layer = new InstancedBufferAttribute(new Float32Array(N), 1);
  readonly field: DataTexture;
  /** summed speed of all sheets; the sound follows it */
  energy = 0;

  private v = new Float32Array(N * 4);
  private base = new Float32Array(N * COLS);
  private clear = new Float32Array(N * COLS);
  private pixels = new Uint8Array(N * COLS * 4);
  private wing: { x: number; yaw: number; z: number; delay: number; pace: number; side: number; k: number; c: number }[] = [];
  private order: number[] = [];

  /** @param reach how far the open sheets may extend from the centre, in metres */
  constructor(reach = 1.2) {
    this.field = new DataTexture(this.pixels, COLS, N, RGBAFormat, UnsignedByteType);
    this.field.minFilter = this.field.magFilter = LinearFilter;
    this.field.generateMipmaps = false;
    for (let i = 0; i < N; i++) this.order.push(i);
    for (let i = 0; i < N; i++) {
      const h = (i + 0.5) / N;
      // mostly alternating, with a few pairs that leave together
      const side = (hash(i * 7.7 + 2) > 0.86 ? i + 1 : i) % 2 ? 1 : -1;
      const wave = 0.5 + 0.5 * Math.sin(h * Math.PI * 3.1 + (side > 0 ? 0.4 : 1.5));
      const inner = lerp(0.36, 0.45, 1 - wave) + (hash(i + 0.7) - 0.5) * 0.03;
      const outer = Math.min(reach, 1.3) - (1 - wave) * 0.2 * Math.min(1, reach) - hash(i + 0.3) * 0.05;
      // turn each sheet until its polished edge spans exactly that distance
      const c = clamp((outer - inner) / (2 * ARTIFACT.glassHalfWidth), 0.16, 0.9);
      const yaw = Math.acos(c);
      this.wing.push({
        side,
        yaw: side * yaw,
        x: side * (inner + c * ARTIFACT.glassHalfWidth - Math.sin(yaw) * ARTIFACT.frontZ),
        z: lerp(-0.22, 0.05, wave),
        delay: 0.05 * Math.abs(h - 0.66) * 2 + hash(i + 0.11) * 0.085,
        pace: lerp(0.26, 0.38, hash(i + 0.53)),
        k: lerp(140, 205, hash(i + 0.9)),
        c: lerp(17, 24, hash(i + 0.21)),
      });
      this.layer.setX(i, i);
      for (let j = 0; j < COLS; j++) {
        const x = ((j + 0.5) / COLS - 0.5) * 2 * ARTIFACT.glassHalfWidth;
        this.base[i * COLS + j] = restingFrost(x, yOf(i), i);
      }
    }
  }

  update(dt: number) {
    const s = signals;
    const t = s.time;
    const { ax, ay, presence, speed } = pointer;
    const S = this.state.array as Float32Array;
    const L = this.look.array as Float32Array;
    const V = this.v;
    const steps = dt > 1 / 50 ? 2 : 1;
    const h = Math.min(dt, 1 / 24) / steps;
    const press = awakening.engaged ? 1 : 0;

    for (let q = 0; q < steps; q++) {
      for (let i = 0; i < N; i++) {
        const w = this.wing[i];
        const y = yOf(i);
        const near = presence * gauss(y - ay, 0.2);
        // discovery: small, uneven separations; awakening: the full composition
        const early = seg(s.p, 0.1 + w.delay, 0.1 + w.delay + 0.26);
        const wide = seg(s.p, 0.36 + w.delay * 1.6, 0.36 + w.delay * 1.6 + w.pace);
        const idle = 1 - 0.7 * wide;
        // open sheets already stand apart, and must keep clear of the words beside them
        const fan = near * (1 - 0.65 * wide);
        // at rest the climbing highlight lifts each sheet as it passes
        const swell = s.sweep > -0.25 ? gauss(y - s.sweep, 0.2) * (1 - presence) * (1 - early) : 0;
        const drift = Math.sin(t * 0.33 + i * 0.61) * 0.0011 * idle + Math.sin(t * 0.21 + i * 0.13) * 0.005 * wide;
        const tx = lerp(w.side * (0.035 + 0.075 * hash(i + 3.3)) * early, w.x, wide) + fan * (w.side * 0.085 + (ax >= 0 ? -1 : 1) * 0.02) + swell * w.side * 0.026 + drift;
        const tz = lerp(0, w.z, wide) + near * 0.2 + swell * 0.07 + Math.sin(t * 0.27 + i * 0.37) * 0.0016;
        const ty = lerp(w.side * 0.05 * early, w.yaw, wide) + fan * (ax * 0.5 + w.side * 0.16) + swell * w.side * 0.07 + Math.sin(t * 0.19 + i * 0.21) * 0.012 * wide;
        // the sheets above bow up and the ones below bow down, opening a slit where the visitor is
        const tb = presence * gauss(y - ay, 0.15) * clamp((y - ay) / 0.05, -1, 1) * 0.022 * (1 + press * 0.5) + Math.sin(t * 0.4 + i * 0.45) * 0.0004;
        const target = [tx, tz, ty, tb];
        for (let a = 0; a < 4; a++) {
          const o = i * 4 + a;
          const up = i < N - 1 ? S[o + 4] : S[o];
          const dn = i > 0 ? S[o - 4] : S[o];
          // neighbours share a disturbance only while the stack is whole
          const share = a === 3 ? 60 : 26 * (1 - early);
          const force = (target[a] - S[o]) * w.k - V[o] * w.c + (up + dn - 2 * S[o]) * share;
          V[o] += force * h;
          S[o] += V[o] * h;
        }
      }
    }

    let energy = 0;
    const paint = 1 - Math.exp(-dt * (9 + Math.min(speed, 2) * 3));
    const refrost = damp(0.62, dt);
    const lift = seg(s.p, 0.1, 0.62);
    const sharp = seg(s.p, 0.55, 0.95);
    for (let i = 0; i < N; i++) {
      const w = this.wing[i];
      const wide = seg(s.p, 0.36 + w.delay * 1.6, 0.36 + w.delay * 1.6 + w.pace);
      energy += Math.abs(V[i * 4]);
      L[i * 4] = V[i * 4];
      L[i * 4 + 1] = wide;
      L[i * 4 + 2] = 0;
      L[i * 4 + 3] = hash(i * 3.7 + 0.5);
      const y = yOf(i);
      const dy = gauss(y - ay, 0.19);
      const slide = S[i * 4];
      for (let j = 0; j < COLS; j++) {
        const o = i * COLS + j;
        const x = ((j + 0.5) / COLS - 0.5) * 2 * ARTIFACT.glassHalfWidth + slide;
        const hit = presence * dy * gauss(x - ax, 0.18);
        this.clear[o] += (1 - this.clear[o]) * Math.min(1, hit * 1.25) * paint - this.clear[o] * refrost * (1 - Math.min(1, hit * 1.6));
        const c = clamp(this.clear[o]);
        const frost = this.base[o] * (1 - 0.93 * c) * (1 - 0.72 * lift) * (1 - 0.75 * sharp);
        this.pixels[o * 4] = Math.round(clamp(frost) * 255);
        this.pixels[o * 4 + 1] = Math.round(clamp(hit * (0.5 + 0.5 * Math.min(1, speed * 0.7))) * 255);
        this.pixels[o * 4 + 2] = Math.round(c * 255);
      }
    }
    this.energy += (energy / N - this.energy) * damp(10, dt);
    this.state.needsUpdate = true;
    this.look.needsUpdate = true;
    this.field.needsUpdate = true;
  }

  dispose() {
    this.field.dispose();
  }
}
