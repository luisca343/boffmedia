/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SettleSubastaEntity = {
    status: SettleSubastaEntity.status;
    /**
     * The winner; null when nobody was charged
     */
    winnerUuid: string | null;
    regionId: string;
    /**
     * What the winner was charged
     */
    amount: number;
    /**
     * The game server should make winnerUuid the owner of regionId now
     */
    transfer: boolean;
    /**
     * This call only reported a settlement made earlier
     */
    alreadySettled: boolean;
};
export namespace SettleSubastaEntity {
    export enum status {
        CLOSED = 'closed',
        CANCELLED = 'cancelled',
    }
}

