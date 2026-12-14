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
     * paid, free (covered by the Bonotaxi) or legacy (history from before the Bonotaxi)
     */
    kind: TaxiTripView.kind;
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
     * paid, free (covered by the Bonotaxi) or legacy (history from before the Bonotaxi)
     */
    export enum kind {
        PAID = 'paid',
        FREE = 'free',
        LEGACY = 'legacy',
    }
}

