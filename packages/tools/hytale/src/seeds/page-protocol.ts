import type { HytaleTileRequestDto } from '@boffmedia/shared';
import type { HytaleSampleGrid } from '../worldgen/evaluator.mjs';
export interface DecorationResult { treeY: Int32Array<ArrayBuffer>; treeColor: Uint32Array<ArrayBuffer>; treeProgress: number; }
export interface PageResult { grid?: HytaleSampleGrid; decoration?: DecorationResult; yieldedMs: number; projections: number; projectionMisses: number; }
export type PageRequest = HytaleTileRequestDto;
