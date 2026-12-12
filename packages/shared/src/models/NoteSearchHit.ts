/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type NoteSearchHit = {
    /**
     * Note ID
     */
    id: number;
    /**
     * Note title
     */
    title: string;
    /**
     * Plain-text window around the first body match
     */
    snippet: string;
    /**
     * Offset of the match inside snippet
     */
    matchStart: number;
    /**
     * Length of the match inside snippet; 0 when only the title matched
     */
    matchLength: number;
};

