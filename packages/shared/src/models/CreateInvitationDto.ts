/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateInvitationDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * Stop the caller is travelling to
     */
    stopId: string;
    /**
     * The nearby player being invited
     */
    riderUuid: string;
};

