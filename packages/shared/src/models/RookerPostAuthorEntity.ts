/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerInstitution } from './RookerInstitution';
export type RookerPostAuthorEntity = {
    uuid: string;
    username: string;
    handle?: string | null;
    displayName?: string | null;
    partnerPokemonId?: number | null;
    /**
     * True exactly when this is an institution house account (Gobierno, Liga Boff).
     */
    isVerified: boolean;
    /**
     * The institution this account speaks for; null for a player.
     */
    institution: RookerInstitution | null;
};

