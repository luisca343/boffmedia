/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type CreateMediaSourceDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    provider: CreateMediaSourceDto.provider;
    sourceType: CreateMediaSourceDto.sourceType;
    /**
     * YouTube UC or PL id, or a Twitch login or numeric id (stored as the numeric id)
     */
    externalId: string;
    kind: CreateMediaSourceDto.kind;
};
export namespace CreateMediaSourceDto {
    export enum provider {
        YOUTUBE = 'youtube',
        TWITCH = 'twitch',
    }
    export enum sourceType {
        CHANNEL = 'channel',
        PLAYLIST = 'playlist',
    }
    export enum kind {
        REPLAYS = 'replays',
        GUIDES = 'guides',
        CREATOR = 'creator',
    }
}

