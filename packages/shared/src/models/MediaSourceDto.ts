/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type MediaSourceDto = {
    id: number;
    provider: MediaSourceDto.provider;
    sourceType: MediaSourceDto.sourceType;
    /**
     * YouTube channel or playlist id, or the numeric Twitch user id
     */
    externalId: string;
    kind: MediaSourceDto.kind;
    /**
     * YouTube playlist the videos are read from
     */
    feedPlaylistId?: string | null;
    createdAt: string;
};
export namespace MediaSourceDto {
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

