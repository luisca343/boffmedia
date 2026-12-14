/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TripResult = {
    /**
     * Where the player was taken
     */
    stopId: string;
    /**
     * What was charged, decided by the server
     */
    price: number;
    /**
     * Blocks travelled, as priced
     */
    distance: number;
    /**
     * The trip row id (rotom_taxi_trips); null only when the row could not be written after an arrival (logged as an unrecorded trip)
     */
    tripId: number | null;
    /**
     * What was charged. Same as price; 0 on a free Bonotaxi trip
     */
    charged: number;
    /**
     * The full fare before the Bonotaxi discount
     */
    fullFare: number;
    /**
     * What the Bonotaxi took off the full fare
     */
    discount: number;
    /**
     * paid, or free when the Bonotaxi covered the whole trip
     */
    kind: TripResult.kind;
    /**
     * Riders who arrived with the caller on a group trip; 0 when solo
     */
    riders: number;
    /**
     * Names of invited riders who were left behind (too far, offline, no safe arrival). They are not charged to the caller.
     */
    leftBehind: Array<string>;
    /**
     * Ledger transaction id of the fare; null when nothing was charged (a free trip)
     */
    transactionId: number | null;
    /**
     * True when the mod never confirmed the teleport and the trip was settled by reading the player's position back. Included so support can tell those apart in a report.
     */
    confirmedByPosition: boolean;
};
export namespace TripResult {
    /**
     * paid, or free when the Bonotaxi covered the whole trip
     */
    export enum kind {
        PAID = 'paid',
        FREE = 'free',
        LEGACY = 'legacy',
        GUEST = 'guest',
    }
}

