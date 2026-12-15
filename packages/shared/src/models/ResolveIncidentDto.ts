/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ResolveIncidentDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * liberar pays the seller(s); devolver refunds the buyer and cancels the listings.
     */
    resolution: ResolveIncidentDto.resolution;
};
export namespace ResolveIncidentDto {
    /**
     * liberar pays the seller(s); devolver refunds the buyer and cancels the listings.
     */
    export enum resolution {
        LIBERAR = 'liberar',
        DEVOLVER = 'devolver',
    }
}

