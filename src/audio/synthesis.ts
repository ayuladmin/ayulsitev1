/** Raw material for the soundscape. Nothing is downloaded; every sound is made here. */

export type NoiseColour = 'white' | 'pink' | 'brown';

/** Stereo noise that loops without a seam. */
export function noiseBuffer(ctx: BaseAudioContext, colour: NoiseColour, seconds = 7) {
  const rate = ctx.sampleRate;
  const n = Math.floor(rate * seconds);
  const lap = Math.floor(rate * 0.8);
  const buffer = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const raw = new Float32Array(n + lap);
    let b0 = 0, b1 = 0, b2 = 0, low = 0;
    for (let i = 0; i < raw.length; i++) {
      const w = Math.random() * 2 - 1;
      if (colour === 'white') raw[i] = w * 0.5;
      else if (colour === 'pink') {
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.963 * b1 + w * 0.2965164;
        b2 = 0.57 * b2 + w * 1.0526913;
        raw[i] = (b0 + b1 + b2 + w * 0.1848) * 0.16;
      } else {
        low = (low + 0.02 * w) / 1.02;
        raw[i] = low * 3.2;
      }
    }
    const out = buffer.getChannelData(ch);
    for (let i = 0; i < n; i++) out[i] = raw[i];
    for (let i = 0; i < lap; i++) {
      const k = i / lap;
      out[i] = raw[i] * Math.sqrt(k) + raw[n + i] * Math.sqrt(1 - k);
    }
  }
  return buffer;
}

/** A wide, open space with a dark tail: more valley than hall. */
export function spaceImpulse(ctx: BaseAudioContext, seconds = 3.6) {
  const rate = ctx.sampleRate;
  const n = Math.floor(rate * seconds);
  const buffer = ctx.createBuffer(2, n, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const open = 0.62 * Math.pow(1 - t, 2.2) + 0.03; // the tail closes as it fades
      lp += (Math.random() * 2 - 1 - lp) * open;
      d[i] = lp * Math.pow(1 - t, 2.9) * Math.min(1, i / (rate * 0.012));
    }
  }
  return buffer;
}
