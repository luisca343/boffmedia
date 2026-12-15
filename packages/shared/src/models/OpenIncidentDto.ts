/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type OpenIncidentDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    reason: OpenIncidentDto.reason;
    /**
     * What happened, in the opener’s own words.
     */
    text: string;
    /**
     * Who is acting. Must be the buyer or a seller on the order.
     */
    actorUuid: string;
};
export namespace OpenIncidentDto {
    export enum reason {
        NO_RECIBIDO = 'no_recibido',
        DISTINTO = 'distinto',
        OTRO = 'otro',
    }
}

