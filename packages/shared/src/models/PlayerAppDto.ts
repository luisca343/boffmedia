/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PlayerAppDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Target player's Minecraft uuid. Admin-only; defaults to the caller.
     */
    uuid?: string;
    /**
     * The id of the app
     */
    id: number;
};

