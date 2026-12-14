/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerPlayingEntity } from './RookerPlayingEntity';
import type { RookerPostEntity } from './RookerPostEntity';
export type RookerTodayEntity = {
    /**
     * The top-level trino with the most reactions left in the last 24 h; null when none.
     */
    top: RookerPostEntity | null;
    /**
     * Up to 6 connected players, followed first. Never the viewer or an institution.
     */
    playing: Array<RookerPlayingEntity>;
};

