/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type MoneyMessageDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Amount in PokéDollars (same range Starbank accepts)
     */
    amount: number;
    /**
     * What the money is for
     */
    concept?: string;
};

