/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TaxiInvitation = {
    id: string;
    stopId: string;
    callerUuid: string;
    callerName: string;
    riderUuid: string;
    riderName: string;
    status: TaxiInvitation.status;
    /**
     * When a pending invitation lapses (30 s after it was sent)
     */
    expiresAt: string;
    /**
     * How the rider fared once the caller travelled; null until then
     */
    outcome: TaxiInvitation.outcome | null;
};
export namespace TaxiInvitation {
    export enum status {
        PENDING = 'pending',
        ACCEPTED = 'accepted',
        DECLINED = 'declined',
        WITHDRAWN = 'withdrawn',
        EXPIRED = 'expired',
        DONE = 'done',
    }
    /**
     * How the rider fared once the caller travelled; null until then
     */
    export enum outcome {
        OK = 'ok',
        OFFLINE = 'offline',
        TOO_FAR = 'too_far',
        UNSAFE = 'unsafe',
        BUSY = 'busy',
    }
}

