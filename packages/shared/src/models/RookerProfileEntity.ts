/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerDisplayPrefsEntity } from './RookerDisplayPrefsEntity';
import type { RookerInstitution } from './RookerInstitution';
import type { RookerProfileCountsEntity } from './RookerProfileCountsEntity';
import type { RookerTrainerStatsEntity } from './RookerTrainerStatsEntity';
import type { RookerVitrinaEntryEntity } from './RookerVitrinaEntryEntity';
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
    /**
     * The curated shelf (up to 8) or, when none was chosen, the 8 newest captures. Empty for an official account.
     */
    vitrina: Array<RookerVitrinaEntryEntity>;
    /**
     * True when the player chose the shelf in Editar perfil; false when it is the 8 newest captures.
     */
    vitrinaCurated: boolean;
    /**
     * The trino pinned to the top of this profile’s Trinos tab.
     */
    pinnedPostId: number | null;
    /**
     * Pantalla stored on the account. Only on the player’s own profile; null = never saved.
     */
    displayPrefs?: RookerDisplayPrefsEntity | null;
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

