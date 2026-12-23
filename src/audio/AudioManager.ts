import { awakening } from '../core/awakening';
import { clamp, hash, lerp, seg } from '../core/math';
import { pointer } from '../core/pointer';
import { signals } from '../core/signals';
import { noiseBuffer, spaceImpulse, type NoiseColour } from './synthesis';

/** how hard the mix drives its compressor: this shapes the balance between quiet and loud */
const LEVEL = 0.85;
/** how loud it is heard. It comes after the compressor, so every sound moves together; 1 is the full mix */
const VOLUME = 0.6;

interface Voice { gain: AudioParam; tone?: AudioParam }
interface Graph {
  ctx: AudioContext;
  master: GainNode;
  /** ambience only; dips for the breath of silence before the signature */
  bed: GainNode;
  fx: GainNode;
  analyser: AnalyserNode;
  burst: AudioBuffer;
  wind: Voice; whistle: Voice; surf: Voice; wash: Voice; rumble: Voice; sand: Voice; breath: Voice;
  sub: Voice; subOsc: OscillatorNode[]; metal: Voice; partials: { osc: OscillatorNode; gain: GainNode; pan: StereoPannerNode; ratio: number }[];
  liquid: Voice[]; air: Voice;
}

/**
 * The soundscape follows the same numbers as the picture. It is off until asked
 * for, is built on first use, and never plays a file.
 */
class AudioManager {
  private g?: Graph;
  private on = false;
  private timer = 0;
  private bins = new Uint8Array(256);
  private bands = [0, 0, 0, 0, 0, 0];
  private due = 0;
  private crack = 0;
  private lastP = 0;
  private lastBreath = 0;
  private tick = 0;
  private signed = false;

  constructor() {
    document.addEventListener('visibilitychange', () => {
      if (this.on) void this.fade(!document.hidden);
    });
    addEventListener('pagehide', () => void this.g?.ctx.suspend());
  }

  /** Resolves to whether the requested state was reached. */
  async set(on: boolean) {
    this.on = on;
    return this.fade(on);
  }

  private async fade(up: boolean) {
    clearTimeout(this.timer);
    if (!up) {
      if (!this.g) return true;
      const { ctx, master } = this.g;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.22);
      this.timer = window.setTimeout(() => void ctx.suspend(), 1500);
      return true;
    }
    try {
      this.g ??= this.build();
      const { ctx, master } = this.g;
      await ctx.resume();
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setTargetAtTime(LEVEL, ctx.currentTime, 0.7);
      return ctx.state === 'running';
    } catch {
      return false;
    }
  }

  private build(): Graph {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx({ latencyHint: 'interactive' });
    const gain = (v: number, to?: AudioNode) => {
      const n = ctx.createGain();
      n.gain.value = v;
      if (to) n.connect(to);
      return n;
    };
    const master = gain(0);
    const glue = ctx.createDynamicsCompressor();
    glue.threshold.value = -15;
    glue.ratio.value = 3.5;
    glue.attack.value = 0.012;
    glue.release.value = 0.32;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.8;
    analyser.minDecibels = -78;
    analyser.maxDecibels = -20;
    master.connect(glue).connect(analyser).connect(gain(VOLUME, ctx.destination));

    const space = ctx.createConvolver();
    space.buffer = spaceImpulse(ctx);
    space.connect(gain(0.9, master));
    const bed = gain(1, master);
    const fx = gain(1);
    fx.connect(gain(0.55, master));
    fx.connect(gain(0.6, space));

    const buffers = new Map<NoiseColour, AudioBuffer>();
    const noise = (colour: NoiseColour, rate = 1) => {
      if (!buffers.has(colour)) buffers.set(colour, noiseBuffer(ctx, colour));
      const s = ctx.createBufferSource();
      s.buffer = buffers.get(colour)!;
      s.loop = true;
      s.playbackRate.value = rate;
      s.start(0, Math.random() * 5);
      return s;
    };
    const layer = (colour: NoiseColour, type: BiquadFilterType, freq: number, q: number, pan: number, to: AudioNode, rate = 1): Voice => {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      f.Q.value = q;
      const p = ctx.createStereoPanner();
      p.pan.value = pan;
      const g = gain(0, to);
      noise(colour, rate).connect(f).connect(p).connect(g);
      return { gain: g.gain, tone: f.frequency };
    };

    // ---- the coast
    const wind = layer('pink', 'bandpass', 330, 0.55, -0.25, bed);
    const whistle = layer('pink', 'bandpass', 840, 2.4, 0.2, bed, 0.8);
    const surf = layer('pink', 'lowpass', 480, 0.3, 0.38, bed, 0.7);
    const wash = layer('white', 'bandpass', 2900, 0.5, 0.45, bed);
    const rumble = layer('brown', 'lowpass', 78, 0.4, 0, bed);
    const sand = layer('white', 'bandpass', 6400, 0.9, -0.4, bed);
    const breath = layer('pink', 'bandpass', 640, 1.1, 0, fx);

    // ---- the hold: a low rise, a body of metal, and liquid moving inside it
    const subGain = gain(0, master);
    const subTone = ctx.createBiquadFilter();
    subTone.type = 'lowpass';
    subTone.frequency.value = 120;
    subTone.connect(subGain);
    const subOsc = (['sine', 'triangle', 'sine'] as const).map((type, i) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = [36.7, 73.6, 55.1][i];
      o.connect(gain([0.9, 0.22, 0.3][i], subTone));
      o.start();
      return o;
    });
    const metalGain = gain(0, fx);
    const metalTone = ctx.createBiquadFilter();
    metalTone.type = 'lowpass';
    metalTone.frequency.value = 700;
    metalTone.connect(metalGain);
    const partials = [1, 1.506, 2.0, 2.756, 3.013, 4.07, 5.43].map((ratio, i) => {
      const osc = ctx.createOscillator();
      osc.frequency.value = 146.83 * ratio;
      osc.detune.value = (hash(i + 3) - 0.5) * 14;
      const g = gain(0);
      const pan = ctx.createStereoPanner();
      osc.connect(g).connect(pan).connect(metalTone);
      osc.start();
      return { osc, gain: g, pan, ratio };
    });
    const liquid = [layer('pink', 'bandpass', 420, 9, -0.35, fx, 0.6), layer('pink', 'bandpass', 760, 11, 0.35, fx, 0.75)];
    const air = layer('pink', 'bandpass', 500, 1.6, 0, fx);

    return {
      ctx, master, bed, fx, analyser, burst: buffers.get('white')!, wind, whistle, surf, wash, rumble, sand, breath,
      sub: { gain: subGain.gain, tone: subTone.frequency }, subOsc, metal: { gain: metalGain.gain, tone: metalTone.frequency }, partials, liquid, air,
    };
  }

  /** One struck piece of glass or metal: a few inharmonic partials and nothing else. */
  private strike(freq: number, level: number, pan: number, decay: number, ratios = [1, 2.76, 5.4], delay = 0) {
    const { ctx, fx } = this.g!;
    const t = ctx.currentTime + 0.01 + delay;
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    p.connect(fx);
    ratios.forEach((r, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const d = decay / (1 + i * 0.9);
      o.frequency.value = freq * r;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level / (1 + i * 1.7), t + 0.004 + 0.004 * i);
      g.gain.exponentialRampToValueAtTime(1e-5, t + d);
      o.connect(g).connect(p);
      o.start(t);
      o.stop(t + d + 0.05);
      if (i === 0) o.onended = () => p.disconnect();
    });
  }

  /** A hairline giving way. */
  private snap(level: number, pan: number) {
    const { ctx, fx, burst } = this.g!;
    const t = ctx.currentTime + 0.005;
    const s = ctx.createBufferSource();
    s.buffer = burst;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2400 + Math.random() * 4200;
    f.Q.value = 5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(1e-5, t + 0.05 + Math.random() * 0.05);
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    s.connect(f).connect(g).connect(p).connect(fx);
    s.start(t, Math.random() * 5, 0.14);
    s.onended = () => p.disconnect();
  }

  /** ayul's signature: a held breath, one touch of metal, and a warm chord underneath it. */
  private signature() {
    const { ctx, bed, master } = this.g!;
    const t = ctx.currentTime;
    bed.gain.cancelScheduledValues(t);
    bed.gain.setTargetAtTime(0.12, t, 0.07);
    bed.gain.setTargetAtTime(1, t + 1.5, 1.5);
    const at = 0.34;
    this.strike(587.33, 0.15, -0.12, 4.6, [1, 2.76, 5.4, 8.93], at);
    this.strike(880.0, 0.055, 0.22, 3.8, [1, 2.01], at + 0.16);
    this.strike(1174.66, 0.028, 0.4, 3.2, [1, 2.0], at + 0.36);
    const tone = ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.setValueAtTime(240, t + at);
    tone.frequency.linearRampToValueAtTime(760, t + at + 1.1);
    tone.frequency.setTargetAtTime(200, t + at + 1.4, 1.8);
    tone.connect(master);
    [[73.42, 0.3, 0], [110, 0.15, -0.2], [146.83, 0.11, 0.2], [185, 0.05, -0.35], [220, 0.04, 0.35]].forEach(([f, level, pan], i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const p = ctx.createStereoPanner();
      o.type = i ? 'triangle' : 'sine';
      o.frequency.value = f;
      p.pan.value = pan;
      g.gain.setValueAtTime(0, t + at);
      g.gain.linearRampToValueAtTime(level, t + at + 0.16 + i * 0.09);
      g.gain.setTargetAtTime(0, t + at + 1.3, 1.45);
      o.connect(g).connect(p).connect(tone);
      o.start(t + at);
      o.stop(t + at + 9);
      if (i === 0) o.onended = () => tone.disconnect();
    });
  }

  /** @param energy mean speed of the glass sheets, so what is heard is what moves */
  update(dt: number, energy: number) {
    const g = this.g;
    if (!g || !this.on || g.ctx.state !== 'running') return;
    const s = signals;
    const p = s.p;
    const dp = (p - this.lastP) / Math.max(dt, 1e-3);
    this.lastP = p;

    if (awakening.stage === 'awake' && !this.signed) {
      this.signed = true;
      this.signature();
    } else if (p < 0.9) this.signed = false;

    // single events keep frame accuracy
    this.due += Math.min(energy, 0.8) * dt * 24 + (pointer.presence * Math.min(pointer.speed, 2.5) * dt * (p < 0.02 ? 2.6 : 0.8));
    if (this.due > 1) {
      this.due = 0;
      const scale = [587.33, 659.26, 880, 987.77, 1174.66, 1318.51, 1760, 1975.53];
      const i = Math.floor(Math.random() * scale.length);
      const pan = p > 0.05 ? (Math.random() * 2 - 1) * (0.25 + 0.7 * p) : clamp(pointer.ax * 1.6);
      this.strike(scale[i] * (1 + (Math.random() - 0.5) * 0.006), 0.012 + 0.018 * Math.min(1, energy * 2) * Math.random(), pan, 0.7 + Math.random() * 1.5);
    }
    if (p > 0.16 && p < 0.72 && dp > 0) {
      this.crack += dt * lerp(3, 15, seg(p, 0.2, 0.6)) * Math.random() * 2;
      if (this.crack > 1) {
        this.crack = 0;
        this.snap(0.02 + 0.05 * Math.random() * seg(p, 0.16, 0.5), (Math.random() - 0.5) * 1.2);
      }
    }

    // everything continuous is smoothed by the audio clock; thirty updates a second are plenty
    this.tick += dt;
    if (this.tick < 1 / 30) return;
    const step = this.tick;
    this.tick = 0;
    const now = g.ctx.currentTime;
    const to = (a: AudioParam | undefined, v: number, tc = 0.12) => a?.setTargetAtTime(v, now, tc);
    const t = s.time;
    const slow = (rate: number, k: number) => 0.5 + 0.5 * Math.sin(t * rate + k) * Math.sin(t * rate * 0.618 + k * 2.1);

    const hush = 1 - 0.45 * seg(p, 0.05, 0.5) * (p < 0.99 ? 1 : 0.4);
    const gust = slow(0.23, 0.4);
    to(g.wind.gain, (0.13 + 0.17 * gust) * hush, 0.4);
    to(g.wind.tone, 250 + 210 * gust, 0.6);
    to(g.whistle.gain, 0.028 * gust * gust * hush, 0.5);
    to(g.whistle.tone, 700 + 420 * slow(0.31, 2), 0.7);
    const wave = (period: number, offset: number) => {
      const u = (t / period + offset) % 1;
      return u < 0.38 ? Math.pow(u / 0.38, 2.4) : Math.pow(1 - (u - 0.38) / 0.62, 1.7);
    };
    const w = Math.max(wave(9.3, 0), 0.72 * wave(13.1, 0.45));
    to(g.surf.gain, (0.09 + 0.36 * w) * hush, 0.2);
    to(g.wash.gain, 0.046 * Math.pow(w, 1.8) * hush, 0.2);
    to(g.rumble.gain, 0.26 + 0.12 * slow(0.11, 5), 0.8);
    to(g.sand.gain, 0.010 * gust * gust * hush, 0.3);

    const inhale = (s.breath - this.lastBreath) / step;
    this.lastBreath = s.breath;
    to(g.breath.gain, clamp(Math.abs(inhale) * 0.42) * (p > 0.96 ? 0.075 : 0.038), 0.09);
    to(g.breath.tone, inhale > 0 ? 880 : 520, 0.25);

    const held = seg(p, 0.0, 0.12) * (1 - 0.86 * seg(p, 0.955, 1));
    to(g.sub.gain, held * lerp(0.16, 0.36, p), 0.12);
    to(g.sub.tone, 90 + 210 * p * p, 0.15);
    g.subOsc.forEach((o, i) => to(o.frequency, [36.71, 73.55, 55.06][i] * (1 + 0.5 * Math.pow(p, 1.6)), 0.12));
    to(g.metal.gain, held * lerp(0.10, 0.20, seg(p, 0.05, 0.7)) + s.tremor * 0.06, 0.1);
    to(g.metal.tone, 500 + 4200 * p * p + 900 * s.tremor, 0.15);
    g.partials.forEach((q, i) => {
      const shimmer = 0.55 + 0.45 * Math.sin(t * (0.9 + i * 0.37 + p * 2.2) + i * 2.4);
      to(q.gain.gain, ([0.5, 0.3, 0.26, 0.17, 0.12, 0.075, 0.045][i] ?? 0) * shimmer * seg(p, i * 0.055, i * 0.055 + 0.2), 0.12);
      to(q.pan.pan, (i % 2 ? 1 : -1) * p * 0.85, 0.3);
      to(q.osc.frequency, 146.83 * q.ratio * (1 + 0.028 * p * p), 0.2);
    });
    const flow = s.fracture * (1 - s.reveal) + 0.16 * clamp(energy * 2);
    to(g.liquid[0].gain, flow * 0.22, 0.15);
    to(g.liquid[1].gain, flow * 0.17, 0.15);
    to(g.liquid[0].tone, 340 + 260 * slow(1.9, 1) + 380 * p, 0.1);
    to(g.liquid[1].tone, 620 + 420 * slow(2.6, 3) + 620 * p, 0.1);
    to(g.air.gain, 0.17 * Math.pow(seg(p, 0.35, 0.95), 1.6) * (1 - s.reveal) * (dp >= 0 ? 1 : 0.5), 0.12);
    to(g.air.tone, 320 + 2300 * p * p, 0.12);
  }

  /** Six bands, 0..1, for the icon. */
  levels() {
    if (!this.g) return this.bands;
    this.g.analyser.getByteFrequencyData(this.bins);
    const edges = [1, 2, 4, 8, 16, 34, 80];
    for (let i = 0; i < 6; i++) {
      let sum = 0;
      for (let k = edges[i]; k < edges[i + 1]; k++) sum += this.bins[k];
      const v = sum / (edges[i + 1] - edges[i]) / 255;
      // drawn from the middle outwards, so the low end sits at the centre
      this.bands[[2, 3, 1, 4, 0, 5][i]] = clamp(v * 1.12);
    }
    return this.bands;
  }

  /** Peak and RMS of what is playing now, in dBFS (development checks only). */
  meter() {
    if (!this.g) return null;
    const d = new Float32Array(this.g.analyser.fftSize);
    this.g.analyser.getFloatTimeDomainData(d);
    let peak = 0;
    let sq = 0;
    for (const v of d) {
      peak = Math.max(peak, Math.abs(v) * VOLUME);
      sq += (v * VOLUME) ** 2;
    }
    const db = (v: number) => Math.round(20 * Math.log10(Math.max(v, 1e-6)) * 10) / 10;
    return { peak: db(peak), rms: db(Math.sqrt(sq / d.length)), state: this.g.ctx.state };
  }
}

export const audio = new AudioManager();
if (import.meta.env.DEV) (window as unknown as { __audio: AudioManager }).__audio = audio;
