/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { SavedSearchCriteriaDto } from './SavedSearchCriteriaDto';
export type CreateSavedSearchDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    /**
     * The owner. Must be the caller (or the game server acting for them).
     */
    userUuid: string;
    name: string;
    criteria: SavedSearchCriteriaDto;
    /**
     * Notify me when a new listing matches (only while the server switch is on).
     */
    alerts?: boolean;
};

