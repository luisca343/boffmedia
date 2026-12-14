/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { CheckoutLineDto } from './CheckoutLineDto';
export type CheckoutBodyDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Idempotency key of this purchase. Keep it across retries of the same lines; generate a new one for any new attempt.
     */
    key: string;
    /**
     * 1 to 40 distinct pieces
     */
    lines: Array<CheckoutLineDto>;
};

