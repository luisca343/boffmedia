/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type GobiernoTramiteMultaEntity = {
    id: number;
    code: string;
    amount: number;
    status: string;
    reason: string;
    createdAt: string;
    paidAt?: string | null;
    expiresAt?: string | null;
    /**
     * Normativa article number the fine cites (null on older fines)
     */
    article?: string | null;
    /**
     * Derived: unpaid, past its due date and not appealed
     */
    overdue: boolean;
    canAppeal: boolean;
    appealWhy?: string;
    appealId?: number | null;
};

