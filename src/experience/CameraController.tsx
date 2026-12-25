import { useFrame, useThree } from '@react-three/fiber';
import { type PerspectiveCamera } from 'three';
import { ARTIFACT, CAMERA } from '../core/artifact';
import { computeLayout, type Layout } from '../core/layout';
import { pointer } from '../core/pointer';
import { signals } from '../core/signals';
import { U } from './gl/uniforms';

export const view: { layout: Layout | null; ratio: number } = { layout: null, ratio: 1 };

/**
 * A long lens with a shifted back, the way buildings are photographed: the
 * sculpture sits exactly where the layout wants it and its verticals never lean.
 * Moving the camera therefore changes perspective without losing the framing.
 */
export function CameraController({ camera }: { camera: PerspectiveCamera }) {
  const size = useThree((s) => s.size);
  useFrame(() => {
    let l = view.layout;
    if (!l || l.w !== size.width || l.h !== size.height) l = view.layout = computeLayout(size.width, size.height);
    const s = signals;
    const { distance: D, eye, near: n, far } = CAMERA;

    const panX = -pointer.x * 1.4 + s.driftX * 0.22;
    const panY = -pointer.y * 0.45 + s.driftY * 0.16;
    U.uPan.value.set(panX, panY);
    U.uPush.value = s.push;

    // the sculpture shares the parallax of the sand it stands on
    const zoom = 1 + s.push;
    const focusX = l.w / 2;
    const focusY = l.focusY;
    U.uAnchor.value.set((focusX / l.w - 0.5) * l.plate.spanX + l.plate.centreX, (focusY / l.h - 0.5) * l.plate.spanY + l.plate.centreY);
    const S = l.scale * zoom;
    const cx = focusX + (l.cx - focusX) * zoom + panX * 11.4;
    const by = focusY + (l.baseY - focusY) * zoom + panY * 11.4;
    U.uStand.value.set(cx, by, S);
    U.uView.value.set(l.w, l.h);
    U.uPlateMap.value.set(l.plate.spanX, l.plate.spanY, l.plate.centreX, l.plate.centreY);
    U.uPxM.value = S * view.ratio;
    const image = U.uPlate.value?.image as { width: number } | undefined;
    if (image) U.uLod.value = Math.max(0, Math.log2((image.width * U.uCrop.value * l.plate.spanX) / (l.w * view.ratio)) - 0.35);

    // about three degrees of travel either way around the figure, no more
    const camX = (pointer.x * 0.05 + s.driftX * 0.009) * D;
    const camY = eye - pointer.y * 0.02 * D + s.driftY * 0.02;
    camera.position.set(camX, camY, D);
    camera.rotation.set(0, 0, 0);
    camera.updateMatrixWorld(true);

    const left = -cx / S;
    const right = (l.w - cx) / S;
    const top = by / S - ARTIFACT.baseHeight;
    const bottom = top - l.h / S;
    const k = n / D;
    camera.projectionMatrix.makePerspective((left - camX) * k, (right - camX) * k, (top - camY) * k, (bottom - camY) * k, n, far);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    U.uBounds.value.set(left, right, bottom, top);
  }, -1);
  return null;
}
