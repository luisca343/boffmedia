/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type HytaleTileRequestDto = {
    /**
     * Immutable engine ID returned by /engines
     */
    engine: string;
    /**
     * Signed Java long as decimal text. Never send a JavaScript number.
     */
    seed: string;
    tileX: number;
    tileZ: number;
    /**
     * Samples per side excluding the border
     */
    samples: HytaleTileRequestDto.samples;
    /**
     * Blocks per sample
     */
    step: HytaleTileRequestDto.step;
};
export namespace HytaleTileRequestDto {
    /**
     * Samples per side excluding the border
     */
    export enum samples {
        '_16' = 16,
        '_32' = 32,
        '_64' = 64,
    }
    /**
     * Blocks per sample
     */
    export enum step {
        '_1' = 1,
        '_2' = 2,
        '_4' = 4,
        '_8' = 8,
        '_16' = 16,
        '_32' = 32,
        '_64' = 64,
        '_128' = 128,
        '_256' = 256,
        '_512' = 512,
        '_1024' = 1024,
    }
}
