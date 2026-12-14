/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type NearbyRider = {
    uuid: string;
    name: string;
    /**
     * Horizontal blocks from the caller
     */
    distance: number;
    /**
     * Close enough to be invited (within the invite radius)
     */
    canInvite: boolean;
};

