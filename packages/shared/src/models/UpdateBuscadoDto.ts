/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateBuscadoDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    severity?: UpdateBuscadoDto.severity;
    bounty?: number;
    offense?: string;
    lastSeen?: string;
    notes?: string;
    /**
     * Withdraw the order: it leaves the posters and no bounty is paid. Needs Inspector and a reason
     */
    status?: UpdateBuscadoDto.status;
    /**
     * Why the order is withdrawn (6 to 255 characters)
     */
    reason?: string;
};
export namespace UpdateBuscadoDto {
    export enum severity {
        LOW = 'low',
        MEDIUM = 'medium',
        HIGH = 'high',
        CRITICAL = 'critical',
    }
    /**
     * Withdraw the order: it leaves the posters and no bounty is paid. Needs Inspector and a reason
     */
    export enum status {
        WITHDRAWN = 'withdrawn',
    }
}

