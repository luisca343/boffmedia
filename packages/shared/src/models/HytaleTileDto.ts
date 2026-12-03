/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { HytaleBiomeDto } from './HytaleBiomeDto';
export type HytaleTileDto = {
    schema: number;
    engine: string;
    x0: number;
    z0: number;
    samples: number;
    step: number;
    palette: Array<HytaleBiomeDto>;
    /**
     * (samples + 2)^2 palette indices, row-major, with a one-sample border
     */
    biome: Array<number>;
    /**
     * Signed 32-bit generator terrain heights, before decoration
     */
    surfaceY: Array<number>;
    /**
     * Overview fluid mask; does not model final block occupancy
     */
    fluid: Array<number>;
};
