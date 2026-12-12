/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type StarBankAccountInvite = {
    id: number;
    accountId: number;
    accountName: string;
    /**
     * Who sent it (the account Titular)
     */
    inviterName: string;
    /**
     * Who it was sent to
     */
    inviteeName: string;
    /**
     * The daily limit the invitee starts with; null = no daily cap (set explicitly by the Titular)
     */
    dailyLimit: number | null;
    status: StarBankAccountInvite.status;
    createdAt: string;
};
export namespace StarBankAccountInvite {
    export enum status {
        PENDING = 'pending',
        ACCEPTED = 'accepted',
        DECLINED = 'declined',
    }
}

