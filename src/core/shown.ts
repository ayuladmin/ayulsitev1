import { useSyncExternalStore } from 'react';

const subscribe = (fn: () => void) => {
  document.addEventListener('visibilitychange', fn);
  return () => document.removeEventListener('visibilitychange', fn);
};

/** False while the tab is in the background, when nothing should be drawn. */
export const useShown = () => useSyncExternalStore(subscribe, () => !document.hidden);
