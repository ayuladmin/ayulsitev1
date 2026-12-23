import { useThree } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { NoBlending, ShaderMaterial } from 'three';
import { image, plateUrl } from '../core/assets';
import { seesMiddleOnly } from '../core/layout';
import { loading } from '../core/loading';
import { buildProbe, probeMaterial } from './gl/environmentProbe';
import { triangle } from './gl/fullscreen';
import { shaders } from './gl/shaders';
import { U, pick } from './gl/uniforms';
import type { WarmUp } from './gl/warmUp';

/** Terrain, ocean and atmosphere: one photographic plate given depth, water, wind and weather. */
export function Environment({ onReady, warmUp }: { onReady: () => void; warmUp: WarmUp }) {
  const gl = useThree((s) => s.gl);
  const middleOnly = useThree((s) => seesMiddleOnly(s.size.width, s.size.height));
  const probe = useMemo(probeMaterial, []);

  useEffect(() => {
    let alive = true;
    let release: (() => void) | undefined;
    let turn: ReturnType<typeof setTimeout> | undefined;
    void Promise.all([loading.plate(middleOnly), warmUp.done]).then(([plate]) => {
      if (!alive) return;
      gl.initTexture(plate.colour);
      gl.initTexture(plate.mask);
      U.uPlate.value = plate.colour;
      U.uMask.value = plate.mask;
      U.uCrop.value = plate.crop;
      release = buildProbe(gl, probe, plate.colour);
      onReady();
      // a phone may be turned on its side: have the rest of the landscape waiting
      if (middleOnly) turn = setTimeout(() => void image(plateUrl(innerHeight, innerWidth)).catch(() => undefined), 6000);
    });
    return () => {
      alive = false;
      clearTimeout(turn);
      release?.();
    };
  }, [gl, probe, middleOnly, onReady, warmUp]);

  const geometry = useMemo(triangle, []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: shaders.fullscreen,
        fragmentShader: shaders.landscape,
        uniforms: pick('uPlate', 'uCrop', 'uMask', 'uView', 'uPlateMap', 'uStand', 'uPan', 'uPush', 'uAnchor', 'uTime', 'uLight', 'uFocus', 'uLod', 'uHorizon', 'uArtifact', 'uWarmth'),
        depthTest: false,
        depthWrite: false,
        blending: NoBlending,
      }),
    [],
  );
  useEffect(() => () => (geometry.dispose(), material.dispose(), probe.dispose()), [geometry, material, probe]);

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-10} geometry={geometry} material={material} />
      {/* never drawn: being here has the reflection shader built along with the others */}
      <mesh visible={false} geometry={geometry} material={probe} />
    </>
  );
}
