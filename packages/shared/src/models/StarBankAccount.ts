/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type StarBankAccount = {
    /**
     * Unique identifier for the account
     */
    id: number;
    /**
     * Name of the account
     */
    name: string;
    /**
     * Current account balance in PokéDollars
     */
    balance: number;
    /**
     * Type of account
     */
    type: StarBankAccount.type;
    /**
     * UUID of the account owner
     */
    uuid?: string;
    /**
     * Image route/path for the account
     */
    image?: string;
    /**
     * The caller's role on this account. Only set on the caller's own account list. A MIEMBRO was invited to a shared account: they can read it and pay from it up to their daily limit, nothing else.
     */
    role?: StarBankAccount.role;
    /**
     * The caller's daily limit on this account when they are a MIEMBRO; null for a TITULAR (no limit). Only set on the caller's own account list.
     */
    dailyLimit?: number | null;
    /**
     * How many players use the account (the Titular included). 1 means it is not shared. Only set on the caller's own account list.
     */
    memberCount?: number;
    /**
     * Name of the account's Titular, so a MIEMBRO can read «de <titular>». Only set on the caller's own account list.
     */
    ownerName?: string;
};
export namespace StarBankAccount {
    /**
     * Type of account
     */
    export enum type {
        MAIN = 'MAIN',
        SECONDARY = 'SECONDARY',
        SYSTEM = 'SYSTEM',
        GOVERNMENT = 'GOVERNMENT',
        MARKET = 'MARKET',
        SERVICE = 'SERVICE',
    }
    /**
     * The caller's role on this account. Only set on the caller's own account list. A MIEMBRO was invited to a shared account: they can read it and pay from it up to their daily limit, nothing else.
     */
    export enum role {
        TITULAR = 'TITULAR',
        MIEMBRO = 'MIEMBRO',
    }
}

