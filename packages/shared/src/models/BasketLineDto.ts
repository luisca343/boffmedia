/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type BasketLineDto = {
    /**
     * Garment id
     */
    garmentId: string;
    /**
     * Minecraft uuid of the player this garment is a gift for. The caller pays, the recipient owns it.
     */
    giftTo?: string;
    /**
     * Note for the recipient, at most 80 characters. Only read on a gift line.
     */
    note?: string;
};

