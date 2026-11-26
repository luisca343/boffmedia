import type { HytalePointDto, HytaleWorldDto, HytaleTileRequestDto, HytaleBiomeDto } from '@boffmedia/shared';
export interface HytaleSample extends HytalePointDto { color: number; fluid: number; heightNoise: number; biomeId: number; }
export interface HytaleSampleGrid {
  schema: number; engine: string; x0: number; z0: number; samples: number; step: number;
  palette: HytaleBiomeDto[]; biome: Uint16Array<ArrayBuffer>; surfaceY: Int32Array<ArrayBuffer>; fluid: Uint8Array<ArrayBuffer>;
}
export class HytaleEvaluator {
  static fromProfile(profile: unknown): HytaleEvaluator;
  forSeed(seed: string): HytaleSeededWorld;
}
export class HytaleSeededWorld {
  seed: string;
  effectiveSeed: number;
  sample(x: number, z: number): HytaleSample;
  metadata(engine: string): HytaleWorldDto;
  tile(engine: string, query: Pick<HytaleTileRequestDto, 'tileX' | 'tileZ' | 'samples' | 'step'>): HytaleSampleGrid;
}
