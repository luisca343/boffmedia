/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateAnuncioDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    kind?: CreateAnuncioDto.kind;
    title: string;
    body: string;
    town?: string;
    /**
     * Deprecated: the officer is taken from the session; a value here must match it
     * @deprecated
     */
    authorUuid?: string;
    pinned?: boolean;
    audience?: string;
};
export namespace CreateAnuncioDto {
    export enum kind {
        ANUNCIO = 'anuncio',
        ALERTA = 'alerta',
        EVENTO = 'evento',
    }
}

