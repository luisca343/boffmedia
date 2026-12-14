/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerPostEntity } from './RookerPostEntity';
export type RookerPostQuoteEntity = {
    /**
     * True when the quoted trino is deleted, hidden or gone.
     */
    missing: boolean;
    /**
     * One level deep: this trino has quote null.
     */
    post?: RookerPostEntity | null;
};

