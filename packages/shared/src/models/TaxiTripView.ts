/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TaxiTripView = {
    /**
     * The trip id (rotom_taxi_trips)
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
     * The full fare before the Bonotaxi discount
     */
    fullFare: number;
    /**
     * paid, free (covered by the Bonotaxi), legacy (history from before the Bonotaxi) or guest (taken along on somebody else's trip: charged 0, fullFare is that trip's fare)
     */
    kind: TaxiTripView.kind;
    /**
     * Riders who arrived with the caller; 0 for solo, legacy and guest rows
     */
    riders: number;
    /**
     * Blocks travelled, rounded to a whole block (legacy rows recover it from the fare)
     */
    distance: number;
    /**
     * Ledger transaction id; null when nothing was charged
     */
    transactionId: number | null;
    /**
     * When the fare was charged
     */
    createdAt: string;
};
export namespace TaxiTripView {
    /**
     * paid, free (covered by the Bonotaxi), legacy (history from before the Bonotaxi) or guest (taken along on somebody else's trip: charged 0, fullFare is that trip's fare)
     */
    export enum kind {
        PAID = 'paid',
        FREE = 'free',
        LEGACY = 'legacy',
        GUEST = 'guest',
    }
}

