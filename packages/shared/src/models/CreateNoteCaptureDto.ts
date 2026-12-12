/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateNoteCaptureDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Captured text (1..2000 characters)
     */
    text: string;
    /**
     * Where it was captured; 'juego' may carry coordinates
     */
    source?: CreateNoteCaptureDto.source;
    /**
     * Block X (only with source juego; x, y and z go together)
     */
    'x'?: number;
    /**
     * Block Y
     */
    'y'?: number;
    /**
     * Block Z
     */
    'z'?: number;
    /**
     * Dimension id (only with source juego)
     */
    dimension?: string;
};
export namespace CreateNoteCaptureDto {
    /**
     * Where it was captured; 'juego' may carry coordinates
     */
    export enum source {
        WEB = 'web',
        JUEGO = 'juego',
    }
}

