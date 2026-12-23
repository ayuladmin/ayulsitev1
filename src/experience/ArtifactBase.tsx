import { useEffect, useMemo } from 'react';
import { ShaderMaterial } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ARTIFACT as A } from '../core/artifact';
import { shaders } from './gl/shaders';
import { pick } from './gl/uniforms';

/** A single slab of brushed silver, with a little of the desert blown against it. */
export function ArtifactBase() {
  const geometry = useMemo(() => {
    const g = new RoundedBoxGeometry(A.baseHalfWidth * 2, A.baseHeight, A.baseHalfDepth * 2, 3, 0.0065);
    g.translate(0, -A.baseHeight / 2, 0);
    return g;
  }, []);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: shaders.base.vertex,
        fragmentShader: shaders.base.fragment,
        uniforms: pick('uEnv', 'uEnvSoft', 'uEnvLift', 'uArtifact', 'uTime', 'uTremor', 'uAwake', 'uBase'),
        alphaToCoverage: true,
      }),
    [],
  );
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material]);
  return <mesh frustumCulled={false} geometry={geometry} material={material} />;
}
