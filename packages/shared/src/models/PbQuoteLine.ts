/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PbQuoteLine = {
    garmentId: string;
    /**
     * Recipient uuid when this line is a gift
     */
    giftTo?: string;
    /**
     * invalid = a gift to oneself, to nobody, or of a garment no longer sold
     */
    status: PbQuoteLine.status;
    /**
     * What the line costs now (0 when unknown)
     */
    price: number;
    /**
     * The list price
     */
    listPrice: number;
};
export namespace PbQuoteLine {
    /**
     * invalid = a gift to oneself, to nobody, or of a garment no longer sold
     */
    export enum status {
        OK = 'ok',
        OWNED = 'owned',
        ENDED = 'ended',
        UNKNOWN = 'unknown',
        INVALID = 'invalid',
    }
}

