/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { RookerSuggestionEntity } from './RookerSuggestionEntity';
export type RookerPlayingEntity = {
    profile: RookerSuggestionEntity;
    status: RookerPlayingEntity.status;
    /**
     * Whether the viewer follows this player; false for a guest.
     */
    isFollowing: boolean;
};
export namespace RookerPlayingEntity {
    export enum status {
        ONLINE = 'online',
        INGAME = 'ingame',
    }
}

