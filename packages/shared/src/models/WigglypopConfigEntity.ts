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
    /**
     * Most saved searches («Lo busco») one player may keep.
     */
    savedSearchMax: number;
    /**
     * Formats a Lote (several Pokémon, one listing) may use.
     */
    lotFormats: Array<string>;
    /**
     * Most Pokémon one Lote may hold.
     */
    lotMax: number;
    /**
     * Which custody path is live: 'mano' = in-game hand-off by the players, 'auto' = the market takes and gives the goods itself (WIGGLYPOP_ATOMIC_CUSTODY).
     */
    custody: WigglypopConfigEntity.custody;
    /**
     * «Lo busco» alerts are sent (WIGGLYPOP_SAVED_SEARCH_ALERTS). While false the web saves searches but offers no alerts switch.
     */
    alertsActive: boolean;
};
export namespace WigglypopConfigEntity {
    /**
     * Which custody path is live: 'mano' = in-game hand-off by the players, 'auto' = the market takes and gives the goods itself (WIGGLYPOP_ATOMIC_CUSTODY).
     */
    export enum custody {
        MANO = 'mano',
        AUTO = 'auto',
    }
}

