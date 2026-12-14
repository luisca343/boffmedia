/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateZonaDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    town?: string;
    name?: string;
    /**
     * Free-form zone kind
     */
    kind?: string;
    description?: string;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    actorUuid?: string;
};

