/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BidkeaPickupLine } from './BidkeaPickupLine';
import type { BidkeaSentGift } from './BidkeaSentGift';
export type BidkeaOrders = {
    /**
     * Paid, not collected
     */
    pending: Array<BidkeaPickupLine>;
    /**
     * The last 20 collected, newest first
     */
    delivered: Array<BidkeaPickupLine>;
    /**
     * The last 20 gifts the caller sent, newest first
     */
    sent: Array<BidkeaSentGift>;
};

