export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => t * t * (3 - 2 * t);
/** Eased 0→1 position of `v` inside the window [a, b]. */
export const seg = (v: number, a: number, b: number) => smooth(clamp((v - a) / (b - a)));
/** Frame-rate independent damping factor. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
export const gauss = (x: number, s: number) => Math.exp(-(x * x) / (s * s));
/** Small deterministic hash, so every visit builds the same sculpture. */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
