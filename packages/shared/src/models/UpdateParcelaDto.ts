/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateParcelaDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    zonaId?: number | null;
    status?: string;
    taxAmount?: number;
    taxDueAt?: string;
    notes?: string;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    actorUuid?: string;
};

