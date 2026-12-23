import { useEffect, useRef } from 'react';
import landscapeAwake from '../assets/still-landscape-awake.webp';
import landscapeRest from '../assets/still-landscape-rest.webp';
import portraitAwake from '../assets/still-portrait-awake.webp';
import portraitRest from '../assets/still-portrait-rest.webp';
import squareAwake from '../assets/still-square-awake.webp';
import squareRest from '../assets/still-square-rest.webp';
import { audio } from '../audio/AudioManager';
import { emitFrame } from '../core/frame';
import { smooth } from '../core/math';
import { opening } from '../core/opening';
import { signals, updateSignals } from '../core/signals';

/**
 * The same two moments as photographs, for browsers without WebGL2 and for
 * anyone who asks for less motion. Holding still awakens; nothing moves but light.
 */
export function StillExperience({ onLand }: { onLand: () => void }) {
  const awake = useRef<HTMLPictureElement>(null);
  const rest = useRef<HTMLImageElement>(null);

  useEffect(() => {
    let id = 0;
    let last = performance.now();
    let land = false;
    const img = rest.current!;
    const ready = () => {
      land = true;
      onLand();
    };
    if (img.complete) ready();
    else img.addEventListener('load', ready, { once: true });
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      updateSignals(dt, { land, ready: true, pace: opening.pace });
      awake.current!.style.opacity = smooth(signals.p).toFixed(3);
      audio.update(dt, 0);
      emitFrame(dt);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [onLand]);

  return (
    <div className="still" role="img" aria-label="a silver human figure standing inside layers of frosted glass, in the dunes above the sea">
      <picture>
        <source media="(max-aspect-ratio: 69/100)" srcSet={portraitRest} />
        <source media="(max-aspect-ratio: 105/100)" srcSet={squareRest} />
        <img ref={rest} src={landscapeRest} alt="" />
      </picture>
      <picture ref={awake} style={{ opacity: 0 }}>
        <source media="(max-aspect-ratio: 69/100)" srcSet={portraitAwake} />
        <source media="(max-aspect-ratio: 105/100)" srcSet={squareAwake} />
        <img src={landscapeAwake} alt="" loading="eager" />
      </picture>
    </div>
  );
}
