/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateSubastaDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    startBid?: number;
    reason?: string;
    endsAt?: string;
    /**
     * Only "cancelled" changes anything (with cancelReason); closing is POST :id/close
     */
    status?: UpdateSubastaDto.status;
    /**
     * Extends a live auction by this many days from its end time
     */
    extendDays?: UpdateSubastaDto.extendDays;
    /**
     * Required with status "cancelled": why the auction is called off
     */
    cancelReason?: string;
};
export namespace UpdateSubastaDto {
    /**
     * Only "cancelled" changes anything (with cancelReason); closing is POST :id/close
     */
    export enum status {
        LIVE = 'live',
        CANCELLED = 'cancelled',
    }
    /**
     * Extends a live auction by this many days from its end time
     */
    export enum extendDays {
        '_1' = 1,
        '_3' = 3,
        '_7' = 7,
    }
}

