/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateSubastaDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    regionId: string;
    town: string;
    number: number;
    startBid: number;
    reason?: string;
    endsAt: string;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    createdBy?: string;
};

