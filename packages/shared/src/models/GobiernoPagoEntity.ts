/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoPagoEntity = {
    /**
     * StarBank ledger id of the payment
     */
    txId: number;
    amount: number;
    payee: PersonRefEntity;
    /**
     * Treasury balance after the payment
     */
    balanceAfter: number;
};

