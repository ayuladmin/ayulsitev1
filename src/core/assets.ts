import crackUrl from '../assets/crack.png';
import figureUrl from '../assets/figure.bin?url';
import figureLightUrl from '../assets/figure-light.webp';
import landscapeL from '../assets/landscape-l.webp';
import landscapeM from '../assets/landscape-m.webp';
import landscapeTall from '../assets/landscape-tall.webp';
import maskUrl from '../assets/mask-landscape.webp';
import { PLATE_ASPECT, seesMiddleOnly } from './layout';

export { crackUrl, figureLightUrl, figureUrl, maskUrl };

/** The landscape at the size this screen can show. */
export function plateUrl(w = innerWidth, h = innerHeight) {
  if (seesMiddleOnly(w, h)) return landscapeTall;
  const rows = Math.max(w / PLATE_ASPECT, h) * Math.min(devicePixelRatio, 2);
  return rows > (Math.min(w, h) < 600 ? 1200 : 960) ? landscapeL : landscapeM;
}

const images = new Map<string, Promise<HTMLImageElement>>();
export function image(url: string) {
  let p = images.get(url);
  if (!p) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    // some browsers refuse to decode ahead of time; a loaded image is just as good
    p = img.decode().then(
      () => img,
      () => new Promise((resolve, reject) => {
        if (img.complete && img.naturalWidth) return resolve(img);
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error(`image: ${url}`));
      }),
    );
    images.set(url, p);
  }
  return p;
}

let figure: Promise<ArrayBuffer> | undefined;
export const figureFile = () =>
  (figure ??= fetch(figureUrl).then((r) => {
    if (!r.ok) throw new Error(`figure.bin: ${r.status}`);
    return r.arrayBuffer();
  }));

/** Requests everything the scene needs before any framework code has run. */
export function requestAssets() {
  [image(plateUrl()), image(maskUrl), image(crackUrl), image(figureLightUrl), figureFile()].forEach((p) => (p as Promise<unknown>).catch(() => undefined));
}
