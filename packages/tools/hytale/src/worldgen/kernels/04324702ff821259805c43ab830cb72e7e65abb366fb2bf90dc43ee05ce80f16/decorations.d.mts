import type { HytaleEvaluator, HytaleSeededWorld } from './evaluator.mjs';
export interface TreePosition { x: number; y: number; z: number; rotation: string; path: string; }
export interface TreeProjection { heights: Int32Array; blocks: Uint32Array; positions: TreePosition[]; }
export class TreeSampler {
  constructor(evaluator: HytaleEvaluator);
  biomes: readonly unknown[];
  candidates(world: HytaleSeededWorld, chunkX: number, chunkZ: number): TreePosition[];
  project(world: HytaleSeededWorld, chunkX: number, chunkZ: number, positions?: TreePosition[]): TreeProjection;
}
