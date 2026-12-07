/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type MediaFollowDto = {
    provider: MediaFollowDto.provider;
    /**
     * YouTube UC channel id, or the numeric Twitch user id
     */
    channelId: string;
    createdAt: string;
};
export namespace MediaFollowDto {
    export enum provider {
        YOUTUBE = 'youtube',
        TWITCH = 'twitch',
    }
}

