import { useEffect, useMemo } from 'react';
import { CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from 'three';
import { ARTIFACT as A } from '../core/artifact';
import { shaders } from './gl/shaders';
import { pick } from './gl/uniforms';

/** Two of the four polished rods: `front` pair stands before the glass, the other behind it. */
export function StructuralRods({ front }: { front: boolean }) {
  const { geometry, material } = useMemo(() => {
    const quad = new PlaneGeometry(2, 2);
    const g = new InstancedBufferGeometry();
    g.index = quad.index;
    g.setAttribute('position', quad.getAttribute('position'));
    const items: number[] = [];
    const sizes: number[] = [];
    const z = front ? A.rodZ : -A.rodZ;
    const top = front ? A.rodTop : A.glassTop - 0.01;
    for (const s of [-1, 1]) {
      items.push(s * A.rodX, top / 2, z, 0);
      sizes.push(A.rodRadius, top / 2);
      items.push(s * A.rodX, 0.006, z, 2);
      sizes.push(A.rodRadius * 1.9, 0.006);
      if (!front) continue; // the rear pair ends just under the top edge of the glass
      items.push(s * A.rodX, A.rodTop - 0.004, z, 2);
      sizes.push(A.rodRadius * 1.45, 0.004);
      items.push(s * A.rodX, A.rodTop + A.finialRadius * 0.86, z, 1);
      sizes.push(A.finialRadius, A.finialRadius);
    }
    g.setAttribute('aItem', new InstancedBufferAttribute(new Float32Array(items), 4));
    g.setAttribute('aSize', new InstancedBufferAttribute(new Float32Array(sizes), 2));
    g.instanceCount = sizes.length / 2;
    const m = new ShaderMaterial({
      vertexShader: shaders.hardware.vertex,
      fragmentShader: shaders.hardware.fragment,
      uniforms: pick('uPxM', 'uArtifact', 'uTime', 'uTremor', 'uSweep', 'uEnv', 'uEnvSoft', 'uEnvLift'),
      transparent: true,
      depthWrite: false,
      depthTest: !front,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    return { geometry: g, material: m };
  }, [front]);
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material]);
  return <mesh frustumCulled={false} renderOrder={front ? 5 : -5} geometry={geometry} material={material} />;
}
