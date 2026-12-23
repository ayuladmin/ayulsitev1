import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo } from 'react';
import { CustomBlending, DoubleSide, InstancedBufferGeometry, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial } from 'three';
import { ARTIFACT } from '../core/artifact';
import type { Quality } from '../core/quality';
import { signals } from '../core/signals';
import { GlassMotion } from './gl/glassMotion';
import { shaders } from './gl/shaders';
import { U, pick } from './gl/uniforms';

export const glassEnergy = { value: 0 };

/** Eighty-four separate sheets of glass, drawn as one instanced mesh. */
export function GlassLayers({ quality, reach }: { quality: Quality; reach: number }) {
  const motion = useMemo(() => new GlassMotion(reach), [reach]);
  const { geometry, material } = useMemo(() => {
    const strip = new PlaneGeometry(2, 1, 28, 1);
    strip.translate(0, 0.5, 0);
    const g = new InstancedBufferGeometry();
    g.index = strip.index;
    g.setAttribute('position', strip.getAttribute('position'));
    g.setAttribute('aState', motion.state);
    g.setAttribute('aLook', motion.look);
    g.setAttribute('aLayer', motion.layer);
    g.instanceCount = ARTIFACT.layers;
    const m = new ShaderMaterial({
      vertexShader: shaders.glass.vertex,
      fragmentShader: shaders.glass.fragment,
      defines: quality.tier === 'high' ? {} : { LOW: 1 },
      uniforms: pick(
        'uSpacing', 'uBottom', 'uPxM', 'uSheet', 'uTouch', 'uScene', 'uBlur1', 'uBlur2', 'uBlur3', 'uBlur4', 'uField', 'uTexel',
        'uTime', 'uLayers', 'uArtifact', 'uSweep', 'uTremor', 'uP', 'uContact',
      ),
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: DoubleSide,
      blending: CustomBlending,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    return { geometry: g, material: m };
  }, [motion, quality]);

  useFrame(() => {
    U.uField.value = motion.field;
    motion.update(signals.dt);
    glassEnergy.value = motion.energy;
  }, -1);
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material]);
  useEffect(() => () => motion.dispose(), [motion]);
  return <mesh frustumCulled={false} renderOrder={1} geometry={geometry} material={material} />;
}
