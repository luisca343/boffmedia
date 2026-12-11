/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type StarBankRecipient = {
    /**
     * Minecraft name
     */
    name: string;
    /**
     * The player's main account, where a payment lands
     */
    accountId: number;
    /**
     * The player has SmartRotom open right now
     */
    online: boolean;
    /**
     * When an offline player last closed SmartRotom; null while online or when never recorded
     */
    lastSeen: string | null;
};

