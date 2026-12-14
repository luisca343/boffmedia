/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { NearbyRider } from './NearbyRider';
export type TaxiNearby = {
    /**
     * False when the game server does not offer nearby players (older mod): the web hides the Acompañantes block.
     */
    available: boolean;
    riders: Array<NearbyRider>;
    /**
     * Blocks within which a rider can be invited
     */
    inviteRadius: number;
};

