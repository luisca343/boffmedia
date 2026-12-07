/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PlayerRefDto } from './PlayerRefDto';
export type WallStreamDto = {
    twitchUserId: string;
    login: string;
    displayName: string;
    profileImageUrl: string;
    source: WallStreamDto.source;
    player?: PlayerRefDto | null;
    title: string;
    gameId: string;
    gameName: string;
    viewerCount: number;
    startedAt: string;
    thumbnailUrl: string;
    language: string;
};
export namespace WallStreamDto {
    export enum source {
        LINKED = 'linked',
        CURATED = 'curated',
    }
}

