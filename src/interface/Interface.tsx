import { useEffect, useState } from 'react';
import { onFrame } from '../core/frame';
import { signals } from '../core/signals';
import { BrandStatement } from './BrandStatement';
import { ComingSoon } from './ComingSoon';
import { HoldIndicator } from './HoldIndicator';
import { SoundToggle } from './SoundToggle';
import { Wordmark } from './Wordmark';

export function Interface() {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    let now = false;
    return onFrame(() => {
      const next = now ? signals.p > 0.86 : signals.p > 0.955;
      if (next === now) return;
      now = next;
      document.documentElement.dataset.state = next ? 'awake' : 'dormant';
      setAwake(next);
    });
  }, []);

  return (
    <div className="interface">
      <Wordmark />
      <ComingSoon />
      <BrandStatement awake={awake} />
      <HoldIndicator awake={awake} />
      <SoundToggle />
    </div>
  );
}
