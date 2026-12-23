import '@fontsource-variable/inter-tight/wght.css';
import './styles/global.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { requestAssets } from './core/assets';
import { awakening } from './core/awakening';
import { prefersStill } from './core/mode';
import { opening } from './core/opening';

const params = new URLSearchParams(location.search);
if (!prefersStill()) {
  requestAssets();
  void import('./experience/Experience');
}
// ?p=0.4 holds the awakening at an exact moment, for stills and visual checks
if (params.has('p')) awakening.freeze(Number(params.get('p')));
document.documentElement.style.setProperty('--pace', String(1 / opening.pace));

createRoot(document.getElementById('root')!).render(<App />);
