/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type GobiernoTramiteAvisoEntity = {
    id: number;
    code: string;
    buscadoCode: string;
    place: string;
    text: string;
    status: GobiernoTramiteAvisoEntity.status;
    resolution?: string | null;
    createdAt: string;
    resolvedAt?: string | null;
};
export namespace GobiernoTramiteAvisoEntity {
    export enum status {
        PENDING = 'pending',
        CONFIRMED = 'confirmed',
        DISCARDED = 'discarded',
    }
}

