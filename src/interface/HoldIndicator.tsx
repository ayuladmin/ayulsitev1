import { useEffect, useRef } from 'react';
import { awakening } from '../core/awakening';
import { onFrame } from '../core/frame';
import { signals } from '../core/signals';

const R = 13;
const TURN = 2 * Math.PI * R;

/** The circle is the progress of the awakening, and also a real button for keys and screen readers. */
export function HoldIndicator({ awake }: { awake: boolean }) {
  const button = useRef<HTMLButtonElement>(null);
  const ring = useRef<SVGCircleElement>(null);
  const core = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const el = button.current!;
    let pointerId = -1;
    let last = -1;

    const down = (e: PointerEvent) => {
      if (e.button !== 0 || pointerId !== -1) return;
      pointerId = e.pointerId;
      try {
        el.setPointerCapture(pointerId);
      } catch {
        /* the pointer may already be gone */
      }
      awakening.press();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pointerId) return;
      pointerId = -1;
      awakening.release();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return awakening.reset();
      if ((e.key !== ' ' && e.key !== 'Enter') || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t !== el && t.closest?.('button, a, input')) return; // other controls keep their own keys
      e.preventDefault();
      if (e.type === 'keydown') {
        if (!e.repeat) awakening.press();
      } else awakening.release();
    };
    const stop = (e: Event) => e.preventDefault();
    // the window or tab went away mid-hold, and the lift may never be reported
    const lost = () => {
      pointerId = -1;
      awakening.release(performance.now() + 1000);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', stop);
    addEventListener('keydown', key);
    addEventListener('keyup', key);
    addEventListener('blur', lost);
    document.addEventListener('visibilitychange', lost);
    const off = onFrame(() => {
      const p = signals.p;
      if (p === last) return;
      last = p;
      ring.current!.style.strokeDashoffset = `${TURN * (1 - p)}`;
      core.current!.style.opacity = `${Math.max(0, p - 0.92) * 12}`;
      el.style.setProperty('--p', p.toFixed(4));
    });
    return () => {
      off();
      removeEventListener('keydown', key);
      removeEventListener('keyup', key);
      removeEventListener('blur', lost);
      document.removeEventListener('visibilitychange', lost);
    };
  }, []);

  return (
    <button ref={button} type="button" className="hold rise" style={{ '--at': '2.35s' } as React.CSSProperties} aria-label="hold to awaken" aria-pressed={awake} aria-describedby="hold-help">
      <svg viewBox="0 0 32 32" aria-hidden="true">
        <g className="hold-call"><circle cx="16" cy="16" r={R} /></g>
        <circle cx="16" cy="16" r={R} className="hold-track" />
        <circle ref={ring} cx="16" cy="16" r={R} className="hold-ring" strokeDasharray={TURN} strokeDashoffset={TURN} transform="rotate(-90 16 16)" />
        <circle ref={core} cx="16" cy="16" r="3.2" className="hold-core" opacity="0" />
      </svg>
      <span>hold to awaken</span>
      <span id="hold-help" className="visually-hidden">press and hold, or press once, to awaken the figure. escape returns it to rest.</span>
    </button>
  );
}
