/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PbTicketLine = {
    garmentId: string;
    name: string;
    /**
     * Price paid for this garment
     */
    pricePaid: number;
    /**
     * Recipient uuid when the line was a gift
     */
    giftTo: string | null;
    giftToName: string | null;
};

