/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { StarBankAccountInvite } from './StarBankAccountInvite';
import type { StarBankAccountMember } from './StarBankAccountMember';
export type StarBankAccountSharing = {
    members: Array<StarBankAccountMember>;
    /**
     * Pending invitations; empty unless the caller is the Titular
     */
    invites: Array<StarBankAccountInvite>;
};

