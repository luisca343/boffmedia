/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CounterOfferDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Must be the seller of the listing
     */
    actorUuid?: string;
    /**
     * The seller's counter price
     */
    amount: number;
};

