/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TaxiQuote = {
    /**
     * Blocks from the player to the stop
     */
    distance: number;
    /**
     * Full fare before the Bonotaxi
     */
    base: number;
    /**
     * The distance part of the fare
     */
    distanceFare: number;
    /**
     * Accepted riders this quote counts, from the server (never the query)
     */
    riders: number;
    /**
     * What the riders add: riders x 60 % of the base fare
     */
    surcharge: number;
    /**
     * What the Bonotaxi takes off
     */
    discount: number;
    /**
     * What would be charged right now
     */
    total: number;
    /**
     * True when the Bonotaxi covers this trip
     */
    free: boolean;
    /**
     * Boxes sealed on the Bonotaxi before this trip, 0 to 9
     */
    sealed: number;
};

