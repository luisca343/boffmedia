import type { HytalePointDto, HytaleWorldDto, HytaleTileRequestDto, HytaleBiomeDto } from '@boffmedia/shared';
import type { TreeSampler } from './decorations.mjs';
export interface HytaleSample extends HytalePointDto { color: number; fluid: number; heightNoise: number; biomeId: number; groundColor?: number; fluidColor?: number; fluidDepth?: number; fluidOpaque?: boolean; topBlock?: number; tint?: number; environment?: number; }
export interface HytaleSampleGrid {
  schema: number; engine: string; x0: number; z0: number; samples: number; step: number;
  palette: HytaleBiomeDto[]; biome: Uint16Array<ArrayBuffer>; surfaceY: Int32Array<ArrayBuffer>; fluid: Uint8Array<ArrayBuffer>;
  groundColor?: Uint32Array<ArrayBuffer>; fluidColor?: Uint32Array<ArrayBuffer>; fluidDepth?: Uint16Array<ArrayBuffer>; fluidOpaque?: Uint8Array<ArrayBuffer>; detail?: 'preview' | 'full';
  treeY?: Int32Array<ArrayBuffer>; treeColor?: Uint32Array<ArrayBuffer>;
  treeProgress?: number;
}
export class HytaleEvaluator {
  trees?: TreeSampler;
  static fromProfile(profile: unknown): HytaleEvaluator;
  forSeed(seed: string): HytaleSeededWorld;
}
export class HytaleSeededWorld {
  supportsSeparatedTrees?: boolean;
  projectedChunks?: number;
  seed: string;
  effectiveSeed: number;
  sample(x: number, z: number, preview?: boolean): HytaleSample;
  metadata(engine: string): HytaleWorldDto;
  tile(engine: string, query: Pick<HytaleTileRequestDto, 'tileX' | 'tileZ' | 'samples' | 'step'>, options?: { preview?: boolean; trees?: boolean; terrain?: HytaleSampleGrid }): HytaleSampleGrid;
  tileSteps?(engine: string, query: Pick<HytaleTileRequestDto, 'tileX' | 'tileZ' | 'samples' | 'step'>, options?: { preview?: boolean; trees?: boolean; terrain?: HytaleSampleGrid }): Generator<void | HytaleSampleGrid,HytaleSampleGrid>;
}
