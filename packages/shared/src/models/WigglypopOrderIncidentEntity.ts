/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type WigglypopOrderIncidentEntity = {
    reason: WigglypopOrderIncidentEntity.reason;
    text: string;
    /**
     * Player uuid of whoever opened it
     */
    openedBy: string;
    openedAt: string;
    /**
     * null while the incident is still open
     */
    resolution?: WigglypopOrderIncidentEntity.resolution | null;
    resolvedBy?: string | null;
    resolvedAt?: string | null;
};
export namespace WigglypopOrderIncidentEntity {
    export enum reason {
        NO_RECIBIDO = 'no_recibido',
        DISTINTO = 'distinto',
        OTRO = 'otro',
    }
    /**
     * null while the incident is still open
     */
    export enum resolution {
        LIBERAR = 'liberar',
        DEVOLVER = 'devolver',
    }
}

