/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PublicEventParticipation = {
    id: number;
    name: string;
    status: PublicEventParticipation.status;
    icon: string;
    gameId: number | null;
    gameName: string | null;
    startDate: string | null;
    endDate: string | null;
    /**
     * Points the user earned from this event's achievements and medals.
     */
    points: number;
};
export namespace PublicEventParticipation {
    export enum status {
        UPCOMING = 'upcoming',
        ACTIVE = 'active',
        COMPLETED = 'completed',
    }
}

