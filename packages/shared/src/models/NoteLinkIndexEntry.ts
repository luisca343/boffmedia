/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type NoteLinkIndexEntry = {
    /**
     * Note ID
     */
    id: number;
    /**
     * Distinct wiki-link titles found in the note body
     */
    links: Array<string>;
    /**
     * Plain-text preview of the body (max 140 chars)
     */
    snippet: string;
};

