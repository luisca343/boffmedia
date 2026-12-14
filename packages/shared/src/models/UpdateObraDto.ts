/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateObraDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    town?: string;
    buildName?: string;
    description?: string;
    /**
     * UUIDs of the builders
     */
    builders?: Array<string>;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    actorUuid?: string;
};

