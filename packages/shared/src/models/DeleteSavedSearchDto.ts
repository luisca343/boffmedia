/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type DeleteSavedSearchDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * The owner. Must be the caller (or the game server acting for them).
     */
    userUuid: string;
};

