/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ImportHistoryResultDto = {
    imported: number;
    /**
     * Items refused for a malformed id
     */
    skipped: number;
    /**
     * History is paused: nothing was imported, keep the device copy
     */
    paused: boolean;
};

