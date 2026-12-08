/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ArcadeDeliveryItem = {
    /**
     * Inventory row id
     */
    id: number;
    /**
     * Item ID
     */
    itemId: string;
    /**
     * Item type
     */
    itemType: string;
    /**
     * Item data (used for Pokemon specs)
     */
    itemData: string | null;
    /**
     * Amount delivered
     */
    amount: number;
    rarity: ArcadeDeliveryItem.rarity;
    /**
     * Where the item came from
     */
    sourceType: string | null;
    /**
     * When the game delivered it (ISO 8601). Null for rows delivered before the date was recorded.
     */
    deliveredAt: string | null;
};
export namespace ArcadeDeliveryItem {
    export enum rarity {
        COMMON = 'common',
        UNCOMMON = 'uncommon',
        RARE = 'rare',
        EPIC = 'epic',
        LEGENDARY = 'legendary',
    }
}

