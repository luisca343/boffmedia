/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PbGarment = {
    id: string;
    collectionId: string;
    slot: PbGarment.slot;
    name: string;
    /**
     * Source reference (character / series)
     */
    ref: string;
    description: string;
    /**
     * List price
     */
    price: number;
    /**
     * Preview asset key
     */
    asset: string;
};
export namespace PbGarment {
    export enum slot {
        CABEZA = 'cabeza',
        TORSO = 'torso',
        PIERNAS = 'piernas',
        PIES = 'pies',
    }
}

