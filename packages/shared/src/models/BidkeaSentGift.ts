/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type BidkeaSentGift = {
    orderCode: string;
    slug: string;
    name: string;
    /**
     * The recipient's name (null if the player no longer exists)
     */
    toName: string | null;
    /**
     * ISO instant
     */
    paidAt: string | null;
    /**
     * ISO instant the recipient collected it; null while waiting
     */
    deliveredAt: string | null;
};

