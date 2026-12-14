/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateBuscadoDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    playerUuid: string;
    severity: CreateBuscadoDto.severity;
    bounty?: number;
    offense: string;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    reportedBy?: string;
    lastSeen?: string;
    notes?: string;
};
export namespace CreateBuscadoDto {
    export enum severity {
        LOW = 'low',
        MEDIUM = 'medium',
        HIGH = 'high',
        CRITICAL = 'critical',
    }
}

