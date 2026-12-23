import { supportsScene } from './quality';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const forced = new URLSearchParams(location.search).has('still');
const capable = forced || supportsScene();

/** Whether this visitor gets the photographs instead of the moving scene. Decided before anything heavy is requested. */
export const prefersStill = () => forced || !capable || calm.matches;

export function onModeChange(fn: () => void) {
  calm.addEventListener('change', fn);
  return () => calm.removeEventListener('change', fn);
}
