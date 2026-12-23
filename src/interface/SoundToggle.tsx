import { useEffect, useRef, useState } from 'react';
import { audio } from '../audio/AudioManager';
import { onFrame } from '../core/frame';
import { damp } from '../core/math';

const REST = [0.26, 0.6, 0.92, 0.46, 0.74, 0.34];

export function SoundToggle() {
  const [on, setOn] = useState(false);
  const bars = useRef<(SVGRectElement | null)[]>([]);
  const live = useRef(false);

  useEffect(() => {
    const h = REST.slice();
    let t = 0;
    return onFrame((dt) => {
      t += dt;
      const k = damp(live.current ? 14 : 5, dt);
      const levels = live.current ? audio.levels() : null;
      for (let i = 0; i < REST.length; i++) {
        const target = levels ? 0.16 + 0.84 * Math.min(1, levels[i]) : REST[i] * (0.93 + 0.07 * Math.sin(t * 1.1 + i * 1.7));
        h[i] += (target - h[i]) * k;
        const b = bars.current[i];
        if (b) b.style.transform = `scaleY(${h[i].toFixed(3)})`;
      }
    });
  }, []);

  const toggle = async () => {
    const next = !on;
    setOn(next);
    live.current = next;
    const ok = await audio.set(next);
    if (next && !ok) {
      live.current = false;
      setOn(false);
    }
  };

  return (
    <button type="button" className="sound rise" style={{ '--at': '2.5s' } as React.CSSProperties} onClick={toggle} aria-pressed={on} aria-label={on ? 'turn sound off' : 'turn sound on'}>
      <svg viewBox="0 0 30 24" aria-hidden="true">
        {REST.map((h, i) => (
          <rect key={i} ref={(el) => void (bars.current[i] = el)} x={1 + i * 5.2} y="0" width="1.9" height="24" rx="0.95" style={{ transform: `scaleY(${h})` }} />
        ))}
      </svg>
      <span className="sound-label" aria-hidden="true">sound {on ? 'on' : 'off'}</span>
    </button>
  );
}
