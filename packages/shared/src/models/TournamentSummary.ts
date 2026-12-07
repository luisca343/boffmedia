/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type TournamentSummary = {
    id: number;
    slug: string;
    name: string;
    format: TournamentSummary.format;
    competitorKind: TournamentSummary.competitorKind;
    status: TournamentSummary.status;
    gameId: number | null;
    gameTitle: string | null;
    banner: string | null;
    icon: string | null;
    hue: number | null;
    maxParticipants: number | null;
    registrationOpen: boolean;
    participantCount: number;
    championName: string | null;
    startDate: string | null;
    endDate: string | null;
    eventId: number | null;
    entryDeadline: string | null;
};
export namespace TournamentSummary {
    export enum format {
        SINGLE = 'single',
        DOUBLE = 'double',
        GROUPS = 'groups',
        ROUNDROBIN = 'roundrobin',
        SWISS = 'swiss',
        LEADERBOARD = 'leaderboard',
    }
    export enum competitorKind {
        SOLO = 'solo',
        TEAM = 'team',
        ENTRY = 'entry',
    }
    export enum status {
        DRAFT = 'draft',
        REGISTRATION = 'registration',
        LIVE = 'live',
        COMPLETED = 'completed',
        CANCELLED = 'cancelled',
    }
}

