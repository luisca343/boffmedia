/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerPostEntity } from './RookerPostEntity';
export type RookerThreadEntity = {
    /**
     * Null when the trino was deleted but its replies survive (tombstone).
     */
    post: RookerPostEntity | null;
    /**
     * True when the trino was deleted; `post` is then null.
     */
    deleted: boolean;
    replies: Array<RookerPostEntity>;
};

