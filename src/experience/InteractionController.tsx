import { useEffect, useRef } from 'react';
import { ARTIFACT } from '../core/artifact';
import { awakening } from '../core/awakening';
import { computeLayout } from '../core/layout';
import { pointer } from '../core/pointer';

const STILL_MS = 240;
const STILL_PX = 11;

/**
 * Invisible surface over the sculpture.
 *  mouse   press and hold; a click plays the whole reveal
 *  touch   resting a finger awakens, moving it explores, a tap plays the reveal
 * Pinch zoom stays with the browser throughout.
 */
export function InteractionController() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current!;
    const place = () => {
      const l = computeLayout(innerWidth, el.parentElement!.clientHeight || innerHeight);
      const w = (ARTIFACT.baseHalfWidth * 2 + 0.08) * l.scale;
      const h = ARTIFACT.height * l.scale;
      Object.assign(el.style, { left: `${l.cx - w / 2}px`, top: `${l.baseY - h}px`, width: `${w}px`, height: `${h}px` });
      // in portrait the copy is set in the ground left below the base
      el.parentElement!.style.setProperty('--base-y', `${l.baseY.toFixed(1)}px`);
    };
    place();

    let id = -1;
    let x0 = 0;
    let y0 = 0;
    let timer = 0;
    let holding = false;
    let exploring = false;

    const track = (e: PointerEvent) => pointer.move(e.clientX, e.clientY, innerWidth, innerHeight, e.pointerType === 'touch');
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && e.pointerId !== id) return;
      track(e);
      if (e.pointerId === id && e.pointerType === 'touch' && !holding && Math.hypot(e.clientX - x0, e.clientY - y0) > STILL_PX) {
        exploring = true;
        clearTimeout(timer);
      }
    };
    const down = (e: PointerEvent) => {
      if (id !== -1) return finish(false); // a second finger means zoom, not touch
      if (e.button !== 0) return;
      id = e.pointerId;
      x0 = e.clientX;
      y0 = e.clientY;
      exploring = false;
      track(e);
      try {
        el.setPointerCapture(id);
      } catch {
        /* the pointer may already be gone */
      }
      if (e.pointerType === 'touch') {
        timer = window.setTimeout(() => {
          holding = true;
          awakening.press(performance.now() - 1000);
          navigator.vibrate?.(8);
        }, STILL_MS);
      } else {
        holding = true;
        awakening.press();
      }
    };
    const finish = (tapAllowed: boolean) => {
      clearTimeout(timer);
      if (holding) awakening.release();
      else if (tapAllowed && !exploring && id !== -1) {
        awakening.press();
        awakening.release();
      }
      holding = false;
      id = -1;
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      finish(e.type === 'pointerup');
      if (e.pointerType === 'touch') pointer.leave();
    };
    const leave = () => pointer.leave();
    const stop = (e: Event) => e.preventDefault();
    const blur = () => finish(false);

    el.addEventListener('pointerdown', down);
    addEventListener('pointermove', move, { passive: true });
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', stop);
    el.addEventListener('dragstart', stop);
    document.documentElement.addEventListener('pointerleave', leave);
    addEventListener('blur', blur);
    document.addEventListener('visibilitychange', blur);
    addEventListener('resize', place);
    const watch = new ResizeObserver(place);
    watch.observe(el.parentElement!);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
      removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', blur);
      removeEventListener('resize', place);
    };
  }, []);

  return <div ref={ref} className="surface" aria-hidden="true" />;
}
