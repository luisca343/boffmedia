/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PbSetItem } from './PbSetItem';
export type PbSet = {
    id: string;
    collectionId: string;
    name: string;
    /**
     * Source reference (character / series)
     */
    ref: string;
    /**
     * Price of the whole set
     */
    price: number;
    /**
     * Pieces, in shop order
     */
    items: Array<PbSetItem>;
};

