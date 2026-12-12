/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { NoteTurn } from './NoteTurn';
export type NoteTurnState = {
    /**
     * True when the caller holds the turn now
     */
    taken: boolean;
    /**
     * Who holds the turn now; null when nobody does
     */
    turn: NoteTurn | null;
};

