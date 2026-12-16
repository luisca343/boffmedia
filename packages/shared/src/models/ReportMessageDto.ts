/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ReportMessageDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    reason: ReportMessageDto.reason;
};
export namespace ReportMessageDto {
    export enum reason {
        SPAM = 'spam',
        HARASSMENT = 'harassment',
        INAPPROPRIATE = 'inappropriate',
        IMPERSONATION = 'impersonation',
    }
}

