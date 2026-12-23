import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import type { Camera, Scene } from 'three';
import { AdaptiveScale, type Quality } from '../core/quality';
import { signals } from '../core/signals';
import { view } from './CameraController';
import { RenderRig } from './gl/renderRig';
import type { WarmUp } from './gl/warmUp';

/** Owns the frame: world, blurred copies, glass, grade. */
export function PostProcessing({ world, glass, camera, quality, warmUp }: { world: Scene; glass: Scene; camera: Camera; quality: Quality; warmUp: WarmUp }) {
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const rig = useMemo(() => new RenderRig(gl, quality), [gl, quality]);
  if (import.meta.env.DEV) Object.assign(window, { __rig: rig });
  const adapt = useMemo(() => new AdaptiveScale(), []);

  const fit = () => {
    if (!view.layout) return;
    const budget = Math.sqrt(quality.pixels / (size.width * size.height));
    view.ratio = Math.min(dpr, budget) * adapt.scale;
    rig.resize(size.width, size.height, view.ratio, view.layout.scale);
  };
  useEffect(fit, [rig, size, dpr]);
  useEffect(() => {
    const start = () => void (warmUp.built = true);
    // if a driver never reports back, draw anyway: the shaders then finish as they are used
    const patience = setTimeout(start, 4000);
    void rig.build(world, glass, camera).then(start, start);
    return () => {
      clearTimeout(patience);
      rig.dispose();
    };
  }, [rig, world, glass, camera, warmUp]);

  useFrame((_, delta) => {
    if (!warmUp.built) return;
    if (rig.width === 1 || (signals.intro > 2.6 && adapt.update(delta))) fit();
    rig.render(world, glass, camera);
    warmUp.drawn();
  }, 1);
  return null;
}
