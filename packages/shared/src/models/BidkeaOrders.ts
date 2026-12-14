/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BidkeaPickupLine } from './BidkeaPickupLine';
export type BidkeaOrders = {
    /**
     * Paid, not collected
     */
    pending: Array<BidkeaPickupLine>;
    /**
     * The last 20 collected, newest first
     */
    delivered: Array<BidkeaPickupLine>;
};

