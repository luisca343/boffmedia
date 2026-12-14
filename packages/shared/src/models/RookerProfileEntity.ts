/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerInstitution } from './RookerInstitution';
import type { RookerProfileCountsEntity } from './RookerProfileCountsEntity';
import type { RookerTrainerStatsEntity } from './RookerTrainerStatsEntity';
export type RookerProfileEntity = {
    uuid: string;
    username: string;
    handle: string;
    displayName?: string | null;
    bio?: string | null;
    link?: string | null;
    partnerPokemonId?: number | null;
    institution: RookerInstitution | null;
    isVerified: boolean;
    createdAt?: string | null;
    counts: RookerProfileCountsEntity;
    stats: RookerTrainerStatsEntity;
    isFollowedByMe: boolean;
    /**
     * The viewer blocked this player (false for guests).
     */
    viewerBlocked: boolean;
    /**
     * The viewer muted this player and has not blocked them.
     */
    viewerMuted: boolean;
    /**
     * This player blocked the viewer.
     */
    blockedYou: boolean;
};

