/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoMultaEntity = {
    id: number;
    code: string;
    player: PersonRefEntity;
    amount: number;
    status: string;
    reason: string;
    /**
     * Normativa article the fine cites. Null on fines issued before Normativa existed
     */
    article?: string | null;
    issuedBy: PersonRefEntity;
    denunciaId?: number | null;
    paidTxId?: number | null;
    paidAt?: string | null;
    /**
     * Pay-by date (issue + 7 days). Null on fines issued before due dates existed
     */
    expiresAt?: string | null;
    /**
     * Derived, never stored: unpaid, not appealed and past its due date
     */
    overdue: boolean;
    createdAt: string;
    updatedAt: string;
};

