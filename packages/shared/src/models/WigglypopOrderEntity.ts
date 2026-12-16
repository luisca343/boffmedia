/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { WigglypopOrderIncidentEntity } from './WigglypopOrderIncidentEntity';
import type { WigglypopOrderLineEntity } from './WigglypopOrderLineEntity';
import type { WigglypopPersonRef } from './WigglypopPersonRef';
export type WigglypopOrderEntity = {
    id: number;
    code: string;
    buyer: WigglypopPersonRef;
    subtotal: number;
    /**
     * House fee, kept by the escrow account
     */
    fee: number;
    total: number;
    /**
     * escrow → transferido → completado, or cancelado
     */
    status: string;
    /**
     * The real StarBank buyer → escrow transfer. Not a bookkeeping row.
     */
    escrowTxId?: number | null;
    lines: Array<WigglypopOrderLineEntity>;
    /**
     * The incident opened on this order, or null when there is none. Only an order that has one can be resolved by an admin.
     */
    incident?: WigglypopOrderIncidentEntity | null;
    /**
     * Uuids of the sellers on this order that its BUYER has already reviewed (hides «Valorar»)
     */
    reviewedSellers: Array<string>;
    createdAt: string;
    updatedAt: string;
};

