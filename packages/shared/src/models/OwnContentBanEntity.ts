/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type OwnContentBanEntity = {
    banned: boolean;
    /**
     * The moderator’s reason. Absent when not banned.
     */
    reason?: string;
    /**
     * When the ban ends; null = indefinite. Absent when not banned.
     */
    expiresAt?: string | null;
};

