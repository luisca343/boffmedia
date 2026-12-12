/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ReportAcknowledgementEntity = {
    received: boolean;
    /**
     * True when this updated the reporter’s existing report.
     */
    duplicate: boolean;
    /**
     * The stored report id.
     */
    reportId?: number;
};

