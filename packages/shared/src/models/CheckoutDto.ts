/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BasketLineDto } from './BasketLineDto';
export type CheckoutDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * 1 to 24 distinct garments
     */
    lines: Array<BasketLineDto>;
    /**
     * Idempotency key of this basket. Keep it across retries of the same lines; generate a new one when any line changes.
     */
    basketKey: string;
    /**
     * The total the shopper was shown. A freshness check only: the charge is priced by the server.
     */
    expectedTotal: number;
};

