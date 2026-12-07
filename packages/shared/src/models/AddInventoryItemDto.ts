/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type AddInventoryItemDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Player UUID
     */
    uuid: string;
    /**
     * Item ID
     */
    itemId: string;
    /**
     * Item type
     */
    itemType: string;
    /**
     * Item name
     */
    name: string;
    /**
     * Amount to add
     */
    amount?: number;
    /**
     * Source type
     */
    sourceType?: string;
    /**
     * Source ID
     */
    sourceId?: number;
    /**
     * Item rarity
     */
    rarity?: Record<string, any>;
};

