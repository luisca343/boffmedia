/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type StarBankAccountMember = {
    name: string;
    /**
     * The player's main account id: the handle for PATCH/DELETE accounts/:id/members/:memberAccountId
     */
    memberAccountId: number;
    role: StarBankAccountMember.role;
    /**
     * True for the caller
     */
    isYou: boolean;
    /**
     * Daily limit of a MIEMBRO; null = no daily cap (Titular always null; for a Miembro it only exists when the Titular chose it)
     */
    dailyLimit: number | null;
    /**
     * Moved out of the account today by this player
     */
    spentToday: number;
};
export namespace StarBankAccountMember {
    export enum role {
        TITULAR = 'TITULAR',
        MIEMBRO = 'MIEMBRO',
    }
}

