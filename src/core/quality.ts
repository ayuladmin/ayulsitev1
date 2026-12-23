export interface Quality {
  tier: 'high' | 'medium' | 'low';
  /** most pixels the 3D scene may render per frame */
  pixels: number;
  samples: number;
  air: number;
  sparks: number;
}

const tiers: Record<Quality['tier'], Quality> = {
  high: { tier: 'high', pixels: 3.4e6, samples: 4, air: 240, sparks: 420 },
  medium: { tier: 'medium', pixels: 1.5e6, samples: 4, air: 90, sparks: 200 },
  low: { tier: 'low', pixels: 0.85e6, samples: 2, air: 50, sparks: 110 },
};

export function detectQuality(): Quality {
  const forced = new URLSearchParams(location.search).get('quality') as Quality['tier'] | null;
  if (forced && tiers[forced]) return { ...tiers[forced] };
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = Math.min(screen.width, screen.height) < 900 && matchMedia('(pointer: coarse)').matches;
  const weak = (nav.deviceMemory ?? 8) <= 3 || (navigator.hardwareConcurrency ?? 8) <= 4;
  return { ...tiers[small ? (weak ? 'low' : 'medium') : weak ? 'medium' : 'high'] };
}

/** WebGL2 with float render targets, on real hardware. Anything less gets the stills. */
export function supportsScene(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    if (!gl) return false;
    const ok = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return ok;
  } catch {
    return false;
  }
}

/**
 * Lowers the internal resolution if the device cannot keep up, and checks that it helped.
 * Low power mode holds every page at 30 frames a second however light it is; fewer pixels
 * would only blur the picture there, so a step that changes nothing is taken back.
 */
export class AdaptiveScale {
  scale = 1;
  private limit = 1 / 43;
  private trial: 'none' | 'down' | 'up' = 'none';
  private from = 1;
  private slow = 0;
  private sum = 0;
  private frames = 0;
  private settle = 50;

  /** Returns true when the scale has changed. */
  update(dt: number): boolean {
    if (dt > 0.25) return false; // tab switch, not load
    if (this.settle > 0) {
      this.settle--;
      return false;
    }
    this.sum += dt;
    if (++this.frames < 40) return false;
    const mean = this.sum / this.frames;
    this.sum = this.frames = 0;

    const { trial, from } = this;
    this.trial = 'none';
    if (trial === 'down') {
      if (mean > this.slow * 0.9) {
        this.limit = Math.max(this.limit, mean * 1.3);
        return this.move(from);
      }
      if (mean < this.limit) return this.move(this.scale * 1.18, 'up'); // it helped; perhaps half the step is enough
    }
    if (trial === 'up') return mean > this.limit && this.move(from);
    // a step this size halves the work, so it always shows up in whole screen refreshes
    if (mean > this.limit && this.scale > 0.5) {
      this.slow = mean;
      return this.move(Math.max(0.5, this.scale * 0.72), 'down');
    }
    return false;
  }

  private move(scale: number, trial: 'none' | 'down' | 'up' = 'none') {
    this.from = this.scale;
    this.scale = scale;
    this.trial = trial;
    this.settle = 24;
    return true;
  }
}
