/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type WigglypopPuestoKpisEntity = {
    /**
     * Listings in activo.
     */
    enVenta: number;
    /**
     * Sum of this seller line totals paid out in the current calendar month (server time).
     */
    vendidoMes: number;
    /**
     * Sum of the tasación of their activo listings.
     */
    valoracion: number;
    /**
     * Their lines whose order is in escrow, transferido or revision.
     */
    porCobrar: number;
};

