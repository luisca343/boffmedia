/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type StarBankPaymentRequest = {
    id: number;
    /**
     * Shared by every request created by one «Dividir»
     */
    groupId: string;
    direction: StarBankPaymentRequest.direction;
    status: StarBankPaymentRequest.status;
    /**
     * What the payer owes, PokéDollars
     */
    amount: number;
    concept: string;
    /**
     * Who asked
     */
    requesterName: string;
    /**
     * Who is asked to pay
     */
    payerName: string;
    createdAt: string;
    resolvedAt: string | null;
    /**
     * Ledger id of the payment; set only when `status` is paid
     */
    paidTransactionId: number | null;
    /**
     * Outgoing and pending only: a reminder may be sent now (at most one per hour per request)
     */
    canRemind: boolean;
};
export namespace StarBankPaymentRequest {
    export enum direction {
        INCOMING = 'incoming',
        OUTGOING = 'outgoing',
    }
    export enum status {
        PENDING = 'pending',
        PAID = 'paid',
        DECLINED = 'declined',
        CANCELLED = 'cancelled',
    }
}

