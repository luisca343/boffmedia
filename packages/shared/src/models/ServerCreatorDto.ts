/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
import type { PlayerRefDto } from './PlayerRefDto';
export type ServerCreatorDto = {
    twitchUserId: string;
    login: string;
    displayName: string;
    profileImageUrl: string;
    source: ServerCreatorDto.source;
    player?: PlayerRefDto | null;
};
export namespace ServerCreatorDto {
    export enum source {
        LINKED = 'linked',
        CURATED = 'curated',
    }
}

