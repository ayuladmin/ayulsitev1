import { clamp, damp } from './math';
import type { Layout } from './layout';

/** Where the visitor is, both on screen and on the surface of the sculpture. */
class Pointer {
  /** target, -1..1 from the centre of the viewport */
  tx = 0;
  ty = 0;
  /** damped */
  x = 0;
  y = 0;
  /** metres on the artifact plane */
  ax = 0;
  ay = 1.2;
  /** 0..1 how strongly the visitor is touching the glass right now */
  presence = 0;
  speed = 0;

  private px = 0;
  private py = 0;
  private seen = false;
  private touching = false;

  move(clientX: number, clientY: number, w: number, h: number, touch: boolean) {
    this.px = clientX;
    this.py = clientY;
    this.seen = true;
    this.touching = touch;
    if (!touch) {
      this.tx = clamp((clientX / w) * 2 - 1, -1, 1);
      this.ty = clamp((clientY / h) * 2 - 1, -1, 1);
    }
  }

  leave() {
    this.seen = false;
    if (this.touching) this.touching = false;
    this.tx *= 0.35;
    this.ty *= 0.35;
  }

  update(dt: number, l: Layout) {
    const k = damp(5.5, dt);
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;

    const gx = (this.px - l.cx) / l.scale;
    const gy = (l.baseY - this.py) / l.scale - 0.04;
    const inside = this.seen && Math.abs(gx) < 0.74 && gy > -0.12 && gy < 2.2;
    const f = damp(inside && this.presence < 0.05 ? 60 : 18, dt);
    const ox = this.ax;
    const oy = this.ay;
    if (inside) {
      this.ax += (gx - this.ax) * f;
      this.ay += (gy - this.ay) * f;
    }
    this.speed += (Math.hypot(this.ax - ox, this.ay - oy) / Math.max(dt, 1e-3) - this.speed) * damp(8, dt);
    this.presence += ((inside ? 1 : 0) - this.presence) * damp(inside ? 11 : 3.4, dt);
  }
}

export const pointer = new Pointer();
