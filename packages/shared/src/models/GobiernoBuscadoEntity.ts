/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { GobiernoBuscadoOutcomeEntity } from './GobiernoBuscadoOutcomeEntity';
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoBuscadoEntity = {
    id: number;
    code: string;
    player: PersonRefEntity;
    severity: GobiernoBuscadoEntity.severity;
    status: string;
    bounty: number;
    offense: string;
    reportedBy: PersonRefEntity;
    lastSeen?: string | null;
    notes?: string | null;
    capturedBy?: PersonRefEntity | null;
    capturedAt?: string | null;
    payoutTxId?: number | null;
    /**
     * Avisos received (pending or confirmed)
     */
    noticeCount: number;
    /**
     * Only once the order is captured
     */
    outcome?: GobiernoBuscadoOutcomeEntity | null;
    createdAt: string;
    updatedAt: string;
};
export namespace GobiernoBuscadoEntity {
    export enum severity {
        LOW = 'low',
        MEDIUM = 'medium',
        HIGH = 'high',
        CRITICAL = 'critical',
    }
}

