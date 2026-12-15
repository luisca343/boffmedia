/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerPollDuration } from './RookerPollDuration';
export type PollDto = {
    /**
     * Two to four options of at most 40 characters. Blank options are dropped before the count is checked.
     */
    options: Array<string>;
    duration: RookerPollDuration;
};

