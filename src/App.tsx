import { Suspense, lazy, useCallback, useEffect, useState } from 'react';
import { InteractionController } from './experience/InteractionController';
import { StillExperience } from './experience/StillExperience';
import { Interface } from './interface/Interface';
import { onModeChange, prefersStill } from './core/mode';
import { detectQuality } from './core/quality';

const Experience = lazy(() => import('./experience/Experience').then((m) => ({ default: m.Experience })));

const quality = detectQuality();

export function App() {
  const [still, setStill] = useState(prefersStill);
  const [open, setOpen] = useState(false);
  const [landed, setLanded] = useState(false);
  const land = useCallback(() => {
    setLanded(true);
    setOpen(true);
  }, []);
  const lost = useCallback(() => setStill(true), []);

  useEffect(() => {
    const off = onModeChange(() => setStill(prefersStill()));
    // words never wait for pictures: if loading is slow, they come first
    const patience = setTimeout(() => setOpen(true), 2600);
    return () => {
      off();
      clearTimeout(patience);
    };
  }, []);

  return (
    <main className={`site${landed ? ' has-land' : ''}${open ? ' is-open' : ''}`}>
      {still ? (
        <StillExperience onLand={land} />
      ) : (
        <Suspense fallback={null}>
          <Experience quality={quality} onLand={land} onLost={lost} />
        </Suspense>
      )}
      <InteractionController />
      <Interface />
    </main>
  );
}
