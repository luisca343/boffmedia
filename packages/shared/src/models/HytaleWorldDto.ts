/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { HytaleMarkerDto } from './HytaleMarkerDto';
import type { HytalePositionDto } from './HytalePositionDto';
export type HytaleWorldDto = {
    engine: string;
    seed: string;
    effectiveSeed: number;
    spawns: Array<HytalePositionDto>;
    markers: Array<HytaleMarkerDto>;
    accuracy: string;
    coverage: Array<string>;
};
