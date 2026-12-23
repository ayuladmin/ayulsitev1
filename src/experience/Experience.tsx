import { Canvas, createPortal, useThree } from '@react-three/fiber';
import { useCallback, useMemo, useRef } from 'react';
import { PerspectiveCamera, Scene } from 'three';
import { computeLayout } from '../core/layout';
import type { Quality } from '../core/quality';
import { useShown } from '../core/shown';
import { CameraController } from './CameraController';
import { Director } from './Director';
import { Dust } from './Dust';
import { Environment } from './Environment';
import { createNoiseVolume } from './gl/noiseVolume';
import { U } from './gl/uniforms';
import { WarmUp } from './gl/warmUp';
import { ArtifactGlass, ArtifactInside } from './HumanArtifact';
import { PostProcessing } from './PostProcessing';

/** Development only: ?reach=0.7 sets how far the glass opens, for photographing the stills. */
const forcedReach = import.meta.env.DEV ? Number(new URLSearchParams(location.search).get('reach')) : 0;

function Stage({ quality, onLand }: { quality: Quality; onLand: () => void }) {
  const [world, glass, camera, warmUp] = useMemo(() => {
    U.uNoise.value ??= createNoiseVolume();
    return [new Scene(), new Scene(), new PerspectiveCamera(), new WarmUp()] as const;
  }, []);
  const progress = useRef({ land: false, ready: false }).current;
  const landed = useCallback(() => {
    if (!progress.land) onLand();
    progress.land = true;
  }, [progress, onLand]);
  const onFigure = useCallback(() => void (progress.ready = true), [progress]);
  const size = useThree((s) => s.size);
  const reach = useMemo(() => forcedReach || Math.round(computeLayout(size.width, size.height).reach * 20) / 20, [size]);

  return (
    <>
      <Director progress={progress} />
      <CameraController camera={camera} />
      {createPortal(
        <>
          <Environment onReady={landed} warmUp={warmUp} />
          <ArtifactInside onReady={onFigure} warmUp={warmUp} />
        </>,
        world,
      )}
      {createPortal(
        <>
          <ArtifactGlass quality={quality} reach={reach} />
          <Dust quality={quality} />
        </>,
        glass,
      )}
      <PostProcessing world={world} glass={glass} camera={camera} quality={quality} warmUp={warmUp} />
    </>
  );
}

export function Experience({ quality, onLand, onLost }: { quality: Quality; onLand: () => void; onLost: () => void }) {
  const shown = useShown();
  return (
    <Canvas
      className="canvas"
      frameloop={shown ? 'always' : 'never'}
      flat
      linear
      dpr={[1, 2]}
      gl={{ antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          onLost();
        });
      }}
    >
      <Stage quality={quality} onLand={onLand} />
    </Canvas>
  );
}
