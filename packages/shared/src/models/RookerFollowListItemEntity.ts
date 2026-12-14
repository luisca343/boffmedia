/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerInstitution } from './RookerInstitution';
export type RookerFollowListItemEntity = {
    uuid: string;
    username: string;
    handle: string;
    displayName?: string | null;
    partnerPokemonId?: number | null;
    followers: number;
    /**
     * Whether the reader follows this player; false for a guest.
     */
    isFollowing: boolean;
    institution: RookerInstitution | null;
    isVerified: boolean;
};

