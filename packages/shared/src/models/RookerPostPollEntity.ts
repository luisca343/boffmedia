/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type RookerPostPollEntity = {
    options: Array<string>;
    /**
     * Votes per option. Null until the viewer voted, the poll closed, or the viewer is the author.
     */
    counts?: Array<number> | null;
    /**
     * Null with counts.
     */
    total?: number | null;
    /**
     * Option the viewer picked; null = has not voted.
     */
    myVote?: number | null;
    expiresAt: string;
    closed: boolean;
};

