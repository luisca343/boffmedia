/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreatePagoDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Minecraft uuid of the player who receives the money
     */
    payeeUuid: string;
    concept: string;
    /**
     * Whole ₽, above zero
     */
    amount: number;
    /**
     * One id per payment attempt: a repeat with the same id pays only once
     */
    requestKey: string;
};

