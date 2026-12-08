/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type FurretServerFeedItem = {
    /**
     * Stable id, prefixed by source
     */
    id: string;
    /**
     * Which module the item comes from
     */
    source: FurretServerFeedItem.source;
    title: string;
    /**
     * Site path to open; null when the item has no page
     */
    url: string | null;
    /**
     * Time-bound item the ticker may carry
     */
    ticker: boolean;
    /**
     * Running right now (tournament or event in progress)
     */
    live: boolean;
    /**
     * ISO start date; null for the breve or when unknown
     */
    at: string | null;
    /**
     * Staff-written text of the Redacción breve; null otherwise
     */
    note: string | null;
};
export namespace FurretServerFeedItem {
    /**
     * Which module the item comes from
     */
    export enum source {
        REDACCION = 'redaccion',
        TORNEOS = 'torneos',
        GOBIERNO = 'gobierno',
    }
}

