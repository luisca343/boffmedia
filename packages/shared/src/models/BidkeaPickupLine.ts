/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type BidkeaPickupLine = {
    orderCode: string;
    slug: string;
    name: string;
    qty: number;
    /**
     * ISO instant
     */
    paidAt: string | null;
    /**
     * ISO instant; null until the game delivers it
     */
    deliveredAt: string | null;
    /**
     * The unit number when the line is a numbered edition
     */
    editionNumber: number | null;
    /**
     * The run size when the line is a numbered edition
     */
    tirada: number | null;
    /**
     * A gift to the caller: the name of the player who sent it
     */
    fromName: string | null;
    /**
     * A gift to the caller: the sender's note
     */
    note: string | null;
};

