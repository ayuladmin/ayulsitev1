import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BufferGeometry, CylinderGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { loading } from '../core/loading';
import { hash } from '../core/math';
import { signals } from '../core/signals';
import { emptyFigure } from './gl/figureData';
import { shaders } from './gl/shaders';
import { U, pick } from './gl/uniforms';
import type { WarmUp } from './gl/warmUp';

const figure = ['uLo', 'uSpan', 'uLift', 'uPose', 'uTime', 'uNoise', 'uEnv', 'uEnvSoft', 'uEnvLift'] as const;

/** what the body and its threads are made of */
const metal = ['uFigureLight', 'uRestEye', 'uFlow', 'uPulse', 'uP'] as const;

type Shapes = ReturnType<typeof emptyFigure>;
/** Parts that only show later are drawn in advance too, while this says so. */
type Early = () => boolean;

/** The clothed silver figure, already cut into the fragments it will open along. */
function MetallicShell({ shapes, early }: { shapes: Shapes; early: Early }) {
  const [shell, rim] = useMemo(() => {
    const make = (isRim: boolean) =>
      new ShaderMaterial({
        vertexShader: shaders.shell.vertex,
        fragmentShader: shaders.shell.fragment,
        uniforms: { ...pick(...figure, 'uPieces', 'uP', 'uCrack', 'uCrackBox', 'uFracture', 'uTouch', 'uRipple', 'uTremor', 'uArtifact', 'uPxM'), uIsRim: { value: isRim ? 1 : 0 } },
        side: DoubleSide,
        alphaToCoverage: true,
      });
    return [make(false), make(true)];
  }, []);
  const edges = useRef<Mesh>(null);
  useFrame(() => {
    if (edges.current) edges.current.visible = signals.p > 0.4 || early();
  });
  useEffect(() => () => (shell.dispose(), rim.dispose()), [shell, rim]);
  return (
    <>
      <mesh frustumCulled={false} geometry={shapes.shell} material={shell} />
      <mesh ref={edges} visible={false} frustumCulled={false} geometry={shapes.rim} material={rim} />
    </>
  );
}

/** What was underneath: the same person at full strength, liquid at first, then satin silver. */
function LiquidChrome({ shapes, early }: { shapes: Shapes; early: Early }) {
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: shaders.chrome.vertex,
        fragmentShader: shaders.chrome.fragment,
        uniforms: pick(...figure, ...metal, 'uShrink', 'uGrow', 'uReach'),
      }),
    [],
  );
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (mesh.current) mesh.current.visible = signals.p > 0.16 || early();
  });
  useEffect(() => () => material.dispose(), [material]);
  return <mesh ref={mesh} visible={false} frustumCulled={false} geometry={shapes.body} material={material} />;
}

/** Threads of liquid metal between the body and the fragments leaving it. */
function FractureSystem({ shapes, early }: { shapes: Shapes; early: Early }) {
  const geometry = useMemo(() => {
    const tube = new CylinderGeometry(1, 1, 1, 7, 18, true);
    tube.translate(0, 0.5, 0);
    const g = new InstancedBufferGeometry();
    g.index = tube.index;
    g.setAttribute('position', tube.getAttribute('position'));
    const per = 4;
    const a = new Float32Array(shapes.floating.length * per * 4);
    shapes.floating.forEach((id, i) => {
      for (let k = 0; k < per; k++) {
        const o = (i * per + k) * 4;
        a[o] = id;
        a[o + 1] = (k / per) * Math.PI * 2 + hash(id + k * 3.1) * 1.4;
        a[o + 2] = 0.3 + 0.55 * hash(id * 1.3 + k);
        a[o + 3] = hash(id * 2.7 + k * 5.3);
      }
    });
    g.setAttribute('aStrand', new InstancedBufferAttribute(a, 4));
    g.instanceCount = shapes.floating.length * per;
    return g as BufferGeometry;
  }, [shapes]);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: shaders.strand.vertex,
        fragmentShader: shaders.chrome.fragment,
        uniforms: pick(...figure, ...metal, 'uPieces'),
      }),
    [],
  );
  const mesh = useRef<Mesh>(null);
  useFrame(() => {
    if (mesh.current) mesh.current.visible = (signals.p > 0.4 && signals.p < 0.985) || early();
  });
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => material.dispose(), [material]);
  return <mesh ref={mesh} visible={false} frustumCulled={false} geometry={geometry} material={material} />;
}

export function HumanFigure({ onReady, warmUp }: { onReady: () => void; warmUp: WarmUp }) {
  const gl = useThree((s) => s.gl);
  const [shapes, setShapes] = useState<Shapes>(emptyFigure);
  // the model's own first frames: everything goes to the graphics card at once, not piece by piece later
  const arriving = useRef(0);
  const early = useMemo(() => () => warmUp.everything || arriving.current > 0, [warmUp]);

  useEffect(() => {
    let alive = true;
    void Promise.all([loading.figure(), loading.crack(), loading.figureLight()]).then(([data, crack, light]) => {
      if (!alive) return;
      const { lo, hi, crack: c } = data.meta;
      U.uLo.value.set(...lo);
      U.uSpan.value.set(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
      U.uCrackBox.value.set(c.x0, c.x1, c.y0, c.y1);
      U.uReach.value = data.meta.reach;
      U.uPieces.value = data.pieces;
      U.uCrack.value = crack;
      U.uFigureLight.value = light;
      gl.initTexture(crack);
      gl.initTexture(light);
      gl.initTexture(data.pieces);
      arriving.current = 2;
      setShapes(data);
    });
    return () => {
      alive = false;
    };
  }, [gl]);
  useFrame(() => {
    if (warmUp.built && arriving.current > 0 && --arriving.current === 0) onReady();
  }, 2);

  return (
    <>
      <LiquidChrome shapes={shapes} early={early} />
      <MetallicShell shapes={shapes} early={early} />
      <FractureSystem shapes={shapes} early={early} />
    </>
  );
}
