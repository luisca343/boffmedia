/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type SuggestionEntity = {
    id: number;
    proposerUserId: number | null;
    title: string;
    gameName: string;
    type: string;
    description: string;
    additionalInfo: string | null;
    suggestedDate: string | null;
    endDate: string | null;
    maxParticipants: number | null;
    status: SuggestionEntity.status;
    reviewNote: string | null;
    createdAt: string;
};
export namespace SuggestionEntity {
    export enum status {
        PENDING = 'pending',
        APPROVED = 'approved',
        REJECTED = 'rejected',
    }
}

