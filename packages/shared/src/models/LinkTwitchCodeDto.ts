/* generated using openapi-typescript-codegen -- do not edit */
/* istanbul ignore file */
/* tslint:disable */
/* eslint-disable */
export type LinkTwitchCodeDto = {
    /**
     * OAuth authorization code Twitch returned to the web callback.
     */
    code: string;
    /**
     * The redirect_uri used in the authorize request. Must be an allowed origin plus /api/twitch/link/callback.
     */
    redirectUri: string;
    /**
     * Whether the user agreed, at link time, to appear on the server wall.
     */
    wallConsent: boolean;
};

