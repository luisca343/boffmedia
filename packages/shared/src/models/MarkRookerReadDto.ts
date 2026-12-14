/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type MarkRookerReadDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Notification ids to mark read. Omit to mark every Rooker notification of the caller read (other apps in the bell are untouched).
     */
    ids?: Array<number>;
};

