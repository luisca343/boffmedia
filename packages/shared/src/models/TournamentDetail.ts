/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { Competitor } from './Competitor';
import type { PhaseView } from './PhaseView';
import type { TeamsheetMonDto } from './TeamsheetMonDto';
import type { TournamentEventContext } from './TournamentEventContext';
export type TournamentDetail = {
    id: number;
    slug: string;
    name: string;
    format: TournamentDetail.format;
    competitorKind: TournamentDetail.competitorKind;
    status: TournamentDetail.status;
    metric: TournamentDetail.metric | null;
    unit: string | null;
    gameId: number | null;
    gameTitle: string | null;
    eventId: number | null;
    /**
     * The event this tournament is composed into, when it has one. An attached tournament draws its field from the event: registering requires an active membership, and a private event makes its tournament private too.
     */
    event?: TournamentEventContext | null;
    /**
     * Entry requires a submitted teamsheet as well as check-in (VGC).
     */
    teamsheetRequired: boolean;
    /**
     * Who may read other entrants' teamsheets once the tournament is live. `private` keeps them to the owner, their current opponent and admins. Never applies before the start.
     */
    teamsheetVisibility: TournamentDetail.teamsheetVisibility;
    /**
     * When the field is resolved: everyone not entered by then is dropped.
     */
    entryDeadline: string | null;
    /**
     * Set once the field is resolved (the un-entered are dropped). Not a teamsheet lock: sheets stay editable until the tournament goes live.
     */
    teamsheetLockedAt: string | null;
    description: string | null;
    rules: string | null;
    /**
     * Prize breakdown (free text).
     */
    prizes: string | null;
    /**
     * Player check-in window open.
     */
    checkInOpen: boolean;
    banner: string | null;
    icon: string | null;
    hue: number | null;
    bestOf: number;
    /**
     * Self-report auto-verify window (minutes); null → default 10.
     */
    autoVerifyMinutes: number | null;
    maxParticipants: number | null;
    registrationOpen: boolean;
    startDate: string | null;
    endDate: string | null;
    champion: Competitor | null;
    participants: Array<Competitor>;
    /**
     * The signed-in caller's own participant id (stringified), or null when anonymous / not registered. Drives the register/withdraw control.
     */
    viewerParticipantId: string | null;
    /**
     * What the signed-in viewer's registration is still missing before it counts as an entry, in the order they fix it. Empty means entered (or not registered at all — check viewerParticipantId). Everyone still short of this when the field is resolved is dropped.
     */
    viewerEntryGaps: Array<'teamsheet' | 'check-in'>;
    /**
     * The signed-in viewer's own teamsheet, so they can review and correct it while it is still editable. Null when they have not submitted one, are not registered, or are anonymous. Never carries anyone else's sheet — an opponent's is only revealed on the match page.
     */
    viewerTeamsheet: Array<TeamsheetMonDto> | null;
    /**
     * The caller's currently playable (ready/live) match id — the 'Tu partida' banner.
     */
    myMatchId: number | null;
    /**
     * Top-3 podium, only populated once the tournament completes.
     */
    podium: Array<Competitor>;
    /**
     * Id of the phase the UI should default to (live / last played).
     */
    activePhaseId: number | null;
    /**
     * Ordered phases. Single-phase tournaments carry exactly one entry.
     */
    phases: Array<PhaseView>;
    /**
     * Legacy: the active phase's render model (bracket / double / groups / league / leaderboard). Prefer `phases[].view`.
     */
    view: Record<string, any>;
};
export namespace TournamentDetail {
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
    export enum metric {
        SCORE = 'score',
        TIME = 'time',
    }
    /**
     * Who may read other entrants' teamsheets once the tournament is live. `private` keeps them to the owner, their current opponent and admins. Never applies before the start.
     */
    export enum teamsheetVisibility {
        PRIVATE = 'private',
        PARTICIPANTS = 'participants',
        PUBLIC = 'public',
    }
}

