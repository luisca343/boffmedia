/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type ServerVideoDto = {
    videoId: string;
    title: string;
    channelId: string;
    channelTitle: string;
    thumbnailUrl: string;
    publishedAt: string;
    /**
     * Length in seconds; 0 for live or upcoming
     */
    durationSec: number;
    kind: ServerVideoDto.kind;
};
export namespace ServerVideoDto {
    export enum kind {
        REPLAYS = 'replays',
        GUIDES = 'guides',
        CREATOR = 'creator',
    }
}

