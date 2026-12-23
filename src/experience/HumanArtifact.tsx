import type { Quality } from '../core/quality';
import { ArtifactBase } from './ArtifactBase';
import { GlassLayers } from './GlassLayers';
import { HumanFigure } from './HumanFigure';
import { StructuralRods } from './StructuralRods';
import type { WarmUp } from './gl/warmUp';

/** What the glass encloses, drawn into the world. */
export function ArtifactInside(props: { onReady: () => void; warmUp: WarmUp }) {
  return (
    <>
      <StructuralRods front={false} />
      <ArtifactBase />
      <HumanFigure {...props} />
    </>
  );
}

/** The glass itself, drawn over that world and refracting it. */
export function ArtifactGlass({ quality, reach }: { quality: Quality; reach: number }) {
  if (import.meta.env.DEV && location.search.includes('bare')) return null;
  return (
    <>
      <GlassLayers quality={quality} reach={reach} />
      <StructuralRods front />
    </>
  );
}
