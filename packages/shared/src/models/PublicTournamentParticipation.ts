/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PublicTournamentParticipation = {
    slug: string;
    name: string;
    /**
     * Tournament status. Drafts are never listed.
     */
    status: PublicTournamentParticipation.status;
    gameId: number | null;
    gameTitle: string | null;
    startDate: string | null;
    endDate: string | null;
    /**
     * The user's own entrant status inside this tournament.
     */
    entrantStatus: PublicTournamentParticipation.entrantStatus;
    /**
     * True when the user won the tournament. Final placements other than 1st are not stored per entrant, so there is no finer rank.
     */
    isChampion: boolean;
};
export namespace PublicTournamentParticipation {
    /**
     * Tournament status. Drafts are never listed.
     */
    export enum status {
        REGISTRATION = 'registration',
        LIVE = 'live',
        COMPLETED = 'completed',
        CANCELLED = 'cancelled',
    }
    /**
     * The user's own entrant status inside this tournament.
     */
    export enum entrantStatus {
        ACTIVE = 'active',
        ELIMINATED = 'eliminated',
        DISQUALIFIED = 'disqualified',
    }
}

