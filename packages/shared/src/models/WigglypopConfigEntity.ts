/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type WigglypopConfigEntity = {
    /**
     * Protection fee as a fraction of the subtotal; charged to the buyer.
     */
    feeRate: number;
    /**
     * A price at least this many percent under the valuation reads «Buen precio».
     */
    goodPricePct: number;
    incidentTextMin: number;
    incidentTextMax: number;
    /**
     * Shortest auction, in hours.
     */
    auctionMinHours: number;
    /**
     * Longest auction, in days.
     */
    auctionMaxDays: number;
    /**
     * Hours an offer or counter-offer stays open before it reads as caducada.
     */
    offerTtlHours: number;
};

