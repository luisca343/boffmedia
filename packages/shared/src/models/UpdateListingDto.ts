/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateListingDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    price?: number;
    note?: string;
    /**
     * Only activo <-> pausado. Cancelling is DELETE; reservado and vendido are system-owned.
     */
    status?: UpdateListingDto.status;
    /**
     * Who is editing. Must be the seller.
     */
    actorUuid?: string;
};
export namespace UpdateListingDto {
    /**
     * Only activo <-> pausado. Cancelling is DELETE; reservado and vendido are system-owned.
     */
    export enum status {
        ACTIVO = 'activo',
        PAUSADO = 'pausado',
    }
}

