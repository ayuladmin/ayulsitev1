import { clamp, damp } from './math';

/**
 * The one number everything answers to: `p`, 0 (dormant) → 1 (awake).
 * Its velocity is eased rather than switched, so pressing and releasing at any
 * moment bends the motion instead of restarting it.
 */
export type Stage = 'dormant' | 'holding' | 'awake' | 'returning';

const HOLD_SECONDS = 4;
const RETURN_SECONDS = 2.6;
const LINGER_SECONDS = 4.4;
const TAP_MS = 260;

class Awakening {
  p = 0;
  velocity = 0;
  stage: Stage = 'dormant';
  /** seconds since the last press; drives the contact ripple */
  sinceContact = 99;
  /** seconds since the last completed reveal */
  sinceReveal = 99;

  private pressed = false;
  private auto = false;
  private pressedAt = 0;
  private linger = 0;
  private frozen: number | null = null;
  private listeners = new Set<(s: Stage) => void>();

  subscribe(fn: (s: Stage) => void) {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  }

  get engaged() {
    return this.pressed || this.auto;
  }

  press(now = performance.now()) {
    if (this.pressed) return;
    this.pressed = true;
    this.pressedAt = now;
    this.sinceContact = 0;
    this.linger = 0;
  }

  /** A quick tap plays the whole reveal; a second tap lets it go again. */
  release(now = performance.now()) {
    if (!this.pressed) return;
    this.pressed = false;
    const tap = now - this.pressedAt < TAP_MS;
    if (tap) {
      if (this.stage === 'awake') this.reset();
      else this.auto = !this.auto;
    } else this.auto = false;
  }

  /** Pointer turned out to be exploring, not holding. */
  cancel() {
    this.pressed = false;
  }

  reset() {
    this.pressed = false;
    this.auto = false;
    this.linger = 0;
    if (this.p > 0) this.set('returning');
  }

  /** Hold the scene at an exact moment (used for stills and visual tests). */
  freeze(p: number | null) {
    this.frozen = p;
  }

  update(dt: number) {
    this.sinceContact += dt;
    this.sinceReveal += dt;
    if (this.frozen !== null) {
      this.p = this.frozen;
      this.velocity = 0;
      this.set(this.frozen >= 0.97 ? 'awake' : this.frozen > 0 ? 'holding' : 'dormant');
      return;
    }

    let target = 0;
    if (this.engaged) target = this.p < 1 ? 1 / HOLD_SECONDS : 0;
    else if (this.stage === 'awake' && this.linger < LINGER_SECONDS) this.linger += dt;
    else if (this.p > 0) target = -1 / RETURN_SECONDS;

    this.velocity += (target - this.velocity) * damp(target < 0 ? 5 : 9, dt);
    this.p = clamp(this.p + this.velocity * dt);

    if (this.p >= 1 && this.stage !== 'awake') {
      this.velocity = 0;
      this.auto = false;
      this.linger = 0;
      this.sinceReveal = 0;
      this.set('awake');
    } else if (this.p <= 0) {
      this.velocity = Math.max(0, this.velocity);
      if (!this.engaged) this.set('dormant');
    } else if (this.engaged && this.stage !== 'awake') this.set('holding');
    else if (target < 0 && (this.stage !== 'awake' || this.p < 0.95)) this.set('returning');
    if (this.engaged && this.stage === 'returning') this.set('holding');
  }

  private set(s: Stage) {
    if (s === this.stage) return;
    this.stage = s;
    this.listeners.forEach((l) => l(s));
  }
}

export const awakening = new Awakening();
