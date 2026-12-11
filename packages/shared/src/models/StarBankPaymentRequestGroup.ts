/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { StarBankPaymentRequest } from './StarBankPaymentRequest';
export type StarBankPaymentRequestGroup = {
    groupId: string;
    /**
     * The caller's own share of a split (equal share plus any remainder); 0 for a plain request
     */
    requesterShare: number;
    requests: Array<StarBankPaymentRequest>;
};

