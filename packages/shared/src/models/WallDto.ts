/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { ScheduledStreamDto } from './ScheduledStreamDto';
import type { WallStreamDto } from './WallStreamDto';
export type WallDto = {
    /**
     * Live streams, most viewers first
     */
    live: Array<WallStreamDto>;
    next?: ScheduledStreamDto | null;
    fetchedAt: string;
};

