import { Texture, Vector2, Vector3, Vector4 } from 'three';
import { ARTIFACT, CAMERA } from '../../core/artifact';
import { HORIZON } from '../../core/layout';

const n = (v = 0) => ({ value: v });
const tex = () => ({ value: null as Texture | null });

/**
 * One set of uniform objects, shared by reference between every material.
 * Updating a value here updates it everywhere, with no React involved.
 */
export const U = {
  uTime: n(),
  uP: n(),
  uLight: n(),
  uArtifact: n(),
  uSweep: n(-1),
  uTremor: n(),
  uPxM: n(400),
  uTouch: { value: new Vector3(0, 1.2, 0) },
  uContact: { value: new Vector4(0, 1.2, 99, 0) },

  // landscape
  uPlate: tex(),
  uCrop: n(1),
  uMask: tex(),
  uView: { value: new Vector2(1, 1) },
  uPlateMap: { value: new Vector4(1, 1, 0.5, 0.5) },
  uStand: { value: new Vector3() },
  uPan: { value: new Vector2() },
  uPush: n(),
  uAnchor: { value: new Vector2(0.5, 0.7) },
  uFocus: n(),
  uLod: n(),
  uHorizon: n(HORIZON),
  uWarmth: n(),

  // metal
  uEnv: tex(),
  uEnvSoft: tex(),
  uEnvLift: n(1),
  uNoise: tex(),
  uCrack: tex(),
  uCrackBox: { value: new Vector4() },
  uPieces: tex(),
  uFigureLight: tex(),
  uLo: { value: new Vector3() },
  uSpan: { value: new Vector3(1, 1, 1) },
  uLift: n(ARTIFACT.figureLift),
  uPose: { value: new Vector4() },
  uFracture: { value: new Vector4(0, 1, -1, 0) },
  uRipple: n(-1),
  uFlow: n(),
  uPulse: n(),
  uAwake: n(),
  uShrink: n(0.004),
  uGrow: n(),
  uReach: n(),
  uRestEye: { value: new Vector3(0, CAMERA.eye, CAMERA.distance) },

  // glass
  uField: tex(),
  uLayers: n(ARTIFACT.layers),
  uSpacing: n((ARTIFACT.glassTop - ARTIFACT.glassBottom) / ARTIFACT.layers),
  uBottom: n(ARTIFACT.glassBottom),
  uSheet: { value: new Vector4(ARTIFACT.glassHalfWidth, ARTIFACT.edgeHalfWidth, ARTIFACT.frontZ, 0.085) },
  uTexel: { value: new Vector2(1, 1) },
  uScene: tex(),
  uBlur1: tex(),
  uBlur2: tex(),
  uBlur3: tex(),
  uBlur4: tex(),

  uBase: { value: new Vector3(ARTIFACT.baseHalfWidth, ARTIFACT.baseHeight, ARTIFACT.baseHalfDepth) },
  uBounds: { value: new Vector4(-2, 2, -0.3, 2.3) },
};

type Key = keyof typeof U;
export const pick = <K extends Key>(...keys: K[]) => Object.fromEntries(keys.map((k) => [k, U[k]])) as Pick<typeof U, K>;
