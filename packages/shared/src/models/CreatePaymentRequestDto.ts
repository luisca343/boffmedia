/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreatePaymentRequestDto = {
    /**
     * Main account ids (from the recipients search) of the players asked to pay. Exactly one unless `split` is true.
     */
    payerAccountIds: Array<number>;
    /**
     * PokéDollars. With `split` false it is what EACH payer owes (one payer); with `split` true it is the TOTAL to divide.
     */
    amount: number;
    /**
     * What the money is for
     */
    concept: string;
    /**
     * The caller's account the money lands on. Defaults to their main account; must be theirs.
     */
    requesterAccountId?: number;
    /**
     * Divide `amount` equally among the payers (Dividir) instead of asking each for `amount` (Pedir). Default false.
     */
    split?: boolean;
    /**
     * Only with `split`: count the caller as one more share («Contarme en el reparto»). Default false.
     */
    includeMe?: boolean;
};

