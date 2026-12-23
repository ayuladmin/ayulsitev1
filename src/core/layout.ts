import { ARTIFACT } from './artifact';
import { clamp } from './math';

export interface Layout {
  w: number;
  h: number;
  /** pixels per metre at the artifact plane */
  scale: number;
  /** screen x of the artifact's centre line; always the true centre of the viewport */
  cx: number;
  /** screen y of the underside of the base */
  baseY: number;
  portrait: boolean;
  /** how far the open glass may reach from the centre, in metres, before it meets the copy */
  reach: number;
  /** screen y the camera moves towards */
  focusY: number;
  /** maps screen uv → plate uv:  plate = (screen - 0.5) * span + centre  (y down) */
  plate: { spanX: number; spanY: number; centreX: number; centreY: number };
}

export const PLATE_ASPECT = 3312 / 1872;
/** Height of the sea horizon in the landscape, as a fraction from the top. */
export const HORIZON = 0.353;
export const OVERSCAN = 1.045;

/** The same limit, equality included, as the portrait rules in global.css. */
export const isPortrait = (w: number, h: number) => w / h <= 1.05;
/** Phones held upright only ever see the middle of the landscape, so they are sent just that part. */
export const seesMiddleOnly = (w: number, h: number) => w / h < 0.69;

export function computeLayout(w: number, h: number): Layout {
  const portrait = isPortrait(w, h);
  const short = !portrait && h < 480; // phone on its side

  // portrait: below the wordmark, and high enough to leave the copy its own ground
  const header = Math.max(0.108 * h, 78);
  const share = portrait ? Math.min(0.6, 0.715 - header / h) : short ? 0.82 : 0.86;
  const widest = portrait ? 0.78 : 0.4;
  const scale = Math.min((share * h) / ARTIFACT.height, (widest * w) / (ARTIFACT.baseHalfWidth * 2));

  const size = scale * ARTIFACT.height;
  const baseY = portrait ? header + size : short ? 0.875 * h : 0.908 * h - Math.max(0, 0.86 * h - size) * 0.4;

  const A = PLATE_ASPECT;
  const a = w / h;
  const spanX = (a > A ? 1 : a / A) / OVERSCAN;
  const spanY = (a > A ? A / a : 1) / OVERSCAN;
  // keep the dune the sculpture stands on under its base
  const want = portrait ? 0.76 - (baseY / h - 0.5) * spanY : 0.49;
  const centreY = clamp(want, spanY / 2, 1 - spanY / 2);
  // the copy is set in viewport units; see --edge-x and --first-size
  const copy = short ? w * 0.034 + clamp(0.027 * w, 18, 24) * 9.6 : clamp(0.03 * w, 20, 64) + clamp(0.0225 * w, Math.min(25, 0.025 * w), 40) * 10.2;
  const reach = portrait ? clamp((w * 0.5) / scale - 0.03, 0.62, 1.05) : clamp((w / 2 - copy - 0.02 * w) / scale / 1.06, 0.66, 1.25);
  const focusY = baseY - size * 0.24;
  return { w, h, scale, cx: w / 2, baseY, portrait, reach, focusY, plate: { spanX, spanY, centreX: 0.5, centreY } };
}
