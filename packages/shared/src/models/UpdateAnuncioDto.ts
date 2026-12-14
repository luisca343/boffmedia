/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateAnuncioDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    kind?: UpdateAnuncioDto.kind;
    title?: string;
    body?: string;
    town?: string;
    pinned?: boolean;
    audience?: string;
};
export namespace UpdateAnuncioDto {
    export enum kind {
        ANUNCIO = 'anuncio',
        ALERTA = 'alerta',
        EVENTO = 'evento',
    }
}

