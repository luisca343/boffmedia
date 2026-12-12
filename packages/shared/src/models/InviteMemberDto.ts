/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type InviteMemberDto = {
    /**
     * The invited player's MAIN account id (from the recipients search). Never a uuid.
     */
    inviteeAccountId: number;
    /**
     * PokéDollars the member may move out of the account per day. Omitted = 5000; null = no daily cap (an explicit choice of the Titular); 0 = cannot pay.
     */
    dailyLimit?: number | null;
};

