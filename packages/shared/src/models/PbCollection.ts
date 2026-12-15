/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PbCollection = {
    id: string;
    name: string;
    /**
     * Accent colour
     */
    accent: string;
    /**
     * Computed on read
     */
    saleState: PbCollection.saleState;
    /**
     * Whole days left while on sale; null when it never closes
     */
    daysLeft: number | null;
    /**
     * ISO instant the sale closes; null when it never closes
     */
    saleEnd: string | null;
};
export namespace PbCollection {
    /**
     * Computed on read
     */
    export enum saleState {
        UPCOMING = 'upcoming',
        ON = 'on',
        ENDED = 'ended',
    }
}

