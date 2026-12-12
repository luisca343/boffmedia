/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ReportMovementDto = {
    reason: ReportMovementDto.reason;
    detail?: string;
};
export namespace ReportMovementDto {
    export enum reason {
        NOT_RECOGNIZED = 'not_recognized',
        WRONG_AMOUNT = 'wrong_amount',
        NOT_RECEIVED = 'not_received',
        OTHER = 'other',
    }
}

