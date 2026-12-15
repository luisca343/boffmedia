/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PbQuoteLine } from './PbQuoteLine';
import type { PbQuoteSet } from './PbQuoteSet';
export type PbQuote = {
    lines: Array<PbQuoteLine>;
    /**
     * Sum of the lines with status ok
     */
    total: number;
    /**
     * Sets whose price applies to this basket
     */
    sets: Array<PbQuoteSet>;
    /**
     * The caller's main StarBank balance
     */
    balance: number;
};

