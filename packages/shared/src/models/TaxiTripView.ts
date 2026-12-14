/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TaxiTripView = {
    /**
     * The trip id: the ledger transaction that paid for it
     */
    id: number;
    /**
     * Where the player went
     */
    stopId: string;
    /**
     * What was charged
     */
    charged: number;
    /**
     * Blocks travelled, recovered from the fare (the ledger keeps no distance), so it is rounded to a whole block
     */
    distance: number;
    /**
     * Ledger transaction id
     */
    transactionId: number;
    /**
     * When the fare was charged
     */
    createdAt: string;
};

