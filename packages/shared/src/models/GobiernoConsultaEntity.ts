/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { GobiernoConsultaOptionEntity } from './GobiernoConsultaOptionEntity';
import type { PersonRefEntity } from './PersonRefEntity';
export type GobiernoConsultaEntity = {
    id: number;
    code: string;
    question: string;
    context: string;
    /**
     * Derived: closed early by the Alcalde or past its close time
     */
    status: GobiernoConsultaEntity.status;
    /**
     * Close time
     */
    expiresAt: string;
    createdBy: PersonRefEntity;
    createdAt: string;
    options: Array<GobiernoConsultaOptionEntity>;
    /**
     * True when per-option counts are included: the caller voted, the consulta is closed, or the caller is staff
     */
    resultsVisible: boolean;
    totalVotes?: number | null;
    /**
     * The caller's own choice; never anyone else's
     */
    myVote?: number | null;
};
export namespace GobiernoConsultaEntity {
    /**
     * Derived: closed early by the Alcalde or past its close time
     */
    export enum status {
        OPEN = 'open',
        CLOSED = 'closed',
    }
}

