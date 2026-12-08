/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type UpdateFurretSubmissionDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * New status. foto: pending, finalist, winner, dropped. carta: pending, published, dropped.
     */
    status?: UpdateFurretSubmissionDto.status;
    /**
     * Furret's reply to a letter (max 160). null or empty clears it.
     */
    reply?: string | null;
};
export namespace UpdateFurretSubmissionDto {
    /**
     * New status. foto: pending, finalist, winner, dropped. carta: pending, published, dropped.
     */
    export enum status {
        PENDING = 'pending',
        FINALIST = 'finalist',
        WINNER = 'winner',
        PUBLISHED = 'published',
        DROPPED = 'dropped',
    }
}

