/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PbQuoteSet } from './PbQuoteSet';
import type { PbTicketLine } from './PbTicketLine';
export type PbTicket = {
    /**
     * The StarBank transaction id
     */
    ticketNumber: number;
    lines: Array<PbTicketLine>;
    total: number;
    /**
     * Sets whose price was applied to this purchase
     */
    sets: Array<PbQuoteSet>;
    /**
     * Main balance after the purchase
     */
    balanceAfter: number;
    /**
     * True when this is the stored result of an earlier call with the same basketKey
     */
    replayed: boolean;
};

