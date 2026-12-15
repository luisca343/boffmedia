/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CheckoutGiftDto = {
    /**
     * Recipient player name
     */
    to: string;
    /**
     * Recipient uuid from the player search. When present it decides the recipient and the name is not looked up.
     */
    toUuid?: string;
    /**
     * Optional note shown to the recipient in Recogida
     */
    note?: string;
};

