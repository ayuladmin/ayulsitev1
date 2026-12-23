import { useEffect, useMemo } from 'react';
import { BufferAttribute, BufferGeometry, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial } from 'three';
import { hash } from '../core/math';
import type { Quality } from '../core/quality';
import { shaders } from './gl/shaders';
import { pick } from './gl/uniforms';

/** Sand in the air, and the fine metal that leaves the body as it wakes. */
export function Dust({ quality }: { quality: Quality }) {
  const { geometry, material } = useMemo(() => {
    const n = quality.air + quality.sparks;
    const seed = new Float32Array(n * 4);
    const kind = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 4; k++) seed[i * 4 + k] = hash(i * 1.61 + k * 17.3);
      kind[i] = i < quality.air ? 0 : 1;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('aSeed', new BufferAttribute(seed, 4));
    g.setAttribute('aKind', new BufferAttribute(kind, 1));
    const m = new ShaderMaterial({
      vertexShader: shaders.dust.vertex,
      fragmentShader: shaders.dust.fragment,
      uniforms: pick('uTime', 'uPxM', 'uP', 'uLight', 'uBounds', 'uLift'),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    return { geometry: g, material: m };
  }, [quality]);
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material]);
  return <points frustumCulled={false} renderOrder={8} geometry={geometry} material={material} />;
}
