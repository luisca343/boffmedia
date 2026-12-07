/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type PutFollowDto = {
    /**
     * Server UUID (automatically added by middleware)
     */
    server?: string;
    provider: PutFollowDto.provider;
    /**
     * YouTube UC channel id, or the numeric Twitch user id
     */
    channelId: string;
};
export namespace PutFollowDto {
    export enum provider {
        YOUTUBE = 'youtube',
        TWITCH = 'twitch',
    }
}

