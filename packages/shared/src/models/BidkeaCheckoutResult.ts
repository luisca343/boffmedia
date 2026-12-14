/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { BidkeaCheckoutLine } from './BidkeaCheckoutLine';
export type BidkeaCheckoutResult = {
    /**
     * Order number
     */
    orderCode: string;
    lines: Array<BidkeaCheckoutLine>;
    total: number;
    /**
     * The caller StarBank main balance afterwards
     */
    balanceAfter: number;
    /**
     * True when this answer is the stored result of an earlier call with the same key
     */
    replayed: boolean;
};

