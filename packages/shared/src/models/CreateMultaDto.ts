/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateMultaDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    playerUuid: string;
    amount: number;
    reason: string;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    issuedBy?: string;
    /**
     * Related denuncia, if any
     */
    denunciaId?: number;
    /**
     * Normativa article the fine cites; must exist in the stored Normativa
     */
    article?: string;
};

