/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PbWardrobeItem = {
    garmentId: string;
    origin: PbWardrobeItem.origin;
    /**
     * ISO instant of the purchase
     */
    createdAt: string;
    pricePaid: number;
    inventoryId: number | null;
    /**
     * pending = waiting to be collected in the game; delivered = already collected
     */
    state: PbWardrobeItem.state;
    /**
     * ISO instant it was collected
     */
    deliveredAt: string | null;
    /**
     * Who gave it, when origin is regalo
     */
    giverName: string | null;
    /**
     * The giver's note, at most 80 characters
     */
    note: string | null;
};
export namespace PbWardrobeItem {
    export enum origin {
        COMPRA = 'compra',
        REGALO = 'regalo',
    }
    /**
     * pending = waiting to be collected in the game; delivered = already collected
     */
    export enum state {
        PENDING = 'pending',
        DELIVERED = 'delivered',
    }
}

